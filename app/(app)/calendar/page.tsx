import {
  getCategoriesServer,
  getOrCreateProfile,
  getTasksServer,
} from "@/lib/data/server";
import { CalendarView } from "@/features/calendar/calendar-view";

export default async function CalendarPage() {
  const [{ profile }, tasks, categories] = await Promise.all([
    getOrCreateProfile(),
    getTasksServer(),
    getCategoriesServer(),
  ]);

  return (
    <CalendarView
      initialTasks={tasks}
      categories={categories}
      timezone={profile.timezone}
    />
  );
}
