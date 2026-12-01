import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type {
  Category,
  NoteWithCategory,
  Profile,
  TaskWithCategory,
} from "@/types/database";

export async function requireAuthenticatedContext() {
  if (!isSupabaseConfigured()) {
    redirect("/setup");
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return { supabase, user };
}

export async function getOrCreateProfile(): Promise<{
  userId: string;
  email: string;
  profile: Profile;
}> {
  const { supabase, user } = await requireAuthenticatedContext();

  const { data: existing } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (existing) {
    return {
      userId: user.id,
      email: user.email ?? "",
      profile: existing as Profile,
    };
  }

  const fallbackName =
    (user.user_metadata?.full_name as string | undefined) ??
    user.email?.split("@")[0] ??
    "User";

  const { data: created } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: fallbackName })
    .select("*")
    .single();

  return {
    userId: user.id,
    email: user.email ?? "",
    profile: (created as Profile) ?? {
      id: user.id,
      full_name: fallbackName,
      timezone: "UTC",
      theme: "system",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };
}

export async function getCategoriesServer(): Promise<Category[]> {
  const { supabase, user } = await requireAuthenticatedContext();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", user.id)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  if (!data || data.length === 0) {
    // Idempotently seed default categories if user has none yet
    await supabase.rpc("seed_default_categories");
    const { data: seeded } = await supabase
      .from("categories")
      .select("*")
      .eq("user_id", user.id)
      .order("name", { ascending: true });
    return (seeded as Category[]) ?? [];
  }

  return data as Category[];
}

export async function getTasksServer(): Promise<TaskWithCategory[]> {
  const { supabase, user } = await requireAuthenticatedContext();
  const { data, error } = await supabase
    .from("tasks")
    .select("*, category:categories(*)")
    .eq("user_id", user.id)
    .order("position", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as TaskWithCategory[]) ?? [];
}

export async function getNotesServer(): Promise<NoteWithCategory[]> {
  const { supabase, user } = await requireAuthenticatedContext();
  const { data, error } = await supabase
    .from("notes")
    .select("*, category:categories(*)")
    .eq("user_id", user.id)
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as NoteWithCategory[]) ?? [];
}
