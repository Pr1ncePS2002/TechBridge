import request from 'supertest';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { createUser, ensureSystemCategories, getApp, wipe } from './helpers';

afterAll(async () => {
  await wipe();
  await prisma.$disconnect();
});

describe('Transactions', () => {
  it('preserves 2dp precision on amount', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        type: 'EXPENSE',
        amount: '123.45',
        categoryId: cat.id,
        date: new Date().toISOString(),
      });
    expect(res.status).toBe(201);
    expect(String(res.body.amount)).toBe('123.45');
  });

  it('rejects more than 2 decimal places', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'EXPENSE', amount: 1.234, categoryId: cat.id, date: new Date().toISOString() });
    expect(res.status).toBe(400);
  });

  it('cursor-paginates through results', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    // make 5 rows so a limit=2 page yields cleanly
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/transactions')
        .set('Authorization', `Bearer ${user.accessToken}`)
        .send({
          type: 'EXPENSE',
          amount: i + 1,
          categoryId: cat.id,
          date: new Date(Date.now() - i * 86_400_000).toISOString(),
        });
    }

    const page1 = await request(app)
      .get('/api/transactions?limit=2')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(page1.body.items.length).toBe(2);
    expect(page1.body.hasMore).toBe(true);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app)
      .get(`/api/transactions?limit=2&cursor=${page1.body.nextCursor}`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(page2.body.items.length).toBe(2);
    expect(page2.body.items[0].id).not.toBe(page1.body.items[1].id);
  });

  it('soft-deletes (deletedAt set, row stays in DB)', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'EXPENSE', amount: 9, categoryId: cat.id, date: new Date().toISOString() });

    const del = await request(app)
      .delete(`/api/transactions/${created.body.id}`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(del.status).toBe(204);

    const row = await prisma.transaction.findUnique({ where: { id: created.body.id } });
    expect(row?.deletedAt).toBeTruthy();

    const list = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(list.body.items.find((t: { id: string }) => t.id === created.body.id)).toBeUndefined();
  });

  it('filters by type and search', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        type: 'INCOME',
        amount: 1000,
        categoryId: cat.id,
        description: 'salary april',
        date: new Date().toISOString(),
      });
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        type: 'EXPENSE',
        amount: 50,
        categoryId: cat.id,
        description: 'groceries',
        date: new Date().toISOString(),
      });

    const incomeOnly = await request(app)
      .get('/api/transactions?type=INCOME')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(incomeOnly.body.items.every((t: { type: string }) => t.type === 'INCOME')).toBe(true);

    const search = await request(app)
      .get('/api/transactions?search=salary')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(search.body.items.length).toBeGreaterThanOrEqual(1);
    expect(search.body.items[0].description).toMatch(/salary/i);
  });
});
