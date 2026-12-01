"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { isAfter, isToday, parseISO, startOfDay } from "date-fns";
import { Plus, Search, SlidersHorizontal, X } from "lucide-react";
import {
  createTaskClient,
  deleteTaskClient,
  updateTaskClient,
  updateTaskStatusClient,
} from "@/lib/data/client";
import { cn, isTaskOverdue, PRIORITY_CONFIG } from "@/lib/utils";
import type { TaskFormValues } from "@/lib/validations/task";
import type {
  Category,
  TaskStatus,
  TaskWithCategory,
} from "@/types/database";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TaskCard } from "@/features/tasks/task-card";
import { TaskFormDialog } from "@/features/tasks/task-form-dialog";

const COLUMNS: { id: TaskStatus; title: string; accentClass: string }[] = [
  { id: "todo", title: "To Do", accentClass: "bg-slate-400" },
  { id: "in_progress", title: "In Progress", accentClass: "bg-blue-500" },
  { id: "done", title: "Done", accentClass: "bg-emerald-500" },
];

type DeadlineFilter = "all" | "overdue" | "today" | "upcoming" | "no_date";
type SortOption = "manual" | "due_date" | "priority" | "created_at";

function KanbanColumn({
  id,
  title,
  accentClass,
  tasks,
  onAddClick,
  onTaskClick,
}: {
  id: TaskStatus;
  title: string;
  accentClass: string;
  tasks: TaskWithCategory[];
  onAddClick: (status: TaskStatus) => void;
  onTaskClick: (task: TaskWithCategory) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    data: { type: "Column", status: id },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col rounded-xl border border-border/80 bg-muted/35 p-3 min-h-[440px] transition-all duration-150",
        isOver && "border-primary/50 bg-primary/[0.04] ring-2 ring-primary/15"
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={cn("h-2.5 w-2.5 rounded-full", accentClass)} />
          <h3 className="text-[13.5px] font-semibold text-foreground">{title}</h3>
          <span className="rounded-full bg-card border border-border/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
            {tasks.length}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
          onClick={() => onAddClick(id)}
          aria-label={`Add task to ${title}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border/80 p-6 text-center">
              <p className="text-xs font-medium text-muted-foreground">
                No tasks in {title}
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 h-7 text-xs"
                onClick={() => onAddClick(id)}
              >
                <Plus className="h-3.5 w-3.5" />
                Add task
              </Button>
            </div>
          ) : (
            tasks.map((task) => (
              <TaskCard key={task.id} task={task} onClick={onTaskClick} />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

interface KanbanBoardProps {
  initialTasks: TaskWithCategory[];
  categories: Category[];
  initialCategoryFilter?: string;
}

export function KanbanBoard({
  initialTasks,
  categories,
  initialCategoryFilter = "all",
}: KanbanBoardProps) {
  const { toast } = useToast();
  const [tasks, setTasks] = React.useState<TaskWithCategory[]>(initialTasks);
  const [activeTask, setActiveTask] = React.useState<TaskWithCategory | null>(
    null
  );
  const snapshotRef = React.useRef<TaskWithCategory[] | null>(null);
  const mutationSeqRef = React.useRef<Record<string, number>>({});

  // Quick add state
  const [quickTitle, setQuickTitle] = React.useState("");
  const [quickCreating, setQuickCreating] = React.useState(false);

  // Filters & sorting
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>(
    initialCategoryFilter
  );
  const [priorityFilter, setPriorityFilter] = React.useState<string>("all");
  const [deadlineFilter, setDeadlineFilter] =
    React.useState<DeadlineFilter>("all");
  const [sortBy, setSortBy] = React.useState<SortOption>("manual");

  // Dialog state
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskWithCategory | null>(
    null
  );
  const [defaultStatus, setDefaultStatus] = React.useState<TaskStatus>("todo");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const filteredTasks = React.useMemo(() => {
    const todayStart = startOfDay(new Date());
    const result = tasks.filter((task) => {
      if (
        search.trim() &&
        !task.title.toLowerCase().includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (categoryFilter === "none" && task.category_id !== null) return false;
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "none" &&
        task.category_id !== categoryFilter
      ) {
        return false;
      }
      if (priorityFilter !== "all" && task.priority !== priorityFilter) {
        return false;
      }
      if (deadlineFilter !== "all") {
        if (deadlineFilter === "no_date") {
          if (task.due_date) return false;
        } else if (deadlineFilter === "overdue") {
          if (!isTaskOverdue(task)) return false;
        } else if (deadlineFilter === "today") {
          if (!task.due_date || !isToday(parseISO(task.due_date))) return false;
        } else if (deadlineFilter === "upcoming") {
          if (!task.due_date) return false;
          const due = parseISO(task.due_date);
          if (!isAfter(due, todayStart) || isToday(due)) return false;
        }
      }
      return true;
    });

    if (sortBy === "manual") return result;

    return [...result].sort((a, b) => {
      if (sortBy === "priority") {
        return (
          PRIORITY_CONFIG[b.priority].order - PRIORITY_CONFIG[a.priority].order
        );
      }
      if (sortBy === "due_date") {
        if (!a.due_date && !b.due_date) return 0;
        if (!a.due_date) return 1;
        if (!b.due_date) return -1;
        return a.due_date.localeCompare(b.due_date);
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [
    tasks,
    search,
    statusFilter,
    categoryFilter,
    priorityFilter,
    deadlineFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    search.trim() !== "" ||
    statusFilter !== "all" ||
    categoryFilter !== "all" ||
    priorityFilter !== "all" ||
    deadlineFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setCategoryFilter("all");
    setPriorityFilter("all");
    setDeadlineFilter("all");
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTitle.trim();
    if (!title || quickCreating) return;
    setQuickCreating(true);
    try {
      const created = await createTaskClient({
        title,
        description: "",
        status: "todo",
        priority: "medium",
        category_id:
          categoryFilter !== "all" && categoryFilter !== "none"
            ? categoryFilter
            : null,
        start_date: null,
        due_date: null,
      });
      setTasks((prev) => [created, ...prev]);
      setQuickTitle("");
      toast({ title: "Task created", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to create task",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "error",
      });
    } finally {
      setQuickCreating(false);
    }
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
    const prevSnapshot = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      await deleteTaskClient(id);
      toast({ title: "Task deleted", variant: "success" });
    } catch (err) {
      setTasks(prevSnapshot);
      toast({
        title: "Failed to delete task",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id);
    if (task) {
      setActiveTask(task);
      snapshotRef.current = tasks;
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const activeItem = tasks.find((t) => t.id === activeId);
    if (!activeItem) return;

    const overIsColumn = COLUMNS.some((c) => c.id === overId);
    const overTask = tasks.find((t) => t.id === overId);
    const targetStatus: TaskStatus | undefined = overIsColumn
      ? (overId as TaskStatus)
      : overTask?.status;

    if (!targetStatus || activeItem.status === targetStatus) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeId ? { ...t, status: targetStatus } : t
      )
    );
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);
    const rollbackSnapshot = snapshotRef.current;
    snapshotRef.current = null;

    if (!over) {
      if (rollbackSnapshot) setTasks(rollbackSnapshot);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    const movedTask = tasks.find((t) => t.id === activeId);
    if (!movedTask) return;

    let updatedList = tasks;
    if (activeId !== overId && !COLUMNS.some((c) => c.id === overId)) {
      const oldIndex = tasks.findIndex((t) => t.id === activeId);
      const newIndex = tasks.findIndex((t) => t.id === overId);
      if (oldIndex !== -1 && newIndex !== -1) {
        updatedList = arrayMove(tasks, oldIndex, newIndex);
        setTasks(updatedList);
      }
    }

    const columnTasks = updatedList.filter(
      (t) => t.status === movedTask.status
    );
    const newPosition = Math.max(
      0,
      columnTasks.findIndex((t) => t.id === activeId)
    );

    const seq = (mutationSeqRef.current[activeId] ?? 0) + 1;
    mutationSeqRef.current[activeId] = seq;

    try {
      const saved = await updateTaskStatusClient(
        activeId,
        movedTask.status,
        newPosition
      );
      if (mutationSeqRef.current[activeId] === seq) {
        setTasks((prev) =>
          prev.map((t) => (t.id === activeId ? saved : t))
        );
      }
    } catch (err) {
      if (mutationSeqRef.current[activeId] === seq && rollbackSnapshot) {
        setTasks(rollbackSnapshot);
      }
      toast({
        title: "Could not move task",
        description:
          err instanceof Error
            ? err.message
            : "Reverted to previous status.",
        variant: "error",
      });
    }
  };

  const visibleColumns =
    statusFilter === "all"
      ? COLUMNS
      : COLUMNS.filter((c) => c.id === statusFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            My Tasks
          </h1>
          <p className="text-sm text-muted-foreground">
            Drag and drop tasks across columns or filter by priority and deadline.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingTask(null);
            setDefaultStatus("todo");
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Task
        </Button>
      </div>

      {/* Quick Add & Filter Toolbar */}
      <div className="rounded-xl border border-border bg-card p-3.5 shadow-xs space-y-3">
        <form onSubmit={handleQuickAdd} className="flex gap-2">
          <Input
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Quick add a task to To Do and press Enter..."
            aria-label="Quick add task"
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={!quickTitle.trim() || quickCreating}
          >
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks by title..."
              className="pl-9"
              aria-label="Search tasks"
            />
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[135px]" aria-label="Filter by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>

          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[145px]" aria-label="Filter by category">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="none">Uncategorized</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: c.color }}
                    />
                    {c.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[130px]" aria-label="Filter by priority">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="urgent">Urgent</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={deadlineFilter}
            onValueChange={(v) => setDeadlineFilter(v as DeadlineFilter)}
          >
            <SelectTrigger className="w-[135px]" aria-label="Filter by deadline">
              <SelectValue placeholder="Deadline" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Deadlines</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="today">Due Today</SelectItem>
              <SelectItem value="upcoming">Upcoming</SelectItem>
              <SelectItem value="no_date">No Due Date</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sortBy}
            onValueChange={(v) => setSortBy(v as SortOption)}
          >
            <SelectTrigger className="w-[145px]" aria-label="Sort tasks">
              <SlidersHorizontal className="h-3.5 w-3.5 mr-1 opacity-70" />
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Board Order</SelectItem>
              <SelectItem value="due_date">Due Date</SelectItem>
              <SelectItem value="priority">Priority</SelectItem>
              <SelectItem value="created_at">Newest First</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Kanban Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div
          className={cn(
            "grid gap-4",
            visibleColumns.length === 1
              ? "grid-cols-1 max-w-xl"
              : "grid-cols-1 lg:grid-cols-3"
          )}
        >
          {visibleColumns.map((col) => (
            <KanbanColumn
              key={col.id}
              id={col.id}
              title={col.title}
              accentClass={col.accentClass}
              tasks={filteredTasks.filter((t) => t.status === col.id)}
              onAddClick={(status) => {
                setEditingTask(null);
                setDefaultStatus(status);
                setDialogOpen(true);
              }}
              onTaskClick={(task) => {
                setEditingTask(task);
                setDialogOpen(true);
              }}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? (
            <TaskCard task={activeTask} onClick={() => {}} isOverlay />
          ) : null}
        </DragOverlay>
      </DndContext>

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        task={editingTask}
        categories={categories}
        defaultStatus={defaultStatus}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </div>
  );
}
