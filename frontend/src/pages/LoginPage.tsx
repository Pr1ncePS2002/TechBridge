import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LoginForm } from '@/components/auth/LoginForm';

interface LocationState {
  from?: { pathname?: string };
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { state } = useLocation() as { state?: LocationState };

  return (
    <main className="container flex min-h-screen items-center justify-center py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>Welcome back to your finance tracker.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm onSuccess={() => navigate(state?.from?.pathname ?? '/dashboard', { replace: true })} />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            New here?{' '}
            <Link to="/register" className="font-medium text-primary hover:underline">
              Create an account
            </Link>
          </p>
          <div className="mt-6 rounded-md bg-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium">Demo accounts (password: Demo@1234)</p>
            <ul className="mt-1 space-y-0.5">
              <li>admin@demo.com — full access</li>
              <li>user@demo.com — own data CRUD</li>
              <li>readonly@demo.com — view only</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
