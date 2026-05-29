import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useReactToPrint } from 'react-to-print';
import { api, apiError } from '../../lib/api';
import { useCartStore } from '../../store/cartStore';
import { formatCurrency, formatDate } from '../../lib/utils';
import { v4 as uuid } from 'uuid';
import toast from 'react-hot-toast';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, User,
  CreditCard, Banknote, Smartphone, Building2,
  Pause, Play, RefreshCw, X, Check, Barcode, Package,
  Camera, Loader2, Clock, Keyboard,
} from 'lucide-react';
import ReceiptPrint, { type ReceiptData } from '../../components/ReceiptPrint';
import CameraScanner from '../../components/CameraScanner';
import { useSettingsStore } from '../../store/settingsStore';
import useBillingKeyboard from '../../hooks/useBillingKeyboard';
import ShortcutHelpPanel from '../../components/ShortcutHelpPanel';

declare global {
  interface Window {
    electron?: {
      platform: string;
      isDesktop: boolean;
      printReceipt?: (html: string) => Promise<{ success: boolean; reason?: string }>;
    };
  }
}

// ─── Receipt HTML builder ─────────────────────────────────────────────────────
// Generates a fully self-contained HTML document (no external CSS) suitable for
// printing in a hidden Electron BrowserWindow via a temp file.

