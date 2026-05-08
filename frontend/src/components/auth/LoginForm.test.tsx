import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '@/contexts/AuthContext';
import { LoginForm } from './LoginForm';

const renderWith = (login = vi.fn()) => {
  const qc = new QueryClient();
  const value = {
    user: null,
    status: 'unauthenticated' as const,
    canEdit: false,
    login,
    register: vi.fn(),
    logout: vi.fn(),
  };
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={value}>
        <MemoryRouter>
          <LoginForm />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
};

describe('<LoginForm />', () => {
  it('shows validation messages when submitted empty', async () => {
    const user = userEvent.setup();
    renderWith();
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
  });

  it('calls login() with the submitted credentials', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue(undefined);
    renderWith(login);

    await user.type(screen.getByLabelText(/email/i), 'user@test.local');
    await user.type(screen.getByLabelText(/password/i), 'Strong1pass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(login).toHaveBeenCalledWith('user@test.local', 'Strong1pass');
  });
});
