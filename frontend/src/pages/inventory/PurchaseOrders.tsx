import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { Plus, ClipboardList, X, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  costPrice: number;
  taxRate: number;
}

export default function PurchaseOrders() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [supplierId, setSupplierId] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['purchase-orders', page],
    queryFn: () => api.get('/inventory/purchase-orders', { params: { page, limit: 20 } }),
  });

  const { data: supplierData } = useQuery({
    queryKey: ['suppliers-list'],
    queryFn: () => api.get('/suppliers', { params: { limit: 200 } }),
    enabled: showCreate,
  });

  const { data: productData } = useQuery({
    queryKey: ['products-po'],
    queryFn: () => api.get('/products', { params: { limit: 500 } }),
    enabled: showCreate,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/inventory/purchase-orders', {
        supplierId,
        expectedDate: expectedDate || undefined,
        notes: notes || undefined,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          costPrice: i.costPrice,
          taxRate: i.taxRate,
        })),
      }),
    onSuccess: () => {
      toast.success('Purchase order created');
      qc.invalidateQueries({ queryKey: ['purchase-orders'] });
      resetForm();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const resetForm = () => {
    setSupplierId('');
    setExpectedDate('');
    setNotes('');
    setItems([]);
    setSelectedProductId('');
    setShowCreate(false);
  };

  const orders = data?.data?.data || [];
  const meta = data?.data?.meta;
  const suppliers = supplierData?.data?.data || [];
  const products = productData?.data?.data || [];

  const addItem = () => {
    if (!selectedProductId) return;
    if (items.some((i) => i.productId === selectedProductId)) {
      toast.error('Product already added');
      return;
    }
    const product = products.find((p: { id: string; name: string; costPrice: number }) => p.id === selectedProductId);
    if (!product) return;
    setItems((prev) => [...prev, {
      productId: product.id,
      productName: product.name,
      quantity: 1,
      costPrice: Number(product.costPrice),
      taxRate: 0,
    }]);
    setSelectedProductId('');
  };

  const updateItem = (idx: number, field: keyof OrderItem, value: number) => {
    setItems((prev) => prev.map((item, i) => i === idx ? { ...item, [field]: value } : item));
  };

  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const subtotal = items.reduce((s, i) => s + i.costPrice * i.quantity, 0);
  const taxTotal = items.reduce((s, i) => s + i.costPrice * i.quantity * (i.taxRate / 100), 0);

  const statusColors: Record<string, string> = {
    DRAFT: 'bg-gray-100 text-gray-700',
    PENDING: 'bg-yellow-100 text-yellow-700',
    APPROVED: 'bg-blue-100 text-blue-700',
    RECEIVED: 'bg-green-100 text-green-700',
    PARTIAL: 'bg-orange-100 text-orange-700',
    CANCELLED: 'bg-red-100 text-red-700',
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Purchase Orders</h1>
          <p className="text-gray-500 text-sm mt-1">Manage supplier purchase orders</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" /> New Order
        </button>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Order No</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Supplier</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Date</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Amount</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}><td colSpan={5} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              ))
              : orders.map((order: { id: string; orderNo: string; totalAmount: number; status: string; createdAt: string; supplier: { name: string } }) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-gray-400" />
                      <span className="text-sm font-medium">{order.orderNo}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3"><span className="text-sm">{order.supplier.name}</span></td>
                  <td className="px-4 py-3"><span className="text-sm text-gray-500">{formatDate(order.createdAt)}</span></td>
                  <td className="px-4 py-3 text-right"><span className="text-sm font-semibold">{formatCurrency(Number(order.totalAmount))}</span></td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${statusColors[order.status] || 'bg-gray-100'}`}>
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>

        {orders.length === 0 && !isLoading && (
          <div className="py-16 text-center text-gray-400">
            <ClipboardList className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No purchase orders yet</p>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
            <p className="text-sm text-gray-500">Page {page} of {meta.totalPages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1 border rounded text-sm disabled:opacity-40">Prev</button>
              <button onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))} disabled={page === meta.totalPages}
                className="px-3 py-1 border rounded text-sm disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Create Purchase Order Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={resetForm}>
          <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold">New Purchase Order</h2>
              <button onClick={resetForm} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Supplier + dates */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Supplier *</label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Select supplier</option>
                    {suppliers.map((s: { id: string; name: string }) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Expected Delivery</label>
                  <input
                    type="date"
                    value={expectedDate}
                    onChange={(e) => setExpectedDate(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Add product line */}
              <div>
                <label className="block text-sm font-medium mb-1">Add Product</label>
                <div className="flex gap-2">
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Select product to add...</option>
                    {products.map((p: { id: string; name: string; sku: string }) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addItem}
                    disabled={!selectedProductId}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Items table */}
              {items.length > 0 && (
                <div className="border rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-3 py-2 text-xs font-semibold text-gray-500">Product</th>
                        <th className="text-center px-3 py-2 text-xs font-semibold text-gray-500">Qty</th>
                        <th className="text-center px-3 py-2 text-xs font-semibold text-gray-500">Cost Price</th>
                        <th className="text-center px-3 py-2 text-xs font-semibold text-gray-500">Tax %</th>
                        <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500">Total</th>
                        <th className="px-3 py-2 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {items.map((item, idx) => (
                        <tr key={item.productId}>
                          <td className="px-3 py-2 font-medium">{item.productName}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number" min="1" value={item.quantity}
                              onChange={(e) => updateItem(idx, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-16 border rounded px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-indigo-400"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number" min="0" step="0.01" value={item.costPrice}
                              onChange={(e) => updateItem(idx, 'costPrice', parseFloat(e.target.value) || 0)}
                              className="w-24 border rounded px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-indigo-400"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="number" min="0" max="100" step="0.01" value={item.taxRate}
                              onChange={(e) => updateItem(idx, 'taxRate', parseFloat(e.target.value) || 0)}
                              className="w-16 border rounded px-2 py-1 text-sm text-center focus:outline-none focus:ring-1 focus:ring-indigo-400"
                            />
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(item.costPrice * item.quantity * (1 + item.taxRate / 100))}
                          </td>
                          <td className="px-3 py-2">
                            <button onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="px-3 py-2 bg-gray-50 border-t flex justify-end gap-6 text-sm">
                    <span className="text-gray-500">Subtotal: <strong>{formatCurrency(subtotal)}</strong></span>
                    <span className="text-gray-500">Tax: <strong>{formatCurrency(taxTotal)}</strong></span>
                    <span className="font-bold">Total: {formatCurrency(subtotal + taxTotal)}</span>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional notes..."
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={resetForm}
                  className="flex-1 py-2.5 border rounded-xl text-sm hover:bg-gray-50">Cancel</button>
                <button
                  type="button"
                  onClick={() => createMutation.mutate()}
                  disabled={!supplierId || items.length === 0 || createMutation.isPending}
                  className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60"
                >
                  {createMutation.isPending ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
