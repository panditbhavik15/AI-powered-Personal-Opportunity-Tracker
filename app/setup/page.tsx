// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AuthForm } from "@/components/auth-form";
import { registerAction } from "@/lib/actions/auth";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (process.env.DATABASE_URL) {
    try {
      const count = await db.user.count();
      if (count > 0) {
        redirect("/login");
      }
    } catch {
      // Fall through.
    }
  }

  return (
    <div className="mx-auto max-w-sm space-y-6 py-12">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-base-900 dark:text-base-100">
          Create your account
        </h1>
        <p className="text-sm text-base-600 dark:text-base-300">
          This only works once. After the first account is created, registration closes.
        </p>
      </div>
      <AuthForm mode="setup" action={registerAction} />
    </div>
  );
}
