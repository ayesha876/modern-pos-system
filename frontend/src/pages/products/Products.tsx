import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api, apiError } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import { useDebounce } from '../../hooks/useDebounce';
import { Plus, Search, Edit, Trash2, Package, Barcode, Archive, ArchiveRestore } from 'lucide-react';
import toast from 'react-hot-toast';
import PermissionGuard from '../../components/PermissionGuard';
import ExportButton from '../../components/ExportButton';
import ImportButton from '../../components/ImportButton';
import type { ImportRow } from '../../utils/importUtils';

interface Product {
  id: string; name: string; sku: string; barcode: string;
  sellingPrice: number; costPrice: number; status: string;
  category: { name: string } | null; brand: { name: string } | null;
  inventory: { quantity: number }[];
  createdAt: string;
}

export default function Products() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['products', page, debouncedSearch, categoryId, status, showArchived],
    queryFn: () => api.get('/products', {
      params: {
        page, limit: 20,
        search: debouncedSearch,
        categoryId,
        status,
        showArchived: showArchived ? 'true' : undefined,
      },
    }),
  });

  const { data: catData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/products/categories/all'),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id }: { id: string; name: string }) => api.delete(`/products/${id}`),
    onSuccess: (_, { name }) => {
      toast.success(`${name} has been permanently deleted.`);
      qc.invalidateQueries({ queryKey: ['products'] });
      closeDeleteModal();
    },
    onError: (err) => setDeleteError(apiError(err)),
  });

  const archiveMutation = useMutation({
    mutationFn: ({ id }: { id: string; name: string }) => api.patch(`/products/${id}/archive`),
    onSuccess: (_, { name }) => {
      toast.success(`${name} has been archived.`);
      qc.invalidateQueries({ queryKey: ['products'] });
      setDeleteTarget(null);
      setDeleteError('');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const unarchiveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/products/${id}/unarchive`),
    onSuccess: () => {
      toast.success('Product restored to active.');
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const products: Product[] = data?.data?.data || [];
  const meta = data?.data?.meta;
  const categories = catData?.data?.data || [];

  const handleImport = async (rows: ImportRow[]) => {
    const res = await api.post('/products/bulk-import', rows);
    const { imported, failed } = res.data?.data ?? {};
    toast.success(`Imported ${imported} products${failed ? `, ${failed} failed` : ''}`);
    qc.invalidateQueries({ queryKey: ['products'] });
  };

  const openDeleteModal = (product: Product) => {
    setDeleteTarget(product);
    setDeleteError('');
  };

  const closeDeleteModal = () => {
    setDeleteTarget(null);
    setDeleteError('');
  };

  const statusBadgeClass = (s: string) => {
    if (s === 'ACTIVE') return 'bg-green-100 text-green-800';
    if (s === 'ARCHIVED') return 'bg-amber-100 text-amber-800';
    if (s === 'INACTIVE') return 'bg-gray-100 text-gray-700';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-500 text-sm mt-1">{meta?.total || 0} products in catalog</p>
        </div>
        <div className="flex gap-2">
          <PermissionGuard permission="reports.export">
            <ExportButton endpoint="/products/export" filename="products" />
          </PermissionGuard>
          <PermissionGuard permission="products.import">
            <ImportButton
              onImport={handleImport}
              requiredFields={['Name']}
              entityName="products"
            />
          </PermissionGuard>
          <PermissionGuard permission="products.create">
            <button
              onClick={() => navigate('/products/new')}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> Add Product
            </button>
          </PermissionGuard>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border p-4 mb-6 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name, SKU, barcode..."
            className="w-full pl-9 pr-4 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
          className="border rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c: { id: string; name: string }) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="border rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button
          onClick={() => { setShowArchived(v => !v); setPage(1); }}
          className={`flex items-center gap-2 px-3 py-2 border rounded-lg text-sm transition-colors ${
            showArchived ? 'bg-amber-50 border-amber-300 text-amber-700' : 'hover:bg-gray-50 text-gray-600'
          }`}
        >
          <Archive className="h-4 w-4" />
          {showArchived ? 'Hiding Archived' : 'Show Archived'}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Product</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">SKU / Barcode</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Category</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Price</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Stock</th>
              <th className="text-center px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading
              ? Array.from({ length: 10 }).map((_, i) => (
                <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              ))
              : products.map((product) => {
                const stock = product.inventory?.reduce((s, i) => s + i.quantity, 0) || 0;
                const isArchived = product.status === 'ARCHIVED';
                return (
                  <tr key={product.id} className={`hover:bg-gray-50 ${isArchived ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                          <Package className="h-5 w-5 text-gray-400" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{product.name}</p>
                          <p className="text-xs text-gray-400">{product.brand?.name || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <p className="text-sm text-gray-700">{product.sku}</p>
                      {product.barcode && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <Barcode className="h-3 w-3 text-gray-400" />
                          <p className="text-xs text-gray-400">{product.barcode}</p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-sm text-gray-600">{product.category?.name || '-'}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p className="text-sm font-semibold">{formatCurrency(Number(product.sellingPrice))}</p>
                      <p className="text-xs text-gray-400">Cost: {formatCurrency(Number(product.costPrice))}</p>
                    </td>
                    <td className="px-4 py-3 text-right hidden md:table-cell">
                      <span className={`text-sm font-semibold ${stock === 0 ? 'text-red-600' : stock <= 10 ? 'text-amber-600' : 'text-green-600'}`}>
                        {stock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${statusBadgeClass(product.status)}`}>
                        {product.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <PermissionGuard permission="products.edit">
                          <button
                            onClick={() => navigate(`/products/${product.id}/edit`)}
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
                            title="Edit"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                        </PermissionGuard>
                        <PermissionGuard permission="products.delete">
                          {isArchived ? (
                            <button
                              onClick={() => unarchiveMutation.mutate(product.id)}
                              disabled={unarchiveMutation.isPending}
                              className="p-1.5 rounded-lg hover:bg-green-50 text-gray-400 hover:text-green-600 disabled:opacity-50"
                              title="Restore"
                            >
                              <ArchiveRestore className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => archiveMutation.mutate({ id: product.id, name: product.name })}
                              disabled={archiveMutation.isPending}
                              className="p-1.5 rounded-lg hover:bg-amber-50 text-gray-400 hover:text-amber-600 disabled:opacity-50"
                              title="Archive"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => openDeleteModal(product)}
                            disabled={deleteMutation.isPending}
                            aria-label={`Delete ${product.name}`}
                            className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 disabled:opacity-50"
                            title="Delete permanently"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </PermissionGuard>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
            <p className="text-sm text-gray-500">
              Showing {((page - 1) * 20) + 1}–{Math.min(page * 20, meta.total)} of {meta.total}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1 border rounded text-sm disabled:opacity-40">Prev</button>
              <button onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))} disabled={page === meta.totalPages}
                className="px-3 py-1 border rounded text-sm disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Modal — step 1: initial confirm, step 2: choice when sales history exists */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-xl overflow-hidden">

            {/* Header */}
            <div className="flex items-center gap-3 px-6 pt-5 pb-4 border-b">
              <div className="h-10 w-10 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0">
                <Trash2 className="h-5 w-5 text-red-500" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-gray-900">Delete Product?</h2>
                <p className="text-xs text-gray-400 truncate max-w-[260px]">{deleteTarget.name}</p>
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-4">
              <p className="text-sm text-gray-600 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong className="text-gray-800">{deleteTarget.name}</strong>?
                This will remove all stock and inventory records. Sale history is preserved with a product snapshot. This action cannot be undone.
              </p>

              {deleteError && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {deleteError}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 py-3 bg-gray-50 border-t">
              <button
                onClick={closeDeleteModal}
                disabled={deleteMutation.isPending || archiveMutation.isPending}
                className="px-4 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteMutation.mutate({ id: deleteTarget.id, name: deleteTarget.name })}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Product'}
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
