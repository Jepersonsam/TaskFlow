import { getOrCreateProfile } from "@/lib/data/server";
import { SettingsForm } from "@/features/settings/settings-form";

export default async function SettingsPage() {
  const { profile, email } = await getOrCreateProfile();

  return <SettingsForm profile={profile} email={email} />;
}
