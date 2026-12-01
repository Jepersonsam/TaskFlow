import Link from "next/link";
import { CheckCircle2, Database, KeyRound, Terminal } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SetupPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="min-h-screen bg-background px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1E3A5F] text-white font-bold text-lg shadow-xs">
            T
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              TaskFlow Setup
            </h1>
            <p className="text-sm text-muted-foreground">
              Connect your Supabase project to enable authentication and cloud persistence.
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4 text-[#1E3A5F] dark:text-blue-400" />
              {configured
                ? "Supabase environment variables detected"
                : "Supabase credentials required"}
            </CardTitle>
            <CardDescription>
              {configured
                ? "Your environment variables are set. Make sure you have run the SQL migration before signing in."
                : "TaskFlow requires NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-blue-400" />
                <div>
                  <p className="font-medium text-foreground">
                    1. Create <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">.env.local</code>
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Copy <code className="font-mono text-xs">.env.example</code> to{" "}
                    <code className="font-mono text-xs">.env.local</code> and paste your Project URL and Anon Key from Supabase Project Settings → API.
                  </p>
                  <pre className="mt-2 overflow-x-auto rounded-md bg-slate-950 p-3 font-mono text-xs text-slate-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key`}
                  </pre>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F] dark:text-blue-400" />
                <div>
                  <p className="font-medium text-foreground">
                    2. Run the database migration
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Open your Supabase SQL Editor and execute the contents of{" "}
                    <code className="font-mono text-xs">
                      supabase/migrations/20261201000001_initial_schema.sql
                    </code>
                    . This creates <code className="font-mono text-xs">profiles</code>,{" "}
                    <code className="font-mono text-xs">categories</code>,{" "}
                    <code className="font-mono text-xs">tasks</code>,{" "}
                    <code className="font-mono text-xs">notes</code>, RLS policies, indexes, and automatic default category seeding.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-medium text-foreground">
                    3. Restart the dev server
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    After saving <code className="font-mono text-xs">.env.local</code>, restart{" "}
                    <code className="font-mono text-xs">npm run dev</code> so Next.js loads the new environment variables.
                  </p>
                </div>
              </div>
            </div>

            {configured && (
              <div className="flex justify-end pt-2">
                <Button asChild>
                  <Link href="/login">Continue to Sign In</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
