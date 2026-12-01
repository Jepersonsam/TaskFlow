import { z } from "zod";

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(200, "Title must be 200 characters or fewer"),
  description: z.string().max(5000, "Description is too long").default(""),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  category_id: z.string().uuid().nullable().optional(),
  start_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
});

export type TaskFormValues = z.infer<typeof taskSchema>;
export type TaskFormInput = z.input<typeof taskSchema>;
