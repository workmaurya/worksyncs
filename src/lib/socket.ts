"use client";

import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    // Path MUST be "/" — Caddy forwards based on XTransformPort query
    socket = io("/?XTransformPort=3003", {
      transports: ["websocket", "polling"],
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1200,
      timeout: 10000,
      autoConnect: true,
    });

    socket.on("connect", () => {
      console.log("[chat-socket] connected", socket?.id);
    });
    socket.on("disconnect", (reason) => {
      console.warn("[chat-socket] disconnected:", reason);
    });
    socket.on("connect_error", (err) => {
      console.warn("[chat-socket] connect_error:", err.message);
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}
