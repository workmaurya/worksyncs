import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rowToMessage, messageToRow, type PrismaMessageRow } from "@/lib/message-mapper";

// GET /api/messages?thread=group&limit=100&before=<iso>
// Fetches persisted message history for a thread (so offline users catch up).
// Uses raw SQL to include columns added after the initial schema (forwarded,
// readBy) that the dev server's cached Prisma client doesn't know about.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const thread = url.searchParams.get("thread");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? "100"), 200);
  const before = url.searchParams.get("before"); // ISO for pagination

  if (!thread) {
    return NextResponse.json(
      { ok: false, error: "Missing thread param" },
      { status: 400 }
    );
  }

  // Use raw SQL to include columns added after the initial schema (forwarded,
  // readBy) that the dev server's cached Prisma client doesn't know about.
  const beforeDate = before ? new Date(before) : null;
  const rows = beforeDate
    ? await db.$queryRaw<PrismaMessageRow[]>`
        SELECT id, thread, authorId, authorName, authorRole, type, content,
               fileName, fileDataUrl, fileSize, reactions, replyTo, forwarded,
               status, readBy, edited, deleted, pinned, createdAt
        FROM Message
        WHERE thread = ${thread} AND createdAt < ${beforeDate}
        ORDER BY createdAt DESC
        LIMIT ${limit}
      `
    : await db.$queryRaw<PrismaMessageRow[]>`
        SELECT id, thread, authorId, authorName, authorRole, type, content,
               fileName, fileDataUrl, fileSize, reactions, replyTo, forwarded,
               status, readBy, edited, deleted, pinned, createdAt
        FROM Message
        WHERE thread = ${thread}
        ORDER BY createdAt DESC
        LIMIT ${limit}
      `;

  // oldest-first for chat rendering; reverse the desc result
  const messages = rows.reverse().map(rowToMessage);
  return NextResponse.json({ ok: true, messages });
}

// POST /api/messages — persist a new message
export async function POST(req: Request) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  if (!body?.id || !body?.thread || !body?.authorId) {
    return NextResponse.json(
      { ok: false, error: "Missing required fields" },
      { status: 400 }
    );
  }

  try {
    // Use raw SQL to include forwarded + readBy columns
    const r = messageToRow(body);
    await db.$executeRaw`
      INSERT INTO Message (id, thread, authorId, authorName, authorRole, type,
        content, fileName, fileDataUrl, fileSize, reactions, replyTo, forwarded,
        status, readBy, edited, deleted, pinned, createdAt)
      VALUES (${r.id}, ${r.thread}, ${r.authorId}, ${r.authorName}, ${r.authorRole},
        ${r.type}, ${r.content}, ${r.fileName}, ${r.fileDataUrl}, ${r.fileSize},
        ${r.reactions}, ${r.replyTo}, ${r.forwarded}, ${r.status}, ${r.readBy},
        ${r.edited}, ${r.deleted}, ${r.pinned}, datetime('now'))
    `;
    return NextResponse.json({ ok: true });
  } catch (e) {
    // unique constraint = already exists (idempotent on retry); treat as ok
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("Unique constraint") || msg.includes("PRIMARY")) {
      return NextResponse.json({ ok: true, existed: true });
    }
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
