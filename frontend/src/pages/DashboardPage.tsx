// real implementation lives in Phase 8 — this stub keeps the router working
// after Phase 6 lands so login/logout flows are testable end-to-end
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome, {user?.name ?? 'friend'}</CardTitle>
        <CardDescription>Charts and stats land in Phase 8.</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        You’re signed in as <span className="font-medium">{user?.email}</span> with role{' '}
        <span className="font-medium">{user?.role}</span>.
      </CardContent>
    </Card>
  );
}
