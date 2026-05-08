import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import type { Role } from '@/types';

interface Props {
  roles?: Role[];
  children: ReactNode;
}

/**
 * Wrap any route that needs an authenticated user. If `roles` is given,
 * only those roles pass; everyone else gets a 403 page (or redirect to
 * dashboard for non-admins).
 *
 * The status === 'loading' branch matters — without it, a refresh while
 * authenticated briefly bounces to /login before the session restores.
 */
export function ProtectedRoute({ roles, children }: Props) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  if (status === 'unauthenticated' || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
