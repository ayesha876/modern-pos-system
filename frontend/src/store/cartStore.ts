import { create } from 'zustand';

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  name: string;
  sku: string;
  barcode?: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  discountRate: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  imageUrl?: string;
}

interface CartState {
  items: CartItem[];
  customerId: string | null;
  discountRate: number;
  discountAmount: number;
  serviceCharge: number;
  notes: string;
  holdReference: string | null;

  addItem: (item: Omit<CartItem, 'taxAmount' | 'totalAmount'>) => void;
  updateQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  updateItemDiscount: (id: string, rate: number) => void;
  setCustomer: (id: string | null) => void;
  setDiscount: (rate: number, amount?: number) => void;
  setServiceCharge: (amount: number) => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;
  loadHeldSale: (items: CartItem[], customerId: string | null, ref: string) => void;

  // Computed
  subtotal: () => number;
  totalTax: () => number;
  totalDiscount: () => number;
  grandTotal: () => number;
}

const computeItem = (item: Omit<CartItem, 'taxAmount' | 'totalAmount'>): CartItem => {
  const linePrice = item.unitPrice * item.quantity;
  const discAmt = item.discountAmount || (linePrice * item.discountRate) / 100;
  const taxableAmt = linePrice - discAmt;
  const taxAmt = (taxableAmt * item.taxRate) / 100;
  return { ...item, discountAmount: discAmt, taxAmount: taxAmt, totalAmount: taxableAmt + taxAmt };
};

export const useCartStore = create<CartState>()((set, get) => ({
  items: [],
  customerId: null,
  discountRate: 0,
  discountAmount: 0,
  serviceCharge: 0,
  notes: '',
  holdReference: null,

  addItem: (item) => {
    set((state) => {
      const existing = state.items.find(
        (i) => i.productId === item.productId && i.variantId === item.variantId
      );
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.id === existing.id
              ? computeItem({ ...i, quantity: i.quantity + item.quantity })
              : i
          ),
        };
      }
      return { items: [...state.items, computeItem(item)] };
    });
  },

  updateQuantity: (id, quantity) => {
    if (quantity <= 0) {
      get().removeItem(id);
      return;
    }
    set((state) => ({
      items: state.items.map((i) => (i.id === id ? computeItem({ ...i, quantity }) : i)),
    }));
  },

  removeItem: (id) => set((state) => ({ items: state.items.filter((i) => i.id !== id) })),

  updateItemDiscount: (id, rate) => {
    set((state) => ({
      items: state.items.map((i) =>
        i.id === id ? computeItem({ ...i, discountRate: rate, discountAmount: 0 }) : i
      ),
    }));
  },

  setCustomer: (id) => set({ customerId: id }),
  setDiscount: (rate, amount = 0) => set({ discountRate: rate, discountAmount: amount }),
  setServiceCharge: (amount) => set({ serviceCharge: amount }),
  setNotes: (notes) => set({ notes }),

  clearCart: () => set({
    items: [], customerId: null, discountRate: 0, discountAmount: 0,
    serviceCharge: 0, notes: '', holdReference: null,
  }),

  loadHeldSale: (items, customerId, ref) => set({ items, customerId, holdReference: ref }),

  subtotal: () => get().items.reduce((s, i) => s + i.totalAmount, 0),
  totalTax: () => get().items.reduce((s, i) => s + i.taxAmount, 0),
  totalDiscount: () => {
    const { items, discountRate, discountAmount } = get();
    const itemDiscounts = items.reduce((s, i) => s + i.discountAmount, 0);
    const overall = discountAmount || (get().subtotal() * discountRate) / 100;
    return itemDiscounts + overall;
  },
  grandTotal: () => {
    const { serviceCharge, discountRate, discountAmount } = get();
    const sub = get().subtotal();
    const overall = discountAmount || (sub * discountRate) / 100;
    return sub - overall + serviceCharge;
  },
}));
