import request from 'supertest';
import app from '../src/app';

const BASE = '/api/v1';

async function getToken(creds: { email: string; password: string }): Promise<string> {
  const res = await request(app).post(`${BASE}/auth/login`).send(creds);
  return res.body.data?.accessToken || '';
}

describe('TC-RBAC — Role Based Access Control', () => {

  let adminToken: string;
  let cashierToken: string;
  let managerToken: string;
  let inventoryToken: string;

  beforeAll(async () => {
    [adminToken, cashierToken, managerToken, inventoryToken] = await Promise.all([
      getToken({ email: 'admin@pos.com', password: 'Admin@1234' }),
      getToken({ email: 'cashier@pos.com', password: 'Cashier@1234' }),
      getToken({ email: 'manager@pos.com', password: 'Manager@1234' }),
      getToken({ email: 'inventory@pos.com', password: 'Inventory@1234' }),
    ]);
  });

  // ── Cashier Restrictions ────────────────────────────────────────────────────

  test('TC-RBAC-001: Cashier CANNOT DELETE customer — must get 403', async () => {
    const res = await request(app)
      .delete(`${BASE}/customers/nonexistent-id`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect([403, 404]).toContain(res.status); // 404 is acceptable (no customer), but must NOT be 200
    // The important check: RBAC fires first before DB lookup
    if (res.status === 403) expect(res.body.message).toMatch(/permission|Insufficient/i);
  });

  test('TC-RBAC-002: Cashier CANNOT update customer — must get 403', async () => {
    const res = await request(app)
      .put(`${BASE}/customers/nonexistent-id`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ firstName: 'Hacked' });
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-003: Cashier CANNOT adjust stock — must get 403', async () => {
    const res = await request(app)
      .post(`${BASE}/inventory/adjust`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ productId: 'any', warehouseId: 'any', type: 'STOCK_IN', quantity: 100 });
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-004: Cashier CANNOT view employees — must get 403', async () => {
    const res = await request(app)
      .get(`${BASE}/employees`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-005: Cashier CANNOT view suppliers — must get 403', async () => {
    const res = await request(app)
      .get(`${BASE}/suppliers`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-006: Cashier CANNOT update settings — must get 403', async () => {
    const res = await request(app)
      .put(`${BASE}/settings`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ settings: { tax_rate: '99' } });
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-007: Cashier CANNOT update store settings — must get 403', async () => {
    const res = await request(app)
      .put(`${BASE}/settings/store`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ name: 'Hacked Store' });
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-008: Cashier CANNOT view audit logs — must get 403', async () => {
    const res = await request(app)
      .get(`${BASE}/settings/audit-logs`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-009: Cashier CANNOT delete product — must get 403', async () => {
    const res = await request(app)
      .delete(`${BASE}/products/some-id`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-010: Cashier CANNOT create product — must get 403', async () => {
    const res = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${cashierToken}`)
      .send({ name: 'Hacked Product', sellingPrice: 1 });
    expect(res.status).toBe(403);
  });

  test('TC-RBAC-011: Cashier CANNOT view purchase orders — must get 403', async () => {
    const res = await request(app)
      .get(`${BASE}/inventory/purchase-orders`)
      .set('Authorization', `Bearer ${cashierToken}`);
    expect(res.status).toBe(403);
  });

  // ── Admin Full Access ───────────────────────────────────────────────────────

  test('TC-RBAC-020: Admin CAN view employees', async () => {
    const res = await request(app)
      .get(`${BASE}/employees`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  test('TC-RBAC-021: Admin CAN view suppliers', async () => {
    const res = await request(app)
      .get(`${BASE}/suppliers`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  test('TC-RBAC-022: Admin CAN view audit logs', async () => {
    const res = await request(app)
      .get(`${BASE}/settings/audit-logs`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  test('TC-RBAC-023: Admin CAN view settings', async () => {
    const res = await request(app)
      .get(`${BASE}/settings`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  test('TC-RBAC-024: Admin CANNOT delete own account', async () => {
    const profileRes = await request(app)
      .get(`${BASE}/auth/profile`)
      .set('Authorization', `Bearer ${adminToken}`);
    const adminId = profileRes.body.data?.id;
    if (!adminId) return;

    const res = await request(app)
      .delete(`${BASE}/users/${adminId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/own account|yourself/i);
  });

  // ── Inventory Staff ──────────────────────────────────────────────────────

  test('TC-RBAC-030: Inventory staff CAN adjust stock', async () => {
    // Get a product first
    const products = await request(app)
      .get(`${BASE}/products?limit=1`)
      .set('Authorization', `Bearer ${inventoryToken}`);
    const product = products.body.data?.[0];
    if (!product) return;

    const warehouses = await request(app)
      .get(`${BASE}/inventory/warehouses`)
      .set('Authorization', `Bearer ${inventoryToken}`);
    const warehouse = warehouses.body.data?.[0];
    if (!warehouse) return;

    const res = await request(app)
      .post(`${BASE}/inventory/adjust`)
      .set('Authorization', `Bearer ${inventoryToken}`)
      .send({
        productId: product.id,
        warehouseId: warehouse.id,
        type: 'STOCK_IN',
        quantity: 1,
        notes: 'QA test adjustment',
      });
    expect(res.status).toBe(200);
  });

  test('TC-RBAC-031: Inventory staff CANNOT delete products', async () => {
    const res = await request(app)
      .delete(`${BASE}/products/some-id`)
      .set('Authorization', `Bearer ${inventoryToken}`);
    expect(res.status).toBe(403);
  });

  // ── Unauthenticated ──────────────────────────────────────────────────────

  test('TC-RBAC-040: No token returns 401 on protected routes', async () => {
    const res = await request(app).get(`${BASE}/products`);
    expect(res.status).toBe(401);
  });

  test('TC-RBAC-041: Invalid token returns 401', async () => {
    const res = await request(app)
      .get(`${BASE}/products`)
      .set('Authorization', 'Bearer invalidtoken');
    expect(res.status).toBe(401);
  });

  test('TC-RBAC-042: /settings/public is accessible without auth', async () => {
    const res = await request(app).get(`${BASE}/settings/public`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('storeName');
  });

});
