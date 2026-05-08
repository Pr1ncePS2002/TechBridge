import type { Role } from '@prisma/client';

// augment Express's Request with the auth context the JWT middleware attaches.
// merging into the global namespace lets controllers read req.user without casts.
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: Role;
      };
    }
  }
}

export {};
