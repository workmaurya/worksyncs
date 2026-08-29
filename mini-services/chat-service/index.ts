import { createServer } from "http";
import { Server, Socket } from "socket.io";

// ---- Types (mirrored from src/lib/types.ts) -------------------------------
type Role = "Admin" | "Member";
type MessageType = "text" | "file" | "pdf" | "system" | "image";

interface Reaction {
  emoji: string;
  userIds: string[];
}

interface ChatMessage {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  content: string;
  type: MessageType;
  fileName?: string;
  fileDataUrl?: string;
  fileSize?: number;
  timestamp: number;
  reactions: Reaction[];
  thread: "group" | string;
}

interface ClientIdentity {
  userId: string;
  name: string;
  role: Role;
}

interface GroupInfo {
  name: string;
  description: string;
  avatarUrl: string;
}

interface ProfilePatch {
  userId: string;
  bio?: string;
  avatarUrl?: string;
}

// ---- Server setup ---------------------------------------------------------
const httpServer = createServer();
const io = new Server(httpServer, {
  // DO NOT change the path — Caddy routes based on XTransformPort
  path: "/",
  cors: { origin: "*", methods: ["GET", "POST"] },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// userId -> Set<socketId>  (a user may have multiple tabs)
const online = new Map<string, Set<string>>();
let latestGroupInfo: GroupInfo | null = null;
const latestProfiles = new Map<string, ProfilePatch>();

function pushPresence() {
  const list = Array.from(online.keys());
  io.emit("presence", list);
}

function threadParticipants(threadId: string): [string, string] | null {
  const parts = threadId.split("--");
  if (parts.length !== 2) return null;
  return [parts[0], parts[1]] as [string, string];
}

function socketsOf(userId: string): Socket[] {
  const ids = online.get(userId);
  if (!ids) return [];
  const out: Socket[] = [];
  for (const id of ids) {
    const s = io.sockets.sockets.get(id);
    if (s) out.push(s);
  }
  return out;
}

io.on("connection", (socket: Socket) => {
  console.log(`[chat] connect ${socket.id}`);
  let identity: ClientIdentity | null = null;

  socket.on("auth", (data: ClientIdentity, ack?: (ok: boolean) => void) => {
    identity = data;
    if (!online.has(data.userId)) online.set(data.userId, new Set());
    online.get(data.userId)!.add(socket.id);
    (socket.data as any).userId = data.userId;
    (socket.data as any).name = data.name;
    pushPresence();
    if (latestGroupInfo) socket.emit("group:info", latestGroupInfo);
    for (const p of latestProfiles.values()) socket.emit("profile:update", p);
    ack?.(true);
    console.log(`[chat] auth ${data.name} (${data.role}) online=${online.size}`);
  });

  // ---- Group messages -----------------------------------------------------
  socket.on("group:message", (m: ChatMessage) => {
    io.emit("group:message", m);
  });

  socket.on(
    "group:reaction",
    (data: { messageId: string; emoji: string; userId: string; add: boolean }) => {
      io.emit("group:reaction", data);
    }
  );

  socket.on("group:typing", (data: { userId: string; name: string; typing: boolean }) => {
    socket.broadcast.emit("group:typing", data);
  });

  socket.on("group:delete", (data: { messageId: string; thread: string }) => {
    io.emit("group:delete", data);
  });

  socket.on("group:edit", (data: { messageId: string; content: string; thread: string }) => {
    io.emit("group:edit", data);
  });

  socket.on("group:pin", (data: { messageId: string; pinned: boolean; thread: string }) => {
    io.emit("group:pin", data);
  });

  socket.on("group:read", (data: { messageId: string; thread: string; readerId: string }) => {
    io.emit("group:read", data);
  });

  socket.on("group:info:update", (info: GroupInfo) => {
    latestGroupInfo = info;
    io.emit("group:info", info);
  });

  // ---- Direct messages ---------------------------------------------------
  socket.on("dm:message", (m: ChatMessage) => {
    const parts = threadParticipants(m.thread);
    if (!parts) return;
    for (const pid of parts) {
      for (const s of socketsOf(pid)) {
        s.emit("dm:message", m);
      }
    }
  });

  socket.on(
    "dm:reaction",
    (data: { messageId: string; emoji: string; userId: string; thread: string; add: boolean }) => {
      const parts = threadParticipants(data.thread);
      if (!parts) return;
      for (const pid of parts) {
        for (const s of socketsOf(pid)) {
          s.emit("dm:reaction", data);
        }
      }
    }
  );

  socket.on("dm:typing", (data: { thread: string; userId: string; name: string; typing: boolean }) => {
    const parts = threadParticipants(data.thread);
    if (!parts) return;
    for (const pid of parts) {
      if (pid === data.userId) continue;
      for (const s of socketsOf(pid)) {
        s.emit("dm:typing", data);
      }
    }
  });

  socket.on("dm:delete", (data: { messageId: string; thread: string }) => {
    const parts = threadParticipants(data.thread);
    if (!parts) return;
    for (const pid of parts) {
      for (const s of socketsOf(pid)) {
        s.emit("dm:delete", data);
      }
    }
  });

  socket.on("dm:edit", (data: { messageId: string; content: string; thread: string }) => {
    const parts = threadParticipants(data.thread);
    if (!parts) return;
    for (const pid of parts) {
      for (const s of socketsOf(pid)) {
        s.emit("dm:edit", data);
      }
    }
  });

  socket.on("dm:pin", (data: { messageId: string; pinned: boolean; thread: string }) => {
    const parts = threadParticipants(data.thread);
    if (!parts) return;
    for (const pid of parts) {
      for (const s of socketsOf(pid)) {
        s.emit("dm:pin", data);
      }
    }
  });

  socket.on("dm:read", (data: { messageId: string; thread: string; readerId: string }) => {
    const parts = threadParticipants(data.thread);
    if (!parts) return;
    for (const pid of parts) {
      if (pid === data.readerId) continue;
      for (const s of socketsOf(pid)) {
        s.emit("dm:read", data);
      }
    }
  });

  // ---- Profile -----------------------------------------------------------
  socket.on("profile:update", (patch: ProfilePatch) => {
    latestProfiles.set(patch.userId, patch);
    io.emit("profile:update", patch);
  });

  socket.on("disconnect", () => {
    if (identity) {
      const set = online.get(identity.userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) online.delete(identity.userId);
      }
      pushPresence();
      console.log(`[chat] disconnect ${identity.name} online=${online.size}`);
    } else {
      console.log(`[chat] disconnect ${socket.id}`);
    }
  });

  socket.on("error", (err: unknown) => {
    console.error(`[chat] socket error ${socket.id}:`, err);
  });
});

const PORT = 3003;
httpServer.listen(PORT, () => {
  console.log(`✅ Chat WebSocket service running on port ${PORT}`);
});

process.on("SIGTERM", () => {
  httpServer.close(() => process.exit(0));
});
process.on("SIGINT", () => {
  httpServer.close(() => process.exit(0));
});
