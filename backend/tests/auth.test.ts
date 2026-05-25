import request from 'supertest';
import app from '../src/app';

const BASE = '/api/v1';
const ADMIN = { email: 'admin@pos.com', password: 'Admin@1234' };
const CASHIER = { email: 'cashier@pos.com', password: 'Cashier@1234' };

describe('TC-AUTH — Authentication', () => {

  test('TC-AUTH-001: Login with correct admin credentials returns 200 + accessToken', async () => {
    const res = await request(app).post(`${BASE}/auth/login`).send(ADMIN);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('user');
    expect(res.body.data.user.role).toBe('ADMIN');
  });

  test('TC-AUTH-002: Login with cashier credentials returns correct role', async () => {
    const res = await request(app).post(`${BASE}/auth/login`).send(CASHIER);
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('CASHIER');
  });

  test('TC-AUTH-004: Wrong password returns 401', async () => {
    const res = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ email: ADMIN.email, password: 'wrongpassword' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
    expect(res.body.message.toLowerCase()).toMatch(/incorrect|password|wrong/);
  });

  test('TC-AUTH-005: Unknown email returns 401', async () => {
    const res = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ email: 'nobody@nowhere.com', password: 'anypassword' });
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  test('TC-AUTH-006: Empty email returns 400', async () => {
    const res = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ email: '', password: 'anypassword' });
    expect(res.status).toBe(400);
  });

  test('TC-AUTH-007: Empty password returns 400', async () => {
    const res = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ email: ADMIN.email, password: '' });
    expect(res.status).toBe(400);
  });

  test('TC-AUTH-008: Missing body returns 400', async () => {
    const res = await request(app)
      .post(`${BASE}/auth/login`)
      .send({});
    expect(res.status).toBe(400);
  });

  test('TC-AUTH-009: SQL injection in email is safe and does not return token', async () => {
    const res = await request(app)
      .post(`${BASE}/auth/login`)
      .send({ email: "admin'--", password: "' OR '1'='1" });
    expect(res.status).not.toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/accessToken/);
    const bodyStr = JSON.stringify(res.body).toLowerCase();
    expect(bodyStr).not.toMatch(/sql|syntax|query error/);
  });

  test('TC-AUTH-010: Protected route without token returns 401', async () => {
    const res = await request(app).get(`${BASE}/products`);
    expect(res.status).toBe(401);
  });

  test('TC-AUTH-011: Logout invalidates session (cookie cleared)', async () => {
    const loginRes = await request(app).post(`${BASE}/auth/login`).send(ADMIN);
    const token = loginRes.body.data?.accessToken;
    const cookies = loginRes.headers['set-cookie'];

    const cookieHeader = Array.isArray(cookies) ? cookies.join('; ') : (cookies as unknown as string) || '';
    const logoutRes = await request(app)
      .post(`${BASE}/auth/logout`)
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', cookieHeader);

    expect(logoutRes.status).toBe(200);
    const setCookieHeader = logoutRes.headers['set-cookie'];
    const cookieArr: string[] = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader as unknown as string] : [];
    if (cookieArr.length > 0) {
      // Express clearCookie() uses Expires=epoch rather than Max-Age=0 — accept both forms.
      const refreshCookieCleared = cookieArr.some(
        (c: string) => c.includes('refreshToken') &&
          (c.includes('Max-Age=0') || c.includes('Expires=Thu, 01 Jan 1970') || c.toLowerCase().includes('expires=thu, 01 jan 1970'))
      );
      expect(refreshCookieCleared).toBe(true);
    }
  });

  test('TC-AUTH-012: /auth/profile requires authentication', async () => {
    const res = await request(app).get(`${BASE}/auth/profile`);
    expect(res.status).toBe(401);
  });

  test('TC-AUTH-013: /auth/profile returns user data with valid token', async () => {
    const loginRes = await request(app).post(`${BASE}/auth/login`).send(ADMIN);
    const token = loginRes.body.data?.accessToken;

    const res = await request(app)
      .get(`${BASE}/auth/profile`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('email', ADMIN.email);
  });

});
