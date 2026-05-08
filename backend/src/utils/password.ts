import bcrypt from 'bcrypt';
import { env } from '../config/env';

// thin wrappers so the rest of the app doesn't import bcrypt directly —
// makes it easy to swap for argon2 later without touching service code
export const hashPassword = (plain: string) => bcrypt.hash(plain, env.BCRYPT_COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);
