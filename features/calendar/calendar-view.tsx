"use client";

import * as React from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  createTaskClient,
  deleteTaskClient,
  updateTaskClient,
} from "@/lib/data/client";
import {
  cn,
  isTaskOverdue,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
} from "@/lib/utils";
import type { TaskFormValues } from "@/lib/validations/task";
import type { Category, TaskWithCategory } from "@/types/database";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TaskFormDialog } from "@/features/tasks/task-form-dialog";

type CalendarMode = "month" | "week" | "day";

interface CalendarViewProps {
  initialTasks: TaskWithCategory[];
  categories: Category[];
  timezone: string;
}

export function CalendarView({
  initialTasks,
  categories,
}: CalendarViewProps) {
  const { toast } = useToast();
  const [tasks, setTasks] = React.useState<TaskWithCategory[]>(initialTasks);
  const [mode, setMode] = React.useState<CalendarMode>("month");
  const [currentDate, setCurrentDate] = React.useState<Date>(new Date());

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithCategory | null>(
    null
  );
  const [prefillDueDate, setPrefillDueDate] = React.useState<string | null>(
    null
  );
  const [selectedDay, setSelectedDay] = React.useState<Date | null>(null);
  const [showCompleted, setShowCompleted] = React.useState(false);

  const tasksByDateKey = React.useMemo(() => {
    const map = new Map<string, TaskWithCategory[]>();
    for (const task of tasks) {
      if (!task.due_date) continue;
      if (!showCompleted && task.status === "done") continue;
      try {
        const key = format(parseISO(task.due_date), "yyyy-MM-dd");
        const list = map.get(key) ?? [];
        list.push(task);
        map.set(key, list);
      } catch {
        // ignore invalid date
      }
    }
    return map;
  }, [tasks, showCompleted]);

  const navigate = (dir: -1 | 1) => {
    setCurrentDate((prev) => {
      if (mode === "month") {
        return dir === 1 ? addMonths(prev, 1) : subMonths(prev, 1);
      }
      if (mode === "week") {
        return dir === 1 ? addWeeks(prev, 1) : subWeeks(prev, 1);
      }
      return addDays(prev, dir);
    });
  };

  const openNewTaskForDate = (day: Date) => {
    setEditingTask(null);
    setPrefillDueDate(format(day, "yyyy-MM-dd"));
    setDialogOpen(true);
  };

  const openTaskDetail = (task: TaskWithCategory) => {
    setEditingTask(task);
    setPrefillDueDate(null);
    setDialogOpen(true);
  };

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

  const periodLabel = React.useMemo(() => {
    if (mode === "month") return format(currentDate, "MMMM yyyy");
    if (mode === "week") {
      const start = startOfWeek(currentDate, { weekStartsOn: 1 });
      const end = endOfWeek(currentDate, { weekStartsOn: 1 });
      return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
    }
    return format(currentDate, "EEEE, MMMM d, yyyy");
  }, [mode, currentDate]);

  const monthDays = React.useMemo(() => {
    const start = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  const weekDays = React.useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 1 });
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Calendar
          </h1>
          <p className="text-sm text-muted-foreground">
            Click any date to schedule a task, or click an event to inspect details.
          </p>
        </div>

        <Button onClick={() => openNewTaskForDate(currentDate)}>
          <Plus className="h-4 w-4" />
          New Task
        </Button>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(-1)}
            aria-label="Previous period"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentDate(new Date())}
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(1)}
            aria-label="Next period"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-2 text-base font-semibold text-foreground">
            {periodLabel}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="calendar-show-completed"
              checked={showCompleted}
              onCheckedChange={setShowCompleted}
            />
            <Label
              htmlFor="calendar-show-completed"
              className="text-xs font-medium text-muted-foreground cursor-pointer"
            >
              Show completed
            </Label>
          </div>

          <Tabs
            value={mode}
            onValueChange={(v) => setMode(v as CalendarMode)}
          >
            <TabsList>
              <TabsTrigger value="month">Month</TabsTrigger>
              <TabsTrigger value="week">Week</TabsTrigger>
              <TabsTrigger value="day">Day</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Month View */}
      {mode === "month" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="grid grid-cols-7 border-b border-border bg-muted/40">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div
                key={day}
                className="px-2 py-2.5 text-center text-xs font-semibold text-muted-foreground"
              >
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const dayTasks = tasksByDateKey.get(key) ?? [];
              const inMonth = isSameMonth(day, currentDate);
              const today = isToday(day);

              return (
                <div
                  key={key}
                  onClick={() => {
                    if (dayTasks.length > 0) {
                      setSelectedDay(day);
                    } else {
                      openNewTaskForDate(day);
                    }
                  }}
                  className={cn(
                    "group min-h-[110px] border-b border-r border-border p-1.5 transition-colors hover:bg-accent/40 cursor-pointer last:border-r-0",
                    !inMonth && "bg-muted/20 text-muted-foreground"
                  )}
                >
                  <div className="flex items-center justify-between px-1 mb-1">
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium",
                        today && "bg-[#1E3A5F] text-white dark:bg-blue-600"
                      )}
                    >
                      {format(day, "d")}
                    </span>
                    <div className="flex items-center gap-1">
                      {dayTasks.length > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          {dayTasks.length}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openNewTaskForDate(day);
                        }}
                        aria-label={`Add task on ${format(day, "MMM d")}`}
                        title="Add task"
                        className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    {dayTasks.slice(0, 3).map((task) => {
                      const overdue = isTaskOverdue(task);
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTaskDetail(task);
                          }}
                          className={cn(
                            "flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-[11px] font-medium transition-opacity hover:opacity-85 cursor-pointer truncate",
                            overdue
                              ? "bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300"
                              : task.status === "done"
                              ? "bg-emerald-50 text-emerald-700 line-through dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-[#1E3A5F]/10 text-[#1E3A5F] dark:bg-blue-500/20 dark:text-blue-200"
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full shrink-0",
                              PRIORITY_CONFIG[task.priority].dotClass
                            )}
                          />
                          <span className="truncate">{task.title}</span>
                        </button>
                      );
                    })}
                    {dayTasks.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDay(day);
                        }}
                        className="px-1 text-[10px] font-medium text-primary hover:underline cursor-pointer"
                      >
                        +{dayTasks.length - 3} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {mode === "week" && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const key = format(day, "yyyy-MM-dd");
            const dayTasks = tasksByDateKey.get(key) ?? [];
            const today = isToday(day);
            return (
              <div
                key={key}
                className={cn(
                  "flex flex-col rounded-xl border border-border bg-card p-3 min-h-[260px]",
                  today && "border-[#1E3A5F]/50 dark:border-blue-500/50"
                )}
              >
                <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {format(day, "EEE")}
                    </p>
                    <p
                      className={cn(
                        "text-sm font-semibold",
                        today && "text-[#1E3A5F] dark:text-blue-400"
                      )}
                    >
                      {format(day, "MMM d")}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => openNewTaskForDate(day)}
                    aria-label={`Add task on ${format(day, "MMM d")}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="flex-1 space-y-2">
                  {dayTasks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      No tasks
                    </p>
                  ) : (
                    dayTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => openTaskDetail(task)}
                        className="w-full rounded-lg border border-border p-2 text-left hover:bg-accent/60 transition-colors cursor-pointer space-y-1"
                      >
                        <p
                          className={cn(
                            "text-xs font-medium line-clamp-2",
                            task.status === "done" &&
                              "line-through text-muted-foreground"
                          )}
                        >
                          {task.title}
                        </p>
                        <div className="flex items-center gap-1">
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              PRIORITY_CONFIG[task.priority].dotClass
                            )}
                          />
                          <span className="text-[10px] text-muted-foreground">
                            {PRIORITY_CONFIG[task.priority].label}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {mode === "day" && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h3 className="text-base font-semibold">
                {format(currentDate, "EEEE, MMMM d")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isSameDay(currentDate, new Date())
                  ? "Today"
                  : "Scheduled deadlines"}
              </p>
            </div>
            <Button size="sm" onClick={() => openNewTaskForDate(currentDate)}>
              <Plus className="h-4 w-4" />
              Add task for this day
            </Button>
          </div>

          {(() => {
            const key = format(currentDate, "yyyy-MM-dd");
            const dayTasks = tasksByDateKey.get(key) ?? [];
            if (dayTasks.length === 0) {
              return (
                <div className="py-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    No tasks scheduled for {format(currentDate, "MMMM d, yyyy")}.
                  </p>
                </div>
              );
            }
            return (
              <div className="space-y-2.5">
                {dayTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => openTaskDetail(task)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left hover:bg-accent/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "text-sm font-medium",
                          task.status === "done" &&
                            "line-through text-muted-foreground"
                        )}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
                          {task.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[11px]",
                          PRIORITY_CONFIG[task.priority].colorClass
                        )}
                      >
                        {PRIORITY_CONFIG[task.priority].label}
                      </Badge>
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[11px]",
                          STATUS_CONFIG[task.status].colorClass
                        )}
                      >
                        {STATUS_CONFIG[task.status].label}
                      </Badge>
                    </div>
                  </button>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Day Tasks Detail Dialog */}
      <Dialog
        open={Boolean(selectedDay)}
        onOpenChange={(open) => !open && setSelectedDay(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedDay ? format(selectedDay, "EEEE, MMMM d, yyyy") : ""}
            </DialogTitle>
            <DialogDescription>
              Click a task to view or edit its details.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {selectedDay &&
              (tasksByDateKey.get(format(selectedDay, "yyyy-MM-dd")) ?? [])
                .map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        setSelectedDay(null);
                        openTaskDetail(task);
                      }}
                      className="flex w-full items-start justify-between gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-accent/60 cursor-pointer"
                    >
                      <div className="min-w-0 space-y-1">
                        <p
                          className={cn(
                            "text-sm font-medium",
                            task.status === "done" &&
                              "line-through text-muted-foreground"
                          )}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {task.category && (
                            <span className="inline-flex items-center gap-1 rounded border border-border bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium">
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: task.category.color }}
                              />
                              {task.category.name}
                            </span>
                          )}
                          {overdue && (
                            <span className="text-[10px] font-medium text-red-600 dark:text-red-400">
                              Overdue
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px]",
                            PRIORITY_CONFIG[task.priority].colorClass
                          )}
                        >
                          {PRIORITY_CONFIG[task.priority].label}
                        </Badge>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px]",
                            STATUS_CONFIG[task.status].colorClass
                          )}
                        >
                          {STATUS_CONFIG[task.status].label}
                        </Badge>
                      </div>
                    </button>
                  );
                })}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSelectedDay(null)}
            >
              Close
            </Button>
            <Button
              onClick={() => {
                const target = selectedDay;
                setSelectedDay(null);
                if (target) openNewTaskForDate(target);
              }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        task={editingTask}
        categories={categories}
        defaultDueDate={prefillDueDate}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </div>
  );
}
