import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { formatCurrency, formatDateOnly } from '../../lib/utils';
import {
  BarChart3, TrendingUp, ShoppingCart, Package,
  Users, DollarSign, Calendar, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import ExportButton from '../../components/ExportButton';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, Title, Tooltip, Legend, ArcElement
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, Title, Tooltip, Legend, ArcElement
);

type DateRange = '7d' | '30d' | '90d' | '365d';
type ReportTab = 'sales' | 'products' | 'customers' | 'inventory';

const RANGE_LABELS: Record<DateRange, string> = {
  '7d': 'Last 7 Days', '30d': 'Last 30 Days',
  '90d': 'Last 90 Days', '365d': 'Last Year',
};

const CHART_COLORS = [
  'rgba(99,102,241,0.8)', 'rgba(16,185,129,0.8)', 'rgba(245,158,11,0.8)',
  'rgba(239,68,68,0.8)', 'rgba(139,92,246,0.8)', 'rgba(14,165,233,0.8)',
];

interface SalesSummary {
  totalRevenue: number; totalOrders: number; avgOrderValue: number;
  totalTax: number; totalDiscount: number; growth: number;
}

interface TopProduct {
  productName: string; sku: string;
  totalQty: number; totalRevenue: number;
}

interface SalesChart {
  date: string; revenue: number; orders: number;
}

interface PaymentBreakdown {
  method: string; count: number; total: number;
}

