import { AppShell } from "@/components/layout/app-shell";
import { getOrCreateProfile } from "@/lib/data/server";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, email } = await getOrCreateProfile();

  return (
    <AppShell profile={profile} email={email}>
      {children}
    </AppShell>
  );
}
