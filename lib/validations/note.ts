import { z } from "zod";

export const noteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Note title is required")
    .max(200, "Title must be 200 characters or fewer"),
  content: z.string().max(100000, "Note content is too long").default(""),
  category_id: z.string().uuid().nullable().optional(),
  is_pinned: z.boolean().default(false),
  is_archived: z.boolean().default(false),
});

export type NoteFormValues = z.infer<typeof noteSchema>;
export type NoteFormInput = z.input<typeof noteSchema>;