export default function Reports() {
  const [tab, setTab] = useState<ReportTab>('sales');
  const [range, setRange] = useState<DateRange>('30d');

  const { data: summaryData, isLoading: loadingSummary, isError: summaryError } = useQuery({
    queryKey: ['report-summary', range],
    queryFn: () => api.get('/reports/sales/summary', { params: { range } }),
  });

  const { data: chartData } = useQuery({
    queryKey: ['report-chart', range],
    queryFn: () => api.get('/reports/sales/chart', { params: { range } }),
  });

  const { data: topProductsData } = useQuery({
    queryKey: ['report-top-products', range],
    queryFn: () => api.get('/reports/products/top', { params: { range, limit: 10 } }),
  });

  const { data: paymentData } = useQuery({
    queryKey: ['report-payments', range],
    queryFn: () => api.get('/reports/sales/payments', { params: { range } }),
  });

  const { data: inventoryData } = useQuery({
    queryKey: ['report-inventory'],
    queryFn: () => api.get('/reports/inventory/summary'),
  });

  const summary: SalesSummary = summaryData?.data?.data || {};
  const salesChart: SalesChart[] = chartData?.data?.data || [];
  const topProducts: TopProduct[] = topProductsData?.data?.data || [];
  const payments: PaymentBreakdown[] = paymentData?.data?.data || [];
  const inventory = inventoryData?.data?.data || {};

  const chartLabels = salesChart.map(d =>
    new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  );


  const tabs: { key: ReportTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'sales', label: 'Sales', icon: TrendingUp },
    { key: 'products', label: 'Products', icon: Package },
    { key: 'customers', label: 'Customers', icon: Users },
    { key: 'inventory', label: 'Inventory', icon: BarChart3 },
  ];

  if (summaryError) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <BarChart3 className="h-12 w-12 text-gray-300 mb-3" />
        <h2 className="text-lg font-semibold text-gray-700 mb-1">Failed to load reports</h2>
        <p className="text-sm text-gray-400 mb-4">There was a problem fetching your report data. Please try again.</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-gray-500 text-sm mt-1">Business analytics and performance insights</p>
        </div>
        <div className="flex gap-2">
          <select value={range} onChange={(e) => setRange(e.target.value as DateRange)}
            className="border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500">
            {(Object.entries(RANGE_LABELS) as [DateRange, string][]).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <ExportButton
            endpoint="/reports/export/sales/excel"
            filename="sales-report"
            params={{ range }}
            formats={[
              { key: 'excel', label: 'Excel (.xlsx)', ext: 'xlsx', endpoint: '/reports/export/sales/excel' },
              { key: 'csv', label: 'CSV (.csv)', ext: 'csv', endpoint: '/reports/export/sales/csv' },
              { key: 'pdf', label: 'PDF (.pdf)', ext: 'pdf', endpoint: '/reports/export/sales/pdf' },
            ]}
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: formatCurrency(Number(summary.totalRevenue || 0)), icon: DollarSign, color: 'bg-indigo-500', trend: summary.growth },
          { label: 'Total Orders', value: (summary.totalOrders || 0).toLocaleString(), icon: ShoppingCart, color: 'bg-emerald-500' },
          { label: 'Avg. Order Value', value: formatCurrency(Number(summary.avgOrderValue || 0)), icon: TrendingUp, color: 'bg-blue-500' },
          { label: 'Total Tax Collected', value: formatCurrency(Number(summary.totalTax || 0)), icon: BarChart3, color: 'bg-purple-500' },
        ].map(({ label, value, icon: Icon, color, trend }) => (
          <div key={label} className="bg-white rounded-xl border p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-gray-500">{label}</p>
                <p className="text-xl font-bold mt-1 text-gray-900">{loadingSummary ? '...' : value}</p>
              </div>
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${color}`}>
                <Icon className="h-5 w-5 text-white" />
              </div>
            </div>
            {trend !== undefined && (
              <div className={`flex items-center gap-1 mt-2 text-xs ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {Math.abs(trend).toFixed(1)}% vs previous period
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors
              ${tab === key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Sales Tab */}
      {tab === 'sales' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border p-6">
              <h3 className="text-base font-semibold mb-4">Revenue Over Time</h3>
              {salesChart.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data</div>
              ) : (
                <Line data={{
                  labels: chartLabels,
                  datasets: [{
                    label: 'Revenue', data: salesChart.map(d => d.revenue),
                    borderColor: 'rgb(99,102,241)', backgroundColor: 'rgba(99,102,241,0.1)',
                    fill: true, tension: 0.4,
                  }],
                }} options={{ responsive: true, plugins: { legend: { display: false } } }} />
              )}
            </div>
            <div className="bg-white rounded-xl border p-6">
              <h3 className="text-base font-semibold mb-4">Daily Orders</h3>
              {salesChart.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No data</div>
              ) : (
                <Bar data={{
                  labels: chartLabels,
                  datasets: [{
                    label: 'Orders', data: salesChart.map(d => d.orders),
                    backgroundColor: 'rgba(16,185,129,0.8)', borderRadius: 4,
                  }],
                }} options={{ responsive: true, plugins: { legend: { display: false } } }} />
              )}
            </div>
          </div>

          {/* Payment Methods */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border p-6">
              <h3 className="text-base font-semibold mb-4">Payment Methods</h3>
              {payments.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-gray-400 text-sm">No data</div>
              ) : (
                <div className="flex items-center gap-6">
                  <div className="w-40 h-40 flex-shrink-0">
                    <Doughnut
                      data={{
                        labels: payments.map(p => p.method.replace('_', ' ')),
                        datasets: [{ data: payments.map(p => p.total), backgroundColor: CHART_COLORS, borderWidth: 2 }],
                      }}
                      options={{ responsive: true, plugins: { legend: { display: false } } }}
                    />
                  </div>
                  <div className="space-y-2 flex-1">
                    {payments.map((p, i) => (
                      <div key={p.method} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-full" style={{ backgroundColor: CHART_COLORS[i] }} />
                          <span className="text-gray-600 capitalize">{p.method.replace('_', ' ').toLowerCase()}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold">{formatCurrency(Number(p.total))}</span>
                          <span className="text-xs text-gray-400 ml-1">({p.count} txns)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border p-6">
              <h3 className="text-base font-semibold mb-4">Summary</h3>
              <div className="space-y-3">
                {[
                  { label: 'Gross Revenue', value: formatCurrency(Number(summary.totalRevenue || 0)) },
                  { label: 'Total Discounts', value: `- ${formatCurrency(Number(summary.totalDiscount || 0))}`, color: 'text-red-500' },
                  { label: 'Tax Collected', value: formatCurrency(Number(summary.totalTax || 0)) },
                  { label: 'Avg. Order Value', value: formatCurrency(Number(summary.avgOrderValue || 0)) },
                  { label: 'Total Transactions', value: (summary.totalOrders || 0).toLocaleString() },
                ].map(({ label, value, color }) => (
                  <div key={label} className="flex items-center justify-between py-2 border-b last:border-0">
                    <span className="text-sm text-gray-500">{label}</span>
                    <span className={`text-sm font-semibold ${color || 'text-gray-900'}`}>{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Products Tab */}
      {tab === 'products' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl border p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold">Top Products by Revenue</h3>
                <ExportButton
                  endpoint="/reports/export/products/excel"
                  filename="top-products"
                  params={{ range }}
                  formats={[{ key: 'excel', label: 'Excel (.xlsx)', ext: 'xlsx' }]}
                  className="!inline-flex"
                />
              </div>
              {topProducts.length === 0 ? (
                <div className="py-10 text-center text-gray-400 text-sm">No data</div>
              ) : (
                <div className="space-y-3">
                  {topProducts.slice(0, 5).map((p, i) => (
                    <div key={p.sku} className="flex items-center gap-3">
                      <span className="text-sm font-bold text-gray-300 w-6">{i + 1}</span>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-gray-800 truncate max-w-[160px]">{p.productName}</span>
                          <span className="text-sm font-semibold ml-2">{formatCurrency(Number(p.totalRevenue))}</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 rounded-full"
                            style={{ width: `${(Number(p.totalRevenue) / Number(topProducts[0]?.totalRevenue || 1)) * 100}%` }}
                          />
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">{Number(p.totalQty).toFixed(0)} units sold</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border p-6 overflow-hidden">
              <h3 className="text-base font-semibold mb-4">Top 10 Products Table</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left pb-2 text-xs text-gray-500 font-semibold">#</th>
                    <th className="text-left pb-2 text-xs text-gray-500 font-semibold">Product</th>
                    <th className="text-right pb-2 text-xs text-gray-500 font-semibold">Units</th>
                    <th className="text-right pb-2 text-xs text-gray-500 font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {topProducts.map((p, i) => (
                    <tr key={p.sku}>
                      <td className="py-2 text-gray-400 text-xs">{i + 1}</td>
                      <td className="py-2">
                        <p className="font-medium text-gray-800 truncate max-w-[120px]">{p.productName}</p>
                        <p className="text-xs text-gray-400">{p.sku}</p>
                      </td>
                      <td className="py-2 text-right text-gray-600">{Number(p.totalQty).toFixed(0)}</td>
                      <td className="py-2 text-right font-semibold">{formatCurrency(Number(p.totalRevenue))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Customers Tab */}
      {tab === 'customers' && (
        <div className="space-y-6">
          <CustomerReportSection range={range} />
        </div>
      )}

      {/* Inventory Tab */}
      {tab === 'inventory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Products', value: inventory.totalProducts || 0 },
              { label: 'Total Stock Value', value: formatCurrency(Number(inventory.totalValue || 0)) },
              { label: 'Low Stock Items', value: inventory.lowStock || 0, alert: true },
              { label: 'Out of Stock', value: inventory.outOfStock || 0, alert: true },
            ].map(({ label, value, alert }) => (
              <div key={label} className={`bg-white rounded-xl border p-5 ${alert && Number(value) > 0 ? 'border-amber-200' : ''}`}>
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className={`text-2xl font-bold ${alert && Number(value) > 0 ? 'text-amber-600' : 'text-gray-900'}`}>{value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">Inventory Value by Category</h3>
              <ExportButton
                endpoint="/reports/export/inventory/excel"
                filename="inventory-report"
                formats={[
                  { key: 'excel', label: 'Excel (.xlsx)', ext: 'xlsx', endpoint: '/reports/export/inventory/excel' },
                  { key: 'csv', label: 'CSV (.csv)', ext: 'csv', endpoint: '/reports/export/inventory/csv' },
                ]}
              />
            </div>
            {(inventory.byCategory || []).length === 0 ? (
              <div className="py-10 text-center text-gray-400 text-sm">No category data available</div>
            ) : (
              <Bar
                data={{
                  labels: (inventory.byCategory || []).map((c: { name: string }) => c.name),
                  datasets: [{
                    label: 'Value', data: (inventory.byCategory || []).map((c: { value: number }) => c.value),
                    backgroundColor: CHART_COLORS,
                    borderRadius: 4,
                  }],
                }}
                options={{ responsive: true, plugins: { legend: { display: false } } }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CustomerReportSection({ range }: { range: string }) {
  const { data } = useQuery({
    queryKey: ['report-customers', range],
    queryFn: () => api.get('/reports/customers/summary', { params: { range } }),
  });

  const stats = data?.data?.data || {};
  const topCustomers = stats.topCustomers || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-base font-semibold mb-4">Customer Overview</h3>
        <div className="space-y-3">
          {[
            { label: 'New Customers', value: stats.newCustomers || 0 },
            { label: 'Returning Customers', value: stats.returningCustomers || 0 },
            { label: 'Total Active', value: stats.activeCustomers || 0 },
            { label: 'Avg. Spend per Customer', value: formatCurrency(Number(stats.avgSpend || 0)) },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between py-2 border-b last:border-0">
              <span className="text-sm text-gray-500">{label}</span>
              <span className="text-sm font-semibold">{value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border p-6">
        <h3 className="text-base font-semibold mb-4">Top Customers</h3>
        {topCustomers.length === 0 ? (
          <div className="py-8 text-center text-gray-400 text-sm">No data</div>
        ) : (
          <div className="space-y-3">
            {topCustomers.map((c: { name: string; orders: number; spent: number }, i: number) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-700">
                    {c.name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-800">{c.name}</p>
                    <p className="text-xs text-gray-400">{c.orders} orders</p>
                  </div>
                </div>
                <span className="text-sm font-semibold">{formatCurrency(Number(c.spent))}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
