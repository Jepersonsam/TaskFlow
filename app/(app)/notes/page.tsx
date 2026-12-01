import { getCategoriesServer, getNotesServer } from "@/lib/data/server";
import { NotesWorkspace } from "@/features/notes/notes-workspace";

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ note?: string }>;
}) {
  const params = await searchParams;
  const [notes, categories] = await Promise.all([
    getNotesServer(),
    getCategoriesServer(),
  ]);

  return (
    <NotesWorkspace
      initialNotes={notes}
      categories={categories}
      initialSelectedNoteId={params.note}
    />
  );
}
