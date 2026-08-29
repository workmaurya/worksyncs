import type { ChatMessage, Reaction, MessageReply, MessageType, MessageStatus, Role } from "@/lib/types";

// Prisma row shape (subset we care about)
export interface PrismaMessageRow {
  id: string;
  thread: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  type: string;
  content: string;
  fileName: string | null;
  fileDataUrl: string | null;
  fileSize: number | null;
  reactions: string;
  replyTo: string | null;
  forwarded: string | null;
  status: string;
  readBy: string;
  edited: boolean;
  deleted: boolean;
  pinned: boolean;
  createdAt: Date;
}

/** Convert a Prisma row to the ChatMessage shape used by the client. */
export function rowToMessage(row: PrismaMessageRow): ChatMessage {
  let reactions: Reaction[] = [];
  try {
    reactions = JSON.parse(row.reactions || "[]");
  } catch {
    reactions = [];
  }

  let replyTo: MessageReply | undefined;
  if (row.replyTo) {
    try {
      replyTo = JSON.parse(row.replyTo);
    } catch {
      replyTo = undefined;
    }
  }

  let forwarded: { fromName: string; fromThread: string } | undefined;
  if (row.forwarded) {
    try {
      forwarded = JSON.parse(row.forwarded);
    } catch {
      forwarded = undefined;
    }
  }

  let readBy: string[] = [];
  try {
    readBy = JSON.parse(row.readBy || "[]");
  } catch {
    readBy = [];
  }

  return {
    id: row.id,
    authorId: row.authorId,
    authorName: row.authorName,
    authorRole: row.authorRole as Role,
    type: row.type as MessageType,
    content: row.content,
    fileName: row.fileName ?? undefined,
    fileDataUrl: row.fileDataUrl ?? undefined,
    fileSize: row.fileSize ?? undefined,
    reactions,
    replyTo,
    forwarded,
    status: row.status as MessageStatus,
    readBy,
    edited: row.edited,
    deleted: row.deleted,
    pinned: row.pinned,
    timestamp: new Date(row.createdAt).getTime(),
    thread: row.thread,
  };
}

/** Convert a ChatMessage to the Prisma row shape for create/update. */
export function messageToRow(m: ChatMessage) {
  return {
    id: m.id,
    thread: m.thread,
    authorId: m.authorId,
    authorName: m.authorName,
    authorRole: m.authorRole,
    type: m.type,
    content: m.content,
    fileName: m.fileName ?? null,
    fileDataUrl: m.fileDataUrl ?? null,
    fileSize: m.fileSize ?? null,
    reactions: JSON.stringify(m.reactions ?? []),
    replyTo: m.replyTo ? JSON.stringify(m.replyTo) : null,
    forwarded: m.forwarded ? JSON.stringify(m.forwarded) : null,
    status: m.status ?? "sent",
    readBy: JSON.stringify(m.readBy ?? []),
    edited: m.edited ?? false,
    deleted: m.deleted ?? false,
    pinned: m.pinned ?? false,
  };
}
