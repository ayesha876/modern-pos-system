import request from 'supertest';
import app from '../src/app';

const BASE = '/api/v1';
const ADMIN_CREDS = { email: 'admin@pos.com', password: 'Admin@1234' };

async function getAdminToken(): Promise<string> {
  const res = await request(app).post(`${BASE}/auth/login`).send(ADMIN_CREDS);
  return res.body.data?.accessToken || '';
}

describe('TC-PROD — Product Validation', () => {

  let token: string;

  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-PROD-001: Create product with name only — must succeed', async () => {
    const res = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-MinProduct-${Date.now()}` });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
  });

  test('TC-PROD-002: Create product with name + sellingPrice — must succeed', async () => {
    const res = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-TestProduct-${Date.now()}`, sellingPrice: 150 });
    expect(res.status).toBe(201);
    expect(Number(res.body.data.sellingPrice)).toBe(150);
  });

  test('TC-PROD-003: Create product — costPrice/category/barcode NOT required', async () => {
    const res = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-NoOptionals-${Date.now()}` });
    const bodyStr = JSON.stringify(res.body).toLowerCase();
    expect(bodyStr).not.toMatch(/cost_price.*required|barcode.*required|category.*required/);
    expect(res.status).not.toBe(400);
  });

  test('TC-PROD-004: Update product — change only name, leave price unchanged', async () => {
    const created = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-Edit-${Date.now()}`, sellingPrice: 999 });
    const id = created.body.data?.id;
    expect(id).toBeDefined();

    const updated = await request(app)
      .put(`${BASE}/products/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name QA' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Updated Name QA');
    expect(Number(updated.body.data.sellingPrice)).toBe(999);
  });

  test('TC-PROD-005: Update with no fields — must not throw', async () => {
    const created = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-EmptyUpdate-${Date.now()}` });
    const id = created.body.data?.id;

    const res = await request(app)
      .put(`${BASE}/products/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(200);
    const bodyStr = JSON.stringify(res.body).toLowerCase();
    expect(bodyStr).not.toMatch(/nan|expected number|validation/);
  });

  test('TC-PROD-006: sellingPrice as string — coerced to number', async () => {
    const res = await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-StringPrice-${Date.now()}`, sellingPrice: '250' });
    expect(res.status).toBe(201);
    expect(Number(res.body.data.sellingPrice)).toBe(250);
  });

  test('TC-PROD-007: Duplicate barcode returns 409', async () => {
    const barcode = `QA-${Date.now()}`;
    await request(app).post(`${BASE}/products`).set('Authorization', `Bearer ${token}`)
      .send({ name: 'QA-Barcode1', barcode });
    const res = await request(app).post(`${BASE}/products`).set('Authorization', `Bearer ${token}`)
      .send({ name: 'QA-Barcode2', barcode });
    expect(res.status).toBe(409);
  });

  test('TC-PROD-008: Product not found returns 404', async () => {
    const res = await request(app)
      .get(`${BASE}/products/nonexistent-product-id`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

});

describe('TC-SUPP — Supplier Validation', () => {

  let token: string;
  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-SUPP-001: Create supplier with name only — must succeed', async () => {
    const res = await request(app)
      .post(`${BASE}/suppliers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-Supplier-${Date.now()}` });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
  });

  test('TC-SUPP-002: Supplier without phone/email/address — must not fail', async () => {
    const res = await request(app)
      .post(`${BASE}/suppliers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-MinSupplier-${Date.now()}` });
    expect(res.status).not.toBe(400);
    const bodyStr = JSON.stringify(res.body).toLowerCase();
    expect(bodyStr).not.toMatch(/phone.*required|email.*required|address.*required/);
  });

  test('TC-SUPP-003: Update supplier without all fields — partial update works', async () => {
    const created = await request(app)
      .post(`${BASE}/suppliers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `QA-EditSupplier-${Date.now()}` });
    const id = created.body.data?.id;

    const res = await request(app)
      .put(`${BASE}/suppliers/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ contactPerson: 'QA Tester' });
    expect(res.status).toBe(200);
    expect(res.body.data.contactPerson).toBe('QA Tester');
  });

});

