"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type ApiError = { code: string; message: string; fields?: Record<string, string> };
export type ActionResult<T = unknown> = { ok: true; data: T } | { ok: false; error: ApiError };

// Runs one admin write against the API. On success the page re-reads its data
// from the server (router.refresh), so what the admin sees is always what was saved.
export function useAdminAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function run<T = unknown>(method: string, url: string, body?: unknown): Promise<ActionResult<T>> {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(url, {
        method,
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) {
        const apiError: ApiError = data?.error ?? { code: "UNKNOWN", message: "Something went wrong. Please try again." };
        setError(apiError.message);
        return { ok: false, error: apiError };
      }
      startTransition(() => router.refresh());
      return { ok: true, data: data as T };
    } catch {
      const apiError = { code: "NETWORK", message: "Could not reach the server. Check your connection and try again." };
      setError(apiError.message);
      return { ok: false, error: apiError };
    } finally {
      setBusy(false);
    }
  }

  return { run, pending: busy || refreshing, error, clearError: () => setError(null) };
}
