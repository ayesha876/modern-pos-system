import { useEffect } from 'react';
import { BrowserRouter as Router, useLocation } from 'react-router-dom';
import AppRoutes from './routes';
import { useSettingsStore } from './store/settingsStore';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/dashboard': 'Dashboard',
  '/pos': 'Point of Sale',
  '/products': 'Products',
  '/products/new': 'New Product',
  '/inventory': 'Inventory',
  '/inventory/purchase-orders': 'Purchase Orders',
  '/customers': 'Customers',
  '/suppliers': 'Suppliers',
  '/employees': 'Employees',
  '/reports': 'Reports',
  '/settings': 'Settings',
  '/settings/users': 'User Management',
  '/settings/audit-logs': 'Audit Logs',
  '/notifications': 'Notifications',
  '/profile': 'My Profile',
  '/login': 'Login',
  '/forgot-password': 'Forgot Password',
  '/reset-password': 'Reset Password',
  '/unauthorized': 'Unauthorized',
};

function PageTitleUpdater() {
  const location = useLocation();
  const storeName = useSettingsStore((s) => s.storeName);

  useEffect(() => {
    const path = location.pathname;
    const title = ROUTE_TITLES[path] ?? (path.includes('/edit') ? 'Edit Product' : 'Page Not Found');
    document.title = `${title} | ${storeName}`;
  }, [location.pathname, storeName]);

  return null;
}

function AppInner() {
  const fetchPublic = useSettingsStore((s) => s.fetchPublic);

  useEffect(() => {
    fetchPublic();
  }, [fetchPublic]);

  return (
    <>
      <PageTitleUpdater />
      <AppRoutes />
    </>
  );
}

export default function App() {
  return (
    <Router>
      <AppInner />
    </Router>
  );
}