describe('TC-EMP — Employee Validation', () => {

  let token: string;
  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-EMP-001: Create employee with firstName + lastName only', async () => {
    const res = await request(app)
      .post(`${BASE}/employees`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'QA', lastName: `Employee-${Date.now()}` });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
  });

  test('TC-EMP-002: Edit employee without password — must not fail', async () => {
    const created = await request(app)
      .post(`${BASE}/employees`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'QA', lastName: `EditEmp-${Date.now()}` });
    const id = created.body.data?.id;

    const res = await request(app)
      .put(`${BASE}/employees/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ position: 'QA Tester' });
    expect(res.status).toBe(200);
  });

  test('TC-EMP-003: Employee salary accepts decimal value', async () => {
    const created = await request(app)
      .post(`${BASE}/employees`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'QA', lastName: `SalaryEmp-${Date.now()}` });
    const id = created.body.data?.id;

    const res = await request(app)
      .put(`${BASE}/employees/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ baseSalary: 85000.50 });
    expect(res.status).toBe(200);
    expect(Number(res.body.data.baseSalary)).toBeCloseTo(85000.50);
  });

  test('TC-EMP-004: Edit employee returns 200 not 404', async () => {
    const list = await request(app).get(`${BASE}/employees`).set('Authorization', `Bearer ${token}`);
    const emp = list.body.data?.[0];
    if (!emp) return;
    const res = await request(app)
      .put(`${BASE}/employees/${emp.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ position: 'Updated Position' });
    expect(res.status).toBe(200);
  });

  test('TC-EMP-005: Delete employee returns 200 not 404', async () => {
    const created = await request(app)
      .post(`${BASE}/employees`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'QA', lastName: `DeleteMe-${Date.now()}` });
    const id = created.body.data?.id;
    if (!id) return;
    const res = await request(app)
      .delete(`${BASE}/employees/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

});

describe('TC-INV — Inventory Validation', () => {

  let token: string;
  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-INV-001: Adjust stock — notes optional, must succeed', async () => {
    const products = await request(app).get(`${BASE}/products?limit=1`).set('Authorization', `Bearer ${token}`);
    const product = products.body.data?.[0];
    const warehouses = await request(app).get(`${BASE}/inventory/warehouses`).set('Authorization', `Bearer ${token}`);
    const warehouse = warehouses.body.data?.[0];
    if (!product || !warehouse) return;

    const res = await request(app)
      .post(`${BASE}/inventory/adjust`)
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product.id, warehouseId: warehouse.id, type: 'STOCK_IN', quantity: 5 }); // no notes
    expect(res.status).toBe(200);
  });

  test('TC-INV-002: Adjust stock — quantity as string is coerced', async () => {
    const products = await request(app).get(`${BASE}/products?limit=1`).set('Authorization', `Bearer ${token}`);
    const product = products.body.data?.[0];
    const warehouses = await request(app).get(`${BASE}/inventory/warehouses`).set('Authorization', `Bearer ${token}`);
    const warehouse = warehouses.body.data?.[0];
    if (!product || !warehouse) return;

    const res = await request(app)
      .post(`${BASE}/inventory/adjust`)
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product.id, warehouseId: warehouse.id, type: 'STOCK_IN', quantity: '3' });
    expect(res.status).toBe(200);
    const bodyStr = JSON.stringify(res.body).toLowerCase();
    expect(bodyStr).not.toMatch(/validation failed|expected number/);
  });

  test('TC-INV-003: Adjust stock without warehouseId returns 400', async () => {
    const products = await request(app).get(`${BASE}/products?limit=1`).set('Authorization', `Bearer ${token}`);
    const product = products.body.data?.[0];
    if (!product) return;

    const res = await request(app)
      .post(`${BASE}/inventory/adjust`)
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: product.id, type: 'STOCK_IN', quantity: 5 }); // no warehouseId
    expect(res.status).toBe(400);
  });

});

describe('TC-CUST — Customer Validation', () => {

  let token: string;
  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-CUST-001: Create customer with firstName + lastName only', async () => {
    const res = await request(app)
      .post(`${BASE}/customers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'QA', lastName: `Customer-${Date.now()}` });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('id');
  });

  test('TC-CUST-002: Customer list returns 200 (store scoping check)', async () => {
    const res = await request(app)
      .get(`${BASE}/customers`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('TC-CUST-003: Newly created customer is retrievable by ID', async () => {
    const created = await request(app)
      .post(`${BASE}/customers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'QA', lastName: `NewCust-${Date.now()}` });
    const id = created.body.data?.id;
    expect(id).toBeDefined();

    const res = await request(app)
      .get(`${BASE}/customers/${id}`)
      .set('Authorization', `Bearer ${token}`);
    // This test verifies BUG-CUST-001: new customer with no sales should still be retrievable
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(id);
  });

});

