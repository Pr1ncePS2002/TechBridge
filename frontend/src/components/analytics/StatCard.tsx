import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';

interface Props {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: 'default' | 'income' | 'expense';
  subtle?: string;
}

const toneClass: Record<NonNullable<Props['tone']>, string> = {
  default: 'text-foreground',
  income: 'text-income',
  expense: 'text-expense',
};

export function StatCard({ label, value, icon: Icon, tone = 'default', subtle }: Props) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between p-5">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className={cn('mt-1 text-2xl font-semibold tabular-nums', toneClass[tone])}>{value}</p>
          {subtle && <p className="mt-1 text-xs text-muted-foreground">{subtle}</p>}
        </div>
        <div className="rounded-md bg-muted p-2">
          <Icon className="size-5 text-muted-foreground" />
        </div>
      </CardContent>
    </Card>
  );
}
