import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { formatCurrency, formatDate } from '../../lib/utils';
import {
  TrendingUp, ShoppingCart, Users, Package,
  AlertTriangle, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend, LineElement, PointElement
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, LineElement, PointElement);

interface DashboardData {
  today: { revenue: number; transactions: number };
  weekly: { revenue: number; transactions: number };
  monthly: { revenue: number; transactions: number; growth: number };
  topProducts: { productName: string; _sum: { quantity: number; totalAmount: number } }[];
  lowStockProducts: { name: string; sku: string; totalStock: number; minStock: number }[];
  recentTransactions: {
    id: string; receiptNo: string; totalAmount: number; createdAt: string;
    cashier: { firstName: string; lastName: string };
    customer: { firstName: string; lastName: string } | null;
    _count: { items: number };
  }[];
  metrics: { customers: number; inventoryValue: number; pendingOrders: number };
  salesChart: { date: string; revenue: number; orders: number }[];
}

const StatCard = ({
  title, value, subtitle, icon: Icon, trend, color
}: {
  title: string; value: string; subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: number; color: string;
}) => (
  <div className="bg-white rounded-xl p-6 shadow-sm border">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm text-gray-500">{title}</p>
        <p className="text-2xl font-bold mt-1 text-gray-900">{value}</p>
        {subtitle && <p className="text-sm text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${color}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
    </div>
    {trend !== undefined && (
      <div className={`flex items-center gap-1 mt-3 text-sm ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
        {trend >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
        <span>{Math.abs(trend).toFixed(1)}% vs last month</span>
      </div>
    )}
  </div>
);

export default function Dashboard() {
  const { data, isLoading } = useQuery<{ data: { data: DashboardData } }>({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard/stats'),
    refetchInterval: 60_000,
  });

  const stats = data?.data?.data;

  if (isLoading) {
    return (
      <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl p-6 shadow-sm border h-32 animate-pulse bg-gray-100" />
        ))}
      </div>
    );
  }

  const chartLabels = stats?.salesChart.map((d) =>
    new Date(d.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  ) || [];

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Welcome back! Here's what's happening today.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Today's Revenue"
          value={formatCurrency(stats?.today?.revenue || 0)}
          subtitle={`${stats?.today?.transactions || 0} transactions`}
          icon={TrendingUp}
          color="bg-indigo-500"
        />
        <StatCard
          title="Weekly Revenue"
          value={formatCurrency(stats?.weekly?.revenue || 0)}
          subtitle={`${stats?.weekly?.transactions || 0} transactions`}
          icon={ShoppingCart}
          color="bg-emerald-500"
        />
        <StatCard
          title="Monthly Revenue"
          value={formatCurrency(stats?.monthly?.revenue || 0)}
          subtitle={`${stats?.monthly?.transactions || 0} transactions`}
          trend={stats?.monthly?.growth}
          icon={TrendingUp}
          color="bg-blue-500"
        />
        <StatCard
          title="Total Customers"
          value={formatCurrency(stats?.metrics?.customers || 0).replace('$', '')}
          subtitle={`Inventory: ${formatCurrency(stats?.metrics?.inventoryValue || 0)}`}
          icon={Users}
          color="bg-purple-500"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h2 className="text-lg font-semibold mb-4">Revenue (Last 7 Days)</h2>
          <Line
            data={{
              labels: chartLabels,
              datasets: [{
                label: 'Revenue',
                data: stats?.salesChart.map((d) => d.revenue) || [],
                borderColor: 'rgb(99, 102, 241)',
                backgroundColor: 'rgba(99, 102, 241, 0.1)',
                fill: true,
                tension: 0.4,
              }],
            }}
            options={{ responsive: true, plugins: { legend: { display: false } } }}
          />
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h2 className="text-lg font-semibold mb-4">Orders (Last 7 Days)</h2>
          <Bar
            data={{
              labels: chartLabels,
              datasets: [{
                label: 'Orders',
                data: stats?.salesChart.map((d) => d.orders) || [],
                backgroundColor: 'rgba(16, 185, 129, 0.8)',
                borderRadius: 6,
              }],
            }}
            options={{ responsive: true, plugins: { legend: { display: false } } }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Products */}
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h2 className="text-lg font-semibold mb-4">Top Products</h2>
          <div className="space-y-3">
            {stats?.topProducts.slice(0, 8).map((p, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-400 w-5">{i + 1}</span>
                  <div>
                    <p className="text-sm font-medium text-gray-900 truncate max-w-[150px]">{p.productName}</p>
                    <p className="text-xs text-gray-500">{Number(p._sum.quantity).toFixed(0)} units</p>
                  </div>
                </div>
                <span className="text-sm font-semibold">{formatCurrency(Number(p._sum.totalAmount))}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock */}
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Low Stock Alerts
          </h2>
          <div className="space-y-3">
            {stats?.lowStockProducts.length === 0 && (
              <p className="text-sm text-gray-500">No low stock items</p>
            )}
            {stats?.lowStockProducts.map((p) => (
              <div key={p.sku} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900 truncate max-w-[160px]">{p.name}</p>
                  <p className="text-xs text-gray-500">{p.sku}</p>
                </div>
                <span className={`text-sm font-bold ${p.totalStock === 0 ? 'text-red-600' : 'text-amber-600'}`}>
                  {p.totalStock} left
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="bg-white rounded-xl p-6 shadow-sm border">
          <h2 className="text-lg font-semibold mb-4">Recent Transactions</h2>
          <div className="space-y-3">
            {stats?.recentTransactions.map((t) => (
              <div key={t.id} className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-900">{t.receiptNo}</p>
                  <p className="text-xs text-gray-500">
                    {t.customer ? `${t.customer.firstName} ${t.customer.lastName}` : 'Walk-in'} •{' '}
                    {t._count.items} items
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatCurrency(Number(t.totalAmount))}</p>
                  <p className="text-xs text-gray-400">{formatDate(t.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
