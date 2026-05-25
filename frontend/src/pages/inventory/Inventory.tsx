import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { useDebounce } from '../../hooks/useDebounce';
import { Package, Plus, ArrowUpDown, AlertTriangle, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import PermissionGuard from '../../components/PermissionGuard';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

const adjustSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  type: z.enum(['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT', 'DAMAGE', 'EXPIRED']),
  quantity: z.number({ coerce: true }).int().positive(),
  notes: z.string().optional(),
});

type AdjustForm = z.infer<typeof adjustSchema>;

export default function Inventory() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showAdjust, setShowAdjust] = useState(false);
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['inventory', page, debouncedSearch],
    queryFn: () => api.get('/inventory', { params: { page, limit: 20, search: debouncedSearch } }),
  });

  const { data: warehouseData } = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => api.get('/inventory/warehouses'),
  });

  const { data: productData } = useQuery({
    queryKey: ['products-simple'],
    queryFn: () => api.get('/products', { params: { limit: 200 } }),
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<AdjustForm>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { type: 'STOCK_IN' },
  });

  const adjustMutation = useMutation({
    mutationFn: (data: AdjustForm) => api.post('/inventory/adjust', data),
    onSuccess: () => {
      toast.success('Stock adjusted');
      qc.invalidateQueries({ queryKey: ['inventory'] });
      setShowAdjust(false);
      reset();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const items = data?.data?.data || [];
  const meta = data?.data?.meta;
  const warehouses = warehouseData?.data?.data || [];
  const products = productData?.data?.data || [];

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Inventory</h1>
          <p className="text-gray-500 text-sm mt-1">Stock levels across all warehouses</p>
        </div>
        <PermissionGuard permission="inventory.adjust_stock">
          <button
            onClick={() => setShowAdjust(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700"
          >
            <ArrowUpDown className="h-4 w-4" /> Adjust Stock
          </button>
        </PermissionGuard>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl border p-4 mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search product..."
            className="pl-9 pr-4 py-2 border rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Product</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Warehouse</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Qty</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Value</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading
              ? Array.from({ length: 10 }).map((_, i) => (
                <tr key={i}><td colSpan={5} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              ))
              : items.map((item: { id: string; quantity: number; product: { name: string; sku: string; minStock: number; costPrice: number }; warehouse: { name: string } }) => {
                const isLow = item.quantity <= item.product.minStock;
                return (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center">
                          <Package className="h-5 w-5 text-gray-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">{item.product.name}</p>
                          <p className="text-xs text-gray-400">{item.product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-sm text-gray-600">{item.warehouse.name}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={`text-sm font-bold ${isLow ? 'text-red-600' : 'text-gray-900'}`}>
                        {item.quantity}
                      </span>
                      <p className="text-xs text-gray-400">Min: {item.product.minStock}</p>
                    </td>
                    <td className="px-4 py-3 text-right hidden lg:table-cell">
                      <span className="text-sm">{formatCurrency(item.quantity * Number(item.product.costPrice))}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs">
                          <AlertTriangle className="h-3 w-3" /> Low
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">OK</span>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>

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

      {/* Adjust Stock Modal */}
      {showAdjust && (
        <div className="modal-backdrop" onClick={() => { setShowAdjust(false); reset(); }}>
          <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-gray-900">Adjust Stock</h2>
              <button type="button" onClick={() => { setShowAdjust(false); reset(); }} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmit((d) => adjustMutation.mutate(d))} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Product <span className="text-red-500">*</span></label>
                <select {...register('productId')} className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${errors.productId ? 'border-red-400' : ''}`}>
                  <option value="">Select product</option>
                  {products.map((p: { id: string; name: string; sku: string }) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                  ))}
                </select>
                {errors.productId && <p className="mt-1 text-xs text-red-500">Product is required</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Warehouse <span className="text-red-500">*</span></label>
                <select {...register('warehouseId')} className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${errors.warehouseId ? 'border-red-400' : ''}`}>
                  <option value="">Select warehouse</option>
                  {warehouses.map((w: { id: string; name: string }) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                {errors.warehouseId && <p className="mt-1 text-xs text-red-500">Warehouse is required</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Adjustment Type</label>
                <select {...register('type')} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="STOCK_IN">Stock In</option>
                  <option value="STOCK_OUT">Stock Out</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                  <option value="DAMAGE">Damage</option>
                  <option value="EXPIRED">Expired</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Quantity <span className="text-red-500">*</span></label>
                <input {...register('quantity')} type="number" min="1" placeholder="0"
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${errors.quantity ? 'border-red-400' : ''}`} />
                {errors.quantity && <p className="mt-1 text-xs text-red-500">{errors.quantity.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea {...register('notes')} rows={2} placeholder="Optional reason..."
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setShowAdjust(false); reset(); }}
                  className="flex-1 py-2.5 border rounded-xl text-sm hover:bg-gray-50 transition-colors">Cancel</button>
                <button type="submit" disabled={isSubmitting || adjustMutation.isPending}
                  className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors">
                  {adjustMutation.isPending ? 'Applying…' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
