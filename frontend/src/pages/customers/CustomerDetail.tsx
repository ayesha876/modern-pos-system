import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDate, formatDateOnly } from '../../lib/utils';
import {
  ArrowLeft, Phone, Mail, MapPin, Star, ShoppingBag,
  TrendingUp, Award, Edit2, Trash2, Calendar, Hash, X, Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import PermissionGuard from '../../components/PermissionGuard';
import { useForm } from 'react-hook-form';

const TIER_COLORS: Record<string, string> = {
  BRONZE: 'bg-amber-100 text-amber-800 border-amber-200',
  SILVER: 'bg-gray-100 text-gray-700 border-gray-200',
  GOLD: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  PLATINUM: 'bg-purple-100 text-purple-800 border-purple-200',
};

const TIER_ICONS: Record<string, string> = {
  BRONZE: '🥉', SILVER: '🥈', GOLD: '🥇', PLATINUM: '💎',
};

interface Customer {
  id: string; code: string; firstName: string; lastName: string;
  email: string; phone: string; address: string; city: string;
  dateOfBirth: string; loyaltyTier: string; loyaltyPoints: number;
  totalPurchases: number; totalOrders: number; isActive: boolean;
  createdAt: string; notes: string;
}

interface Sale {
  id: string; receiptNo: string; totalAmount: number; status: string;
  paymentStatus: string; createdAt: string;
  _count: { items: number };
  cashier: { firstName: string; lastName: string };
}

interface LoyaltyHistory {
  id: string; points: number; type: string; description: string; createdAt: string;
}

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editMode, setEditMode] = useState(false);
  const [activeTab, setActiveTab] = useState<'purchases' | 'loyalty'>('purchases');

  const { data, isLoading } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => api.get(`/customers/${id}`),
    enabled: !!id,
  });

  const { data: salesData } = useQuery({
    queryKey: ['customer-sales', id],
    queryFn: () => api.get(`/customers/${id}/sales`, { params: { limit: 20 } }),
    enabled: !!id,
  });

  const { data: loyaltyData } = useQuery({
    queryKey: ['customer-loyalty', id],
    queryFn: () => api.get(`/customers/${id}/loyalty-history`),
    enabled: !!id,
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => api.put(`/customers/${id}`, data),
    onSuccess: () => {
      toast.success('Customer updated');
      qc.invalidateQueries({ queryKey: ['customer', id] });
      setEditMode(false);
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/customers/${id}`),
    onSuccess: () => {
      toast.success('Customer deleted');
      navigate('/customers');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const customer: Customer | undefined = data?.data?.data;
  const sales: Sale[] = salesData?.data?.data || [];
  const loyaltyHistory: LoyaltyHistory[] = loyaltyData?.data?.data || [];

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-white rounded-xl border p-6 h-32 animate-pulse bg-gray-100" />
        ))}
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-500">Customer not found.</p>
        <button onClick={() => navigate('/customers')} className="mt-4 text-indigo-600 hover:underline text-sm">
          Back to Customers
        </button>
      </div>
    );
  }

  const avgOrder = customer.totalOrders > 0
    ? customer.totalPurchases / customer.totalOrders
    : 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate('/customers')}
          className="p-2 rounded-lg hover:bg-gray-100 text-gray-500">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">
            {customer.firstName} {customer.lastName}
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Customer #{customer.code}</p>
        </div>
        <div className="flex gap-2">
          <PermissionGuard permission="customers.edit">
            <button onClick={() => {
              setEditMode(true);
              reset({
                firstName: customer.firstName ?? '',
                lastName: customer.lastName ?? '',
                phone: customer.phone ?? '',
                email: customer.email ?? '',
                address: customer.address ?? '',
                city: customer.city ?? '',
                notes: customer.notes ?? '',
              });
            }}
              className="flex items-center gap-2 px-4 py-2 border rounded-xl text-sm hover:bg-gray-50">
              <Edit2 className="h-4 w-4" /> Edit
            </button>
          </PermissionGuard>
          <PermissionGuard permission="customers.delete">
            <button
              onClick={() => { if (window.confirm(`Delete ${customer.firstName} ${customer.lastName}? This cannot be undone.`)) deleteMutation.mutate(); }}
              disabled={deleteMutation.isPending}
              aria-label={`Delete customer ${customer.firstName} ${customer.lastName}`}
              className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-xl text-sm hover:bg-red-50 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" /> {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left — Profile Card */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border p-6">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="h-20 w-20 rounded-full bg-indigo-100 flex items-center justify-center text-2xl font-bold text-indigo-700 mb-3">
                {customer.firstName[0]}{customer.lastName[0]}
              </div>
              <h2 className="text-lg font-semibold">{customer.firstName} {customer.lastName}</h2>
              <span className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1 text-sm font-medium rounded-full border ${TIER_COLORS[customer.loyaltyTier]}`}>
                <span>{TIER_ICONS[customer.loyaltyTier]}</span>
                {customer.loyaltyTier}
              </span>
            </div>

            <div className="space-y-3 text-sm">
              {customer.phone && (
                <div className="flex items-center gap-3 text-gray-600">
                  <Phone className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>{customer.phone}</span>
                </div>
              )}
              {customer.email && (
                <div className="flex items-center gap-3 text-gray-600">
                  <Mail className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span className="truncate">{customer.email}</span>
                </div>
              )}
              {customer.address && (
                <div className="flex items-center gap-3 text-gray-600">
                  <MapPin className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>{customer.address}{customer.city ? `, ${customer.city}` : ''}</span>
                </div>
              )}
              {customer.dateOfBirth && (
                <div className="flex items-center gap-3 text-gray-600">
                  <Calendar className="h-4 w-4 text-gray-400 flex-shrink-0" />
                  <span>{formatDateOnly(customer.dateOfBirth)}</span>
                </div>
              )}
              <div className="flex items-center gap-3 text-gray-600">
                <Hash className="h-4 w-4 text-gray-400 flex-shrink-0" />
                <span>Joined {formatDateOnly(customer.createdAt)}</span>
              </div>
            </div>

            {customer.notes && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-xs text-gray-400 mb-1">Notes</p>
                <p className="text-sm text-gray-600">{customer.notes}</p>
              </div>
            )}

            <div className="mt-4 pt-4 border-t flex items-center justify-between">
              <span className="text-sm text-gray-500">Status</span>
              <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${customer.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                {customer.isActive ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                {customer.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>

          {/* Loyalty Points */}
          <div className="bg-white rounded-xl border p-6">
            <div className="flex items-center gap-2 mb-4">
              <Award className="h-5 w-5 text-yellow-500" />
              <h3 className="font-semibold">Loyalty Points</h3>
            </div>
            <div className="text-3xl font-bold text-indigo-600 mb-1">
              {customer.loyaltyPoints.toLocaleString()}
            </div>
            <p className="text-sm text-gray-500">Available points</p>
          </div>
        </div>

        {/* Right — Stats + Tabs */}
        <div className="lg:col-span-2 space-y-4">
          {/* Stat Cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border p-4 text-center">
              <ShoppingBag className="h-5 w-5 text-indigo-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{customer.totalOrders}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Orders</p>
            </div>
            <div className="bg-white rounded-xl border p-4 text-center">
              <TrendingUp className="h-5 w-5 text-emerald-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{formatCurrency(Number(customer.totalPurchases))}</p>
              <p className="text-xs text-gray-500 mt-0.5">Total Spent</p>
            </div>
            <div className="bg-white rounded-xl border p-4 text-center">
              <Star className="h-5 w-5 text-yellow-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-gray-900">{formatCurrency(avgOrder)}</p>
              <p className="text-xs text-gray-500 mt-0.5">Avg. Order</p>
            </div>
          </div>

          {/* Tabs */}
          <div className="bg-white rounded-xl border overflow-hidden">
            <div className="flex border-b">
              {(['purchases', 'loyalty'] as const).map((tab) => (
                <button key={tab} onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-3 text-sm font-medium capitalize transition-colors
                    ${activeTab === tab ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}>
                  {tab === 'purchases' ? 'Purchase History' : 'Loyalty History'}
                </button>
              ))}
            </div>

            {activeTab === 'purchases' && (
              <div>
                {sales.length === 0 ? (
                  <div className="py-12 text-center text-gray-400">
                    <ShoppingBag className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No purchases yet</p>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Receipt</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Date</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Items</th>
                        <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Amount</th>
                        <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {sales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <p className="text-sm font-medium text-indigo-600">{sale.receiptNo}</p>
                            <p className="text-xs text-gray-400">{sale.cashier.firstName} {sale.cashier.lastName}</p>
                          </td>
                          <td className="px-4 py-3 hidden md:table-cell text-sm text-gray-600">
                            {formatDate(sale.createdAt)}
                          </td>
                          <td className="px-4 py-3 hidden md:table-cell text-sm text-gray-600">
                            {sale._count.items} item{sale._count.items !== 1 ? 's' : ''}
                          </td>
                          <td className="px-4 py-3 text-right text-sm font-semibold">
                            {formatCurrency(Number(sale.totalAmount))}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full
                              ${sale.paymentStatus === 'PAID' ? 'bg-green-100 text-green-700' :
                                sale.paymentStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-red-100 text-red-700'}`}>
                              {sale.paymentStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === 'loyalty' && (
              <div>
                {loyaltyHistory.length === 0 ? (
                  <div className="py-12 text-center text-gray-400">
                    <Star className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No loyalty history yet</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {loyaltyHistory.map((h) => (
                      <div key={h.id} className="flex items-center justify-between px-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-gray-800">{h.description}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{formatDate(h.createdAt)}</p>
                        </div>
                        <span className={`text-sm font-bold ${h.points > 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {h.points > 0 ? '+' : ''}{h.points} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
          onClick={() => setEditMode(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Edit Customer</h2>
              <button onClick={() => setEditMode(false)} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit((d) => updateMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">First Name *</label>
                  <input {...register('firstName')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Last Name *</label>
                  <input {...register('lastName')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Phone</label>
                <input {...register('phone')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input {...register('email')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Address</label>
                <input {...register('address')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">City</label>
                <input {...register('city')}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea {...register('notes')} rows={2}
                  className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setEditMode(false)}
                  className="flex-1 py-2.5 border rounded-xl text-sm">Cancel</button>
                <button type="submit" disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