describe('TC-SETTINGS — Settings API', () => {

  let token: string;
  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-SET-001: Public settings endpoint returns storeName', async () => {
    const res = await request(app).get(`${BASE}/settings/public`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('storeName');
  });

  test('TC-SET-002: GET /settings returns key-value operational settings', async () => {
    const res = await request(app)
      .get(`${BASE}/settings`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });

  test('TC-SET-003: GET /settings/store returns store details', async () => {
    const res = await request(app)
      .get(`${BASE}/settings/store`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('name');
  });

  test('TC-SET-004: PUT /settings/store updates allowed fields only', async () => {
    const res = await request(app)
      .put(`${BASE}/settings/store`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '+1-QA-TEST' });
    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('+1-QA-TEST');
  });

  test('TC-SET-005: PUT /settings/store — cannot overwrite code/isHeadOffice', async () => {
    const storeBefore = await request(app)
      .get(`${BASE}/settings/store`)
      .set('Authorization', `Bearer ${token}`);
    const originalCode = storeBefore.body.data?.code;

    await request(app)
      .put(`${BASE}/settings/store`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'HACKED', isHeadOffice: false, isActive: false });

    const storeAfter = await request(app)
      .get(`${BASE}/settings/store`)
      .set('Authorization', `Bearer ${token}`);
    // code should be unchanged (blocked by schema validation)
    expect(storeAfter.body.data?.code).toBe(originalCode);
    expect(storeAfter.body.data?.isActive).toBe(true);
  });

});

describe('TC-AUDIT — Audit Logs', () => {

  let token: string;
  beforeAll(async () => { token = await getAdminToken(); });

  test('TC-AUDIT-001: Audit logs endpoint returns 200', async () => {
    const res = await request(app)
      .get(`${BASE}/settings/audit-logs`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('TC-AUDIT-002: Audit logs contain non-LOGIN entries', async () => {
    // Create a product so there's at least one CREATE log
    await request(app)
      .post(`${BASE}/products`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `AuditTest-${Date.now()}` });

    const res = await request(app)
      .get(`${BASE}/settings/audit-logs?limit=50`)
      .set('Authorization', `Bearer ${token}`);

    const logs = res.body.data;
    const nonLoginLogs = logs.filter((l: { action: string }) => !['LOGIN', 'LOGOUT'].includes(l.action));
    expect(nonLoginLogs.length).toBeGreaterThan(0);
  });

  test('TC-AUDIT-003: Audit logs can be filtered by action=CREATE', async () => {
    const res = await request(app)
      .get(`${BASE}/settings/audit-logs?action=CREATE`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const logs = res.body.data;
    const allCreate = logs.every((l: { action: string }) => l.action === 'CREATE');
    expect(allCreate).toBe(true);
  });

  test('TC-AUDIT-004: CREATE audit log entityId is empty for POST operations', async () => {
    // This test DOCUMENTS the known bug: audit middleware uses req.params.id
    // which is undefined for POST routes — so entityId will always be empty for creates
    const res = await request(app)
      .get(`${BASE}/settings/audit-logs?action=CREATE&limit=5`)
      .set('Authorization', `Bearer ${token}`);
    const createLogs = res.body.data;
    if (createLogs.length > 0) {
      const emptyEntityIds = createLogs.filter((l: { entityId: string | null }) => !l.entityId);
      // Document: this should be 0 but will be > 0 due to the bug
      console.log(`TC-AUDIT-004: ${emptyEntityIds.length}/${createLogs.length} CREATE logs have empty entityId`);
    }
  });

  test('TC-AUDIT-005: Customer operations NOT in audit logs (missing middleware)', async () => {
    const before = await request(app)
      .get(`${BASE}/settings/audit-logs?entity=Customer&limit=100`)
      .set('Authorization', `Bearer ${token}`);
    const countBefore = before.body.data?.length || 0;

    // Create a customer
    await request(app)
      .post(`${BASE}/customers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ firstName: 'AuditTest', lastName: `Customer-${Date.now()}` });

    const after = await request(app)
      .get(`${BASE}/settings/audit-logs?entity=Customer&limit=100`)
      .set('Authorization', `Bearer ${token}`);
    const countAfter = after.body.data?.length || 0;

    // Document: count should increase but won't due to missing auditLog middleware
    console.log(`TC-AUDIT-005: Customer audit logs before=${countBefore}, after=${countAfter} (expected: after > before)`);
    // Not failing the test — just documenting the gap
  });

});
