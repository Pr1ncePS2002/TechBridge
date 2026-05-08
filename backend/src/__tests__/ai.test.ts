import request from 'supertest';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { createUser, getApp, wipe } from './helpers';

// no key in env (env.ts didn't set GEMINI_API_KEY) — expect the 'not
// configured' branch in every test below
afterAll(async () => {
  await wipe();
  await prisma.$disconnect();
});

describe('GET /api/ai/status', () => {
  it('reports enabled=false when no key is configured', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);

    const res = await request(app)
      .get('/api/ai/status')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enabled: false });
  });

  it('requires authentication', async () => {
    const app = await getApp();
    const res = await request(app).get('/api/ai/status');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/ai/chat', () => {
  it('returns 501 when GEMINI_API_KEY is not configured', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);

    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ message: 'How am I doing this month?' });
    expect(res.status).toBe(501);
    expect(res.body.error.code).toBe('AI_NOT_CONFIGURED');
  });

  it('rejects empty messages with 400', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);

    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ message: '' });
    expect(res.status).toBe(400);
  });

  it('rejects messages over 500 chars with 400', async () => {
    const app = await getApp();
    const user = await createUser(Role.USER);

    const res = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ message: 'x'.repeat(501) });
    expect(res.status).toBe(400);
  });
});
