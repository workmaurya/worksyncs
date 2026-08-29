"use client";

import * as React from "react";

/**
 * Persist a per-thread message draft to localStorage so unsent text survives
 * page reloads. Each draft is keyed by thread id ("group" or a DM thread id).
 */
const KEY_PREFIX = "wa-draft:";

export function useDraft(thread: string) {
  const storageKey = KEY_PREFIX + thread;

  const [draft, setDraft] = React.useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(storageKey) ?? "";
    } catch {
      return "";
    }
  });

  // keep in sync if the thread changes (e.g. switching DM threads)
  React.useEffect(() => {
    try {
      setDraft(localStorage.getItem(storageKey) ?? "");
    } catch {
      setDraft("");
    }
  }, [storageKey]);

  const update = React.useCallback(
    (value: string) => {
      setDraft(value);
      try {
        if (value) {
          localStorage.setItem(storageKey, value);
        } else {
          localStorage.removeItem(storageKey);
        }
      } catch {
        // ignore quota / privacy errors
      }
    },
    [storageKey]
  );

  const clear = React.useCallback(() => {
    setDraft("");
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  }, [storageKey]);

  return { draft, update, clear };
}
