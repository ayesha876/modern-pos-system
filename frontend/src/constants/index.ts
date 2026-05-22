export const APP_NAME = 'POS System';
export const API_BASE_URL = '/api/v1';
export const DEFAULT_PAGE_SIZE = 20;
export const DEBOUNCE_DELAY_MS = 300;

export const USER_ROLES = ['ADMIN', 'MANAGER', 'CASHIER', 'INVENTORY_STAFF'] as const;

export const LOYALTY_TIER_COLORS: Record<string, string> = {
  BRONZE: 'bg-amber-100 text-amber-800',
  SILVER: 'bg-gray-100 text-gray-700',
  GOLD: 'bg-yellow-100 text-yellow-800',
  PLATINUM: 'bg-purple-100 text-purple-800',
};

export const PAYMENT_METHODS = ['CASH', 'CARD', 'MOBILE', 'BANK_TRANSFER', 'CREDIT'] as const;

export const STOCK_MOVEMENT_TYPES = [
  { value: 'STOCK_IN', label: 'Stock In' },
  { value: 'STOCK_OUT', label: 'Stock Out' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
  { value: 'DAMAGE', label: 'Damage' },
  { value: 'EXPIRED', label: 'Expired' },
] as const;

export const PAYMENT_TERMS_OPTIONS = [
  { value: 'IMMEDIATE', label: 'Immediate' },
  { value: 'NET_15', label: 'Net 15' },
  { value: 'NET_30', label: 'Net 30' },
  { value: 'NET_60', label: 'Net 60' },
  { value: 'NET_90', label: 'Net 90' },
] as const;

export const PRODUCT_STATUSES = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'DISCONTINUED', label: 'Discontinued' },
] as const;

export const DEPARTMENTS = ['Management', 'Sales', 'Inventory', 'Finance', 'HR'] as const;

export const DEPT_COLORS: Record<string, string> = {
  Management: 'bg-purple-100 text-purple-700',
  Sales: 'bg-blue-100 text-blue-700',
  Inventory: 'bg-amber-100 text-amber-700',
  Finance: 'bg-green-100 text-green-700',
  HR: 'bg-pink-100 text-pink-700',
};
