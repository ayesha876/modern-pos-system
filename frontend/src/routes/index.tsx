import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import Layout from '../layouts/Layout';

import Login from '../pages/auth/Login';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';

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

const PrivateRoute = ({ children, roles }: { children: React.ReactNode; roles?: string[] }) => {
  const { user, isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && user && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

export default function AppRoutes() {
  const { isAuthenticated } = useAuthStore();

  return (
    <Routes>
      <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="/dashboard" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER']}><Dashboard /></PrivateRoute>
        } />
        <Route path="/pos" element={<POSScreen />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/new" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER', 'INVENTORY_STAFF']}><ProductForm /></PrivateRoute>
        } />
        <Route path="/products/:id/edit" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER', 'INVENTORY_STAFF']}><ProductForm /></PrivateRoute>
        } />
        <Route path="/inventory" element={<Inventory />} />
        <Route path="/inventory/purchase-orders" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER', 'INVENTORY_STAFF']}><PurchaseOrders /></PrivateRoute>
        } />
        <Route path="/customers" element={<Customers />} />
        <Route path="/customers/:id" element={<CustomerDetail />} />
        <Route path="/suppliers" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER']}><Suppliers /></PrivateRoute>
        } />
        <Route path="/employees" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER']}><Employees /></PrivateRoute>
        } />
        <Route path="/reports" element={
          <PrivateRoute roles={['ADMIN', 'MANAGER']}><Reports /></PrivateRoute>
        } />
        <Route path="/settings" element={
          <PrivateRoute roles={['ADMIN']}><Settings /></PrivateRoute>
        } />
        <Route path="/settings/users" element={
          <PrivateRoute roles={['ADMIN']}><Users /></PrivateRoute>
        } />
        <Route path="/settings/audit-logs" element={
          <PrivateRoute roles={['ADMIN']}><AuditLogs /></PrivateRoute>
        } />
      </Route>

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}
