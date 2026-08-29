"use client";

import { useEffect } from "react";
import { getSocket } from "@/lib/socket";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { fetchHistory, fetchGroupInfo } from "@/lib/persist";
import type { ChatMessage, GroupInfo } from "@/lib/types";

/**
 * Wires the current user into the socket.io chat service and dispatches
 * every incoming realtime event into the Zustand stores.
 *
 * Call this ONCE at the authenticated app shell level.
 */
export function useRealtimeChat(userId: string, name: string, role: "Admin" | "Member") {
  const pushNotification = useAppStore((s) => s.pushNotification);
  const setOnlineUserIds = useAppStore((s) => s.setOnlineUserIds);
  const setGroupInfo = useChatStore((s) => s.setGroupInfo);
  const setProfile = useChatStore((s) => s.setProfile);

  useEffect(() => {
    const socket = getSocket();

    const doAuth = () => {
      socket.emit("auth", { userId, name, role }, (ok: boolean) => {
        console.log("[chat] auth ack:", ok);
      });
    };

    if (socket.connected) doAuth();
    socket.on("connect", doAuth);

    // Hydrate group history + group info from the server on connect (so offline
    // users receive missed messages and the latest admin-edited group info).
    const hydrateGroup = async () => {
      try {
        const [history, info] = await Promise.all([
          fetchHistory("group", 100),
          fetchGroupInfo(),
        ]);
        if (history.length > 0) {
          useChatStore.getState().hydrateThread("group", history);
        }
        if (info) {
          useChatStore.getState().setGroupInfo(info);
        }
      } catch {
        // silent — realtime still works
      }
    };
    hydrateGroup();
    socket.on("connect", hydrateGroup);

    // ---- Group -----------------------------------------------------------
    const onGroupMessage = (m: ChatMessage) => {
      useChatStore.getState().applyRemoteMessage(m);
      if (m.authorId !== userId) {
        pushNotification({
          id: `n-grp-${m.id}`,
          type: m.type === "pdf" || m.type === "file" ? "homework" : "system",
          title: `${m.authorName} posted in the group`,
          body:
            m.type === "text"
              ? m.content.slice(0, 80)
              : m.type === "pdf"
                ? `PDF: ${m.fileName}`
                : m.type === "file"
                  ? `File: ${m.fileName}`
                  : m.content.slice(0, 80),
          timestamp: m.timestamp,
          read: false,
          actorId: m.authorId,
        });
      }
    };

    const onGroupReaction = (d: { messageId: string; emoji: string; userId: string; add: boolean }) => {
      useChatStore.getState().applyRemoteReaction(d.messageId, d.emoji, d.userId, "group", d.add);
    };

    const onGroupTyping = (d: { userId: string; name: string; typing: boolean }) => {
      if (d.userId === userId) return;
      useChatStore.getState().setGroupTyping(d.userId, d.typing ? Date.now() : 0);
    };

    const onGroupDelete = (d: { messageId: string; thread: string }) => {
      useChatStore.getState().applyRemoteDelete(d.messageId, d.thread);
    };

    const onGroupEdit = (d: { messageId: string; content: string; thread: string }) => {
      useChatStore.getState().applyRemoteEdit(d.messageId, d.content, d.thread);
    };

    const onGroupPin = (d: { messageId: string; pinned: boolean; thread: string }) => {
      useChatStore.getState().applyRemotePin(d.messageId, d.pinned, d.thread);
    };

    const onGroupRead = (d: { messageId: string; thread: string; readerId: string }) => {
      if (d.readerId === userId) return;
      // Group multi-reader: track readBy array instead of single status
      useChatStore.getState().applyRemoteGroupRead(d.messageId, d.readerId);
    };

    const onGroupInfo = (info: GroupInfo) => setGroupInfo(info);

    // ---- DM --------------------------------------------------------------
    const onDmMessage = (m: ChatMessage) => {
      useChatStore.getState().applyRemoteMessage(m);
      const me = userId;
      if (m.authorId !== me) {
        pushNotification({
          id: `n-dm-${m.id}`,
          type: "dm",
          title: `DM from ${m.authorName}`,
          body:
            m.type === "text"
              ? m.content.slice(0, 80)
              : m.type === "pdf"
                ? `PDF: ${m.fileName}`
                : m.type === "file"
                  ? `File: ${m.fileName}`
                  : m.content.slice(0, 80),
          timestamp: m.timestamp,
          read: false,
          actorId: m.authorId,
        });
        // bump unread on the thread (and create it if this is a new conversation)
        const tid = m.thread;
        const otherId = tid.split("--").find((p) => p !== me) ?? m.authorId;
        useChatStore.setState((s) => {
          const existing = s.dmThreads.find((t) => t.id === tid);
          if (existing) {
            return {
              dmThreads: s.dmThreads.map((t) =>
                t.id === tid
                  ? {
                      ...t,
                      lastActivity: m.timestamp,
                      unread: s.activeDmThread === tid ? 0 : t.unread + 1,
                    }
                  : t
              ),
            };
          }
          // create a new thread entry for an incoming DM
          return {
            dmThreads: [
              {
                id: tid,
                participantIds: [me, otherId].sort() as [string, string],
                lastActivity: m.timestamp,
                unread: s.activeDmThread === tid ? 0 : 1,
              },
              ...s.dmThreads,
            ],
          };
        });
      }
    };

    const onDmReaction = (d: { messageId: string; emoji: string; userId: string; thread: string; add: boolean }) => {
      useChatStore.getState().applyRemoteReaction(d.messageId, d.emoji, d.userId, d.thread, d.add);
    };

    const onDmTyping = (d: { thread: string; userId: string; name: string; typing: boolean }) => {
      if (d.userId === userId) return;
      useChatStore.getState().setDmTyping(d.thread, d.typing ? Date.now() : 0);
    };

    const onDmDelete = (d: { messageId: string; thread: string }) => {
      useChatStore.getState().applyRemoteDelete(d.messageId, d.thread);
    };

    const onDmEdit = (d: { messageId: string; content: string; thread: string }) => {
      useChatStore.getState().applyRemoteEdit(d.messageId, d.content, d.thread);
    };

    const onDmPin = (d: { messageId: string; pinned: boolean; thread: string }) => {
      useChatStore.getState().applyRemotePin(d.messageId, d.pinned, d.thread);
    };

    const onDmRead = (d: { messageId: string; thread: string; readerId: string }) => {
      if (d.readerId === userId) return;
      useChatStore.getState().applyRemoteRead(d.messageId, d.thread);
    };

    // ---- Profile ---------------------------------------------------------
    const onProfileUpdate = (patch: { userId: string; bio?: string; avatarUrl?: string }) => {
      setProfile(patch.userId, patch);
    };

    // ---- Presence --------------------------------------------------------
    const onPresence = (ids: string[]) => setOnlineUserIds(ids);

    socket.on("group:message", onGroupMessage);
    socket.on("group:reaction", onGroupReaction);
    socket.on("group:typing", onGroupTyping);
    socket.on("group:delete", onGroupDelete);
    socket.on("group:edit", onGroupEdit);
    socket.on("group:pin", onGroupPin);
    socket.on("group:read", onGroupRead);
    socket.on("group:info", onGroupInfo);
    socket.on("dm:message", onDmMessage);
    socket.on("dm:reaction", onDmReaction);
    socket.on("dm:typing", onDmTyping);
    socket.on("dm:delete", onDmDelete);
    socket.on("dm:edit", onDmEdit);
    socket.on("dm:pin", onDmPin);
    socket.on("dm:read", onDmRead);
    socket.on("profile:update", onProfileUpdate);
    socket.on("presence", onPresence);

    return () => {
      socket.off("connect", doAuth);
      socket.off("connect", hydrateGroup);
      socket.off("group:message", onGroupMessage);
      socket.off("group:reaction", onGroupReaction);
      socket.off("group:typing", onGroupTyping);
      socket.off("group:delete", onGroupDelete);
      socket.off("group:edit", onGroupEdit);
      socket.off("group:pin", onGroupPin);
      socket.off("group:read", onGroupRead);
      socket.off("group:info", onGroupInfo);
      socket.off("dm:message", onDmMessage);
      socket.off("dm:reaction", onDmReaction);
      socket.off("dm:typing", onDmTyping);
      socket.off("dm:delete", onDmDelete);
      socket.off("dm:edit", onDmEdit);
      socket.off("dm:pin", onDmPin);
      socket.off("dm:read", onDmRead);
      socket.off("profile:update", onProfileUpdate);
      socket.off("presence", onPresence);
    };
  }, [userId, name, role]);
}
