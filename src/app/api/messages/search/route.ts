import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rowToMessage, type PrismaMessageRow } from "@/lib/message-mapper";

// GET /api/messages/search?q=<query>&thread=<thread>
// Full-text search within a thread (case-insensitive LIKE on SQLite).
// Uses raw SQL to include forwarded + readBy columns (dev-cache workaround).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const thread = url.searchParams.get("thread");

  if (!q.trim()) {
    return NextResponse.json({ ok: true, results: [] });
  }

  const pattern = `%${q}%`;
  const rows = thread
    ? await db.$queryRaw<PrismaMessageRow[]>`
        SELECT id, thread, authorId, authorName, authorRole, type, content,
               fileName, fileDataUrl, fileSize, reactions, replyTo, forwarded,
               status, readBy, edited, deleted, pinned, createdAt
        FROM Message
        WHERE thread = ${thread} AND content LIKE ${pattern} AND deleted = 0
        ORDER BY createdAt DESC
        LIMIT 50
      `
    : await db.$queryRaw<PrismaMessageRow[]>`
        SELECT id, thread, authorId, authorName, authorRole, type, content,
               fileName, fileDataUrl, fileSize, reactions, replyTo, forwarded,
               status, readBy, edited, deleted, pinned, createdAt
        FROM Message
        WHERE content LIKE ${pattern} AND deleted = 0
        ORDER BY createdAt DESC
        LIMIT 50
      `;

  const results = rows.map(rowToMessage);
  return NextResponse.json({ ok: true, results });
}
