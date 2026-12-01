import {
  getCategoriesServer,
  getNotesServer,
  getOrCreateProfile,
  getTasksServer,
} from "@/lib/data/server";
import { DashboardView } from "@/features/dashboard/dashboard-view";

export default async function DashboardPage() {
  const [{ profile }, tasks, notes, categories] = await Promise.all([
    getOrCreateProfile(),
    getTasksServer(),
    getNotesServer(),
    getCategoriesServer(),
  ]);

  return (
    <DashboardView
      profile={profile}
      initialTasks={tasks}
      initialNotes={notes}
      categories={categories}
    />
  );
}
