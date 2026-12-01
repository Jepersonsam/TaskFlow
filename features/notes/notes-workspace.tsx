"use client";

import * as React from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bold,
  Check,
  Code,
  Eye,
  Heading2,
  Italic,
  List,
  ListChecks,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  createNoteClient,
  deleteNoteClient,
  updateNoteClient,
} from "@/lib/data/client";
import { cn, formatDateShort } from "@/lib/utils";
import type { Category, NoteWithCategory } from "@/types/database";
import { useToast } from "@/components/providers/toast-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

type SaveStatus = "idle" | "saving" | "saved" | "error";

function SimpleMarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <p className="text-sm italic text-muted-foreground">
        Nothing to preview yet. Start writing in the editor.
      </p>
    );
  }

  const lines = content.split("\n");
  return (
    <div className="space-y-2 text-sm leading-relaxed text-foreground">
      {lines.map((line, idx) => {
        if (line.startsWith("### ")) {
          return (
            <h4 key={idx} className="text-base font-semibold pt-2">
              {line.slice(4)}
            </h4>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3 key={idx} className="text-lg font-semibold pt-2">
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <h2 key={idx} className="text-xl font-bold pt-2">
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith("- [x] ") || line.startsWith("- [X] ")) {
          return (
            <div key={idx} className="flex items-center gap-2 text-muted-foreground line-through">
              <input type="checkbox" checked readOnly className="rounded" />
              <span>{line.slice(6)}</span>
            </div>
          );
        }
        if (line.startsWith("- [ ] ")) {
          return (
            <div key={idx} className="flex items-center gap-2">
              <input type="checkbox" readOnly className="rounded" />
              <span>{line.slice(6)}</span>
            </div>
          );
        }
        if (line.startsWith("- ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground/60 shrink-0" />
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={idx} className="h-2" />;
        }
        return <p key={idx}>{line}</p>;
      })}
    </div>
  );
}

interface NotesWorkspaceProps {
  initialNotes: NoteWithCategory[];
  categories: Category[];
  initialSelectedNoteId?: string;
}

export function NotesWorkspace({
  initialNotes,
  categories,
  initialSelectedNoteId,
}: NotesWorkspaceProps) {
  const { toast } = useToast();
  const [notes, setNotes] = React.useState<NoteWithCategory[]>(initialNotes);
  const [tab, setTab] = React.useState<"active" | "archived">("active");
  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(
    initialSelectedNoteId ??
      initialNotes.find((n) => !n.is_archived)?.id ??
      null
  );
  const [previewMode, setPreviewMode] = React.useState(false);
  const [saveStatus, setSaveStatus] = React.useState<SaveStatus>("idle");
  const [creating, setCreating] = React.useState(false);
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(
    null
  );
  const [deleting, setDeleting] = React.useState(false);

  // Local editor buffers for instant typing + debounced persistence
  const selectedNote = React.useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  const [draftTitle, setDraftTitle] = React.useState(selectedNote?.title ?? "");
  const [draftContent, setDraftContent] = React.useState(
    selectedNote?.content ?? ""
  );
  const [draftCategoryId, setDraftCategoryId] = React.useState<string | null>(
    selectedNote?.category_id ?? null
  );

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const saveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSeqRef = React.useRef<Record<string, number>>({});

  const selectNote = React.useCallback((note: NoteWithCategory | null) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setSelectedId(note?.id ?? null);
    if (note) {
      setDraftTitle(note.title);
      setDraftContent(note.content);
      setDraftCategoryId(note.category_id);
      setSaveStatus("saved");
    } else {
      setDraftTitle("");
      setDraftContent("");
      setDraftCategoryId(null);
      setSaveStatus("idle");
    }
  }, []);

  const persistNoteDraft = React.useCallback(
    async (
      noteId: string,
      payload: {
        title: string;
        content: string;
        category_id: string | null;
      }
    ) => {
      const seq = (saveSeqRef.current[noteId] ?? 0) + 1;
      saveSeqRef.current[noteId] = seq;
      setSaveStatus("saving");
      try {
        const updated = await updateNoteClient(noteId, payload);
        if (saveSeqRef.current[noteId] === seq) {
          setNotes((prev) =>
            prev.map((n) => (n.id === noteId ? updated : n))
          );
          setSaveStatus("saved");
        }
      } catch {
        if (saveSeqRef.current[noteId] === seq) {
          setSaveStatus("error");
        }
      }
    },
    []
  );

  const scheduleAutosave = (
    noteId: string,
    nextTitle: string,
    nextContent: string,
    nextCategoryId: string | null
  ) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    setSaveStatus("saving");
    saveTimerRef.current = setTimeout(() => {
      void persistNoteDraft(noteId, {
        title: nextTitle,
        content: nextContent,
        category_id: nextCategoryId,
      });
    }, 600);
  };

  const filteredNotes = React.useMemo(() => {
    return notes
      .filter((n) => (tab === "archived" ? n.is_archived : !n.is_archived))
      .filter((n) => {
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
        return b.updated_at.localeCompare(a.updated_at);
      });
  }, [notes, tab, search]);

  const handleCreateNote = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const created = await createNoteClient({
        title: "Untitled Note",
        content: "",
        is_pinned: false,
        is_archived: false,
      });
      setNotes((prev) => [created, ...prev]);
      setTab("active");
      selectNote(created);
      setPreviewMode(false);
    } catch (err) {
      toast({
        title: "Failed to create note",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePin = async (note: NoteWithCategory) => {
    const nextPinned = !note.is_pinned;
    setNotes((prev) =>
      prev.map((n) => (n.id === note.id ? { ...n, is_pinned: nextPinned } : n))
    );
    try {
      const updated = await updateNoteClient(note.id, { is_pinned: nextPinned });
      setNotes((prev) => prev.map((n) => (n.id === note.id ? updated : n)));
    } catch (err) {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === note.id ? { ...n, is_pinned: note.is_pinned } : n
        )
      );
      toast({
        title: "Failed to update pin",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  };

  const handleToggleArchive = async (note: NoteWithCategory) => {
    const nextArchived = !note.is_archived;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === note.id ? { ...n, is_archived: nextArchived } : n
      )
    );
    try {
      const updated = await updateNoteClient(note.id, {
        is_archived: nextArchived,
      });
      setNotes((prev) => prev.map((n) => (n.id === note.id ? updated : n)));
      toast({
        title: nextArchived ? "Note archived" : "Note restored",
        variant: "success",
      });
      if (selectedId === note.id) {
        const remaining = notes.filter(
          (n) =>
            n.id !== note.id &&
            (tab === "archived" ? n.is_archived : !n.is_archived)
        );
        selectNote(remaining[0] ?? null);
      }
    } catch (err) {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === note.id ? { ...n, is_archived: note.is_archived } : n
        )
      );
      toast({
        title: "Failed to update note",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await deleteNoteClient(deleteTargetId);
      setNotes((prev) => prev.filter((n) => n.id !== deleteTargetId));
      if (selectedId === deleteTargetId) {
        selectNote(null);
      }
      setDeleteTargetId(null);
      toast({ title: "Note permanently deleted", variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to delete note",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const insertFormatting = (prefix: string, suffix = "") => {
    const el = textareaRef.current;
    if (!el || !selectedNote) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selectedText = draftContent.slice(start, end);
    const next =
      draftContent.slice(0, start) +
      prefix +
      selectedText +
      suffix +
      draftContent.slice(end);
    setDraftContent(next);
    scheduleAutosave(selectedNote.id, draftTitle, next, draftCategoryId);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + selectedText.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Notes
          </h1>
          <p className="text-sm text-muted-foreground">
            Capture ideas, meeting notes, and Markdown checklists with automatic cloud save.
          </p>
        </div>
        <Button onClick={handleCreateNote} disabled={creating}>
          {creating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          New Note
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 min-h-[600px]">
        {/* Left Pane: Notes List */}
        <div
          className={cn(
            "lg:col-span-4 flex flex-col rounded-xl border border-border bg-card p-3 space-y-3 shadow-xs",
            selectedNote && "hidden lg:flex"
          )}
        >
          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as "active" | "archived")}
          >
            <TabsList className="w-full grid grid-cols-2">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="pl-9"
              aria-label="Search notes"
            />
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[480px] pr-0.5">
            {filteredNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <StickyNote className="h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="text-sm font-medium text-muted-foreground">
                  {tab === "archived" ? "No archived notes" : "No notes found"}
                </p>
                {tab === "active" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 text-xs"
                    onClick={handleCreateNote}
                  >
                    <Plus className="h-3.5 w-3.5" /> Create note
                  </Button>
                )}
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isSelected = note.id === selectedId;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => selectNote(note)}
                    className={cn(
                      "w-full rounded-lg border p-3 text-left transition-colors cursor-pointer",
                      isSelected
                        ? "border-primary/40 bg-[#1E3A5F]/5 dark:bg-blue-500/10"
                        : "border-transparent hover:bg-accent/60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {note.title || "Untitled Note"}
                      </span>
                      {note.is_pinned && (
                        <Pin className="h-3.5 w-3.5 shrink-0 text-[#1E3A5F] dark:text-blue-400" />
                      )}
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {note.content || "Empty note"}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{formatDateShort(note.updated_at)}</span>
                      {note.category && (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: note.category.color }}
                          />
                          {note.category.name}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Editor */}
        <div
          className={cn(
            "lg:col-span-8 flex flex-col rounded-xl border border-border bg-card p-4 sm:p-6 shadow-xs",
            !selectedNote && "hidden lg:flex"
          )}
        >
          {!selectedNote ? (
            <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
              <StickyNote className="h-10 w-10 text-muted-foreground/50 mb-3" />
              <h3 className="text-base font-medium">Select or create a note</h3>
              <p className="mt-1 text-sm text-muted-foreground max-w-sm">
                Choose a note from the list or create a new one to start writing.
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col space-y-3">
              {/* Editor Top Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => selectNote(null)}
                    className="lg:hidden h-8 px-2"
                    aria-label="Back to notes list"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Notes
                  </Button>
                  <Select
                    value={draftCategoryId ?? "none"}
                    onValueChange={(v) => {
                      const nextCat = v === "none" ? null : v;
                      setDraftCategoryId(nextCat);
                      scheduleAutosave(
                        selectedNote.id,
                        draftTitle,
                        draftContent,
                        nextCat
                      );
                    }}
                  >
                    <SelectTrigger className="h-8 w-[150px] text-xs" aria-label="Note category">
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Category</SelectItem>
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

                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    {saveStatus === "saving" && (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Saving...
                      </>
                    )}
                    {saveStatus === "saved" && (
                      <>
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        Saved
                      </>
                    )}
                    {saveStatus === "error" && (
                      <span className="text-destructive">Save failed</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <Button
                    variant={previewMode ? "secondary" : "ghost"}
                    size="sm"
                    onClick={() => setPreviewMode((p) => !p)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {previewMode ? "Edit" : "Preview"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleTogglePin(selectedNote)}
                    aria-label={selectedNote.is_pinned ? "Unpin note" : "Pin note"}
                    title={selectedNote.is_pinned ? "Unpin" : "Pin"}
                  >
                    {selectedNote.is_pinned ? (
                      <PinOff className="h-4 w-4 text-[#1E3A5F] dark:text-blue-400" />
                    ) : (
                      <Pin className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleToggleArchive(selectedNote)}
                    aria-label={
                      selectedNote.is_archived ? "Restore note" : "Archive note"
                    }
                    title={selectedNote.is_archived ? "Restore" : "Archive"}
                  >
                    {selectedNote.is_archived ? (
                      <ArchiveRestore className="h-4 w-4" />
                    ) : (
                      <Archive className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTargetId(selectedNote.id)}
                    aria-label="Delete note permanently"
                    title="Delete permanently"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Title Input */}
              <Input
                value={draftTitle}
                onChange={(e) => {
                  const next = e.target.value;
                  setDraftTitle(next);
                  scheduleAutosave(
                    selectedNote.id,
                    next,
                    draftContent,
                    draftCategoryId
                  );
                }}
                placeholder="Note title..."
                className="border-none bg-transparent px-0 text-2xl font-bold tracking-tight shadow-none focus-visible:ring-0"
                aria-label="Note title"
              />

              {/* Markdown Formatting Toolbar */}
              {!previewMode && (
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => insertFormatting("## ")}
                    title="Heading"
                    aria-label="Insert heading"
                  >
                    <Heading2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => insertFormatting("**", "**")}
                    title="Bold"
                    aria-label="Bold"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => insertFormatting("*", "*")}
                    title="Italic"
                    aria-label="Italic"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => insertFormatting("- ")}
                    title="Bullet list"
                    aria-label="Bullet list"
                  >
                    <List className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => insertFormatting("- [ ] ")}
                    title="Checklist"
                    aria-label="Checklist"
                  >
                    <ListChecks className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => insertFormatting("`", "`")}
                    title="Inline code"
                    aria-label="Inline code"
                  >
                    <Code className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              {/* Editor or Preview */}
              {previewMode ? (
                <div className="flex-1 overflow-y-auto rounded-lg border border-border bg-muted/20 p-4 min-h-[340px]">
                  <SimpleMarkdownPreview content={draftContent} />
                </div>
              ) : (
                <Textarea
                  ref={textareaRef}
                  value={draftContent}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraftContent(next);
                    scheduleAutosave(
                      selectedNote.id,
                      draftTitle,
                      next,
                      draftCategoryId
                    );
                  }}
                  placeholder="Write your note in Markdown..."
                  className="flex-1 min-h-[340px] resize-none border-none px-0 shadow-none focus-visible:ring-0 leading-relaxed"
                  aria-label="Note content"
                />
              )}
            </div>
          )}
        </div>
      </div>

      <AlertDialog
        open={Boolean(deleteTargetId)}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete note permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this note and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
