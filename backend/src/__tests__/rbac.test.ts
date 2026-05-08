import request from 'supertest';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { createUser, ensureSystemCategories, getApp, wipe } from './helpers';

beforeAll(async () => {
  await ensureSystemCategories();
});

afterAll(async () => {
  await wipe();
  await prisma.$disconnect();
});

describe('RBAC', () => {
  it('lets an admin POST /transactions', async () => {
    const app = await getApp();
    const admin = await createUser(Role.ADMIN);
    const cat = await ensureSystemCategories();

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({
        type: 'EXPENSE',
        amount: 12.5,
        categoryId: cat.id,
        description: 'lunch',
        date: new Date().toISOString(),
      });
    expect(res.status).toBe(201);
  });

  it('lets a user POST /transactions', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        type: 'EXPENSE',
        amount: 5,
        categoryId: cat.id,
        date: new Date().toISOString(),
      });
    expect(res.status).toBe(201);
  });

  it('blocks a read-only user from POST /transactions with 403', async () => {
    const app = await getApp();
    const ro = await createUser(Role.READ_ONLY);
    const cat = await ensureSystemCategories();

    const res = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${ro.accessToken}`)
      .send({
        type: 'EXPENSE',
        amount: 5,
        categoryId: cat.id,
        date: new Date().toISOString(),
      });
    expect(res.status).toBe(403);
  });

  it('lets a read-only user GET /transactions', async () => {
    const app = await getApp();
    const ro = await createUser(Role.READ_ONLY);
    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${ro.accessToken}`);
    expect(res.status).toBe(200);
  });

  it('forbids one user from editing another user\'s transaction', async () => {
    const app = await getApp();
    const a = await createUser(Role.USER);
    const b = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${a.accessToken}`)
      .send({ type: 'EXPENSE', amount: 1, categoryId: cat.id, date: new Date().toISOString() });

    const res = await request(app)
      .patch(`/api/transactions/${created.body.id}`)
      .set('Authorization', `Bearer ${b.accessToken}`)
      .send({ amount: 999 });
    expect(res.status).toBe(403);
  });

  it('lets an admin edit any user\'s transaction', async () => {
    const app = await getApp();
    const admin = await createUser(Role.ADMIN);
    const user = await createUser(Role.USER);
    const cat = await ensureSystemCategories();

    const created = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ type: 'EXPENSE', amount: 1, categoryId: cat.id, date: new Date().toISOString() });

    const res = await request(app)
      .patch(`/api/transactions/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.accessToken}`)
      .send({ amount: 999 });
    expect(res.status).toBe(200);
  });

  it('blocks non-admins from /api/users', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);
    const res = await request(app).get('/api/users').set('Authorization', `Bearer ${user.accessToken}`);
    expect(res.status).toBe(403);
  });
});
