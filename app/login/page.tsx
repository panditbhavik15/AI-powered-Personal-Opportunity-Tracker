// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AuthForm } from "@/components/auth-form";
import { loginAction } from "@/lib/actions/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (process.env.DATABASE_URL) {
    try {
      const count = await db.user.count();
      if (count === 0) {
        redirect("/setup");
      }
    } catch {
      // Fall through to the login form.
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-6 py-12">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
          Sign in
        </h1>
        <p className="text-sm text-base-600 dark:text-base-300">
          OpportunityOS is private. Sign in to continue.
        </p>
      </div>
      <AuthForm mode="login" action={loginAction} />
      <p className="text-center text-xs text-base-500">
        No account yet?{" "}
        <Link href="/setup" className="text-accent-600 hover:underline">
          Create the first account
        </Link>
      </p>
    </div>
  );
}
