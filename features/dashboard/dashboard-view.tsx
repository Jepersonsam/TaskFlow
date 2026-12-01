"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addDays,
  format,
  isBefore,
  parseISO,
  startOfDay,
  subDays,
} from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ListTodo,
  Pin,
  Plus,
  StickyNote,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  createNoteClient,
  createTaskClient,
  deleteTaskClient,
  updateTaskClient,
} from "@/lib/data/client";
import {
  cn,
  formatDateShort,
  isTaskDueToday,
  isTaskOverdue,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
} from "@/lib/utils";
import type { TaskFormValues } from "@/lib/validations/task";
import type {
  Category,
  NoteWithCategory,
  Profile,
  TaskWithCategory,
} from "@/types/database";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { TaskFormDialog } from "@/features/tasks/task-form-dialog";

interface DashboardViewProps {
  profile: Profile;
  initialTasks: TaskWithCategory[];
  initialNotes: NoteWithCategory[];
  categories: Category[];
}

export function DashboardView({
  profile,
  initialTasks,
  initialNotes,
  categories,
}: DashboardViewProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tasks, setTasks] = React.useState<TaskWithCategory[]>(initialTasks);
  const [taskDialogOpen, setTaskDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithCategory | null>(
    null
  );
  const [creatingNote, setCreatingNote] = React.useState(false);

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const displayName = profile.full_name?.split(" ")[0] || "there";

  // Computed statistics from real DB records
  const totalTasks = tasks.length;
  const todoCount = tasks.filter((t) => t.status === "todo").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress").length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t)).length;
  const completionRate =
    totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  const todaysTasks = React.useMemo(
    () => tasks.filter((t) => isTaskDueToday(t) && t.status !== "done"),
    [tasks]
  );

  const upcomingDeadlines = React.useMemo(() => {
    const todayStart = startOfDay(new Date());
    const nextWeek = addDays(todayStart, 7);
    return tasks
      .filter((t) => {
        if (!t.due_date || t.status === "done") return false;
        const due = parseISO(t.due_date);
        return !isBefore(due, todayStart) && isBefore(due, nextWeek);
      })
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
      .slice(0, 6);
  }, [tasks]);

  const recentlyUpdated = React.useMemo(
    () =>
      [...tasks]
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .slice(0, 5),
    [tasks]
  );

  const pinnedNotes = React.useMemo(
    () => initialNotes.filter((n) => n.is_pinned && !n.is_archived).slice(0, 4),
    [initialNotes]
  );

  // 7-day productivity chart from real created/completed task timestamps
  const chartData = React.useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = subDays(startOfDay(new Date()), 6 - i);
      return {
        dateKey: format(d, "yyyy-MM-dd"),
        label: format(d, "EEE"),
        completed: 0,
        created: 0,
      };
    });

    for (const task of tasks) {
      const createdKey = format(parseISO(task.created_at), "yyyy-MM-dd");
      const createdDay = days.find((d) => d.dateKey === createdKey);
      if (createdDay) createdDay.created += 1;

      if (task.status === "done") {
        const updatedKey = format(parseISO(task.updated_at), "yyyy-MM-dd");
        const doneDay = days.find((d) => d.dateKey === updatedKey);
        if (doneDay) doneDay.completed += 1;
      }
    }

    return days;
  }, [tasks]);

  const handleSaveTask = async (
    values: TaskFormValues,
    existingId?: string
  ) => {
    try {
      if (existingId) {
        const updated = await updateTaskClient(existingId, values);
        setTasks((prev) =>
          prev.map((t) => (t.id === existingId ? updated : t))
        );
        toast({ title: "Task updated", variant: "success" });
      } else {
        const created = await createTaskClient(values);
        setTasks((prev) => [created, ...prev]);
        toast({ title: "Task created", variant: "success" });
      }
    } catch (err) {
      toast({
        title: "Could not save task",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      throw err;
    }
  };

  const handleDeleteTask = async (id: string) => {
    const prev = tasks;
    setTasks((cur) => cur.filter((t) => t.id !== id));
    try {
      await deleteTaskClient(id);
      toast({ title: "Task deleted", variant: "success" });
    } catch (err) {
      setTasks(prev);
      toast({
        title: "Failed to delete task",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  };

  const handleQuickAddNote = async () => {
    if (creatingNote) return;
    setCreatingNote(true);
    try {
      const note = await createNoteClient({
        title: "Untitled Note",
        content: "",
      });
      router.push(`/notes?note=${note.id}`);
    } catch (err) {
      toast({
        title: "Could not create note",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setCreatingNote(false);
    }
  };

  const summaryCards = [
    {
      label: "Total Tasks",
      value: totalTasks,
      icon: ListTodo,
      tone: "text-[#1E3A5F] dark:text-blue-400",
      bg: "bg-[#1E3A5F]/10 dark:bg-blue-500/15",
      borderAccent: "border-t-[#1E3A5F] dark:border-t-blue-500",
    },
    {
      label: "To Do",
      value: todoCount,
      icon: Clock,
      tone: "text-slate-600 dark:text-slate-300",
      bg: "bg-slate-100 dark:bg-slate-800",
      borderAccent: "border-t-slate-400 dark:border-t-slate-500",
    },
    {
      label: "In Progress",
      value: inProgressCount,
      icon: CalendarClock,
      tone: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-950/60",
      borderAccent: "border-t-blue-500",
    },
    {
      label: "Completed",
      value: doneCount,
      icon: CheckCircle2,
      tone: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 dark:bg-emerald-950/60",
      borderAccent: "border-t-emerald-500",
    },
    {
      label: "Overdue",
      value: overdueCount,
      icon: AlertTriangle,
      tone: "text-red-600 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-950/60",
      borderAccent: "border-t-red-500",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-border pb-5">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {format(now, "EEEE, MMMM d, yyyy")}
          </p>
          <h1 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-foreground">
            {greeting}, {displayName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Here is an overview of your tasks, deadlines, and pinned notes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            onClick={handleQuickAddNote}
            disabled={creatingNote}
          >
            <StickyNote className="h-4 w-4" />
            Quick Note
          </Button>
          <Button
            onClick={() => {
              setEditingTask(null);
              setTaskDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Quick Task
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {summaryCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card
              key={item.label}
              className={cn(
                "p-4 border-t-2 transition-shadow hover:shadow-sm",
                item.borderAccent
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {item.label}
                </span>
                <div className={cn("rounded-lg p-1.5", item.bg)}>
                  <Icon className={cn("h-3.5 w-3.5", item.tone)} />
                </div>
              </div>
              <p className="mt-2.5 text-2xl font-semibold tracking-tight tabular-nums">
                {item.value}
              </p>
            </Card>
          );
        })}
      </div>

      {/* Completion Rate & 7-Day Productivity Chart */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between pb-3">
            <div>
              <CardTitle className="text-base">Weekly Activity</CardTitle>
              <CardDescription>
                Tasks created vs. completed over the last 7 days
              </CardDescription>
            </div>
            <div className="text-right space-y-1">
              <div className="flex items-baseline justify-end gap-2">
                <span className="text-xs text-muted-foreground">Completion</span>
                <span className="text-lg font-semibold text-foreground tabular-nums">
                  {completionRate}%
                </span>
              </div>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[#1E3A5F] dark:bg-blue-500 transition-all duration-300"
                  style={{ width: `${completionRate}%` }}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="h-[240px] pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  stroke="var(--muted-foreground)"
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  stroke="var(--muted-foreground)"
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                  }}
                />
                <Bar
                  dataKey="created"
                  name="Created"
                  fill="#94A3B8"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#1E3A5F"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Today's Tasks */}
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Today&apos;s Focus</CardTitle>
              <CardDescription>Tasks due today</CardDescription>
            </div>
            <Link
              href="/tasks"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              Board <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="flex-1 space-y-2">
            {todaysTasks.length === 0 ? (
              <div className="flex h-full min-h-[175px] flex-col items-center justify-center rounded-lg border border-dashed border-border p-4 text-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-500/70 mb-2" />
                <p className="text-sm font-medium text-muted-foreground">
                  No pending tasks due today
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 text-xs"
                  onClick={() => {
                    setEditingTask(null);
                    setTaskDialogOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add one
                </Button>
              </div>
            ) : (
              todaysTasks.slice(0, 5).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    setEditingTask(task);
                    setTaskDialogOpen(true);
                  }}
                  className="w-full rounded-lg border border-border/80 bg-background/40 p-2.5 text-left transition-all hover:border-border hover:bg-accent/60 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {task.title}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] shrink-0",
                        PRIORITY_CONFIG[task.priority].colorClass
                      )}
                    >
                      {PRIORITY_CONFIG[task.priority].label}
                    </Badge>
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Upcoming Deadlines, Recently Updated, Pinned Notes */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Upcoming Deadlines */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Upcoming Deadlines</CardTitle>
              <CardDescription>Due in the next 7 days</CardDescription>
            </div>
            <Link
              href="/calendar"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              Calendar <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcomingDeadlines.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No upcoming deadlines this week.
                </p>
              </div>
            ) : (
              upcomingDeadlines.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    setEditingTask(task);
                    setTaskDialogOpen(true);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/80 p-2.5 text-left hover:border-border hover:bg-accent/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{task.title}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatDateShort(task.due_date)}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] shrink-0",
                      PRIORITY_CONFIG[task.priority].colorClass
                    )}
                  >
                    {PRIORITY_CONFIG[task.priority].label}
                  </Badge>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recently Updated Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Recently Updated</CardTitle>
              <CardDescription>Latest task activity</CardDescription>
            </div>
            <Link
              href="/tasks"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              All tasks <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentlyUpdated.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center">
                <p className="text-sm text-muted-foreground">
                  No tasks created yet.
                </p>
              </div>
            ) : (
              recentlyUpdated.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => {
                    setEditingTask(task);
                    setTaskDialogOpen(true);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/80 p-2.5 text-left hover:border-border hover:bg-accent/60 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{task.title}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Updated {formatDateShort(task.updated_at)}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] shrink-0",
                      STATUS_CONFIG[task.status].colorClass
                    )}
                  >
                    {STATUS_CONFIG[task.status].label}
                  </Badge>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        {/* Pinned Notes */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">Pinned Notes</CardTitle>
              <CardDescription>Quick reference</CardDescription>
            </div>
            <Link
              href="/notes"
              className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
            >
              All notes <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {pinnedNotes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No pinned notes yet.
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 text-xs"
                  onClick={handleQuickAddNote}
                >
                  <Plus className="h-3.5 w-3.5" /> Create a note
                </Button>
              </div>
            ) : (
              pinnedNotes.map((note) => (
                <Link
                  key={note.id}
                  href={`/notes?note=${note.id}`}
                  className="block rounded-lg border border-border/80 p-2.5 hover:border-border hover:bg-accent/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{note.title}</p>
                    <Pin className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F] dark:text-blue-400" />
                  </div>
                  {note.content && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {note.content}
                    </p>
                  )}
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <TaskFormDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        task={editingTask}
        categories={categories}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </div>
  );
}
