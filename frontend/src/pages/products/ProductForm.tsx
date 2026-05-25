import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api, apiError } from '../../lib/api';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const numField = (min = 0) =>
  z.preprocess(
    (v) => {
      if (v === '' || v === null || v === undefined) return undefined;
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isNaN(n) ? undefined : n;
    },
    z.number().min(min).optional()
  );

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  costPrice: numField(0),
  sellingPrice: numField(0),
  taxRate: numField(0),
  unit: z.string().default('pcs'),
  minStock: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? 0 : Number(v)),
    z.number().int().min(0).default(0)
  ),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DISCONTINUED']).default('ACTIVE'),
  expiryDate: z.string().optional(),
  batchNumber: z.string().optional(),
  isTrackStock: z.boolean().default(true),
});

type FormData = z.infer<typeof schema>;

const inp = 'w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors';
const inpErr = `${inp} border-red-400 focus:ring-red-400`;

const Field = ({
  label, error, required, children,
}: {
  label: string; error?: string; required?: boolean; children: React.ReactNode;
}) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {label}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
    {children}
    {error && <p className="mt-1 text-xs text-red-500 flex items-center gap-1">{error}</p>}
  </div>
);

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(id);

  const { data: catData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/products/categories/all'),
  });
  const { data: brandData } = useQuery({
    queryKey: ['brands'],
    queryFn: () => api.get('/products/brands/all'),
  });

  const { data: productData, isLoading: isProductLoading } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`),
    enabled: isEdit,
    staleTime: 30_000,
  });

  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: 'ACTIVE',
      unit: 'pcs',
      isTrackStock: true,
      taxRate: 0,
      minStock: 0,
    },
  });

  const watchedCost = useWatch({ control, name: 'costPrice' });
  const watchedSelling = useWatch({ control, name: 'sellingPrice' });
  const pricingWarning =
    watchedCost !== undefined && watchedSelling !== undefined &&
    watchedCost > 0 && watchedSelling > 0 && watchedSelling < watchedCost;

  useEffect(() => {
    const p = productData?.data?.data;
    if (!p) return;
    // Explicit mapping — avoid spreading Prisma relations (category, brand, inventory, variants)
    reset({
      name: p.name ?? '',
      description: p.description ?? '',
      categoryId: p.categoryId ?? '',
      brandId: p.brandId ?? '',
      sku: p.sku ?? '',
      barcode: p.barcode ?? '',
      costPrice: p.costPrice != null ? Number(p.costPrice) : undefined,
      sellingPrice: p.sellingPrice != null ? Number(p.sellingPrice) : undefined,
      taxRate: p.taxRate != null ? Number(p.taxRate) : 0,
      unit: p.unit ?? 'pcs',
      minStock: p.minStock != null ? Number(p.minStock) : 0,
      status: (p.status as 'ACTIVE' | 'INACTIVE' | 'DISCONTINUED') ?? 'ACTIVE',
      expiryDate: p.expiryDate ? String(p.expiryDate).split('T')[0] : '',
      batchNumber: p.batchNumber ?? '',
      isTrackStock: p.isTrackStock !== false,
    });
  }, [productData, reset]);

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      isEdit ? api.put(`/products/${id}`, data) : api.post('/products', data),
    onSuccess: () => {
      toast.success(isEdit ? 'Product updated' : 'Product created');
      qc.invalidateQueries({ queryKey: ['products'] });
      if (isEdit) qc.invalidateQueries({ queryKey: ['product', id] });
      navigate('/products');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const categories = catData?.data?.data || [];
  const brands = brandData?.data?.data || [];

  // Show skeleton while loading product for edit
  if (isEdit && isProductLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="h-9 w-9 rounded-lg bg-gray-200 animate-pulse" />
          <div className="h-7 w-40 bg-gray-200 rounded animate-pulse" />
        </div>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-xl border p-6">
            <div className="h-5 w-36 bg-gray-200 rounded animate-pulse mb-4" />
            <div className="grid grid-cols-2 gap-4">
              {[1, 2].map((j) => (
                <div key={j} className="space-y-2">
                  <div className="h-3 w-20 bg-gray-200 rounded animate-pulse" />
                  <div className="h-9 bg-gray-100 rounded-lg animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate('/products')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Product' : 'New Product'}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{isEdit ? 'Update product information' : 'Add a new product to your catalog'}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
        {/* Basic Info */}
        <div className="bg-white rounded-xl border p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Basic Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Field label="Product Name" required error={errors.name?.message}>
                <input
                  {...register('name')}
                  placeholder="Enter product name"
                  className={errors.name ? inpErr : inp}
                />
              </Field>
            </div>
            <Field label="Description">
              <textarea
                {...register('description')}
                rows={3}
                className={inp}
                placeholder="Optional description"
              />
            </Field>
            <div className="space-y-4">
              <Field label="Category">
                <select {...register('categoryId')} className={inp}>
                  <option value="">Select category</option>
                  {categories.map((c: { id: string; name: string }) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Brand">
                <select {...register('brandId')} className={inp}>
                  <option value="">Select brand</option>
                  {brands.map((b: { id: string; name: string }) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        </div>

        {/* Identification */}
        <div className="bg-white rounded-xl border p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Identification</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="SKU" error={errors.sku?.message}>
              <input {...register('sku')} placeholder="Auto-generated if empty" className={inp} />
            </Field>
            <Field label="Barcode">
              <input {...register('barcode')} placeholder="EAN-13, Code128…" className={inp} />
            </Field>
            <Field label="Unit">
              <input {...register('unit')} placeholder="pcs, kg, litre…" className={inp} />
            </Field>
          </div>
        </div>

        {/* Pricing */}
        <div className="bg-white rounded-xl border p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Pricing</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Cost Price" error={errors.costPrice?.message}>
              <input
                {...register('costPrice')}
                type="number" step="0.01" placeholder="0.00"
                className={errors.costPrice ? inpErr : inp}
              />
            </Field>
            <Field label="Selling Price" error={errors.sellingPrice?.message}>
              <input
                {...register('sellingPrice')}
                type="number" step="0.01" placeholder="0.00"
                className={errors.sellingPrice ? inpErr : inp}
              />
              {pricingWarning && (
                <p className="mt-1 text-xs text-amber-600 font-medium">
                  ⚠ Selling price is below cost — this product will be sold at a loss.
                </p>
              )}
            </Field>
            <Field label="Tax Rate (%)">
              <input {...register('taxRate')} type="number" step="0.01" placeholder="0" className={inp} />
            </Field>
          </div>
        </div>

        {/* Inventory */}
        <div className="bg-white rounded-xl border p-6 shadow-sm">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Inventory & Status</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Min Stock Level" error={errors.minStock?.message}>
              <input
                {...register('minStock')}
                type="number" placeholder="0"
                className={errors.minStock ? inpErr : inp}
              />
            </Field>
            <Field label="Expiry Date">
              <input {...register('expiryDate')} type="date" className={inp} />
            </Field>
            <Field label="Batch Number">
              <input {...register('batchNumber')} placeholder="Optional" className={inp} />
            </Field>
            <Field label="Status">
              <select {...register('status')} className={inp}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="DISCONTINUED">Discontinued</option>
              </select>
            </Field>
            <div className="flex items-center gap-3 pt-6">
              <input
                {...register('isTrackStock')}
                type="checkbox"
                id="trackStock"
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <label htmlFor="trackStock" className="text-sm font-medium text-gray-700 cursor-pointer">
                Track Inventory
              </label>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end pb-6">
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="px-6 py-2.5 border rounded-xl text-sm hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || mutation.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {(isSubmitting || mutation.isPending)
              ? <Loader2 className="h-4 w-4 animate-spin" />
              : <Save className="h-4 w-4" />}
            {isEdit ? 'Update' : 'Create'} Product
          </button>
        </div>
      </form>
    </div>
  );
}
