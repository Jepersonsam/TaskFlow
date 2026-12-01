import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, isBefore, startOfDay, parseISO, isToday } from "date-fns";
import type { Task, TaskPriority, TaskStatus } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; colorClass: string; dotClass: string; order: number }
> = {
  urgent: {
    label: "Urgent",
    colorClass:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/60",
    dotClass: "bg-red-500",
    order: 4,
  },
  high: {
    label: "High",
    colorClass:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
    dotClass: "bg-amber-500",
    order: 3,
  },
  medium: {
    label: "Medium",
    colorClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60",
    dotClass: "bg-sky-500",
    order: 2,
  },
  low: {
    label: "Low",
    colorClass:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    dotClass: "bg-slate-400",
    order: 1,
  },
};

export const STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; colorClass: string; dotClass: string }
> = {
  todo: {
    label: "To Do",
    colorClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    dotClass: "bg-slate-400",
  },
  in_progress: {
    label: "In Progress",
    colorClass:
      "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900/60",
    dotClass: "bg-blue-500",
  },
  done: {
    label: "Done",
    colorClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
    dotClass: "bg-emerald-500",
  },
};

export function isTaskOverdue(task: Pick<Task, "due_date" | "status">): boolean {
  if (!task.due_date || task.status === "done") return false;
  try {
    const due = parseISO(task.due_date);
    return isBefore(due, startOfDay(new Date()));
  } catch {
    return false;
  }
}

export function isTaskDueToday(task: Pick<Task, "due_date">): boolean {
  if (!task.due_date) return false;
  try {
    return isToday(parseISO(task.due_date));
  } catch {
    return false;
  }
}

export function formatDateShort(dateStr: string | null | undefined): string {
  if (!dateStr) return "No date";
  try {
    return format(parseISO(dateStr), "MMM d, yyyy");
  } catch {
    return "Invalid date";
  }
}

export function formatDateForInput(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  try {
    return format(parseISO(dateStr), "yyyy-MM-dd");
  } catch {
    return "";
  }
}

export function toIsoDateOrNull(dateInput: string | null | undefined): string | null {
  if (!dateInput || !dateInput.trim()) return null;
  // Store as noon UTC for date-only inputs to avoid day-shift across timezones
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return `${dateInput.trim()}T12:00:00.000Z`;
  }
  const d = new Date(dateInput);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
