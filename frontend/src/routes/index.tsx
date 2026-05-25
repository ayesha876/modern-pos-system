import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import Layout from '../layouts/Layout';
import ProtectedRoute from '../components/ProtectedRoute';
import NotFound from '../pages/auth/NotFound';

import Login from '../pages/auth/Login';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';
import Unauthorized from '../pages/auth/Unauthorized';

import Dashboard from '../pages/dashboard/Dashboard';
import POSScreen from '../pages/pos/POSScreen';
import Products from '../pages/products/Products';
import ProductForm from '../pages/products/ProductForm';
import Inventory from '../pages/inventory/Inventory';
import PurchaseOrders from '../pages/inventory/PurchaseOrders';
import Customers from '../pages/customers/Customers';
import CustomerDetail from '../pages/customers/CustomerDetail';
import Suppliers from '../pages/suppliers/Suppliers';
import Employees from '../pages/employees/Employees';
import Reports from '../pages/reports/Reports';
import Settings from '../pages/settings/Settings';
import Users from '../pages/settings/Users';
import AuditLogs from '../pages/settings/AuditLogs';
import Notifications from '../pages/notifications/Notifications';
import Profile from '../pages/profile/Profile';

export const getRoleHome = (role?: string): string => {
  if (role === 'CASHIER') return '/pos';
  if (role === 'INVENTORY_STAFF') return '/products';
  return '/dashboard';
};

const AuthGuard = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export default function AppRoutes() {
  const { isAuthenticated, user } = useAuthStore();

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to={getRoleHome(user?.role)} /> : <Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      <Route element={<AuthGuard><Layout /></AuthGuard>}>
        <Route index element={<Navigate to={getRoleHome(user?.role)} />} />

        <Route path="/dashboard" element={
          <ProtectedRoute permission="dashboard.view"><Dashboard /></ProtectedRoute>
        } />

        <Route path="/pos" element={
          <ProtectedRoute permission="pos.use"><POSScreen /></ProtectedRoute>
        } />

        <Route path="/products" element={
          <ProtectedRoute permission="products.view"><Products /></ProtectedRoute>
        } />
        <Route path="/products/new" element={
          <ProtectedRoute permission="products.create"><ProductForm /></ProtectedRoute>
        } />
        <Route path="/products/:id/edit" element={
          <ProtectedRoute permission="products.edit"><ProductForm /></ProtectedRoute>
        } />

        <Route path="/inventory" element={
          <ProtectedRoute permission="inventory.view"><Inventory /></ProtectedRoute>
        } />
        <Route path="/inventory/purchase-orders" element={
          <ProtectedRoute permission="inventory.purchase_orders.view"><PurchaseOrders /></ProtectedRoute>
        } />

        <Route path="/customers" element={
          <ProtectedRoute permission="customers.view"><Customers /></ProtectedRoute>
        } />
        <Route path="/customers/:id" element={
          <ProtectedRoute permission="customers.view"><CustomerDetail /></ProtectedRoute>
        } />

        <Route path="/suppliers" element={
          <ProtectedRoute permission="suppliers.view"><Suppliers /></ProtectedRoute>
        } />

        <Route path="/employees" element={
          <ProtectedRoute permission="employees.view"><Employees /></ProtectedRoute>
        } />

        <Route path="/reports" element={
          <ProtectedRoute permission="reports.view"><Reports /></ProtectedRoute>
        } />

        <Route path="/settings" element={
          <ProtectedRoute permission="settings.view"><Settings /></ProtectedRoute>
        } />
        <Route path="/settings/users" element={
          <ProtectedRoute permission="users.view"><Users /></ProtectedRoute>
        } />
        <Route path="/settings/audit-logs" element={
          <ProtectedRoute permission="audit_logs.view"><AuditLogs /></ProtectedRoute>
        } />

        <Route path="/notifications" element={
          <ProtectedRoute permission="notifications.view"><Notifications /></ProtectedRoute>
        } />

        <Route path="/profile" element={<Profile />} />
      </Route>

      {/* UX-09: catch-all 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
