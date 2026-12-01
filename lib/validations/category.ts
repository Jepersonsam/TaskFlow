import { z } from "zod";

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Category name is required")
    .max(60, "Name must be 60 characters or fewer"),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Select a valid hex color"),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
