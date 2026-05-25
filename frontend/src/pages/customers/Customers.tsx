import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { useDebounce } from '../../hooks/useDebounce';
import { Users, Plus, Search, Star, Phone, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import PermissionGuard from '../../components/PermissionGuard';
import { useForm } from 'react-hook-form';
import ExportButton from '../../components/ExportButton';
import ImportButton from '../../components/ImportButton';
import type { ImportRow } from '../../utils/importUtils';

const TIER_COLORS: Record<string, string> = {
  BRONZE: 'bg-amber-100 text-amber-800',
  SILVER: 'bg-gray-100 text-gray-700',
  GOLD: 'bg-yellow-100 text-yellow-800',
  PLATINUM: 'bg-purple-100 text-purple-800',
};

export default function Customers() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['customers', page, debouncedSearch],
    queryFn: () => api.get('/customers', { params: { page, limit: 20, search: debouncedSearch } }),
  });

  const { register, handleSubmit, reset, formState: { isSubmitting, errors: formErrors } } = useForm<{
    firstName: string; lastName: string; phone?: string; email?: string;
  }>();

  const createMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.post('/customers', data),
    onSuccess: () => {
      toast.success('Customer created');
      qc.invalidateQueries({ queryKey: ['customers'] });
      setShowCreate(false);
      reset();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const handleImport = async (rows: ImportRow[]) => {
    const res = await api.post('/customers/bulk-import', rows);
    const { imported, failed } = res.data?.data ?? {};
    toast.success(`Imported ${imported} customers${failed ? `, ${failed} failed` : ''}`);
    qc.invalidateQueries({ queryKey: ['customers'] });
  };

  const customers = data?.data?.data || [];
  const meta = data?.data?.meta;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Customers</h1>
          <p className="text-gray-500 text-sm mt-1">{meta?.total || 0} registered customers</p>
        </div>
        <div className="flex gap-2">
          <PermissionGuard permission="customers.export">
            <ExportButton endpoint="/customers/export" filename="customers" />
          </PermissionGuard>
          <PermissionGuard permission="customers.import">
            <ImportButton
              onImport={handleImport}
              requiredFields={['First Name']}
              entityName="customers"
            />
          </PermissionGuard>
          <PermissionGuard permission="customers.create">
            <button onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700">
              <Plus className="h-4 w-4" /> Add Customer
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className="bg-white rounded-xl border p-4 mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Name, phone, email..."
            className="pl-9 pr-4 py-2 border rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Customer</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Contact</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Purchases</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Points</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Tier</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}><td colSpan={5} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              ))
              : customers.map((c: { id: string; code: string; firstName: string; lastName: string; email: string; phone: string; totalPurchases: number; totalOrders: number; loyaltyPoints: number; loyaltyTier: string }) => (
                <tr key={c.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/customers/${c.id}`)}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-indigo-100 flex items-center justify-center text-sm font-bold text-indigo-700">
                        {c.firstName[0]}{c.lastName[0]}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{c.firstName} {c.lastName}</p>
                        <p className="text-xs text-gray-400">{c.code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <div className="space-y-0.5">
                      {c.phone && <div className="flex items-center gap-1 text-xs text-gray-500"><Phone className="h-3 w-3" />{c.phone}</div>}
                      {c.email && <div className="flex items-center gap-1 text-xs text-gray-500"><Mail className="h-3 w-3" />{c.email}</div>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <p className="text-sm font-semibold">{formatCurrency(Number(c.totalPurchases))}</p>
                    <p className="text-xs text-gray-400">{c.totalOrders} orders</p>
                  </td>
                  <td className="px-4 py-3 text-right hidden lg:table-cell">
                    <div className="flex items-center justify-end gap-1">
                      <Star className="h-3 w-3 text-yellow-500" />
                      <span className="text-sm font-medium">{c.loyaltyPoints}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${TIER_COLORS[c.loyaltyTier]}`}>
                      {c.loyaltyTier}
                    </span>
                  </td>
                </tr>
              ))}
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

      {/* Create Modal */}
      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-bold mb-4">Add Customer</h2>
            <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cust-firstName" className="block text-sm font-medium mb-1">First Name <span className="text-red-500">*</span></label>
                  <input id="cust-firstName" {...register('firstName', { required: 'First name is required' })}
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${formErrors.firstName ? 'border-red-400 bg-red-50' : ''}`} />
                  {formErrors.firstName && <p className="mt-1 text-xs text-red-500">{formErrors.firstName.message}</p>}
                </div>
                <div>
                  <label htmlFor="cust-lastName" className="block text-sm font-medium mb-1">Last Name <span className="text-red-500">*</span></label>
                  <input id="cust-lastName" {...register('lastName', { required: 'Last name is required' })}
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${formErrors.lastName ? 'border-red-400 bg-red-50' : ''}`} />
                  {formErrors.lastName && <p className="mt-1 text-xs text-red-500">{formErrors.lastName.message}</p>}
                </div>
              </div>
              <div>
                <label htmlFor="cust-phone" className="block text-sm font-medium mb-1">Phone</label>
                <input id="cust-phone" {...register('phone')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label htmlFor="cust-email" className="block text-sm font-medium mb-1">Email</label>
                <input id="cust-email" {...register('email', {
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email' },
                })} type="email"
                  className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${formErrors.email ? 'border-red-400 bg-red-50' : ''}`} />
                {formErrors.email && <p className="mt-1 text-xs text-red-500">{formErrors.email.message}</p>}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 border rounded-xl text-sm">Cancel</button>
                <button type="submit" disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
