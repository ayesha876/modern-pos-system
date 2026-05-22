export interface PaginatedMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginatedMeta;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export type UserRole = 'ADMIN' | 'MANAGER' | 'CASHIER' | 'INVENTORY_STAFF';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  storeId: string;
  storeName?: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  barcode?: string;
  sellingPrice: number;
  costPrice: number;
  status: 'ACTIVE' | 'INACTIVE' | 'DISCONTINUED';
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  inventory: { quantity: number; warehouseId: string }[];
  taxRate: number;
  unit: string;
  minStock: number;
  imageUrls?: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  loyaltyPoints: number;
  loyaltyTier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  totalPurchases: number;
  totalOrders: number;
  createdAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone: string;
  address?: string;
  city?: string;
  country?: string;
  paymentTerms: string;
  isActive: boolean;
  createdAt: string;
}

export interface Employee {
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  position: string;
  department?: string;
  salary?: number;
  hireDate: string;
  isActive: boolean;
}

export interface SaleItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  discountAmount: number;
  taxAmount: number;
  costPrice: number;
}

export interface CartItem extends SaleItem {
  product: Product;
}
