"use client";

// OpportunityOS — Copyright 2026 panditbhavik15
// Licensed under the Apache License, Version 2.0

import { useActionState } from "react";
import type { AuthFormState } from "@/lib/actions/auth";

interface AuthFormProps {
  mode: "login" | "setup";
  action: (prevState: AuthFormState, formData: FormData) => Promise<AuthFormState>;
}

const initialState: AuthFormState = {};

export function AuthForm({ mode, action }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {mode === "setup" && (
        <div className="space-y-1.5">
          <label htmlFor="name" className="block text-sm font-medium text-base-800 dark:text-base-200">
            Name (optional)
          </label>
          <input
            id="name"
            name="name"
            type="text"
            className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm dark:border-base-700 dark:bg-base-900"
          />
        </div>
      )}
      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-base-800 dark:text-base-200">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm dark:border-base-700 dark:bg-base-900"
        />
        {state.fieldErrors?.email && (
          <p className="text-xs text-red-600">{state.fieldErrors.email}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium text-base-800 dark:text-base-200">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          className="w-full rounded-md border border-base-300 bg-white px-3 py-2 text-sm dark:border-base-700 dark:bg-base-900"
        />
        {state.fieldErrors?.password && (
          <p className="text-xs text-red-600">{state.fieldErrors.password}</p>
        )}
      </div>
      {mode === "setup" && (
        <div className="flex items-start gap-2 text-xs text-base-600 dark:text-base-300">
          <input
            id="consent"
            name="consent"
            type="checkbox"
            required
            className="mt-0.5"
          />
          <label htmlFor="consent">
            I agree to the{" "}
            <a href="/terms" className="text-accent-600 hover:underline" target="_blank">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="/privacy" className="text-accent-600 hover:underline" target="_blank">
              Privacy Policy
            </a>
            .
          </label>
        </div>
      )}

      {state.error && (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-accent-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-accent-700 disabled:opacity-60"
      >
        {pending ? "Please wait…" : mode === "setup" ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
