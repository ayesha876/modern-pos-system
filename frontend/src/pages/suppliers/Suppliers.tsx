import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { useDebounce } from '../../hooks/useDebounce';
import { Plus, Search, Edit2, Trash2, Truck, Phone, Mail, Globe, X } from 'lucide-react';
import toast from 'react-hot-toast';
import PermissionGuard from '../../components/PermissionGuard';
import { useForm } from 'react-hook-form';
import ExportButton from '../../components/ExportButton';

interface Supplier {
  id: string; code: string; name: string; contactPerson: string;
  email: string; phone: string; website: string; address: string;
  city: string; country: string; isActive: boolean;
  totalOrders: number; totalSpent: number; createdAt: string;
}

type FormData = {
  name: string; contactPerson: string; email: string; phone: string;
  website: string; address: string; city: string; country: string;
  paymentTerms: string; notes: string;
};

const emptyForm: Partial<FormData> = {
  name: '', contactPerson: '', email: '', phone: '',
  website: '', address: '', city: '', country: '', paymentTerms: 'NET_30',
};

export default function Suppliers() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<null | 'create' | Supplier>(null);
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers', page, debouncedSearch],
    queryFn: () => api.get('/suppliers', { params: { page, limit: 20, search: debouncedSearch } }),
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<FormData>();

  const openCreate = () => { reset(emptyForm); setModal('create'); };
  const openEdit = (s: Supplier) => { reset(s); setModal(s); };
  const closeModal = () => setModal(null);

  const saveMutation = useMutation({
    mutationFn: (d: FormData) =>
      modal === 'create'
        ? api.post('/suppliers', d)
        : api.put(`/suppliers/${(modal as Supplier).id}`, d),
    onSuccess: () => {
      toast.success(modal === 'create' ? 'Supplier created' : 'Supplier updated');
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      closeModal();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/suppliers/${id}`),
    onSuccess: () => { toast.success('Supplier deleted'); qc.invalidateQueries({ queryKey: ['suppliers'] }); },
    onError: (err) => toast.error(apiError(err)),
  });

  const suppliers: Supplier[] = data?.data?.data || [];
  const meta = data?.data?.meta;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Suppliers</h1>
          <p className="text-gray-500 text-sm mt-1">{meta?.total || 0} suppliers</p>
        </div>
        <div className="flex gap-2">
          <PermissionGuard permission="suppliers.export">
            <ExportButton endpoint="/suppliers/export" filename="suppliers" />
          </PermissionGuard>
          <PermissionGuard permission="suppliers.create">
            <button onClick={openCreate}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700">
              <Plus className="h-4 w-4" /> Add Supplier
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className="bg-white rounded-xl border p-4 mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name, contact, email..."
            className="pl-9 pr-4 py-2 border rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Supplier</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Contact</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Orders</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Total Spent</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 w-24"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              ))
              : suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                        <Truck className="h-4 w-4 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{s.name}</p>
                        <p className="text-xs text-gray-400">{s.code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell">
                    <p className="text-sm text-gray-700">{s.contactPerson || '—'}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      {s.phone && <span className="flex items-center gap-1 text-xs text-gray-400"><Phone className="h-3 w-3" />{s.phone}</span>}
                      {s.email && <span className="flex items-center gap-1 text-xs text-gray-400"><Mail className="h-3 w-3" />{s.email}</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right hidden lg:table-cell">
                    <span className="text-sm font-medium">{s.totalOrders ?? 0}</span>
                  </td>
                  <td className="px-4 py-3 text-right hidden lg:table-cell">
                    <span className="text-sm font-semibold">{formatCurrency(Number(s.totalSpent ?? 0))}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${s.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      {s.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <PermissionGuard permission="suppliers.edit">
                        <button onClick={() => openEdit(s)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
                          <Edit2 className="h-4 w-4" />
                        </button>
                      </PermissionGuard>
                      <PermissionGuard permission="suppliers.delete">
                        <button
                          onClick={() => { if (confirm(`Delete supplier "${s.name}"? This cannot be undone.`)) deleteMutation.mutate(s.id); }}
                          disabled={deleteMutation.isPending}
                          aria-label={`Delete supplier ${s.name}`}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 disabled:opacity-50">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </PermissionGuard>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>

        {suppliers.length === 0 && !isLoading && (
          <div className="py-16 text-center text-gray-400">
            <Truck className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No suppliers found</p>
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

      {/* Add / Edit Modal */}
      {modal !== null && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold">{modal === 'create' ? 'Add Supplier' : 'Edit Supplier'}</h2>
              <button onClick={closeModal} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Company Name *</label>
                <input {...register('name', { required: true })}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Contact Person</label>
                <input {...register('contactPerson')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Email</label>
                  <input {...register('email')} type="email"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Phone</label>
                  <input {...register('phone')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Website</label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input {...register('website')} placeholder="https://"
                    className="w-full pl-9 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Address</label>
                <input {...register('address')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">City</label>
                  <input {...register('city')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Country</label>
                  <input {...register('country')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Payment Terms</label>
                <select {...register('paymentTerms')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option value="IMMEDIATE">Immediate</option>
                  <option value="NET_15">Net 15</option>
                  <option value="NET_30">Net 30</option>
                  <option value="NET_60">Net 60</option>
                  <option value="NET_90">Net 90</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea {...register('notes')} rows={2}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeModal}
                  className="flex-1 py-2.5 border rounded-xl text-sm">Cancel</button>
                <button type="submit" disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60">
                  {modal === 'create' ? 'Add Supplier' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
