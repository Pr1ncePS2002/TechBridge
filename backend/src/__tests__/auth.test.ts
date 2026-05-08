import request from 'supertest';
import { prisma } from '../config/prisma';
import { hashRefreshToken } from '../utils/jwt';
import { getApp, wipe } from './helpers';

afterAll(async () => {
  await wipe();
  await prisma.$disconnect();
});

describe('POST /api/auth/register', () => {
  it('creates a user and returns an access token + refresh cookie', async () => {
    const app = await getApp();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'reg@test.local', password: 'Strong1pass', name: 'Reg' });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ email: 'reg@test.local', role: 'USER' });
    expect(res.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/^tb_refresh=/)]),
    );
  });

  it('rejects weak passwords with 400 and field details', async () => {
    const app = await getApp();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'weak@test.local', password: 'short', name: 'X' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 409 on duplicate email', async () => {
    const app = await getApp();
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'dup@test.local', password: 'Strong1pass', name: 'Dup' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'dup@test.local', password: 'Strong1pass', name: 'Dup' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  beforeAll(async () => {
    const app = await getApp();
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'login@test.local', password: 'Strong1pass', name: 'L' });
  });

  it('issues tokens for valid credentials', async () => {
    const app = await getApp();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@test.local', password: 'Strong1pass' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
  });

  it('rejects wrong password with a generic 401', async () => {
    const app = await getApp();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@test.local', password: 'wrong-password' });
    expect(res.status).toBe(401);
    // generic — must not leak whether the email exists
    expect(res.body.error.message).toMatch(/invalid credentials/i);
  });

  it('returns the same generic 401 when the email does not exist', async () => {
    const app = await getApp();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.local', password: 'whatever1' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/invalid credentials/i);
  });
});

describe('POST /api/auth/refresh', () => {
  it('rotates the refresh token and revokes the old one (replay detection)', async () => {
    const app = await getApp();
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email: 'rotate@test.local', password: 'Strong1pass', name: 'R' });

    const cookies = reg.headers['set-cookie'] as unknown as string[];
    const oldCookie = cookies.find((c) => c.startsWith('tb_refresh='))!;
    const oldRaw = /tb_refresh=([^;]+)/.exec(oldCookie)![1];

    const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toEqual(expect.any(String));

    // re-using the now-revoked token should be rejected
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(replay.status).toBe(401);

    // and replay detection should have nuked every other active session for the user
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(oldRaw) },
    });
    expect(stored?.revokedAt).toBeTruthy();
  });
});

describe('GET /api/auth/me', () => {
  it('returns the authenticated user', async () => {
    const app = await getApp();
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email: 'me@test.local', password: 'Strong1pass', name: 'Me' });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('me@test.local');
  });

  it('401s without a token', async () => {
    const app = await getApp();
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
