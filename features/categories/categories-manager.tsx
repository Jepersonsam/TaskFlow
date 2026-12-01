"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createCategoryClient,
  deleteCategoryClient,
  updateCategoryClient,
} from "@/lib/data/client";
import {
  categorySchema,
  type CategoryFormValues,
} from "@/lib/validations/category";
import type { Category } from "@/types/database";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PRESET_COLORS = [
  "#1E3A5F",
  "#0D9488",
  "#6366F1",
  "#D97706",
  "#DC2626",
  "#2563EB",
  "#7C3AED",
  "#059669",
  "#DB2777",
  "#64748B",
];

interface CategoriesManagerProps {
  initialCategories: Category[];
  taskCounts: Record<string, number>;
  noteCounts: Record<string, number>;
}

export function CategoriesManager({
  initialCategories,
  taskCounts,
  noteCounts,
}: CategoriesManagerProps) {
  const { toast } = useToast();
  const [categories, setCategories] =
    React.useState<Category[]>(initialCategories);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Category | null>(null);
  const [reassignTo, setReassignTo] = React.useState<string>("none");
  const [deleting, setDeleting] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", color: "#1E3A5F" },
  });

  const selectedColor = watch("color");

  const openCreate = () => {
    setEditing(null);
    reset({ name: "", color: "#1E3A5F" });
    setDialogOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    reset({ name: cat.name, color: cat.color });
    setDialogOpen(true);
  };

  const onSubmit = async (values: CategoryFormValues) => {
    try {
      if (editing) {
        const updated = await updateCategoryClient(editing.id, values);
        setCategories((prev) =>
          prev
            .map((c) => (c.id === editing.id ? updated : c))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
        toast({ title: "Category updated", variant: "success" });
      } else {
        const created = await createCategoryClient(values);
        setCategories((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        toast({ title: "Category created", variant: "success" });
      }
      setDialogOpen(false);
    } catch (err) {
      toast({
        title: "Could not save category",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategoryClient(
        deleteTarget.id,
        reassignTo === "none" ? null : reassignTo
      );
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast({ title: "Category deleted", variant: "success" });
      setDeleteTarget(null);
      setReassignTo("none");
    } catch (err) {
      toast({
        title: "Failed to delete category",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Categories
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize tasks and notes with color-coded categories.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Category
        </Button>
      </div>

      {categories.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FolderKanban className="h-10 w-10 text-muted-foreground/60 mb-3" />
            <h3 className="text-base font-medium">No categories yet</h3>
            <p className="mt-1 text-sm text-muted-foreground max-w-sm">
              Create your first category to group tasks and notes.
            </p>
            <Button onClick={openCreate} className="mt-4">
              <Plus className="h-4 w-4" />
              Create Category
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const tCount = taskCounts[cat.id] ?? 0;
            const nCount = noteCounts[cat.id] ?? 0;
            return (
              <Card key={cat.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-4 w-4 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: cat.color }}
                      />
                      <CardTitle className="text-base truncate">
                        {cat.name}
                      </CardTitle>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => openEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setReassignTo("none");
                          setDeleteTarget(cat);
                        }}
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between pt-0 text-xs text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <span>
                      <strong className="text-foreground">{tCount}</strong>{" "}
                      {tCount === 1 ? "task" : "tasks"}
                    </span>
                    <span>
                      <strong className="text-foreground">{nCount}</strong>{" "}
                      {nCount === 1 ? "note" : "notes"}
                    </span>
                  </div>
                  <Link
                    href={`/tasks?category=${cat.id}`}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    View tasks
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Category" : "New Category"}
            </DialogTitle>
            <DialogDescription>
              Choose a descriptive name and color badge.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                placeholder="e.g., Engineering"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setValue("color", hex, { shouldValidate: true })}
                    aria-label={`Select color ${hex}`}
                    className="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer"
                    style={{
                      backgroundColor: hex,
                      borderColor:
                        selectedColor.toLowerCase() === hex.toLowerCase()
                          ? "var(--foreground)"
                          : "transparent",
                    }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Input
                  type="color"
                  value={selectedColor}
                  onChange={(e) =>
                    setValue("color", e.target.value, { shouldValidate: true })
                  }
                  className="h-9 w-12 p-1 cursor-pointer"
                  aria-label="Custom color picker"
                />
                <Input
                  {...register("color")}
                  placeholder="#1E3A5F"
                  className="font-mono text-xs"
                />
              </div>
              {errors.color && (
                <p className="text-xs text-destructive">
                  {errors.color.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? "Save changes" : "Create category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Safe Delete Dialog with Optional Reassignment */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete &ldquo;{deleteTarget?.name}&rdquo;?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tasks and notes using this category will not be deleted. Choose
              whether to unassign them or move them to another category.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-1.5 py-2">
            <Label>Reassign existing tasks &amp; notes to</Label>
            <Select value={reassignTo} onValueChange={setReassignTo}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Category (Unassigned)</SelectItem>
                {categories
                  .filter((c) => c.id !== deleteTarget?.id)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete category"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
