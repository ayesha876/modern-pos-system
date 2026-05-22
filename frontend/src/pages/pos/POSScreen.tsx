import { useState, useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useReactToPrint } from 'react-to-print';
import { api, apiError } from '../../lib/api';
import { useCartStore } from '../../store/cartStore';
import { formatCurrency } from '../../lib/utils';
import { v4 as uuid } from 'uuid';
import toast from 'react-hot-toast';
import {
  Search, Plus, Minus, Trash2, ShoppingCart, User,
  CreditCard, Banknote, Smartphone, Building2,
  Pause, Play, RefreshCw, Printer, X, Check, Barcode, Package, Camera
} from 'lucide-react';
import ReceiptPrint, { type ReceiptData } from '../../components/ReceiptPrint';
import CameraScanner from '../../components/CameraScanner';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Product {
  id: string; name: string; sku: string; barcode: string;
  sellingPrice: number; costPrice: number; taxRate: number;
  imageUrls: string[]; inventory: { quantity: number }[];
  category: { name: string } | null;
}

interface Customer { id: string; firstName: string; lastName: string; loyaltyPoints: number; }
type PaymentMethod = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'MOBILE_WALLET';

// ─── Payment Modal ────────────────────────────────────────────────────────────

const PaymentModal = ({
  total, onComplete, onClose
}: { total: number; onComplete: (payments: { method: PaymentMethod; amount: number }[]) => void; onClose: () => void }) => {
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cashReceived, setCashReceived] = useState(total.toFixed(2));
  const change = method === 'CASH' ? Math.max(0, parseFloat(cashReceived) - total) : 0;

  const methods: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
    { id: 'CASH', label: 'Cash', icon: <Banknote className="h-5 w-5" /> },
    { id: 'CARD', label: 'Card', icon: <CreditCard className="h-5 w-5" /> },
    { id: 'BANK_TRANSFER', label: 'Bank', icon: <Building2 className="h-5 w-5" /> },
    { id: 'MOBILE_WALLET', label: 'Wallet', icon: <Smartphone className="h-5 w-5" /> },
  ];

  const quickAmounts = [10, 20, 50, 100, 200, 500];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Payment</h2>
          <button onClick={onClose}><X className="h-5 w-5 text-gray-400" /></button>
        </div>

        <div className="bg-indigo-50 rounded-xl p-4 mb-4 text-center">
          <p className="text-sm text-indigo-600">Amount Due</p>
          <p className="text-4xl font-bold text-indigo-700">{formatCurrency(total)}</p>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-4">
          {methods.map((m) => (
            <button
              key={m.id}
              onClick={() => setMethod(m.id)}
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
              className="w-full text-2xl font-bold text-center border-2 border-indigo-300 rounded-xl p-3 focus:outline-none focus:border-indigo-500"
            />
            <div className="grid grid-cols-3 gap-2 mt-2">
              {quickAmounts.map((amt) => (
                <button
                  key={amt}
                  onClick={() => setCashReceived(amt.toFixed(2))}
                  className="py-2 text-sm font-medium bg-gray-100 hover:bg-gray-200 rounded-lg"
                >
                  ${amt}
                </button>
              ))}
            </div>
            {change > 0 && (
              <div className="mt-3 p-3 bg-green-50 rounded-xl text-center">
                <p className="text-sm text-green-600">Change</p>
                <p className="text-2xl font-bold text-green-700">{formatCurrency(change)}</p>
              </div>
            )}
          </div>
        )}

        <button
          onClick={() => onComplete([{ method, amount: total }])}
          className="w-full bg-indigo-600 text-white py-4 rounded-xl text-lg font-bold hover:bg-indigo-700 flex items-center justify-center gap-2"
        >
          <Check className="h-5 w-5" />
          Confirm Payment
        </button>
      </div>
    </div>
  );
};

// ─── Main POS Screen ──────────────────────────────────────────────────────────

