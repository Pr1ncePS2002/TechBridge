import { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '@/hooks/useCategories';
import { useAuth } from '@/hooks/useAuth';
import type { Category } from '@/types';

const schema = z.object({
  name: z.string().min(1).max(80),
  icon: z.string().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, '6-digit hex like #22c55e')
    .optional()
    .or(z.literal('')),
});
type FormValues = z.infer<typeof schema>;

interface FormProps {
  initial?: Category;
  onClose: () => void;
}

function CategoryForm({ initial, onClose }: FormProps) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? '',
      icon: initial?.icon ?? '',
      color: initial?.color ?? '',
    },
  });

  const onSubmit = useCallback(
    async (values: FormValues) => {
      const payload = {
        name: values.name,
        icon: values.icon || undefined,
        color: values.color || undefined,
      };
      if (initial) {
        await update.mutateAsync({ id: initial.id, input: payload });
      } else {
        await create.mutateAsync(payload);
      }
      onClose();
    },
    [create, update, initial, onClose],
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" {...register('name')} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="icon">Icon (lucide name)</Label>
          <Input id="icon" placeholder="utensils" {...register('icon')} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="color">Color</Label>
          <Input id="color" placeholder="#22c55e" {...register('color')} />
          {errors.color && <p className="text-xs text-destructive">{errors.color.message}</p>}
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : initial ? 'Update' : 'Add'}
        </Button>
      </div>
    </form>
  );
}

export default function CategoriesPage() {
  const { canEdit } = useAuth();
  const { data: categories = [], isLoading } = useCategories();
  const deleteMut = useDeleteCategory();
  const [editing, setEditing] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);

  const onDelete = (c: Category) => {
    if (window.confirm(`Delete the "${c.name}" category? This won't work if any transactions use it.`)) {
      deleteMut.mutate(c.id);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Categories</CardTitle>
          <Button disabled={!canEdit} onClick={() => setCreating(true)}>
            <Plus className="mr-1.5 size-4" /> Add category
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">Loading…</div>
          ) : (
            <TooltipProvider delayDuration={200}>
              <ul className="divide-y rounded-md border">
                {categories.map((c) => (
                  <li key={c.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-block h-3 w-3 rounded-full"
                        style={{ background: c.color ?? '#94a3b8' }}
                      />
                      <span className="font-medium">{c.name}</span>
                      {c.isSystem && (
                        <span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                          system
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {c.isSystem ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="text-xs text-muted-foreground">read-only</span>
                          </TooltipTrigger>
                          <TooltipContent>System categories can't be edited</TooltipContent>
                        </Tooltip>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!canEdit}
                            onClick={() => setEditing(c)}
                            aria-label="Edit"
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={!canEdit}
                            onClick={() => onDelete(c)}
                            aria-label="Delete"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </TooltipProvider>
          )}
        </CardContent>
      </Card>

      <Dialog open={creating} onOpenChange={(o) => !o && setCreating(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add category</DialogTitle>
            <DialogDescription>Show up in your transaction form right away.</DialogDescription>
          </DialogHeader>
          {creating && <CategoryForm onClose={() => setCreating(false)} />}
        </DialogContent>
      </Dialog>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit category</DialogTitle>
          </DialogHeader>
          {editing && <CategoryForm initial={editing} onClose={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
