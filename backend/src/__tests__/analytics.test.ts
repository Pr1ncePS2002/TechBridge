import request from 'supertest';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { createUser, ensureSystemCategories, getApp, wipe } from './helpers';

afterAll(async () => {
  await wipe();
  await prisma.$disconnect();
});

describe('Analytics', () => {
  it('summary returns income, expense, net, savings rate', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();
    const now = new Date();

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'INCOME', amount: 1000, categoryId: cat.id, date: now.toISOString() });
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'EXPENSE', amount: 250, categoryId: cat.id, date: now.toISOString() });

    const res = await request(app)
      .get(`/api/analytics/summary?year=${now.getFullYear()}&month=${now.getMonth() + 1}`)
      .set('Authorization', `Bearer ${user.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.income).toBe(1000);
    expect(res.body.expense).toBe(250);
    expect(res.body.net).toBe(750);
    expect(res.body.savingsRate).toBe(75);
  });

  it('by-category breaks down expenses (income excluded)', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();
    const now = new Date();

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'EXPENSE', amount: 30, categoryId: cat.id, date: now.toISOString() });
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'INCOME', amount: 9999, categoryId: cat.id, date: now.toISOString() });

    const res = await request(app)
      .get(`/api/analytics/by-category?year=${now.getFullYear()}&month=${now.getMonth() + 1}`)
      .set('Authorization', `Bearer ${user.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.items.find((i: { name: string; amount: number }) => i.name === cat.name)?.amount).toBe(30);
    // income shouldn't have been counted
    expect(res.body.items.every((i: { amount: number }) => i.amount < 9000)).toBe(true);
  });

  it('monthly-trend pads empty months with zeros', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const now = new Date();
    const res = await request(app)
      .get(`/api/analytics/monthly-trend?year=${now.getFullYear()}`)
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(12);
    expect(res.body.items.every((i: { income: number; expense: number }) => 'income' in i && 'expense' in i)).toBe(true);
  });
});
