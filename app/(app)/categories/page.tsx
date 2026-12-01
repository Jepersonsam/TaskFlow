import {
  getCategoriesServer,
  getNotesServer,
  getTasksServer,
} from "@/lib/data/server";
import { CategoriesManager } from "@/features/categories/categories-manager";

export default async function CategoriesPage() {
  const [categories, tasks, notes] = await Promise.all([
    getCategoriesServer(),
    getTasksServer(),
    getNotesServer(),
  ]);

  const taskCounts: Record<string, number> = {};
  for (const t of tasks) {
    if (t.category_id) {
      taskCounts[t.category_id] = (taskCounts[t.category_id] ?? 0) + 1;
    }
  }

  const noteCounts: Record<string, number> = {};
  for (const n of notes) {
    if (n.category_id) {
      noteCounts[n.category_id] = (noteCounts[n.category_id] ?? 0) + 1;
    }
  }

  return (
    <CategoriesManager
      initialCategories={categories}
      taskCounts={taskCounts}
      noteCounts={noteCounts}
    />
  );
}
