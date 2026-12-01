import { getCategoriesServer, getTasksServer } from "@/lib/data/server";
import { KanbanBoard } from "@/features/tasks/kanban-board";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const [tasks, categories] = await Promise.all([
    getTasksServer(),
    getCategoriesServer(),
  ]);

  return (
    <KanbanBoard
      initialTasks={tasks}
      categories={categories}
      initialCategoryFilter={params.category ?? "all"}
    />
  );
}
