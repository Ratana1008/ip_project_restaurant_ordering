import { accounts, bearer, startApp, type TestApp } from './helpers.js';

// Runs against the restaurant_test database (see .env.test), reset before every test.
// Seed: 6 users, 4 categories, 13 menu items (item 6 is unavailable), 8 orders.
describe('Restaurant API (e2e)', () => {
  let ctx: TestApp;
  beforeEach(async () => {
    ctx = await startApp();
  });
  afterEach(() => ctx.app.close());

  const as = async (email: string) => bearer(ctx.http, email);

  describe('auth', () => {
    const lina = { name: 'Lina', email: 'Lina@Example.com', password: 'a-long-password' };

    it('POST /auth/register creates a customer, returns a token and never the hash', async () => {
      const res = await ctx.http.post('/auth/register').send(lina).expect(201);
      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({ id: 7, email: 'lina@example.com', role: 'customer' });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      expect(JSON.stringify(res.body)).not.toContain('a-long-password');
    });

    it('POST /auth/register answers 409 for an email that is taken', async () => {
      await ctx.http.post('/auth/register').send({ ...lina, email: accounts.sokha }).expect(409);
    });

    it('POST /auth/register answers 400 for a short password and a bad email', async () => {
      const res = await ctx.http
        .post('/auth/register')
        .send({ name: 'Lina', email: 'not-an-email', password: 'short' })
        .expect(400);
      expect(res.body.message.join(' ')).toMatch(/email/);
      expect(res.body.message.join(' ')).toMatch(/password/);
    });

    it('POST /auth/login returns a token that works', async () => {
      const login = await ctx.http
        .post('/auth/login')
        .send({ email: 'SOKHA@example.com', password: 'password123' })
        .expect(200);
      await ctx.http
        .get('/orders')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200);
    });

    it('POST /auth/login answers 401 for a wrong password', async () => {
      const res = await ctx.http
        .post('/auth/login')
        .send({ email: accounts.sokha, password: 'wrong-password' })
        .expect(401);
      expect(res.body.message).toBe('Wrong email or password.');
    });
  });

  describe('POST /orders', () => {
    const beefTwice = { items: [{ menuItemId: 5, quantity: 2 }] };

    it('places an order: the server sets the owner, the prices and the total', async () => {
      const res = await ctx.http
        .post('/orders')
        .set('Authorization', await as(accounts.sokha))
        .send(beefTwice)
        .expect(201);
      expect(res.body).toMatchObject({ id: 9, userId: 1, status: 'pending', total: 16 });
      expect(res.body.orderItems[0]).toMatchObject({
        menuItemId: 5,
        quantity: 2,
        unitPrice: 8,
        menuItem: { name: 'Beef lok lak' },
      });
    });

    it('answers 401 without a token', async () => {
      await ctx.http.post('/orders').send(beefTwice).expect(401);
    });

    it('answers 403 for a chef: only customers place orders', async () => {
      await ctx.http
        .post('/orders')
        .set('Authorization', await as(accounts.vanna))
        .send(beefTwice)
        .expect(403);
    });

    it('answers 400 for an empty order, a quantity of 0, and unknown fields', async () => {
      const auth = await as(accounts.sokha);
      await ctx.http.post('/orders').set('Authorization', auth).send({ items: [] }).expect(400);
      await ctx.http
        .post('/orders')
        .set('Authorization', auth)
        .send({ items: [{ menuItemId: 5, quantity: 0 }] })
        .expect(400);
      await ctx.http
        .post('/orders')
        .set('Authorization', auth)
        .send({ ...beefTwice, total: 1 }) // the client may not set the total
        .expect(400);
    });

    it('answers 400 for an unavailable item and for an unknown item', async () => {
      const auth = await as(accounts.sokha);
      const unavailable = await ctx.http
        .post('/orders')
        .set('Authorization', auth)
        .send({ items: [{ menuItemId: 6, quantity: 1 }] })
        .expect(400);
      expect(unavailable.body.message).toMatch(/not available/);
      await ctx.http
        .post('/orders')
        .set('Authorization', auth)
        .send({ items: [{ menuItemId: 999, quantity: 1 }] })
        .expect(400);
    });
  });

  describe('reading orders', () => {
    it("GET /orders gives a customer only their own orders, newest first", async () => {
      const res = await ctx.http
        .get('/orders')
        .set('Authorization', await as(accounts.sokha))
        .expect(200);
      expect(res.body.items.map((o: { id: number }) => o.id)).toEqual([1, 3, 6]);
      expect(res.body.total).toBe(3);
    });

    it('GET /orders gives the chef only the active queue', async () => {
      const res = await ctx.http
        .get('/orders')
        .set('Authorization', await as(accounts.vanna))
        .expect(200);
      expect(res.body.items.map((o: { id: number }) => o.id)).toEqual([4, 1, 2, 5, 3]);
    });

    it('GET /orders answers 401 without a token', async () => {
      await ctx.http.get('/orders').expect(401);
    });

    it("GET /orders/:id answers 403 for someone else's order, and 200 for the chef", async () => {
      await ctx.http
        .get('/orders/2')
        .set('Authorization', await as(accounts.sokha))
        .expect(403);
      await ctx.http
        .get('/orders/2')
        .set('Authorization', await as(accounts.vanna))
        .expect(200);
    });

    it('GET /orders/:id answers 404 for an order that does not exist, 400 for a bad id', async () => {
      const auth = await as(accounts.ratana);
      await ctx.http.get('/orders/999').set('Authorization', auth).expect(404);
      await ctx.http.get('/orders/abc').set('Authorization', auth).expect(400);
    });
  });

  describe('PATCH /orders/:id/status', () => {
    const patch = async (id: number, status: string, email: string) =>
      ctx.http
        .patch(`/orders/${id}/status`)
        .set('Authorization', await as(email))
        .send({ status });

    it('lets the chef move an order one step', async () => {
      const res = await patch(1, 'preparing', accounts.vanna).then((r) => r);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('preparing');
    });

    it('answers 401 without a token', async () => {
      await ctx.http.patch('/orders/1/status').send({ status: 'preparing' }).expect(401);
    });

    it('answers 403 for a customer', async () => {
      expect((await patch(1, 'preparing', accounts.sokha)).status).toBe(403);
    });

    it('answers 409 when a step is skipped, or the order is already completed', async () => {
      expect((await patch(1, 'ready', accounts.vanna)).status).toBe(409);
      expect((await patch(6, 'completed', accounts.vanna)).status).toBe(409);
    });

    it('answers 400 for a status that does not exist', async () => {
      expect((await patch(1, 'bogus', accounts.vanna)).status).toBe(400);
    });
  });

  describe('POST /orders/:id/cancel', () => {
    const cancel = async (id: number, email?: string) => {
      const req = ctx.http.post(`/orders/${id}/cancel`);
      return email ? req.set('Authorization', await as(email)) : req;
    };

    it('lets the owner cancel a pending order', async () => {
      const res = await cancel(1, accounts.sokha);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('cancelled');
    });

    it('answers 401 without a token', async () => {
      expect((await cancel(1)).status).toBe(401);
    });

    it("answers 403 for someone else's order and for a chef", async () => {
      expect((await cancel(2, accounts.sokha)).status).toBe(403);
      expect((await cancel(1, accounts.vanna)).status).toBe(403);
    });

    it('answers 409 when the order is no longer pending', async () => {
      expect((await cancel(3, accounts.sokha)).status).toBe(409); // order 3 is ready
    });

    it('answers 404 for an order that does not exist', async () => {
      expect((await cancel(999, accounts.sokha)).status).toBe(404);
    });
  });

  describe('menu items (admin)', () => {
    const newItem = { name: 'Lort cha', description: 'Short noodles', price: 3, categoryId: 1 };

    it('POST /menu-items lets the admin add an item', async () => {
      const res = await ctx.http
        .post('/menu-items')
        .set('Authorization', await as(accounts.ratana))
        .send(newItem)
        .expect(201);
      expect(res.body).toMatchObject({ id: 14, name: 'Lort cha', price: 3, isAvailable: true });
    });

    it('POST /menu-items answers 401 without a token and 403 for a customer or chef', async () => {
      await ctx.http.post('/menu-items').send(newItem).expect(401);
      await ctx.http
        .post('/menu-items')
        .set('Authorization', await as(accounts.sokha))
        .send(newItem)
        .expect(403);
      await ctx.http
        .post('/menu-items')
        .set('Authorization', await as(accounts.vanna))
        .send(newItem)
        .expect(403);
    });

    it('POST /menu-items answers 400 for a bad price, a missing name and an unknown category', async () => {
      const auth = await as(accounts.ratana);
      await ctx.http.post('/menu-items').set('Authorization', auth).send({ ...newItem, price: -1 }).expect(400);
      await ctx.http.post('/menu-items').set('Authorization', auth).send({ ...newItem, price: 1.999 }).expect(400);
      await ctx.http.post('/menu-items').set('Authorization', auth).send({ ...newItem, name: '' }).expect(400);
      await ctx.http.post('/menu-items').set('Authorization', auth).send({ ...newItem, categoryId: 99 }).expect(400);
    });

    it('PATCH /menu-items/:id changes the price, and answers 404 for an unknown item', async () => {
      const auth = await as(accounts.ratana);
      const res = await ctx.http.patch('/menu-items/4').set('Authorization', auth).send({ price: 9 }).expect(200);
      expect(res.body.price).toBe(9);
      await ctx.http.patch('/menu-items/999').set('Authorization', auth).send({ price: 9 }).expect(404);
    });

    it('DELETE hides an item that past orders use, and deletes one that nothing uses', async () => {
      const auth = await as(accounts.ratana);
      const hidden = await ctx.http.delete('/menu-items/5').set('Authorization', auth).expect(200);
      expect(hidden.body).toMatchObject({ id: 5, isAvailable: false }); // order 2 and 7 use it

      const created = await ctx.http.post('/menu-items').set('Authorization', auth).send(newItem).expect(201);
      await ctx.http.delete(`/menu-items/${created.body.id}`).set('Authorization', auth).expect(204);
      await ctx.http.get(`/menu-items/${created.body.id}`).expect(404);
    });

    it('DELETE answers 403 for a customer and 404 for an unknown item', async () => {
      await ctx.http.delete('/menu-items/4').set('Authorization', await as(accounts.sokha)).expect(403);
      await ctx.http.delete('/menu-items/999').set('Authorization', await as(accounts.ratana)).expect(404);
    });
  });

  describe('categories (admin)', () => {
    it('POST /categories adds one, and answers 409 for a name that is taken', async () => {
      const auth = await as(accounts.ratana);
      await ctx.http.post('/categories').set('Authorization', auth).send({ name: 'Salads' }).expect(201);
      await ctx.http.post('/categories').set('Authorization', auth).send({ name: 'Mains' }).expect(409);
    });

    it('POST /categories answers 403 for a customer and 400 for a short name', async () => {
      await ctx.http.post('/categories').set('Authorization', await as(accounts.sokha)).send({ name: 'Salads' }).expect(403);
      await ctx.http.post('/categories').set('Authorization', await as(accounts.ratana)).send({ name: 'A' }).expect(400);
    });

    it('DELETE answers 409 while the category has menu items, and 204 when it is empty', async () => {
      const auth = await as(accounts.ratana);
      await ctx.http.delete('/categories/2').set('Authorization', auth).expect(409);
      const created = await ctx.http.post('/categories').set('Authorization', auth).send({ name: 'Salads' }).expect(201);
      await ctx.http.delete(`/categories/${created.body.id}`).set('Authorization', auth).expect(204);
    });
  });
});
