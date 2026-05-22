import { NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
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
  roles?: string[];
  children?: NavItem[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER'] },
  { label: 'POS / Billing', path: '/pos', icon: ShoppingCart },
  { label: 'Products', path: '/products', icon: Package },
  {
    label: 'Inventory', path: '/inventory', icon: Warehouse,
    children: [
      { label: 'Stock Management', path: '/inventory', icon: Warehouse },
      { label: 'Purchase Orders', path: '/inventory/purchase-orders', icon: ClipboardList, roles: ['ADMIN', 'MANAGER', 'INVENTORY_STAFF'] },
    ]
  },
  { label: 'Customers', path: '/customers', icon: Users },
  { label: 'Suppliers', path: '/suppliers', icon: Truck, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Employees', path: '/employees', icon: UserCog, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Reports', path: '/reports', icon: BarChart3, roles: ['ADMIN', 'MANAGER'] },
  {
    label: 'Settings', path: '/settings', icon: Settings, roles: ['ADMIN'],
    children: [
      { label: 'General', path: '/settings', icon: Settings },
      { label: 'Users', path: '/settings/users', icon: UserCog },
      { label: 'Audit Logs', path: '/settings/audit-logs', icon: Receipt },
    ]
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { user } = useAuthStore();
  const location = useLocation();

  const canAccess = (roles?: string[]) => !roles || roles.includes(user?.role || '');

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
            <div className="flex items-center gap-2">
              <Store className="h-8 w-8 text-indigo-400" />
              <span className="font-bold text-lg whitespace-nowrap">POS System</span>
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
            if (!canAccess(item.roles)) return null;

            if (item.children) {
              const isParentActive = item.children.some((c) => location.pathname === c.path);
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
                      {item.children.map((child) => {
                        if (!canAccess(child.roles)) return null;
                        return (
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
                        );
                      })}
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
