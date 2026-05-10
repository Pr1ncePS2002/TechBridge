import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RegisterForm } from '@/components/auth/RegisterForm';

export default function RegisterPage() {
  const navigate = useNavigate();
  return (
    <main className="container flex min-h-screen items-center justify-center py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create account</CardTitle>
          <CardDescription>Track your income and expenses, see where the money goes.</CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm
            onSuccess={() => navigate('/dashboard', { replace: true })}
            // 'pending' branch from the server: same wire response as success
            // but no session was issued (duplicate email, see the backend
            // auth.service.register docstring). Bounce to /login with a
            // generic message — never confirm "this email already exists."
            onPending={() => {
              toast.success('Account submitted. Sign in to continue.');
              navigate('/login', { replace: true });
            }}
          />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
