"use server";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, verifyPassword, createSessionToken, setSessionCookie, clearSessionCookie, readSession } from "@/lib/auth";

export interface AuthFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  attempt?: number;
}

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  name: z.string().trim().max(80).optional(),
});

export async function registerAction(
  prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const attempt = (prevState.attempt ?? 0) + 1;

  if (!process.env.DATABASE_URL) {
    return { error: "Database is not configured. Add DATABASE_URL to .env.", attempt };
  }

  if (formData.get("consent") !== "on") {
    return { error: "You must agree to the Terms of Service and Privacy Policy.", attempt };
  }

  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name") ?? undefined,
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error).fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [key, messages] of Object.entries(flattened)) {
      if (messages?.[0]) fieldErrors[key] = messages[0];
    }
    return { error: "Please fix the highlighted fields.", fieldErrors, attempt };
  }

  try {
    const existingCount = await db.user.count();
    if (existingCount > 0) {
      return { error: "Registration is closed. An account already exists.", attempt };
    }
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await db.user.create({
      data: {
        email: parsed.data.email,
        name: parsed.data.name || null,
        passwordHash,
      },
    });
    const token = await createSessionToken({ userId: user.id, email: user.email });
    await setSessionCookie(token);
  } catch {
    return { error: "Could not create the account. The email may already be in use.", attempt };
  }

  redirect("/");
}

export async function loginAction(
  prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const attempt = (prevState.attempt ?? 0) + 1;

  if (!process.env.DATABASE_URL) {
    return { error: "Database is not configured. Add DATABASE_URL to .env.", attempt };
  }

  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Enter a valid email."),
      password: z.string().min(1, "Password is required."),
    })
    .safeParse({ email: formData.get("email"), password: formData.get("password") });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error).fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [key, messages] of Object.entries(flattened)) {
      if (messages?.[0]) fieldErrors[key] = messages[0];
    }
    return { error: "Please fix the highlighted fields.", fieldErrors, attempt };
  }

  try {
    const user = await db.user.findUnique({ where: { email: parsed.data.email } });
    if (!user) {
      return { error: "Invalid email or password.", attempt };
    }
    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return { error: "Invalid email or password.", attempt };
    }
    const token = await createSessionToken({ userId: user.id, email: user.email });
    await setSessionCookie(token);
  } catch {
    return { error: "Could not sign in. Check your database connection.", attempt };
  }

  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}

export async function deleteAccountAction(): Promise<void> {
  const { requireUserId } = await import("@/lib/auth");
  let userId: string;
  try {
    userId = await requireUserId();
  } catch {
    redirect("/login");
    return;
  }

  if (process.env.DATABASE_URL) {
    try {
      await db.opportunity.deleteMany({ where: { userId } });
      await db.user.delete({ where: { id: userId } });
    } catch {
      // Fall through to clearing the session.
    }
  }

  await clearSessionCookie();
  redirect("/login");
}
