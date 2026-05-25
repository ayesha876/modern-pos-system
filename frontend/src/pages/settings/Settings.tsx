import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import { api, apiError } from '../../lib/api';
import { useSettingsStore } from '../../store/settingsStore';
import { Settings2, Users, ClipboardList, Store, Receipt, CreditCard, Bell, Save, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';

type SettingsMap = Record<string, string>;

// Operational settings only (not store identity — that lives in the Store model)
const SETTING_GROUPS = [
  {
    title: 'Tax & Pricing',
    icon: CreditCard,
    keys: [
      { key: 'tax_rate', label: 'Default Tax Rate (%)', type: 'number' },
      { key: 'tax_inclusive', label: 'Tax Inclusive Pricing', type: 'select', options: ['false', 'true'] },
      { key: 'discount_max_percent', label: 'Max Discount (%)', type: 'number' },
    ],
  },
  {
    title: 'Receipt',
    icon: Receipt,
    keys: [
      { key: 'receipt_header', label: 'Receipt Header', type: 'text' },
      { key: 'receipt_footer', label: 'Receipt Footer', type: 'text' },
      { key: 'receipt_show_logo', label: 'Show Logo on Receipt', type: 'select', options: ['true', 'false'] },
    ],
  },
  {
    title: 'Notifications',
    icon: Bell,
    keys: [
      { key: 'low_stock_threshold', label: 'Low Stock Alert Threshold', type: 'number' },
      { key: 'notify_low_stock', label: 'Enable Low Stock Alerts', type: 'select', options: ['true', 'false'] },
      { key: 'notify_new_sale', label: 'Enable New Sale Notifications', type: 'select', options: ['true', 'false'] },
    ],
  },
];

interface StoreInfo {
  name: string;
  address: string;
  city: string;
  country: string;
  phone: string;
  email: string;
  currency: string;
  timezone: string;
  logoUrl: string;
}

// ─── Business Profile Card ────────────────────────────────────────────────────

function BusinessProfileCard() {
  const qc = useQueryClient();
  const { fetchPublic } = useSettingsStore();

  const { data, isLoading } = useQuery({
    queryKey: ['settings-store'],
    queryFn: () => api.get('/settings/store'),
  });

  const storeData: Partial<StoreInfo> = data?.data?.data || {};

  const [form, setForm] = useState<Partial<StoreInfo>>({});
  const [logoError, setLogoError] = useState('');
  const current = (key: keyof StoreInfo) => (form[key] !== undefined ? form[key] : storeData[key] ?? '') as string;
  const set = (key: keyof StoreInfo, val: string) => {
    setForm((f) => ({ ...f, [key]: val }));
    if (key === 'logoUrl') setLogoError('');
  };
  const isDirty = Object.keys(form).length > 0;

  const handleSave = () => {
    const logo = current('logoUrl');
    if (logo) {
      try {
        const url = new URL(logo);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          setLogoError('Logo URL must start with http:// or https://');
          return;
        }
      } catch {
        setLogoError('Logo URL is not a valid URL');
        return;
      }
    }
    saveMutation.mutate();
  };

  const saveMutation = useMutation({
    mutationFn: () => api.put('/settings/store', form),
    onSuccess: () => {
      toast.success('Business profile saved');
      qc.invalidateQueries({ queryKey: ['settings-store'] });
      setForm({});
      fetchPublic(); // refresh global settings store so sidebar/login update instantly
    },
    onError: (err) => toast.error(apiError(err)),
  });

  if (isLoading) return <div className="bg-white rounded-xl border p-6 h-48 animate-pulse" />;

  const CURRENCIES = ['USD', 'EUR', 'GBP', 'PKR', 'AED', 'SAR', 'INR', 'CAD', 'AUD'];

  return (
    <div className="bg-white rounded-xl border overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b bg-gray-50">
        <div className="flex items-center gap-3">
          <Building2 className="h-5 w-5 text-indigo-500" />
          <h2 className="text-sm font-semibold text-gray-800">Business Profile</h2>
        </div>
        {isDirty && (
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saveMutation.isPending ? 'Saving…' : 'Save'}
          </button>
        )}
      </div>
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { key: 'name' as const, label: 'Business Name', type: 'text' },
          { key: 'email' as const, label: 'Business Email', type: 'email' },
          { key: 'phone' as const, label: 'Phone', type: 'text' },
          { key: 'address' as const, label: 'Address', type: 'text' },
          { key: 'city' as const, label: 'City', type: 'text' },
          { key: 'country' as const, label: 'Country', type: 'text' },
          { key: 'logoUrl' as const, label: 'Logo URL', type: 'text', placeholder: 'https://example.com/logo.png' },
          { key: 'timezone' as const, label: 'Timezone', type: 'text', placeholder: 'e.g. Asia/Karachi' },
        ].map(({ key, label, type, placeholder }) => (
          <div key={key}>
            <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
            <input
              type={type}
              value={current(key)}
              placeholder={placeholder}
              onChange={(e) => set(key, e.target.value)}
              className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${key === 'logoUrl' && logoError ? 'border-red-400 focus:ring-red-400' : ''}`}
            />
            {key === 'logoUrl' && logoError && <p className="text-xs text-red-500 mt-0.5">{logoError}</p>}
            {key !== 'logoUrl' && form[key] !== undefined && <p className="text-xs text-amber-500 mt-0.5">Unsaved change</p>}
            {key === 'logoUrl' && !logoError && form[key] !== undefined && <p className="text-xs text-amber-500 mt-0.5">Unsaved change</p>}
          </div>
        ))}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Currency</label>
          <select
            value={current('currency')}
            onChange={(e) => set('currency', e.target.value)}
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {form.currency !== undefined && <p className="text-xs text-amber-500 mt-0.5">Unsaved change</p>}
        </div>
      </div>
      {current('logoUrl') && (
        <div className="px-6 pb-6">
          <p className="text-xs text-gray-500 mb-2">Logo preview</p>
          <img
            src={current('logoUrl')}
            alt="Logo preview"
            className="h-16 w-16 rounded-xl object-cover border"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        </div>
      )}
    </div>
  );
}

// ─── Main Settings Component ──────────────────────────────────────────────────

export default function Settings() {
  const qc = useQueryClient();
  const [dirty, setDirty] = useState<SettingsMap>({});

  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings'),
  });

  const saveMutation = useMutation({
    mutationFn: (updates: SettingsMap) => api.put('/settings', { settings: updates }),
    onSuccess: () => {
      toast.success('Settings saved');
      qc.invalidateQueries({ queryKey: ['settings'] });
      setDirty({});
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const settings: SettingsMap = data?.data?.data || {};
  const getValue = (key: string) => (dirty[key] !== undefined ? dirty[key] : settings[key] ?? '');
  const setValue = (key: string, value: string) => setDirty((d) => ({ ...d, [key]: value }));

  const hasDirty = Object.keys(dirty).length > 0;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="text-gray-500 text-sm mt-1">Manage store configuration</p>
        </div>
        {hasDirty && (
          <button
            onClick={() => saveMutation.mutate(dirty)}
            disabled={saveMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
        )}
      </div>

      {/* Sub Nav */}
      <div className="flex gap-1 border-b">
        {[
          { to: '/settings', label: 'General', icon: Settings2, end: true },
          { to: '/settings/users', label: 'Users', icon: Users },
          { to: '/settings/audit-logs', label: 'Audit Logs', icon: ClipboardList },
        ].map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors
               ${isActive ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </div>

      {/* Business Profile — writes to Store model */}
      <BusinessProfileCard />

      {/* Operational Settings — writes to Setting key-value store */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl border p-6 h-40 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {SETTING_GROUPS.map(({ title, icon: Icon, keys }) => (
            <div key={title} className="bg-white rounded-xl border overflow-hidden">
              <div className="flex items-center gap-3 px-6 py-4 border-b bg-gray-50">
                <Icon className="h-5 w-5 text-indigo-500" />
                <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {keys.map(({ key, label, type, options }) => (
                  <div key={key}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                    {type === 'select' ? (
                      <select
                        value={getValue(key)}
                        onChange={(e) => setValue(key, e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {options?.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <input
                        type={type}
                        value={getValue(key)}
                        onChange={(e) => setValue(key, e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    )}
                    {dirty[key] !== undefined && (
                      <p className="text-xs text-amber-500 mt-0.5">Unsaved change</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
