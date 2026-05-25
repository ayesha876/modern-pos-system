export const ROLES = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  CASHIER: 'CASHIER',
  INVENTORY_STAFF: 'INVENTORY_STAFF',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS: Record<string, Role[]> = {
  // ── Dashboard ──────────────────────────────────────────────────────────────
  'dashboard.view': [ROLES.ADMIN, ROLES.MANAGER],

  // ── POS / Sales ────────────────────────────────────────────────────────────
  'pos.use': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER],
  'sales.view': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER],
  'sales.create': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER],
  'sales.refund': [ROLES.ADMIN, ROLES.MANAGER],
  'sales.void': [ROLES.ADMIN, ROLES.MANAGER],
  'sales.apply_discount': [ROLES.ADMIN, ROLES.MANAGER],

  // ── Products ───────────────────────────────────────────────────────────────
  'products.view': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER, ROLES.INVENTORY_STAFF],
  'products.create': [ROLES.ADMIN, ROLES.MANAGER, ROLES.INVENTORY_STAFF],
  'products.edit': [ROLES.ADMIN, ROLES.MANAGER, ROLES.INVENTORY_STAFF],
  'products.delete': [ROLES.ADMIN, ROLES.MANAGER],
  'products.import': [ROLES.ADMIN, ROLES.MANAGER],

  // ── Inventory ──────────────────────────────────────────────────────────────
  'inventory.view': [ROLES.ADMIN, ROLES.MANAGER, ROLES.INVENTORY_STAFF],
  'inventory.adjust_stock': [ROLES.ADMIN, ROLES.MANAGER, ROLES.INVENTORY_STAFF],
  'inventory.purchase_orders.view': [ROLES.ADMIN, ROLES.MANAGER, ROLES.INVENTORY_STAFF],
  'inventory.purchase_orders.create': [ROLES.ADMIN, ROLES.MANAGER],
  'inventory.transfers': [ROLES.ADMIN, ROLES.MANAGER],

  // ── Customers ──────────────────────────────────────────────────────────────
  'customers.view': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER],
  'customers.create': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER],
  'customers.edit': [ROLES.ADMIN, ROLES.MANAGER],
  'customers.delete': [ROLES.ADMIN],

  // ── Suppliers ──────────────────────────────────────────────────────────────
  'suppliers.view': [ROLES.ADMIN, ROLES.MANAGER],
  'suppliers.create': [ROLES.ADMIN, ROLES.MANAGER],
  'suppliers.edit': [ROLES.ADMIN, ROLES.MANAGER],
  'suppliers.delete': [ROLES.ADMIN],

  // ── Employees ──────────────────────────────────────────────────────────────
  'employees.view': [ROLES.ADMIN, ROLES.MANAGER],
  'employees.create': [ROLES.ADMIN, ROLES.MANAGER],
  'employees.edit': [ROLES.ADMIN, ROLES.MANAGER],
  'employees.delete': [ROLES.ADMIN, ROLES.MANAGER],
  'employees.payroll': [ROLES.ADMIN],

  // ── Reports ────────────────────────────────────────────────────────────────
  'reports.view': [ROLES.ADMIN, ROLES.MANAGER],
  'reports.export': [ROLES.ADMIN, ROLES.MANAGER],

  // ── Settings ───────────────────────────────────────────────────────────────
  'settings.view': [ROLES.ADMIN],
  'settings.edit': [ROLES.ADMIN],
  'audit_logs.view': [ROLES.ADMIN],

  // ── User Management ────────────────────────────────────────────────────────
  'users.view': [ROLES.ADMIN],
  'users.create': [ROLES.ADMIN],
  'users.edit': [ROLES.ADMIN],
  'users.delete': [ROLES.ADMIN],
  'users.reset_password': [ROLES.ADMIN],

  // ── Notifications ──────────────────────────────────────────────────────────
  'notifications.view': [ROLES.ADMIN, ROLES.MANAGER, ROLES.CASHIER, ROLES.INVENTORY_STAFF],
};

export const hasPermission = (userRole: string | undefined, permission: string): boolean => {
  if (!userRole) return false;
  const allowed = PERMISSIONS[permission];
  if (!allowed) return false;
  return allowed.includes(userRole as Role);
};
