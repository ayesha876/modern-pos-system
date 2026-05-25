import { NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useSettingsStore } from '../store/settingsStore';
import { usePermission } from '../hooks/usePermission';
import { cn } from '../lib/utils';
import {
  LayoutDashboard, ShoppingCart, Package, Warehouse, Users,
  Truck, UserCog, BarChart3, Settings, ChevronLeft, Store,
  ClipboardList, Receipt
} from 'lucide-react';

interface NavItem {
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  children?: NavItem[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
  { label: 'POS / Billing', path: '/pos', icon: ShoppingCart, permission: 'pos.use' },
  { label: 'Products', path: '/products', icon: Package, permission: 'products.view' },
  {
    label: 'Inventory', path: '/inventory', icon: Warehouse, permission: 'inventory.view',
    children: [
      { label: 'Stock Management', path: '/inventory', icon: Warehouse, permission: 'inventory.view' },
      { label: 'Purchase Orders', path: '/inventory/purchase-orders', icon: ClipboardList, permission: 'inventory.purchase_orders.view' },
    ],
  },
  { label: 'Customers', path: '/customers', icon: Users, permission: 'customers.view' },
  { label: 'Suppliers', path: '/suppliers', icon: Truck, permission: 'suppliers.view' },
  { label: 'Employees', path: '/employees', icon: UserCog, permission: 'employees.view' },
  { label: 'Reports', path: '/reports', icon: BarChart3, permission: 'reports.view' },
  {
    label: 'Settings', path: '/settings', icon: Settings, permission: 'settings.view',
    children: [
      { label: 'General', path: '/settings', icon: Settings, permission: 'settings.view' },
      { label: 'Users', path: '/settings/users', icon: UserCog, permission: 'users.view' },
      { label: 'Audit Logs', path: '/settings/audit-logs', icon: Receipt, permission: 'audit_logs.view' },
    ],
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { user } = useAuthStore();
  const { can } = usePermission();
  const { storeName, logoUrl } = useSettingsStore();
  const location = useLocation();

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-20 bg-black/50 lg:hidden" onClick={onClose} />
      )}

      <aside className={cn(
        'fixed left-0 top-0 z-30 h-full bg-slate-900 text-white transition-all duration-300 lg:relative flex-shrink-0',
        open ? 'w-64' : 'w-0 lg:w-16',
        'overflow-hidden flex flex-col'
      )}>
        <div className="flex h-16 items-center justify-between px-4 border-b border-slate-700 flex-shrink-0">
          {open && (
            <div className="flex items-center gap-2 min-w-0">
              {logoUrl ? (
                <img src={logoUrl} alt={storeName} className="h-8 w-8 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <Store className="h-8 w-8 text-indigo-400 flex-shrink-0" />
              )}
              <span className="font-bold text-lg truncate">{storeName}</span>
            </div>
          )}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-700 lg:flex hidden ml-auto"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        {open && user?.store && (
          <div className="px-4 py-3 border-b border-slate-700">
            <p className="text-xs text-slate-400">Current Store</p>
            <p className="text-sm font-medium text-slate-200 truncate">{user.store.name}</p>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          {navItems.map((item) => {
            if (item.permission && !can(item.permission)) return null;

            if (item.children) {
              const visibleChildren = item.children.filter(c => !c.permission || can(c.permission));
              if (visibleChildren.length === 0) return null;
              const isParentActive = visibleChildren.some((c) => location.pathname === c.path);

              return (
                <div key={item.path}>
                  <div className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300',
                    isParentActive && 'text-white'
                  )}>
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                    {open && <span>{item.label}</span>}
                  </div>
                  {open && (
                    <div className="ml-4 mt-1 space-y-1">
                      {visibleChildren.map((child) => (
                        <NavLink
                          key={child.path}
                          to={child.path}
                          end
                          className={({ isActive }) => cn(
                            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                            isActive
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-400 hover:bg-slate-700 hover:text-white'
                          )}
                        >
                          <child.icon className="h-4 w-4 flex-shrink-0" />
                          {child.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end
                className={({ isActive }) => cn(
                  'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:bg-slate-700 hover:text-white'
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {open && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {open && user && (
          <div className="border-t border-slate-700 p-4 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-indigo-500 flex items-center justify-center text-xs font-bold">
                {user.firstName[0]}{user.lastName[0]}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{user.firstName} {user.lastName}</p>
                <p className="text-xs text-slate-400 capitalize">{user.role.toLowerCase().replace('_', ' ')}</p>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
