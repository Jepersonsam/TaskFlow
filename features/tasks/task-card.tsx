"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AlertTriangle, Calendar, GripVertical } from "lucide-react";
import {
  cn,
  formatDateShort,
  isTaskOverdue,
  PRIORITY_CONFIG,
} from "@/lib/utils";
import type { TaskWithCategory } from "@/types/database";
import { Badge } from "@/components/ui/badge";

interface TaskCardProps {
  task: TaskWithCategory;
  onClick: (task: TaskWithCategory) => void;
  isOverlay?: boolean;
}

export function TaskCard({ task, onClick, isOverlay = false }: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: {
      type: "Task",
      task,
    },
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  };

  const priority = PRIORITY_CONFIG[task.priority];
  const overdue = isTaskOverdue(task);

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onClick(task)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick(task);
        }
      }}
      className={cn(
        "group relative rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-slate-300 hover:shadow-sm dark:hover:border-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isDragging && "opacity-35 border-dashed",
        isOverlay &&
          "shadow-xl scale-[1.02] rotate-[1deg] border-primary/40 ring-2 ring-primary/15"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge
            variant="outline"
            className={cn("text-[11px] font-medium", priority.colorClass)}
          >
            <span className={cn("h-1.5 w-1.5 rounded-full", priority.dotClass)} />
            {priority.label}
          </Badge>
          {task.category && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 text-[11px] font-medium text-foreground">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: task.category.color }}
              />
              {task.category.name}
            </span>
          )}
        </div>

        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Drag ${task.title}`}
          className="rounded-md p-1 text-muted-foreground/50 opacity-50 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>

      <h4
        className={cn(
          "mt-2.5 text-[13.5px] font-medium leading-snug text-foreground line-clamp-2",
          task.status === "done" && "line-through text-muted-foreground"
        )}
      >
        {task.title}
      </h4>

      {task.description && (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground line-clamp-2">
          {task.description}
        </p>
      )}

      {(task.due_date || overdue) && (
        <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-xs">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-medium tabular-nums",
              overdue
                ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                : "text-muted-foreground"
            )}
          >
            {overdue ? (
              <AlertTriangle className="h-3 w-3" />
            ) : (
              <Calendar className="h-3 w-3" />
            )}
            {overdue
              ? `Overdue · ${formatDateShort(task.due_date)}`
              : formatDateShort(task.due_date)}
          </span>
        </div>
      )}
    </div>
  );
}
