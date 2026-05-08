import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '@/contexts/AuthContext';
import { ProtectedRoute } from './ProtectedRoute';
import type { Role } from '@/types';

const renderWithAuth = (status: 'authenticated' | 'unauthenticated' | 'loading', role?: Role, requiredRoles?: Role[]) =>
  render(
    <AuthContext.Provider
      value={{
        status,
        user: status === 'authenticated' ? { id: 'u1', email: 'x@y.z', name: 'X', role: role ?? 'USER' } : null,
        canEdit: role !== 'READ_ONLY',
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route
            path="/private"
            element={
              <ProtectedRoute roles={requiredRoles}>
                <div>secret</div>
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<div>login page</div>} />
          <Route path="/dashboard" element={<div>dashboard</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

describe('<ProtectedRoute />', () => {
  it('renders a loading state while auth is resolving', () => {
    renderWithAuth('loading');
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login', () => {
    renderWithAuth('unauthenticated');
    expect(screen.getByText(/login page/i)).toBeInTheDocument();
  });

  it('renders the children when authenticated', () => {
    renderWithAuth('authenticated', 'USER');
    expect(screen.getByText('secret')).toBeInTheDocument();
  });

  it('redirects when role is not allowed', () => {
    renderWithAuth('authenticated', 'USER', ['ADMIN']);
    expect(screen.getByText(/dashboard/i)).toBeInTheDocument();
  });
});
