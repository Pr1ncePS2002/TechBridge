import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ShieldCheck, ShieldOff, User as UserIcon } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuth } from '@/hooks/useAuth';
import * as usersService from '@/services/users.service';
import { apiErrorMessage } from '@/services/api';
import { formatDate } from '@/lib/formatters';
import type { Role, User } from '@/types';

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 300);

  const qc = useQueryClient();
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin', 'users', debounced],
    queryFn: () => usersService.list(debounced || undefined),
    staleTime: 30_000,
  });

  const updateMut = useMutation({
    mutationFn: ({ id, input }: { id: string; input: usersService.UserUpdate }) =>
      usersService.update(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.success('User updated');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  const onRoleChange = useCallback(
    (u: User, role: Role) => {
      if (u.role === role) return;
      // role changes revoke all refresh tokens server-side, so the user
      // is bumped to /login on their next request. confirm before doing it.
      if (window.confirm(`Change ${u.email}'s role to ${role}? They'll be signed out.`)) {
        updateMut.mutate({ id: u.id, input: { role } });
      }
    },
    [updateMut],
  );

  const onToggleActive = useCallback(
    (u: User) => {
      const next = !u.isActive;
      if (window.confirm(`${next ? 'Re-enable' : 'Disable'} ${u.email}?`)) {
        updateMut.mutate({ id: u.id, input: { isActive: next } });
      }
    },
    [updateMut],
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>User management</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Input
          placeholder="Search by email or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />

        {isLoading ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">Loading…</div>
        ) : (
          <div className="overflow-hidden rounded-md border">
            <div className="grid grid-cols-[1fr_1fr_10rem_8rem_8rem] items-center bg-muted px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <div className="px-2">Name</div>
              <div className="px-2">Email</div>
              <div className="px-2">Role</div>
              <div className="px-2">Status</div>
              <div className="px-2 text-right">Joined</div>
            </div>

            {users.map((u) => (
              <div
                key={u.id}
                className="grid grid-cols-[1fr_1fr_10rem_8rem_8rem] items-center border-b px-3 py-2 text-sm last:border-b-0"
              >
                <div className="flex items-center gap-2 px-2">
                  <UserIcon className="size-4 text-muted-foreground" />
                  <span className="truncate">{u.name}</span>
                  {u.id === me?.id && (
                    <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">you</span>
                  )}
                </div>
                <div className="truncate px-2">{u.email}</div>

                <div className="px-2">
                  <Select value={u.role} onValueChange={(v) => onRoleChange(u, v as Role)}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="USER">User</SelectItem>
                      <SelectItem value="READ_ONLY">Read-only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="px-2">
                  <Button
                    variant={u.isActive ? 'ghost' : 'outline'}
                    size="sm"
                    onClick={() => onToggleActive(u)}
                    disabled={u.id === me?.id}
                    title={u.id === me?.id ? "Use another admin to disable yourself" : ''}
                    className="gap-1.5"
                  >
                    {u.isActive ? (
                      <>
                        <ShieldCheck className="size-4 text-income" /> Active
                      </>
                    ) : (
                      <>
                        <ShieldOff className="size-4 text-muted-foreground" /> Disabled
                      </>
                    )}
                  </Button>
                </div>

                <div className="px-2 text-right text-muted-foreground">
                  {u.createdAt ? formatDate(u.createdAt) : '—'}
                </div>
              </div>
            ))}

            {users.length === 0 && (
              <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                No users match.
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
