import { createClient } from "@/lib/supabase/client";
import type {
  Category,
  NoteWithCategory,
  Profile,
  TaskStatus,
  TaskWithCategory,
} from "@/types/database";
import type { TaskFormValues } from "@/lib/validations/task";
import type { NoteFormValues } from "@/lib/validations/note";
import type { CategoryFormValues } from "@/lib/validations/category";
import type { ProfileFormValues } from "@/lib/validations/profile";
import { toIsoDateOrNull } from "@/lib/utils";

async function getCurrentUserId() {
  const supabase = createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("Your session has expired. Please sign in again.");
  }
  return { supabase, userId: user.id };
}

export async function createTaskClient(
  values: TaskFormValues
): Promise<TaskWithCategory> {
  const { supabase, userId } = await getCurrentUserId();
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: userId,
      title: values.title.trim(),
      description: values.description ?? "",
      status: values.status,
      priority: values.priority,
      category_id: values.category_id || null,
      start_date: toIsoDateOrNull(values.start_date),
      due_date: toIsoDateOrNull(values.due_date),
    })
    .select("*, category:categories(*)")
    .single();

  if (error) throw new Error(error.message);
  return data as TaskWithCategory;
}

export async function updateTaskClient(
  id: string,
  values: Partial<TaskFormValues> & { position?: number }
): Promise<TaskWithCategory> {
  const { supabase, userId } = await getCurrentUserId();
  const payload: Record<string, unknown> = {};
  if (values.title !== undefined) payload.title = values.title.trim();
  if (values.description !== undefined) payload.description = values.description;
  if (values.status !== undefined) payload.status = values.status;
  if (values.priority !== undefined) payload.priority = values.priority;
  if (values.category_id !== undefined)
    payload.category_id = values.category_id || null;
  if (values.start_date !== undefined)
    payload.start_date = toIsoDateOrNull(values.start_date);
  if (values.due_date !== undefined)
    payload.due_date = toIsoDateOrNull(values.due_date);
  if (values.position !== undefined) payload.position = values.position;

  const { data, error } = await supabase
    .from("tasks")
    .update(payload)
    .eq("id", id)
    .eq("user_id", userId)
    .select("*, category:categories(*)")
    .single();

  if (error) throw new Error(error.message);
  return data as TaskWithCategory;
}

export async function updateTaskStatusClient(
  id: string,
  status: TaskStatus,
  position: number
): Promise<TaskWithCategory> {
  return updateTaskClient(id, { status, position });
}

export async function deleteTaskClient(id: string): Promise<void> {
  const { supabase, userId } = await getCurrentUserId();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

export async function createNoteClient(
  values: Partial<NoteFormValues>
): Promise<NoteWithCategory> {
  const { supabase, userId } = await getCurrentUserId();
  const { data, error } = await supabase
    .from("notes")
    .insert({
      user_id: userId,
      title: values.title?.trim() || "Untitled Note",
      content: values.content ?? "",
      category_id: values.category_id || null,
      is_pinned: values.is_pinned ?? false,
      is_archived: values.is_archived ?? false,
    })
    .select("*, category:categories(*)")
    .single();

  if (error) throw new Error(error.message);
  return data as NoteWithCategory;
}

export async function updateNoteClient(
  id: string,
  values: Partial<NoteFormValues>
): Promise<NoteWithCategory> {
  const { supabase, userId } = await getCurrentUserId();
  const payload: Record<string, unknown> = {};
  if (values.title !== undefined)
    payload.title = values.title.trim() || "Untitled Note";
  if (values.content !== undefined) payload.content = values.content;
  if (values.category_id !== undefined)
    payload.category_id = values.category_id || null;
  if (values.is_pinned !== undefined) payload.is_pinned = values.is_pinned;
  if (values.is_archived !== undefined) payload.is_archived = values.is_archived;

  const { data, error } = await supabase
    .from("notes")
    .update(payload)
    .eq("id", id)
    .eq("user_id", userId)
    .select("*, category:categories(*)")
    .single();

  if (error) throw new Error(error.message);
  return data as NoteWithCategory;
}

export async function deleteNoteClient(id: string): Promise<void> {
  const { supabase, userId } = await getCurrentUserId();
  const { error } = await supabase
    .from("notes")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

export async function createCategoryClient(
  values: CategoryFormValues
): Promise<Category> {
  const { supabase, userId } = await getCurrentUserId();
  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: userId,
      name: values.name.trim(),
      color: values.color,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as Category;
}

export async function updateCategoryClient(
  id: string,
  values: CategoryFormValues
): Promise<Category> {
  const { supabase, userId } = await getCurrentUserId();
  const { data, error } = await supabase
    .from("categories")
    .update({
      name: values.name.trim(),
      color: values.color,
    })
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as Category;
}

export async function deleteCategoryClient(
  id: string,
  reassignCategoryId: string | null = null
): Promise<void> {
  const { supabase, userId } = await getCurrentUserId();

  // Safely reassign or clear category_id on tasks & notes before deleting
  const { error: taskUpdateError } = await supabase
    .from("tasks")
    .update({ category_id: reassignCategoryId })
    .eq("category_id", id)
    .eq("user_id", userId);

  if (taskUpdateError) throw new Error(taskUpdateError.message);

  const { error: noteUpdateError } = await supabase
    .from("notes")
    .update({ category_id: reassignCategoryId })
    .eq("category_id", id)
    .eq("user_id", userId);

  if (noteUpdateError) throw new Error(noteUpdateError.message);

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);
}

export async function updateProfileClient(
  values: ProfileFormValues
): Promise<Profile> {
  const { supabase, userId } = await getCurrentUserId();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: values.full_name.trim(),
      timezone: values.timezone,
      theme: values.theme,
    })
    .eq("id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return data as Profile;
}
