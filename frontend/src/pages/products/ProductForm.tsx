import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api, apiError } from '../../lib/api';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  brandId: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  costPrice: z.number({ coerce: true }).min(0),
  sellingPrice: z.number({ coerce: true }).min(0),
  taxRate: z.number({ coerce: true }).min(0).max(100).default(0),
  unit: z.string().default('pcs'),
  minStock: z.number({ coerce: true }).int().min(0).default(0),
  status: z.enum(['ACTIVE', 'INACTIVE', 'DISCONTINUED']).default('ACTIVE'),
  expiryDate: z.string().optional(),
  batchNumber: z.string().optional(),
  isTrackStock: z.boolean().default(true),
});

type FormData = z.infer<typeof schema>;

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <div>
    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
    {children}
    {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
  </div>
);

const Input = (props: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input {...props} className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${props.className}`} />
);

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const isEdit = Boolean(id);

  const { data: catData } = useQuery({ queryKey: ['categories'], queryFn: () => api.get('/products/categories/all') });
  const { data: brandData } = useQuery({ queryKey: ['brands'], queryFn: () => api.get('/products/brands/all') });

  const { data: productData } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`),
    enabled: isEdit,
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (productData?.data?.data) {
      const p = productData.data.data;
      reset({ ...p, costPrice: Number(p.costPrice), sellingPrice: Number(p.sellingPrice), taxRate: Number(p.taxRate) });
    }
  }, [productData, reset]);

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      isEdit ? api.put(`/products/${id}`, data) : api.post('/products', data),
    onSuccess: () => {
      toast.success(isEdit ? 'Product updated' : 'Product created');
      qc.invalidateQueries({ queryKey: ['products'] });
      navigate('/products');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const categories = catData?.data?.data || [];
  const brands = brandData?.data?.data || [];

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate('/products')} className="p-2 hover:bg-gray-100 rounded-lg">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Edit Product' : 'New Product'}</h1>
      </div>

      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
        <div className="bg-white rounded-xl border p-6">
          <h2 className="text-lg font-semibold mb-4">Basic Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Field label="Product Name *" error={errors.name?.message}>
                <Input {...register('name')} placeholder="Enter product name" />
              </Field>
            </div>
            <Field label="Description">
              <textarea {...register('description')} rows={3}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Optional description" />
            </Field>
            <div className="space-y-4">
              <Field label="Category">
                <select {...register('categoryId')} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none">
                  <option value="">Select category</option>
                  {categories.map((c: { id: string; name: string }) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Brand">
                <select {...register('brandId')} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none">
                  <option value="">Select brand</option>
                  {brands.map((b: { id: string; name: string }) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border p-6">
          <h2 className="text-lg font-semibold mb-4">Identification</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="SKU" error={errors.sku?.message}>
              <Input {...register('sku')} placeholder="Auto-generated if empty" />
            </Field>
            <Field label="Barcode">
              <Input {...register('barcode')} placeholder="EAN-13, Code128, etc." />
            </Field>
            <Field label="Unit">
              <Input {...register('unit')} placeholder="pcs, kg, litre..." />
            </Field>
          </div>
        </div>

        <div className="bg-white rounded-xl border p-6">
          <h2 className="text-lg font-semibold mb-4">Pricing</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Cost Price *" error={errors.costPrice?.message}>
              <Input {...register('costPrice')} type="number" step="0.01" placeholder="0.00" />
            </Field>
            <Field label="Selling Price *" error={errors.sellingPrice?.message}>
              <Input {...register('sellingPrice')} type="number" step="0.01" placeholder="0.00" />
            </Field>
            <Field label="Tax Rate (%)" error={errors.taxRate?.message}>
              <Input {...register('taxRate')} type="number" step="0.01" placeholder="0" />
            </Field>
          </div>
        </div>

        <div className="bg-white rounded-xl border p-6">
          <h2 className="text-lg font-semibold mb-4">Inventory</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Min Stock Level" error={errors.minStock?.message}>
              <Input {...register('minStock')} type="number" placeholder="0" />
            </Field>
            <Field label="Expiry Date">
              <Input {...register('expiryDate')} type="date" />
            </Field>
            <Field label="Batch Number">
              <Input {...register('batchNumber')} placeholder="Optional" />
            </Field>
            <Field label="Status">
              <select {...register('status')} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none">
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="DISCONTINUED">Discontinued</option>
              </select>
            </Field>
            <div className="flex items-center gap-3 pt-6">
              <input {...register('isTrackStock')} type="checkbox" id="trackStock" className="h-4 w-4 rounded" />
              <label htmlFor="trackStock" className="text-sm font-medium text-gray-700">Track Inventory</label>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end">
          <button type="button" onClick={() => navigate('/products')}
            className="px-6 py-2.5 border rounded-xl text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60">
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Update' : 'Create'} Product
          </button>
        </div>
      </form>
    </div>
  );
}
