import { accounts, bearer, startApp, type TestApp } from './helpers.js';

// Pagination, search and filters, the same error format everywhere, and the API docs
describe('Restaurant API features (e2e)', () => {
  let ctx: TestApp;
  beforeEach(async () => {
    ctx = await startApp();
  });
  afterEach(() => ctx.app.close());

  const as = async (email: string) => bearer(ctx.http, email);
  const ids = (body: { items: { id: number }[] }) => body.items.map((i) => i.id);

  describe('pagination', () => {
    it('every list answers { items, total, page, pageSize }', async () => {
      const auth = await as(accounts.ratana);
      for (const path of ['/menu-items', '/menu-items/manage', '/categories', '/orders']) {
        const res = await ctx.http.get(path).set('Authorization', auth).expect(200);
        expect(Object.keys(res.body).sort()).toEqual(['items', 'page', 'pageSize', 'total']);
        expect(res.body).toMatchObject({ page: 1, pageSize: 10 });
      }
    });

    it('GET /menu-items shows 10 of the 12 available items, then the last 2 on page 2', async () => {
      const first = await ctx.http.get('/menu-items').expect(200);
      expect(first.body.items).toHaveLength(10);
      expect(first.body.total).toBe(12); // item 6 is unavailable
      const second = await ctx.http.get('/menu-items?page=2').expect(200);
      expect(ids(second.body)).toEqual([12, 13]);
    });

    it('a page past the end is empty, not an error', async () => {
      const res = await ctx.http.get('/menu-items?page=9').expect(200);
      expect(res.body).toMatchObject({ items: [], total: 12, page: 9 });
    });

    it('GET /orders pages a customer\'s orders', async () => {
      const auth = await as(accounts.sokha);
      const first = await ctx.http.get('/orders?pageSize=2').set('Authorization', auth).expect(200);
      expect(ids(first.body)).toEqual([1, 3]);
      expect(first.body.total).toBe(3);
      const second = await ctx.http.get('/orders?pageSize=2&page=2').set('Authorization', auth).expect(200);
      expect(ids(second.body)).toEqual([6]);
    });

    it('answers 400 for page and pageSize values that make no sense', async () => {
      for (const query of ['page=0', 'page=abc', 'pageSize=0', 'pageSize=500', 'pageSize=1.5']) {
        await ctx.http.get(`/menu-items?${query}`).expect(400);
      }
    });
  });

  describe('search and filters', () => {
    it('?q= searches the name and the description, ignoring upper and lower case', async () => {
      const res = await ctx.http.get('/menu-items?q=FISH').expect(200);
      expect(ids(res.body)).toEqual([4, 8]); // Fish amok, and Samlor korko (a fish stew)
    });

    it('?categoryId= filters by category and keeps the total right', async () => {
      const res = await ctx.http.get('/menu-items?categoryId=2').expect(200);
      expect(ids(res.body)).toEqual([4, 5, 7, 8]); // item 6 is unavailable
      expect(res.body.total).toBe(4);
    });

    it('search, category and paging work together', async () => {
      const both = await ctx.http.get('/menu-items?q=coconut&categoryId=3').expect(200);
      expect(ids(both.body)).toEqual([10]);
      const paged = await ctx.http.get('/menu-items?q=coconut&pageSize=2&page=2').expect(200);
      expect(ids(paged.body)).toEqual([13]);
      expect(paged.body.total).toBe(3);
    });

    it('?sort=price&order=desc sorts the whole list before it is paged', async () => {
      const res = await ctx.http.get('/menu-items?sort=price&order=desc&pageSize=4').expect(200);
      expect(ids(res.body)).toEqual([5, 4, 8, 7]);
    });

    it('answers 400 for a sort field or order that does not exist', async () => {
      await ctx.http.get('/menu-items?sort=secret').expect(400);
      await ctx.http.get('/menu-items?order=sideways').expect(400);
    });

    it('GET /menu-items/manage can list only the unavailable items', async () => {
      const res = await ctx.http
        .get('/menu-items/manage?available=false')
        .set('Authorization', await as(accounts.ratana))
        .expect(200);
      expect(ids(res.body)).toEqual([6]);
    });

    it('GET /orders?status= filters, and a chef still sees only the active queue', async () => {
      const admin = await ctx.http
        .get('/orders?status=completed')
        .set('Authorization', await as(accounts.ratana))
        .expect(200);
      expect(ids(admin.body)).toEqual([6, 7]);
      const chefReady = await ctx.http
        .get('/orders?status=ready')
        .set('Authorization', await as(accounts.vanna))
        .expect(200);
      expect(ids(chefReady.body)).toEqual([3]);
      const chefCompleted = await ctx.http
        .get('/orders?status=completed')
        .set('Authorization', await as(accounts.vanna))
        .expect(200);
      expect(chefCompleted.body.total).toBe(0);
    });

    it('GET /orders answers 400 for a status that does not exist', async () => {
      await ctx.http.get('/orders?status=bogus').set('Authorization', await as(accounts.ratana)).expect(400);
    });
  });

  describe('one error format', () => {
    // Every error has { statusCode, message, error }, and statusCode matches the HTTP status
    async function expectErrorShape(res: { status: number; body: Record<string, unknown> }, status: number) {
      expect(res.status).toBe(status);
      expect(Object.keys(res.body).sort()).toEqual(['error', 'message', 'statusCode']);
      expect(res.body.statusCode).toBe(status);
    }

    it('400, 401, 403, 404 and 409 all look the same', async () => {
      const admin = await as(accounts.ratana);
      const sokha = await as(accounts.sokha);
      await expectErrorShape(await ctx.http.get('/menu-items?page=0'), 400);
      await expectErrorShape(await ctx.http.get('/orders'), 401);
      await expectErrorShape(await ctx.http.post('/categories').set('Authorization', sokha).send({ name: 'Salads' }), 403);
      await expectErrorShape(await ctx.http.get('/menu-items/999'), 404);
      await expectErrorShape(await ctx.http.post('/categories').set('Authorization', admin).send({ name: 'Mains' }), 409);
    });

    it('a route that does not exist has the same shape too', async () => {
      await expectErrorShape(await ctx.http.get('/no-such-route'), 404);
    });
  });

  describe('API documentation', () => {
    it('GET /docs-json describes the routes and the Bearer login', async () => {
      const res = await ctx.http.get('/docs-json').expect(200);
      expect(Object.keys(res.body.paths)).toEqual(
        expect.arrayContaining(['/orders', '/menu-items', '/auth/login', '/categories']),
      );
      expect(res.body.components.securitySchemes.bearer).toMatchObject({ type: 'http', scheme: 'bearer' });
    });
  });
});
