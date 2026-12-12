"use client";

import { useState } from "react";
import api from "@/lib/api";
import { signOut } from "@/lib/session";

/**
 * Web counterpart of the app's account-deletion flow.
 *
 * Calls `DELETE /auth/me` (password + DELETE confirmation), then signs the
 * customer out. Orders/invoices remain in the database for accounting only.
 */
export default function DeleteAccountCard() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    if (confirmation.trim().toUpperCase() !== "DELETE") {
      setError("Type DELETE to confirm account deletion.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.delete("/auth/me", {
        data: { password, confirmation: "DELETE" },
      });
      await signOut();
    } catch (err: any) {
      const data = err?.response?.data;
      setError(
        data?.error ??
          data?.message ??
          data?.fieldErrors?.password?.[0] ??
          data?.fieldErrors?.confirmation?.[0] ??
          "Could not delete your account. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 dark:border-red-500/30 dark:bg-red-500/5">
      <h2 className="text-sm font-semibold text-red-700 dark:text-red-400">
        Delete account
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Permanently close your Novaorizon account. Your profile, addresses,
        payment methods and wishlist are removed. Past orders are retained for
        accounting only.
      </p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 dark:border-red-500/40 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          Delete my account
        </button>
      ) : (
        <div className="mt-3 space-y-2">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Current password"
            autoComplete="current-password"
            disabled={submitting}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-red-400 focus:outline-none"
          />
          <input
            type="text"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder="Type DELETE to confirm"
            disabled={submitting}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-red-400 focus:outline-none"
          />
          {error ? (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={submitting}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Deleting…" : "Permanently delete account"}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              disabled={submitting}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
