import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDateOnly, getInitials } from '../../lib/utils';
import { useDebounce } from '../../hooks/useDebounce';
import {
  Plus, Search, Edit2, Trash2, UserCog, Phone, Mail,
  Briefcase, X, Calendar, DollarSign
} from 'lucide-react';
import toast from 'react-hot-toast';
import PermissionGuard from '../../components/PermissionGuard';
import { useForm } from 'react-hook-form';
import ExportButton from '../../components/ExportButton';

interface Employee {
  id: string; employeeNo: string; firstName: string; lastName: string;
  email: string; phone: string; position: string; department: string;
  baseSalary: number; hireDate: string; isActive: boolean;
  user: { role: string } | null;
}

type FormData = {
  firstName: string; lastName: string; email: string; phone: string;
  position: string; department: string; baseSalary: string; hireDate: string;
};

const DEPT_COLORS: Record<string, string> = {
  Management: 'bg-purple-100 text-purple-700',
  Sales: 'bg-blue-100 text-blue-700',
  Inventory: 'bg-amber-100 text-amber-700',
  Finance: 'bg-green-100 text-green-700',
  HR: 'bg-pink-100 text-pink-700',
};

const deptColor = (dept: string) => DEPT_COLORS[dept] || 'bg-gray-100 text-gray-700';

export default function Employees() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<null | 'create' | Employee>(null);
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['employees', page, debouncedSearch],
    queryFn: () => api.get('/employees', { params: { page, limit: 20, search: debouncedSearch } }),
  });

  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm<FormData>();

  const openCreate = () => { reset({ hireDate: new Date().toISOString().split('T')[0] }); setModal('create'); };
  const openEdit = (e: Employee) => {
    reset({ ...e, baseSalary: String(e.baseSalary), hireDate: e.hireDate?.split('T')[0] });
    setModal(e);
  };
  const closeModal = () => setModal(null);

  const saveMutation = useMutation({
    mutationFn: (d: FormData) => {
      const salary = d.baseSalary === '' ? undefined : parseFloat(d.baseSalary);
      const payload = { ...d, baseSalary: (salary !== undefined && !isNaN(salary)) ? salary : undefined };
      return modal === 'create'
        ? api.post('/employees', payload)
        : api.put(`/employees/${(modal as Employee).id}`, payload);
    },
    onSuccess: () => {
      toast.success(modal === 'create' ? 'Employee added' : 'Employee updated');
      qc.invalidateQueries({ queryKey: ['employees'] });
      closeModal();
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => { toast.success('Employee removed'); qc.invalidateQueries({ queryKey: ['employees'] }); },
    onError: (err) => toast.error(apiError(err)),
  });

  const employees: Employee[] = data?.data?.data || [];
  const meta = data?.data?.meta;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
          <p className="text-gray-500 text-sm mt-1">{meta?.total || 0} team members</p>
        </div>
        <div className="flex gap-2">
          <PermissionGuard permission="employees.export">
            <ExportButton endpoint="/employees/export" filename="employees" />
          </PermissionGuard>
          <PermissionGuard permission="employees.create">
            <button onClick={openCreate}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700">
              <Plus className="h-4 w-4" /> Add Employee
            </button>
          </PermissionGuard>
        </div>
      </div>

      <div className="bg-white rounded-xl border p-4 mb-6">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Name, position, email..."
            className="pl-9 pr-4 py-2 border rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
      </div>

      {/* Cards layout for employees */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border p-5 h-48 animate-pulse bg-gray-100" />
          ))}
        </div>
      ) : employees.length === 0 ? (
        <div className="bg-white rounded-xl border py-16 text-center text-gray-400">
          <UserCog className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No employees found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {employees.map((emp) => (
            <div key={emp.id} className="bg-white rounded-xl border p-5 flex flex-col gap-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-full bg-indigo-100 flex items-center justify-center text-sm font-bold text-indigo-700 flex-shrink-0">
                    {getInitials(emp.firstName, emp.lastName)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{emp.firstName} {emp.lastName}</p>
                    <p className="text-xs text-gray-400">{emp.employeeNo}</p>
                  </div>
                </div>
                <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${emp.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                  {emp.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-gray-500">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-3.5 w-3.5 text-gray-400" />
                  <span className="font-medium text-gray-700">{emp.position || '—'}</span>
                </div>
                {emp.department && (
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${deptColor(emp.department)}`}>
                      {emp.department}
                    </span>
                  </div>
                )}
                {emp.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-gray-400" />
                    <span className="truncate">{emp.email}</span>
                  </div>
                )}
                {emp.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-gray-400" />
                    <span>{emp.phone}</span>
                  </div>
                )}
                {emp.hireDate && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-gray-400" />
                    <span>Since {formatDateOnly(emp.hireDate)}</span>
                  </div>
                )}
                {emp.baseSalary > 0 && (
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-3.5 w-3.5 text-gray-400" />
                    <span>{formatCurrency(Number(emp.baseSalary))} / mo</span>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-1 border-t mt-auto">
                <PermissionGuard permission="employees.edit">
                  <button onClick={() => openEdit(emp)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 border rounded-lg text-xs hover:bg-gray-50 text-gray-600">
                    <Edit2 className="h-3.5 w-3.5" /> Edit
                  </button>
                </PermissionGuard>
                <PermissionGuard permission="employees.delete">
                  <button
                    onClick={() => { if (confirm(`Remove ${emp.firstName} ${emp.lastName}? This cannot be undone.`)) deleteMutation.mutate(emp.id); }}
                    disabled={deleteMutation.isPending}
                    aria-label={`Delete employee ${emp.firstName} ${emp.lastName}`}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 border border-red-100 rounded-lg text-xs hover:bg-red-50 text-red-500 disabled:opacity-50">
                    <Trash2 className="h-3.5 w-3.5" /> {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
                  </button>
                </PermissionGuard>
              </div>
            </div>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 px-1">
          <p className="text-sm text-gray-500">Page {page} of {meta.totalPages}</p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1 border rounded text-sm disabled:opacity-40">Prev</button>
            <button onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))} disabled={page === meta.totalPages}
              className="px-3 py-1 border rounded text-sm disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modal !== null && (
        <div className="modal-backdrop" onClick={closeModal}>
          <div className="modal-card bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold">{modal === 'create' ? 'Add Employee' : 'Edit Employee'}</h2>
              <button onClick={closeModal} className="p-1.5 rounded-lg hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">First Name *</label>
                  <input {...register('firstName', { required: true })}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Last Name *</label>
                  <input {...register('lastName', { required: true })}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Position</label>
                  <input {...register('position')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Department</label>
                  <select {...register('department')}
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    <option value="">— Select —</option>
                    <option>Management</option>
                    <option>Sales</option>
                    <option>Inventory</option>
                    <option>Finance</option>
                    <option>HR</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Base Salary / Mo</label>
                  <input {...register('baseSalary')} type="number" step="0.01"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Hire Date</label>
                  <input {...register('hireDate')} type="date"
                    className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeModal}
                  className="flex-1 py-2.5 border rounded-xl text-sm">Cancel</button>
                <button type="submit" disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60">
                  {modal === 'create' ? 'Add Employee' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