function buildReceiptHtml(
  receipt: import('../../components/ReceiptPrint').ReceiptData,
  opts: { storeName?: string; storeAddress?: string; storePhone?: string; currency?: string }
): string {
  const { storeName = 'POS Store', storeAddress, storePhone, currency = 'USD' } = opts;

  const date = new Date(receipt.createdAt);
  const dateStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const timeStr = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const locale = currency === 'PKR' ? 'en-PK' : 'en-US';
  const fmt = (n: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(n);

  const row = (label: string, value: string, bold = false) =>
    `<div style="display:flex;justify-content:space-between${bold ? ';font-weight:bold;font-size:13px' : ''}">
      <span>${label}</span><span>${value}</span></div>`;

  const divider = `<div style="border-top:1px dashed #000;margin:6px 0"></div>`;

  const itemRows = receipt.items.map((item) => `
    <div style="margin-bottom:6px">
      <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${item.productName}</div>
      <div style="display:flex;justify-content:space-between;padding-left:8px">
        <span>${item.quantity} &times; ${fmt(item.unitPrice)}</span>
        <span>${fmt(item.totalAmount)}</span>
      </div>
      ${item.discountAmount > 0
        ? `<div style="display:flex;justify-content:space-between;padding-left:8px;color:#555">
             <span>Discount</span><span>-${fmt(item.discountAmount)}</span></div>`
        : ''}
    </div>`).join('');

  const paymentRows = receipt.payments.map((p) =>
    row(p.method.replace(/_/g, ' '), fmt(p.amount))
  ).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Receipt ${receipt.receiptNo}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{font-family:'Courier New',Courier,monospace;font-size:12px;color:#000;background:#fff;width:80mm;padding:4mm 3mm}
    @page{size:80mm auto;margin:0}
  </style>
</head>
<body>
  <div style="text-align:center;margin-bottom:8px">
    <div style="font-size:14px;font-weight:bold;text-transform:uppercase;letter-spacing:1px">${storeName}</div>
    ${storeAddress ? `<div>${storeAddress}</div>` : ''}
    ${storePhone   ? `<div>${storePhone}</div>`   : ''}
  </div>
  ${divider}
  <div style="margin-bottom:6px">
    ${row('Receipt #', `<strong>${receipt.receiptNo}</strong>`)}
    ${row('Date', `${dateStr} ${timeStr}`)}
    ${row('Cashier', `${receipt.cashier.firstName} ${receipt.cashier.lastName}`)}
    ${receipt.customer ? row('Customer', `${receipt.customer.firstName} ${receipt.customer.lastName}`) : ''}
  </div>
  ${divider}
  <div style="margin-bottom:6px">${itemRows}</div>
  ${divider}
  <div style="margin-bottom:6px">
    ${row('Subtotal', fmt(receipt.subtotal))}
    ${receipt.discountAmount > 0 ? row('Discount', `-${fmt(receipt.discountAmount)}`) : ''}
    ${receipt.taxAmount      > 0 ? row('Tax',      fmt(receipt.taxAmount))            : ''}
    ${receipt.serviceCharge  > 0 ? row('Service Charge', fmt(receipt.serviceCharge)) : ''}
    <div style="border-top:1px solid #000;margin-top:4px;padding-top:4px">
      ${row('TOTAL', fmt(receipt.totalAmount), true)}
    </div>
  </div>
  <div style="margin-bottom:6px">
    ${paymentRows}
    ${receipt.changeAmount > 0 ? row('Change', fmt(receipt.changeAmount)) : ''}
  </div>
  ${receipt.notes ? `${divider}<div style="font-style:italic;font-size:11px">${receipt.notes}</div>` : ''}
  ${divider}
  <div style="text-align:center;font-size:11px">
    <div>Thank you for your purchase!</div>
    <div style="margin-top:4px">Items sold are non-refundable</div>
    <div style="margin-top:8px;color:#666">*** END OF RECEIPT ***</div>
  </div>
  <br><br>
</body>
</html>`;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Product {
  id: string; name: string; sku: string; barcode: string;
  sellingPrice: number; costPrice: number; taxRate: number;
  imageUrls: string[] | null; inventory: { quantity: number }[];
  category: { name: string } | null;
}

interface Customer { id: string; firstName: string; lastName: string; loyaltyPoints: number; }
type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'MOBILE_WALLET';

interface HeldSale {
  id: string; receiptNo: string; totalAmount: number; createdAt: string;
  items: { productId: string; productName: string; sku: string; barcode: string; quantity: number; unitPrice: number; costPrice: number; discountRate: number; discountAmount: number; taxRate: number; taxAmount: number; totalAmount: number }[];
  customerId: string | null;
}

// ─── KeyBadge — small keyboard key label shown on buttons ────────────────────

const KeyBadge = ({ label }: { label: string }) => (
  <kbd className="ml-1.5 px-1.5 py-px bg-white/20 border border-white/35 rounded text-[10px] font-mono font-semibold leading-none opacity-90 inline-block align-middle">
    {label}
  </kbd>
);

// ─── Payment Modal ────────────────────────────────────────────────────────────

const PaymentModal = ({
  total, onComplete, onClose, isPending,
}: {
  total: number;
  onComplete: (payments: { method: PaymentMethod; amount: number }[]) => void;
  onClose: () => void;
  isPending: boolean;
}) => {
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashReceived, setCashReceived] = useState(total.toFixed(2));
  const received = parseFloat(cashReceived) || 0;
  const change = method === 'CASH' ? Math.max(0, received - total) : 0;
  const cashInsufficient = method === 'CASH' && received < total;

  const methods: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
    { id: 'CASH', label: 'Cash', icon: <Banknote className="h-5 w-5" /> },
    { id: 'CARD', label: 'Card', icon: <CreditCard className="h-5 w-5" /> },
    { id: 'BANK_TRANSFER', label: 'Bank', icon: <Building2 className="h-5 w-5" /> },
    { id: 'MOBILE_WALLET', label: 'Wallet', icon: <Smartphone className="h-5 w-5" /> },
  ];

  const quickAmounts = [10, 20, 50, 100, 200, 500];

  return (
    <div className="modal-backdrop">
      <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Payment</h2>
          <button onClick={onClose} disabled={isPending} className="text-gray-400 hover:text-gray-600 disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="bg-indigo-50 rounded-xl p-4 mb-4 text-center">
          <p className="text-sm text-indigo-600 font-medium">Amount Due</p>
          <p className="text-4xl font-bold text-indigo-700 mt-1">{formatCurrency(total)}</p>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-4">
          {methods.map((m) => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
              disabled={isPending}
              className={`flex flex-col items-center gap-1 py-3 rounded-xl text-xs font-medium transition-colors
                ${method === m.id ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {m.icon} {m.label}
            </button>
          ))}
        </div>

        {method === 'CASH' && (
          <div className="mb-4">
            <label className="block text-sm font-medium mb-2">Cash Received</label>
            <input
              type="number"
              value={cashReceived}
              onChange={(e) => setCashReceived(e.target.value)}
              disabled={isPending}
              className={`w-full text-2xl font-bold text-center border-2 rounded-xl p-3 focus:outline-none transition-colors
                ${cashInsufficient ? 'border-red-400 focus:border-red-500' : 'border-indigo-300 focus:border-indigo-500'}`}
            />
            {cashInsufficient && (
              <p className="text-xs text-red-500 mt-1 text-center">
                Short by {formatCurrency(total - received)}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2 mt-2">
              {quickAmounts.map((amt) => (
                <button
                  key={amt}
                  onClick={() => setCashReceived(amt.toFixed(2))}
                  disabled={isPending}
                  className="py-2 text-sm font-medium bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-40"
                >
                  {formatCurrency(amt)}
                </button>
              ))}
            </div>
            {change > 0 && (
              <div className="mt-3 p-3 bg-green-50 rounded-xl text-center">
                <p className="text-sm text-green-600 font-medium">Change</p>
                <p className="text-2xl font-bold text-green-700">{formatCurrency(change)}</p>
              </div>
            )}
          </div>
        )}

        <button
          onClick={() => onComplete([{ method, amount: total }])}
          disabled={isPending || cashInsufficient}
          className="w-full bg-indigo-600 text-white py-4 rounded-xl text-lg font-bold hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
        >
          {isPending ? (
            <><Loader2 className="h-5 w-5 animate-spin" /> Processing…</>
          ) : (
            <><Check className="h-5 w-5" /> Confirm Payment</>
          )}
        </button>
      </div>
    </div>
  );
};

// ─── Held Sales Modal ─────────────────────────────────────────────────────────

const HeldSalesModal = ({
  sales, onResume, onClose,
}: {
  sales: HeldSale[];
  onResume: (sale: HeldSale) => void;
  onClose: () => void;
}) => (
  <div className="modal-backdrop" onClick={onClose}>
    <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">Held Sales</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="h-5 w-5" /></button>
      </div>
      {sales.length === 0 ? (
        <div className="py-10 text-center text-gray-400">
          <Clock className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No held sales</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {sales.map((sale) => (
            <button
              key={sale.id}
              onClick={() => { onResume(sale); onClose(); }}
              className="w-full flex items-center justify-between p-3 rounded-xl border hover:border-indigo-400 hover:bg-indigo-50 transition-colors text-left"
            >
              <div>
                <p className="text-sm font-semibold text-gray-900">{sale.receiptNo}</p>
                <p className="text-xs text-gray-400">{formatDate(sale.createdAt)} · {sale.items.length} items</p>
              </div>
              <span className="text-sm font-bold text-indigo-600">{formatCurrency(Number(sale.totalAmount))}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  </div>
);

// ─── Main POS Screen ──────────────────────────────────────────────────────────

export default function POSScreen() {
  const { storeName, storeAddress, storePhone, currency } = useSettingsStore();
  const [search, setSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showHeld, setShowHeld] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null);

  // ─── Keyboard shortcut state ───────────────────────────────────────────────
  const [showHelp, setShowHelp] = useState(false);
  const [selectedCartItemId, setSelectedCartItemId] = useState<string | null>(null);

  const receiptRef = useRef<HTMLDivElement>(null);
  const barcodeRef = useRef<HTMLInputElement>(null);

  const cart = useCartStore();

  // Browser fallback: react-to-print iframe approach
  const browserPrint = useReactToPrint({ content: () => receiptRef.current });

  // receiptData param lets callers pass the sale directly (avoids stale
  // closure bug on first billing where lastReceipt state hasn't updated yet)
  const handlePrint = useCallback((receiptData?: ReceiptData | null) => {
    const data = receiptData ?? lastReceipt;
    if (!data) return;

    if (window.electron?.isDesktop && window.electron?.printReceipt) {
      const html = buildReceiptHtml(data, { storeName, storeAddress: storeAddress ?? undefined, storePhone: storePhone ?? undefined, currency });
      window.electron.printReceipt(html).catch(() => {});
    } else {
      browserPrint();
    }
  }, [lastReceipt, storeName, storeAddress, storePhone, currency, browserPrint]);

  // ─── Keyboard barcode scanner (hardware scanner buffer) ───────────────────
  const barcodeBuffer = useRef('');
  const barcodeTimer = useRef<ReturnType<typeof setTimeout>>();

  const processBarcode = useCallback(async (barcode: string) => {
    try {
      const res = await api.get(`/products/barcode/${barcode}`);
      const product: Product = res.data.data;
      // Find existing cart item to preserve its id after addItem deduplication
      const existing = cart.items.find(
        (i) => i.productId === product.id && !i.variantId
      );
      const newItemId = uuid();
      cart.addItem({
        id: newItemId,
        productId: product.id,
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        unitPrice: Number(product.sellingPrice),
        costPrice: Number(product.costPrice),
        quantity: 1,
        discountRate: 0,
        discountAmount: 0,
        taxRate: Number(product.taxRate),
        imageUrl: product.imageUrls?.[0],
      });
      setSelectedCartItemId(existing ? existing.id : newItemId);
      toast.success(`Added: ${product.name}`);
    } catch {
      toast.error('Product not found');
    }
  }, [cart]);

  // Hardware barcode scanner: buffers rapid single-char keystrokes then fires on Enter
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key === 'Enter' && barcodeBuffer.current) {
        processBarcode(barcodeBuffer.current);
        barcodeBuffer.current = '';
        return;
      }
      if (e.key.length === 1) {
        barcodeBuffer.current += e.key;
        clearTimeout(barcodeTimer.current);
        barcodeTimer.current = setTimeout(() => { barcodeBuffer.current = ''; }, 500);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [processBarcode]);

  // Route Ctrl+P from the main Electron window to our custom receipt preview.
  // main.js intercepts Ctrl+P via before-input-event and fires this custom event
  // so the OS-level shortcut never reaches Chromium's broken print dialog.
  useEffect(() => {
    const handler = () => handlePrint();
    window.addEventListener('pos:print-request', handler);
    return () => window.removeEventListener('pos:print-request', handler);
  }, [handlePrint]);

  // ─── Product search ───────────────────────────────────────────────────────
  const { data: productsData } = useQuery({
    queryKey: ['pos-products', search],
    queryFn: () => api.get('/products', { params: { search, limit: 30, status: 'ACTIVE' } }),
  });
  const products: Product[] = productsData?.data?.data || [];

  // ─── Customer search ──────────────────────────────────────────────────────
  const { data: customersData } = useQuery({
    queryKey: ['pos-customers', customerSearch],
    queryFn: () => api.get('/customers', { params: { search: customerSearch, limit: 10 } }),
    enabled: customerSearch.length >= 2,
  });
  const customers: Customer[] = customersData?.data?.data || [];

  // ─── Held sales ───────────────────────────────────────────────────────────
  const { data: heldData, refetch: refetchHeld } = useQuery({
    queryKey: ['held-sales'],
    queryFn: () => api.get('/sales/held'),
    enabled: false,
  });
  const heldSales: HeldSale[] = heldData?.data?.data || [];

  const openHeld = () => {
    refetchHeld();
    setShowHeld(true);
  };

  const resumeSale = (sale: HeldSale) => {
    const cartItems = sale.items.map((item) => ({
      id: uuid(),
      productId: item.productId,
      name: item.productName,
      sku: item.sku,
      barcode: item.barcode,
      unitPrice: Number(item.unitPrice),
      costPrice: Number(item.costPrice),
      quantity: Number(item.quantity),
      discountRate: Number(item.discountRate),
      discountAmount: Number(item.discountAmount),
      taxRate: Number(item.taxRate),
      taxAmount: Number(item.taxAmount),
      totalAmount: Number(item.totalAmount),
    }));
    cart.loadHeldSale(cartItems, sale.customerId, sale.id);
    // Select the last item of the resumed sale
    if (cartItems.length > 0) {
      setSelectedCartItemId(cartItems[cartItems.length - 1].id);
    }
    toast.success('Sale resumed');
  };

  // ─── Checkout ─────────────────────────────────────────────────────────────
  const checkoutMutation = useMutation({
    mutationFn: (payments: { method: PaymentMethod; amount: number }[]) =>
      api.post('/sales', {
        customerId: selectedCustomer?.id,
        items: cart.items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountRate: i.discountRate,
          discountAmount: i.discountAmount,
        })),
        payments,
        discountRate: cart.discountRate,
        discountAmount: cart.discountAmount,
        serviceCharge: cart.serviceCharge,
        notes: cart.notes,
      }),
    onSuccess: (res) => {
      const sale = res.data.data;
      toast.success(`Sale complete! Receipt: ${sale.receiptNo}`);
      setLastReceipt(sale as ReceiptData);
      cart.clearCart();
      setSelectedCustomer(null);
      setSelectedCartItemId(null);
      setShowPayment(false);
      setTimeout(() => handlePrint(sale as ReceiptData), 400);
    },
    onError: (err) => {
      toast.error(apiError(err));
    },
  });

  // ─── Hold sale ────────────────────────────────────────────────────────────
  const holdMutation = useMutation({
    mutationFn: () =>
      api.post('/sales', {
        customerId: selectedCustomer?.id,
        items: cart.items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          discountRate: i.discountRate,
          discountAmount: i.discountAmount,
        })),
        payments: [{ method: 'CASH', amount: 0.01 }],
        status: 'HELD',
      }),
    onSuccess: () => {
      toast.success('Sale held');
      cart.clearCart();
      setSelectedCustomer(null);
      setSelectedCartItemId(null);
    },
    onError: (err) => toast.error(apiError(err)),
  });

  // ─── Add to cart ──────────────────────────────────────────────────────────
  const addToCart = (product: Product) => {
    const existing = cart.items.find(
      (i) => i.productId === product.id && !i.variantId
    );
    const newItemId = uuid();
    cart.addItem({
      id: newItemId,
      productId: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      unitPrice: Number(product.sellingPrice),
      costPrice: Number(product.costPrice),
      quantity: 1,
      discountRate: 0,
      discountAmount: 0,
      taxRate: Number(product.taxRate),
      imageUrl: product.imageUrls?.[0],
    });
    // Select the added/updated item
    setSelectedCartItemId(existing ? existing.id : newItemId);
  };

  // ─── Keyboard shortcut handlers ───────────────────────────────────────────

  const focusSearch = useCallback(() => {
    barcodeRef.current?.focus();
  }, []);

  const handleNewSale = useCallback(() => {
    if (cart.items.length === 0) {
      barcodeRef.current?.focus();
      return;
    }
    if (confirm('Start a new sale? Current cart will be cleared.')) {
      cart.clearCart();
      setSelectedCartItemId(null);
      setTimeout(() => barcodeRef.current?.focus(), 50);
    }
  }, [cart]);

  const handleClearCart = useCallback(() => {
    if (confirm('Clear all items from the cart? This cannot be undone.')) {
      cart.clearCart();
      setSelectedCartItemId(null);
    }
  }, [cart]);

  const handleRemoveLastItem = useCallback(() => {
    if (cart.items.length === 0) return;
    const lastItem = cart.items[cart.items.length - 1];
    // Compute new selection before removing
    const remaining = cart.items.filter((i) => i.id !== lastItem.id);
    setSelectedCartItemId(remaining.length > 0 ? remaining[remaining.length - 1].id : null);
    cart.removeItem(lastItem.id);
  }, [cart]);

  const handleHoldSale = useCallback(() => {
    if (cart.items.length > 0) holdMutation.mutate();
  }, [cart.items.length, holdMutation]);

  const handleIncreaseSelectedQty = useCallback(() => {
    if (!selectedCartItemId) return;
    const item = cart.items.find((i) => i.id === selectedCartItemId);
    if (!item) return;
    cart.updateQuantity(item.id, item.quantity + 1);
  }, [cart, selectedCartItemId]);

  const handleDecreaseSelectedQty = useCallback(() => {
    if (!selectedCartItemId) return;
    const item = cart.items.find((i) => i.id === selectedCartItemId);
    if (!item) return;
    if (item.quantity <= 1) {
      // Item will be removed — pre-compute new selection
      const currentIndex = cart.items.findIndex((i) => i.id === selectedCartItemId);
      const remaining = cart.items.filter((i) => i.id !== selectedCartItemId);
      if (remaining.length === 0) {
        setSelectedCartItemId(null);
      } else {
        setSelectedCartItemId(remaining[Math.min(currentIndex, remaining.length - 1)].id);
      }
    }
    cart.updateQuantity(item.id, item.quantity - 1);
  }, [cart, selectedCartItemId]);

  const handleSelectPrevCartItem = useCallback(() => {
    if (cart.items.length === 0) return;
    const currentIndex = cart.items.findIndex((i) => i.id === selectedCartItemId);
    const newIndex = currentIndex <= 0 ? cart.items.length - 1 : currentIndex - 1;
    setSelectedCartItemId(cart.items[newIndex].id);
  }, [cart.items, selectedCartItemId]);

  const handleSelectNextCartItem = useCallback(() => {
    if (cart.items.length === 0) return;
    const currentIndex = cart.items.findIndex((i) => i.id === selectedCartItemId);
    const newIndex = currentIndex >= cart.items.length - 1 ? 0 : currentIndex + 1;
    setSelectedCartItemId(cart.items[newIndex].id);
  }, [cart.items, selectedCartItemId]);

  // ─── Wire keyboard shortcuts ──────────────────────────────────────────────
  useBillingKeyboard({
    onFocusSearch:         focusSearch,
    onProcessPayment:      () => setShowPayment(true),
    onClearCart:           handleClearCart,
    onRemoveLastItem:      handleRemoveLastItem,
    onCancelPayment:       () => { if (!checkoutMutation.isPending) setShowPayment(false); },
    onHoldSale:            handleHoldSale,
    onNewSale:             handleNewSale,
    onPrintLastReceipt:    handlePrint,
    onToggleHelp:          () => setShowHelp((prev) => !prev),
    onIncreaseSelectedQty: handleIncreaseSelectedQty,
    onDecreaseSelectedQty: handleDecreaseSelectedQty,
    onSelectPrevCartItem:  handleSelectPrevCartItem,
    onSelectNextCartItem:  handleSelectNextCartItem,
    isPaymentModalOpen:    showPayment,
    cartHasItems:          cart.items.length > 0,
    cartLength:            cart.items.length,
  });

  const pretaxSubtotal = cart.subtotal() - cart.totalTax();
  const grandTotal = cart.grandTotal();

  return (
    <div className="flex h-[calc(100vh-64px)]">
      {/* ─── Left: Products ──────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden border-r">
        {/* Search bar */}
        <div className="p-4 border-b bg-white">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, SKU…"
                className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="relative">
              <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                ref={barcodeRef}
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && barcodeInput) {
                    processBarcode(barcodeInput);
                    setBarcodeInput('');
                  }
                }}
                placeholder="Scan barcode… (F1)"
                className="pl-10 pr-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52"
              />
            </div>
            <button
              onClick={() => setShowCamera(true)}
              aria-label="Scan barcode with camera"
              title="Camera scanner"
              className="flex items-center gap-1.5 px-3 py-2.5 border rounded-xl text-sm text-gray-600 hover:bg-gray-50 hover:border-indigo-400 transition-colors"
            >
              <Camera className="h-4 w-4" />
            </button>
            {/* Shortcuts help button */}
            <button
              onClick={() => setShowHelp((prev) => !prev)}
              title="Keyboard shortcuts (F12)"
              className="flex items-center gap-1.5 px-3 py-2.5 border rounded-xl text-sm text-gray-500 hover:bg-gray-50 hover:border-indigo-400 transition-colors"
            >
              <Keyboard className="h-4 w-4" />
              <span className="hidden sm:inline text-xs">Shortcuts</span>
              <kbd className="hidden sm:inline ml-0.5 px-1 py-px bg-gray-100 border border-gray-200 rounded text-[10px] font-mono font-semibold">F12</kbd>
            </button>
          </div>
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
          {products.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-300">
              <Package className="h-16 w-16 mb-3 opacity-40" />
              <p className="text-sm">{search ? `No products found for "${search}"` : 'No products available'}</p>
            </div>
          ) : (
            <div className="product-grid">
              {products.map((product) => {
                const stock = product.inventory?.reduce((s, i) => s + i.quantity, 0) ?? 0;
                const inCart = cart.items.some((i) => i.productId === product.id);
                return (
                  <button
                    key={product.id}
                    onClick={() => addToCart(product)}
                    disabled={stock === 0}
                    className={`bg-white border rounded-xl p-3 text-left hover:border-indigo-400 hover:shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed relative
                      ${inCart ? 'border-indigo-300 ring-1 ring-indigo-200' : ''}`}
                  >
                    {inCart && (
                      <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-indigo-500" />
                    )}
                    <div className="aspect-square w-full bg-gray-50 rounded-lg mb-2 flex items-center justify-center overflow-hidden">
                      {product.imageUrls?.[0] ? (
                        <img src={product.imageUrls[0]} alt={product.name} className="object-cover w-full h-full" />
                      ) : (
                        <Package className="h-8 w-8 text-gray-300" />
                      )}
                    </div>
                    <p className="text-xs font-semibold text-gray-900 line-clamp-2 leading-tight">{product.name}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{product.sku}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <p className="text-sm font-bold text-indigo-600">{formatCurrency(Number(product.sellingPrice))}</p>
                      <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium
                        ${stock === 0 ? 'bg-red-100 text-red-700' : stock <= 10 ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                        {stock === 0 ? 'Out' : `${stock}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── Right: Cart ─────────────────────────────────────────────────── */}
      <div className="w-[420px] flex flex-col bg-white">
        {/* Customer selector */}
        <div className="p-3 border-b">
          {selectedCustomer ? (
            <div className="flex items-center justify-between bg-indigo-50 px-3 py-2 rounded-lg">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-indigo-600 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-gray-900">{selectedCustomer.firstName} {selectedCustomer.lastName}</p>
                  <p className="text-xs text-indigo-600">{selectedCustomer.loyaltyPoints} pts</p>
                </div>
              </div>
              <button onClick={() => setSelectedCustomer(null)} className="text-gray-400 hover:text-gray-600">
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={customerSearch}
                onChange={(e) => { setCustomerSearch(e.target.value); setShowCustomerSearch(true); }}
                onFocus={() => setShowCustomerSearch(true)}
                onBlur={() => setTimeout(() => setShowCustomerSearch(false), 150)}
                placeholder="Search customer (optional)"
                className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {showCustomerSearch && customerSearch.length >= 2 && customers.length > 0 && (
                <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg overflow-hidden">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => { setSelectedCustomer(c); setCustomerSearch(''); setShowCustomerSearch(false); }}
                      className="w-full text-left px-4 py-2.5 text-sm hover:bg-indigo-50 border-b last:border-0"
                    >
                      <span className="font-medium">{c.firstName} {c.lastName}</span>
                      <span className="text-xs text-gray-400 ml-2">{c.loyaltyPoints} pts</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto">
          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-300 select-none">
              <ShoppingCart className="h-16 w-16 mb-3" />
              <p className="text-sm font-medium">Cart is empty</p>
              <p className="text-xs mt-1">Click a product or scan a barcode</p>
              <p className="text-xs mt-3 text-gray-200">Press F1 to focus barcode field</p>
            </div>
          ) : (
            <div className="divide-y">
              {cart.items.map((item) => {
                const isSelected = item.id === selectedCartItemId;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedCartItemId(item.id)}
                    className="px-4 py-3 cursor-pointer transition-colors"
                    style={{
                      background: isSelected ? '#EFF6FF' : undefined,
                      borderLeft: isSelected ? '3px solid #2563EB' : '3px solid transparent',
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                        <p className="text-xs text-gray-400">{item.sku} · {formatCurrency(item.unitPrice)} each</p>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); cart.removeItem(item.id); if (selectedCartItemId === item.id) { const remaining = cart.items.filter(i => i.id !== item.id); setSelectedCartItemId(remaining.length > 0 ? remaining[remaining.length - 1].id : null); } }}
                        aria-label={`Remove ${item.name} from cart`}
                        className="text-gray-300 hover:text-red-500 transition-colors flex-shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => { e.stopPropagation(); cart.updateQuantity(item.id, item.quantity - 1); }}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="h-7 w-7 rounded-full bg-gray-100 hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-colors"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-sm font-bold w-8 text-center tabular-nums">{item.quantity}</span>
                        <button
                          onClick={(e) => { e.stopPropagation(); cart.updateQuantity(item.id, item.quantity + 1); }}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="h-7 w-7 rounded-full bg-gray-100 hover:bg-indigo-100 hover:text-indigo-600 flex items-center justify-center transition-colors"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-sm font-bold text-indigo-700 tabular-nums">{formatCurrency(item.totalAmount)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="border-t p-4 space-y-1.5 bg-gray-50">
          <div className="flex justify-between text-sm text-gray-500">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatCurrency(pretaxSubtotal)}</span>
          </div>
          <div className="flex justify-between text-sm text-gray-500">
            <span>Tax</span>
            <span className="tabular-nums">{formatCurrency(cart.totalTax())}</span>
          </div>
          {cart.discountRate > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>Discount ({cart.discountRate}%)</span>
              <span className="tabular-nums">-{formatCurrency(cart.totalDiscount())}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200">
            <span>Total</span>
            <span className="text-indigo-700 tabular-nums">{formatCurrency(grandTotal)}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="p-3 border-t grid grid-cols-3 gap-2">
          <button
            onClick={handleClearCart}
            disabled={cart.items.length === 0}
            className="flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-40 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Clear <KeyBadge label="⌃⌦" /></span>
          </button>
          <button
            onClick={handleHoldSale}
            disabled={cart.items.length === 0 || holdMutation.isPending}
            className="flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium bg-amber-100 hover:bg-amber-200 text-amber-700 disabled:opacity-40 transition-colors"
          >
            {holdMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pause className="h-4 w-4" />}
            <span>Hold <KeyBadge label="F3" /></span>
          </button>
          <button
            onClick={openHeld}
            className="flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium bg-blue-100 hover:bg-blue-200 text-blue-700 transition-colors"
          >
            <Play className="h-4 w-4" /> Resume
          </button>
        </div>

        <div className="p-3 pt-0">
          <button
            onClick={() => setShowPayment(true)}
            disabled={cart.items.length === 0}
            className="w-full bg-indigo-600 text-white py-4 rounded-xl text-base font-bold hover:bg-indigo-700 disabled:opacity-40 flex items-center justify-center gap-2 transition-colors"
          >
            <CreditCard className="h-5 w-5" />
            Charge {formatCurrency(grandTotal)}
            <KeyBadge label="F2" />
          </button>
        </div>
      </div>

      {/* Payment Modal */}
      {showPayment && (
        <PaymentModal
          total={grandTotal}
          onComplete={(payments) => checkoutMutation.mutate(payments)}
          onClose={() => { if (!checkoutMutation.isPending) setShowPayment(false); }}
          isPending={checkoutMutation.isPending}
        />
      )}

      {/* Held Sales Modal */}
      {showHeld && (
        <HeldSalesModal
          sales={heldSales}
          onResume={resumeSale}
          onClose={() => setShowHeld(false)}
        />
      )}

      {/* Camera Scanner */}
      {showCamera && (
        <CameraScanner
          onScan={(value) => { processBarcode(value); }}
          onClose={() => setShowCamera(false)}
        />
      )}

      {/* Shortcut Help Panel */}
      <ShortcutHelpPanel
        visible={showHelp}
        onClose={() => setShowHelp(false)}
      />

      {/* Hidden receipt for printing */}
      <ReceiptPrint
        ref={receiptRef}
        receipt={lastReceipt}
        storeName={storeName}
        storeAddress={storeAddress ?? undefined}
        storePhone={storePhone ?? undefined}
      />
    </div>
  );
}
