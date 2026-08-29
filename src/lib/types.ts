// Shared chat domain types

export type Role = "Head" | "Admin" | "Member";

export type View = "home" | "group" | "dm";

export interface ChatUser {
  id: string;
  name: string;
  role: Role;
  bio: string;
  avatarUrl: string;
}

export type MessageType = "text" | "file" | "pdf" | "system" | "image" | "audio";

export interface Reaction {
  emoji: string;
  userIds: string[];
}

export interface ChatMessage {
  id: string;
  authorId: string;       // sender user id
  authorName: string;
  authorRole: Role;
  content: string;        // text body, or caption for files
  type: MessageType;
  fileName?: string;      // for file/pdf/image
  fileDataUrl?: string;   // base64 data URL (kept small) — or remote URL
  fileSize?: number;      // bytes
  timestamp: number;      // epoch ms
  reactions: Reaction[];  // per-emoji counts + who reacted
  edited?: boolean;
  deleted?: boolean;      // soft-delete: render as "This message was deleted"
  replyTo?: MessageReply; // quoted message this one replies to
  forwarded?: { fromName: string; fromThread: string }; // forwarded-from context
  status?: MessageStatus; // delivery/read receipt (sender side, DM)
  readBy?: string[];      // user ids who have read this message (group multi-reader)
  pinned?: boolean;       // admin-pinned message (group only)
  thread: "group" | string; // "group" or a DM thread id (sorted participant ids joined by "--")
}

export interface MessageReply {
  id: string;
  authorName: string;
  content: string;        // truncated preview of the quoted message
  type?: MessageType;
  fileName?: string;
}

export type MessageStatus = "sent" | "delivered" | "read";

export interface DmThread {
  id: string;             // sorted participant ids joined by "--"
  participantIds: [string, string];
  lastActivity: number;
  unread: number;
}

export interface AppNotification {
  id: string;
  type: "system" | "homework" | "assignment" | "reaction" | "dm";
  title: string;
  body: string;
  timestamp: number;
  read: boolean;
  actorId?: string;
}

export interface GroupInfo {
  name: string;
  description: string;
  avatarUrl: string;
}

export interface UserProfile {
  userId: string;
  bio: string;
  avatarUrl: string;
}

export const WHATSAPP_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

export function dmThreadId(a: string, b: string): string {
  return [a, b].sort().join("--");
}
