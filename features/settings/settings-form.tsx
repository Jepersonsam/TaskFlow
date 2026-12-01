"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateProfileClient } from "@/lib/data/client";
import {
  profileSchema,
  type ProfileFormValues,
} from "@/lib/validations/profile";
import { cn } from "@/lib/utils";
import type { Profile, ThemePreference } from "@/types/database";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const COMMON_TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Jakarta",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
];

interface SettingsFormProps {
  profile: Profile;
  email: string;
}

export function SettingsForm({ profile, email }: SettingsFormProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { toast } = useToast();
  const [signingOut, setSigningOut] = React.useState(false);

  const timezoneOptions = React.useMemo(() => {
    const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const set = new Set([profile.timezone, localTz, ...COMMON_TIMEZONES]);
    return Array.from(set).filter(Boolean);
  }, [profile.timezone]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: profile.full_name ?? "",
      timezone: profile.timezone || "UTC",
      theme: profile.theme || "system",
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await updateProfileClient(values);
      setTheme(values.theme);
      toast({ title: "Settings saved", variant: "success" });
      router.refresh();
    } catch (err) {
      toast({
        title: "Failed to save settings",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const themeChoices: {
    value: ThemePreference;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, appearance, timezone, and session.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profile Information</CardTitle>
            <CardDescription>
              Your personal details across TaskFlow.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="settings-email">Email</Label>
              <Input id="settings-email" value={email} disabled />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-name">Full Name</Label>
              <Input
                id="settings-name"
                placeholder="Your name"
                {...register("full_name")}
              />
              {errors.full_name && (
                <p className="text-xs text-destructive">
                  {errors.full_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Timezone</Label>
              <Controller
                control={control}
                name="timezone"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-label="Timezone">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {timezoneOptions.map((tz) => (
                        <SelectItem key={tz} value={tz}>
                          {tz}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance</CardTitle>
            <CardDescription>
              Choose how TaskFlow looks on your device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Controller
              control={control}
              name="theme"
              render={({ field }) => (
                <div className="grid grid-cols-3 gap-3">
                  {themeChoices.map((choice) => {
                    const Icon = choice.icon;
                    const active = field.value === choice.value;
                    return (
                      <button
                        key={choice.value}
                        type="button"
                        onClick={() => {
                          field.onChange(choice.value);
                          setTheme(choice.value);
                        }}
                        className={cn(
                          "flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border hover:bg-accent"
                        )}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{choice.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </CardContent>
          <CardFooter className="justify-end border-t border-border pt-4">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Save preferences
            </Button>
          </CardFooter>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account Session</CardTitle>
          <CardDescription>
            Sign out of your TaskFlow account on this browser.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button
            variant="destructive"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Sign out
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
