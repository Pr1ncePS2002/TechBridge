import type { Express } from 'express';
import request from 'supertest';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { hashPassword } from '../utils/password';

let cachedApp: Express | null = null;

// rebuild the app once; supertest doesn't need a port and re-importing on
// every test spec wastes a few seconds per file
export async function getApp(): Promise<Express> {
  if (!cachedApp) {
    const { buildApp } = await import('../app');
    cachedApp = buildApp();
  }
  return cachedApp;
}

let unique = 0;
const stamp = () => `${Date.now()}_${unique++}`;

export interface TestUser {
  id: string;
  email: string;
  password: string;
  role: Role;
  accessToken: string;
  refreshCookie: string;
}

export async function createUser(
  role: Role = Role.USER,
  override: { email?: string; password?: string; isActive?: boolean } = {},
): Promise<TestUser> {
  const password = override.password ?? 'Test@1234';
  const email = override.email ?? `tester_${stamp()}@test.local`;
  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({
    data: { email, name: 'Tester', passwordHash, role, isActive: override.isActive ?? true },
  });

  const app = await getApp();
  const res = await request(app).post('/api/auth/login').send({ email, password });
  const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('tb_refresh='));
  return {
    id: user.id,
    email,
    password,
    role,
    accessToken: res.body.accessToken,
    refreshCookie: cookie ?? '',
  };
}

export async function ensureSystemCategories() {
  const has = await prisma.category.findFirst({ where: { isSystem: true } });
  if (has) return has;
  return prisma.category.create({
    data: { name: 'Food', isSystem: true, color: '#ef4444' },
  });
}

// nukes everything created during a test. ordering matters because of FKs.
export async function wipe() {
  await prisma.transaction.deleteMany({});
  await prisma.refreshToken.deleteMany({});
  await prisma.category.deleteMany({ where: { isSystem: false } });
  await prisma.user.deleteMany({});
}
