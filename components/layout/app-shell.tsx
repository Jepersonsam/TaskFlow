"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CalendarDays,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  StickyNote,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { Button } from "@/components/ui/button";

const PRIMARY_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "My Tasks", icon: CheckSquare },
  { href: "/notes", label: "Notes", icon: StickyNote },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
] as const;

const WORKSPACE_NAV = [
  { href: "/categories", label: "Categories", icon: FolderKanban },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

interface AppShellProps {
  profile: Profile;
  email: string;
  children: React.ReactNode;
}

export function AppShell({ profile, email, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { setTheme } = useTheme();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  React.useEffect(() => {
    if (profile.theme) {
      setTheme(profile.theme);
    }
  }, [profile.theme, setTheme]);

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

  const displayName = profile.full_name || email.split("@")[0] || "User";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderNavGroup = (
    items: readonly {
      href: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }[],
    groupLabel: string,
    isMobile = false
  ) => (
    <div className="space-y-1">
      {(!collapsed || isMobile) && (
        <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          {groupLabel}
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={isMobile ? () => setMobileOpen(false) : undefined}
            title={collapsed && !isMobile ? item.label : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-all duration-150",
              active
                ? "bg-[#1E3A5F]/10 text-[#1E3A5F] dark:bg-blue-500/15 dark:text-blue-300"
                : "text-muted-foreground hover:bg-accent/80 hover:text-foreground",
              collapsed && !isMobile && "justify-center px-0"
            )}
          >
            {active && (!collapsed || isMobile) && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#1E3A5F] dark:bg-blue-400" />
            )}
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105",
                active && "text-[#1E3A5F] dark:text-blue-300"
              )}
            />
            {(!collapsed || isMobile) && (
              <span className="truncate">{item.label}</span>
            )}
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-r border-border bg-card/95 backdrop-blur-sm transition-all duration-200 sticky top-0 h-screen shrink-0",
          collapsed ? "w-[68px]" : "w-[248px]"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-border px-3.5">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] text-white font-bold text-sm shadow-xs">
              T
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block font-semibold text-sm tracking-tight text-foreground truncate">
                  TaskFlow
                </span>
                <span className="block text-[10px] text-muted-foreground leading-none">
                  Personal Workspace
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav
          className="flex-1 space-y-5 p-3 overflow-y-auto"
          aria-label="Main navigation"
        >
          {renderNavGroup(PRIMARY_NAV, "Workspace")}
          {renderNavGroup(WORKSPACE_NAV, "Organize")}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <Link
            href="/settings"
            className={cn(
              "flex items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-accent/70",
              collapsed && "justify-center px-0"
            )}
            title={collapsed ? `${displayName} (Settings)` : undefined}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1E3A5F] text-xs font-semibold text-white ring-2 ring-[#1E3A5F]/15">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-foreground leading-tight">
                  {displayName}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {email}
                </p>
              </div>
            )}
          </Link>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            disabled={signingOut}
            className={cn(
              "w-full justify-start text-muted-foreground hover:bg-red-50 hover:text-destructive dark:hover:bg-red-950/40",
              collapsed && "justify-center px-0"
            )}
            title="Sign out"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-card shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A5F] text-white font-bold text-sm">
                  T
                </div>
                <div>
                  <span className="block font-semibold text-sm tracking-tight">
                    TaskFlow
                  </span>
                  <span className="block text-[10px] text-muted-foreground leading-none">
                    Personal Workspace
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 p-3.5 overflow-y-auto">
              {renderNavGroup(PRIMARY_NAV, "Workspace", true)}
              {renderNavGroup(WORKSPACE_NAV, "Organize", true)}
            </nav>
            <div className="border-t border-border p-3.5 space-y-2">
              <div className="flex items-center gap-2.5 px-1.5 py-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1E3A5F] text-xs font-semibold text-white">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {email}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
                disabled={signingOut}
                className="w-full justify-start text-muted-foreground hover:bg-red-50 hover:text-destructive dark:hover:bg-red-950/40"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/90 px-4 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1E3A5F] text-white font-bold text-xs">
                T
              </div>
              <span className="font-semibold text-sm tracking-tight">
                TaskFlow
              </span>
            </Link>
          </div>
          <Link
            href="/settings"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1E3A5F] text-[11px] font-semibold text-white"
            aria-label="Account settings"
          >
            {initials}
          </Link>
        </header>

        <main className="flex-1 px-4 py-5 pb-20 md:px-8 md:py-7 md:pb-10 max-w-[1400px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex h-15 items-center justify-around border-t border-border bg-card/95 backdrop-blur-md md:hidden px-1"
        >
          {[...PRIMARY_NAV, WORKSPACE_NAV[0]].map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-lg px-2.5 py-1 text-[10px] font-medium transition-colors",
                  active
                    ? "text-[#1E3A5F] dark:text-blue-400"
                    : "text-muted-foreground"
                )}
              >
                <Icon className={cn("h-4 w-4", active && "stroke-[2.25]")} />
                <span>{item.label.replace("My ", "")}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