export default function POSScreen() {
  const [search, setSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerSearch, setShowCustomerSearch] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<ReceiptData | null>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const cart = useCartStore();

  const handlePrint = useReactToPrint({ content: () => receiptRef.current });

  // ─── Barcode scanning via keyboard input ──────────────────────────────────
  const barcodeBuffer = useRef('');
  const barcodeTimer = useRef<ReturnType<typeof setTimeout>>();

  const processBarcode = useCallback(async (barcode: string) => {
    try {
      const res = await api.get(`/products/barcode/${barcode}`);
      const product: Product = res.data.data;
      cart.addItem({
        id: uuid(),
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
        imageUrl: product.imageUrls[0],
      });
      toast.success(`Added: ${product.name}`);
    } catch {
      toast.error('Product not found');
    }
  }, [cart]);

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

  // ─── Product search ───────────────────────────────────────────────────────
  const { data: productsData } = useQuery({
    queryKey: ['pos-products', search],
    queryFn: () => api.get('/products', { params: { search, limit: 30 } }),
    enabled: search.length >= 1 || search === '',
  });
  const products: Product[] = productsData?.data?.data || [];

  // ─── Customer search ──────────────────────────────────────────────────────
  const { data: customersData } = useQuery({
    queryKey: ['pos-customers', customerSearch],
    queryFn: () => api.get('/customers', { params: { search: customerSearch, limit: 10 } }),
    enabled: customerSearch.length >= 2,
  });
  const customers: Customer[] = customersData?.data?.data || [];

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
      toast.success(`Sale completed! Receipt: ${sale.receiptNo}`);
      setLastReceipt(sale as ReceiptData);
      cart.clearCart();
      setSelectedCustomer(null);
      setShowPayment(false);
      setTimeout(() => handlePrint(), 500);
    },
    onError: (err) => toast.error(apiError(err)),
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
        })),
        payments: [{ method: 'CASH', amount: 0 }],
        status: 'HELD',
      }),
    onSuccess: () => {
      toast.success('Sale held');
      cart.clearCart();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const addToCart = (product: Product) => {
    cart.addItem({
      id: uuid(),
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
      imageUrl: product.imageUrls[0],
    });
  };

  const grandTotal = cart.grandTotal();

  return (
    <div className="flex h-[calc(100vh-64px)]">
      {/* ─── Left: Products ─────────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden border-r">
        {/* Search bar */}
        <div className="p-4 border-b bg-white">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                ref={searchRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product name, SKU..."
                className="w-full pl-10 pr-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="relative">
              <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={barcodeInput}
                onChange={(e) => setBarcodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && barcodeInput) {
                    processBarcode(barcodeInput);
                    setBarcodeInput('');
                  }
                }}
                placeholder="Scan barcode..."
                className="pl-10 pr-4 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44"
              />
            </div>
            <button
              onClick={() => setShowCamera(true)}
              title="Camera scanner"
              className="flex items-center gap-1.5 px-3 py-2.5 border rounded-xl text-sm text-gray-600 hover:bg-gray-50 hover:border-indigo-400 transition-colors"
            >
              <Camera className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Product grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="product-grid">
            {products.map((product) => {
              const stock = product.inventory?.reduce((s, i) => s + i.quantity, 0) || 0;
              return (
                <button
                  key={product.id}
                  onClick={() => addToCart(product)}
                  disabled={stock === 0}
                  className="bg-white border rounded-xl p-3 text-left hover:border-indigo-400 hover:shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="aspect-square w-full bg-gray-50 rounded-lg mb-2 flex items-center justify-center overflow-hidden">
                    {product.imageUrls[0] ? (
                      <img src={product.imageUrls[0]} alt={product.name} className="object-cover w-full h-full" />
                    ) : (
                      <Package className="h-8 w-8 text-gray-300" />
                    )}
                  </div>
                  <p className="text-xs font-semibold text-gray-900 line-clamp-2">{product.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{product.sku}</p>
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-sm font-bold text-indigo-600">{formatCurrency(Number(product.sellingPrice))}</p>
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${stock > 10 ? 'bg-green-100 text-green-700' : stock > 0 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                      {stock === 0 ? 'Out' : `${stock}`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          {products.length === 0 && search && (
            <div className="text-center py-12 text-gray-400">
              <Package className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>No products found</p>
            </div>
          )}
        </div>
      </div>

      {/* ─── Right: Cart ──────────────────────────────────────────────────────── */}
      <div className="w-[420px] flex flex-col bg-white">
        {/* Customer selector */}
        <div className="p-3 border-b">
          {selectedCustomer ? (
            <div className="flex items-center justify-between bg-indigo-50 px-3 py-2 rounded-lg">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-indigo-600" />
                <div>
                  <p className="text-sm font-medium">{selectedCustomer.firstName} {selectedCustomer.lastName}</p>
                  <p className="text-xs text-indigo-600">{selectedCustomer.loyaltyPoints} pts</p>
                </div>
              </div>
              <button onClick={() => setSelectedCustomer(null)}><X className="h-4 w-4 text-gray-400" /></button>
            </div>
          ) : (
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                value={customerSearch}
                onChange={(e) => { setCustomerSearch(e.target.value); setShowCustomerSearch(true); }}
                onFocus={() => setShowCustomerSearch(true)}
                placeholder="Search customer (optional)"
                className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {showCustomerSearch && customerSearch.length >= 2 && customers.length > 0 && (
                <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => { setSelectedCustomer(c); setCustomerSearch(''); setShowCustomerSearch(false); }}
                      className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50"
                    >
                      {c.firstName} {c.lastName} • {c.loyaltyPoints} pts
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
            <div className="flex flex-col items-center justify-center h-full text-gray-300">
              <ShoppingCart className="h-16 w-16 mb-3" />
              <p className="text-sm">Cart is empty</p>
              <p className="text-xs mt-1">Scan or click products to add</p>
            </div>
          ) : (
            <div className="divide-y">
              {cart.items.map((item) => (
                <div key={item.id} className="px-4 py-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                      <p className="text-xs text-gray-400">{item.sku} • {formatCurrency(item.unitPrice)}</p>
                    </div>
                    <button onClick={() => cart.removeItem(item.id)} className="text-gray-300 hover:text-red-500">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => cart.updateQuantity(item.id, item.quantity - 1)}
                        className="h-7 w-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="text-sm font-semibold w-8 text-center">{item.quantity}</span>
                      <button
                        onClick={() => cart.updateQuantity(item.id, item.quantity + 1)}
                        className="h-7 w-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-sm font-bold text-indigo-700">{formatCurrency(item.totalAmount)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="border-t p-4 space-y-2 bg-gray-50">
          <div className="flex justify-between text-sm text-gray-500">
            <span>Subtotal</span>
            <span>{formatCurrency(cart.subtotal())}</span>
          </div>
          <div className="flex justify-between text-sm text-gray-500">
            <span>Tax</span>
            <span>{formatCurrency(cart.totalTax())}</span>
          </div>
          {cart.discountRate > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>Discount ({cart.discountRate}%)</span>
              <span>-{formatCurrency(cart.totalDiscount())}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold pt-2 border-t">
            <span>Total</span>
            <span className="text-indigo-700">{formatCurrency(grandTotal)}</span>
          </div>
        </div>

        {/* Action buttons */}
        <div className="p-3 border-t grid grid-cols-3 gap-2">
          <button
            onClick={() => cart.clearCart()}
            disabled={cart.items.length === 0}
            className="flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium bg-gray-100 hover:bg-gray-200 text-gray-600 disabled:opacity-40"
          >
            <RefreshCw className="h-4 w-4" /> Clear
          </button>
          <button
            onClick={() => holdMutation.mutate()}
            disabled={cart.items.length === 0}
            className="flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium bg-amber-100 hover:bg-amber-200 text-amber-700 disabled:opacity-40"
          >
            <Pause className="h-4 w-4" /> Hold
          </button>
          <button
            className="flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium bg-blue-100 hover:bg-blue-200 text-blue-700"
          >
            <Play className="h-4 w-4" /> Resume
          </button>
        </div>

        <div className="p-3 pt-0">
          <button
            onClick={() => setShowPayment(true)}
            disabled={cart.items.length === 0}
            className="w-full bg-indigo-600 text-white py-4 rounded-xl text-base font-bold hover:bg-indigo-700 disabled:opacity-40 flex items-center justify-center gap-2"
          >
            <CreditCard className="h-5 w-5" />
            Charge {formatCurrency(grandTotal)}
          </button>
        </div>
      </div>

      {/* Payment Modal */}
      {showPayment && (
        <PaymentModal
          total={grandTotal}
          onComplete={(payments) => checkoutMutation.mutate(payments)}
          onClose={() => setShowPayment(false)}
        />
      )}

      {/* Camera Scanner Modal */}
      {showCamera && (
        <CameraScanner
          onScan={(value) => { processBarcode(value); }}
          onClose={() => setShowCamera(false)}
        />
      )}

      {/* Hidden receipt for printing */}
      <ReceiptPrint ref={receiptRef} receipt={lastReceipt} />
    </div>
  );
}
