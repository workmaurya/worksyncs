"use client";

import type { ChatMessage } from "@/lib/types";

/**
 * Client-side helpers for persisting message mutations to the server (Prisma).
 * These fire-and-forget alongside the optimistic socket broadcasts so that
 * offline users can fetch missed messages on reconnect via GET /api/messages.
 */

export async function persistMessage(m: ChatMessage): Promise<void> {
  try {
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(m),
    });
  } catch (e) {
    console.warn("[persist] message save failed:", e);
  }
}

export async function persistEdit(
  messageId: string,
  content: string
): Promise<void> {
  try {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
  } catch (e) {
    console.warn("[persist] edit save failed:", e);
  }
}

export async function persistDelete(messageId: string): Promise<void> {
  try {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleted: true }),
    });
  } catch (e) {
    console.warn("[persist] delete save failed:", e);
  }
}

export async function persistPin(
  messageId: string,
  pinned: boolean
): Promise<void> {
  try {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned }),
    });
  } catch (e) {
    console.warn("[persist] pin save failed:", e);
  }
}

export async function persistRead(messageId: string): Promise<void> {
  try {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "read" }),
    });
  } catch (e) {
    // silent — read receipts are best-effort
  }
}

export async function persistReactions(
  messageId: string,
  reactions: string
): Promise<void> {
  try {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reactions }),
    });
  } catch (e) {
    console.warn("[persist] reactions save failed:", e);
  }
}

export async function persistReadBy(
  messageId: string,
  readBy: string
): Promise<void> {
  try {
    await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ readBy }),
    });
  } catch (e) {
    console.warn("[persist] readBy save failed:", e);
  }
}

/** Fetch persisted history for a thread (used on login / thread open). */
export async function fetchHistory(
  thread: string,
  limit = 100
): Promise<ChatMessage[]> {
  try {
    const res = await fetch(
      `/api/messages?thread=${encodeURIComponent(thread)}&limit=${limit}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.messages) ? data.messages : [];
  } catch (e) {
    console.warn("[persist] history fetch failed:", e);
    return [];
  }
}

/** Fetch older messages before a given timestamp (for infinite scroll). */
export async function fetchOlderMessages(
  thread: string,
  beforeTs: number,
  limit = 50
): Promise<ChatMessage[]> {
  try {
    const before = new Date(beforeTs).toISOString();
    const res = await fetch(
      `/api/messages?thread=${encodeURIComponent(thread)}&limit=${limit}&before=${encodeURIComponent(before)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.messages) ? data.messages : [];
  } catch (e) {
    console.warn("[persist] older messages fetch failed:", e);
    return [];
  }
}

/** Fetch persisted group info (name/description/avatar) from the server. */
export async function fetchGroupInfo(): Promise<{
  name: string;
  description: string;
  avatarUrl: string;
} | null> {
  try {
    const res = await fetch("/api/group-info");
    if (!res.ok) return null;
    const data = await res.json();
    return data.info ?? null;
  } catch (e) {
    console.warn("[persist] group-info fetch failed:", e);
    return null;
  }
}

/** Persist admin group-info edits to the server. */
export async function persistGroupInfo(patch: {
  name?: string;
  description?: string;
  avatarUrl?: string;
}): Promise<void> {
  try {
    await fetch("/api/group-info", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  } catch (e) {
    console.warn("[persist] group-info save failed:", e);
  }
}
