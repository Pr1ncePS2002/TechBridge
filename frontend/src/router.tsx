import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';

// Code-split every page so the initial bundle doesn't ship the dashboard
// charts to a user who hasn't logged in yet. Recharts alone is ~80KB.
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/RegisterPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const TransactionsPage = lazy(() => import('@/pages/TransactionsPage'));
const CategoriesPage = lazy(() => import('@/pages/CategoriesPage'));
const AdminUsersPage = lazy(() => import('@/pages/AdminUsersPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

// pre-typed Suspense fallback so every lazy route gets the same skeleton
const Page = ({ children }: { children: React.ReactNode }) => (
  <Suspense
    fallback={
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    }
  >
    {children}
  </Suspense>
);

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },
  { path: '/login',    element: <Page><LoginPage /></Page> },
  { path: '/register', element: <Page><RegisterPage /></Page> },
  {
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    children: [
      { path: '/dashboard',    element: <Page><DashboardPage /></Page> },
      { path: '/transactions', element: <Page><TransactionsPage /></Page> },
      { path: '/categories',   element: <Page><CategoriesPage /></Page> },
      {
        path: '/admin/users',
        element: (
          <ProtectedRoute roles={['ADMIN']}>
            <Page><AdminUsersPage /></Page>
          </ProtectedRoute>
        ),
      },
    ],
  },
  { path: '*', element: <Page><NotFoundPage /></Page> },
]);
