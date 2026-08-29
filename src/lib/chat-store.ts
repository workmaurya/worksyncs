"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  ChatMessage,
  DmThread,
  GroupInfo,
  MessageReply,
  UserProfile,
  Reaction,
} from "@/lib/types";
import { WHATSAPP_REACTIONS, dmThreadId } from "@/lib/types";
import { USERS } from "@/lib/auth";

interface ChatState {
  // group
  groupMessages: ChatMessage[];
  groupInfo: GroupInfo;
  groupTyping: Record<string, number>; // userId -> timestamp last typing ping (debounced)

  // DMs
  dmThreads: DmThread[];
  dmMessages: Record<string, ChatMessage[]>; // threadId -> messages
  dmTyping: Record<string, number>; // threadId -> timestamp last typing ping

  // profiles (overlays on top of USERS defaults)
  profiles: Record<string, UserProfile>;

  // active DM thread
  activeDmThread: string | null;

  // reply draft (message being replied to, scoped to current input)
  replyDraft: { thread: string; message: MessageReply } | null;

  // edit draft (message being edited inline, scoped to current input)
  editDraft: { thread: string; messageId: string; content: string } | null;

  // actions — group
  addGroupMessage: (m: ChatMessage) => void;
  updateGroupMessage: (id: string, patch: Partial<ChatMessage>) => void;
  editMessage: (id: string, content: string, thread: string) => void;
  deleteMessage: (id: string, thread: string) => void;
  togglePin: (id: string, thread: string) => void;
  markMessageRead: (id: string, thread: string) => void;
  toggleReaction: (messageId: string, emoji: string, userId: string, thread: string) => void;
  setGroupInfo: (patch: Partial<GroupInfo>) => void;
  setGroupTyping: (userId: string, ts: number) => void;

  // actions — DM
  addDmMessage: (threadId: string, m: ChatMessage) => void;
  ensureDmThread: (a: string, b: string) => string;
  setActiveDmThread: (id: string | null) => void;
  markThreadRead: (threadId: string) => void;
  setDmTyping: (threadId: string, ts: number) => void;

  // actions — reply draft
  setReplyDraft: (d: { thread: string; message: MessageReply } | null) => void;

  // actions — edit draft
  setEditDraft: (d: { thread: string; messageId: string; content: string } | null) => void;
  commitEdit: (thread: string, messageId: string, content: string) => void;

  // actions — profile
  setProfile: (userId: string, patch: Partial<UserProfile>) => void;
  getProfile: (userId: string) => UserProfile;

  // utils
  applyRemoteMessage: (m: ChatMessage) => void;
  applyRemoteReaction: (
    messageId: string,
    emoji: string,
    userId: string,
    thread: string,
    add: boolean
  ) => void;
  applyRemoteDelete: (messageId: string, thread: string) => void;
  applyRemoteRead: (messageId: string, thread: string) => void;
  applyRemoteEdit: (messageId: string, content: string, thread: string) => void;
  applyRemotePin: (messageId: string, pinned: boolean, thread: string) => void;
  applyRemoteGroupRead: (messageId: string, readerId: string) => void;
  hydrateThread: (thread: string, messages: ChatMessage[]) => void;
  prependThread: (thread: string, messages: ChatMessage[]) => void;
  resetAll: () => void;
}

function toggleReactionInList(
  reactions: Reaction[],
  emoji: string,
  userId: string
): Reaction[] {
  const idx = reactions.findIndex((r) => r.emoji === emoji);
  if (idx === -1) {
    return [...reactions, { emoji, userIds: [userId] }];
  }
  const next = [...reactions];
  const userIds = new Set(next[idx].userIds);
  if (userIds.has(userId)) {
    userIds.delete(userId);
  } else {
    userIds.add(userId);
  }
  if (userIds.size === 0) {
    next.splice(idx, 1);
  } else {
    next[idx] = { emoji, userIds: Array.from(userIds) };
  }
  return next;
}

const defaultGroupInfo: GroupInfo = {
  name: "Study Group — Admins & Members",
  description:
    "Official workspace for homework distribution, assignment alerts and announcements. Members may react but only admins post.",
  avatarUrl:
    "https://api.dicebear.com/7.x/shapes/svg?seed=studygroup&backgroundColor=25D366,128C7E&radius=20",
};

// seed default profiles from the user allowlist
function seedProfiles(): Record<string, UserProfile> {
  const out: Record<string, UserProfile> = {};
  for (const u of USERS) {
    out[u.id] = { userId: u.id, bio: u.bio, avatarUrl: u.avatarUrl };
  }
  return out;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      groupMessages: [],
      groupInfo: defaultGroupInfo,
      groupTyping: {},
      dmThreads: [],
      dmMessages: {},
      dmTyping: {},
      profiles: seedProfiles(),
      activeDmThread: null,
      replyDraft: null,
      editDraft: null,

      addGroupMessage: (m) =>
        set((s) => ({ groupMessages: [...s.groupMessages, m] })),

      updateGroupMessage: (id, patch) =>
        set((s) => ({
          groupMessages: s.groupMessages.map((m) =>
            m.id === id ? { ...m, ...patch } : m
          ),
        })),

      editMessage: (id, content, thread) => {
        const mark = (list: ChatMessage[]) =>
          list.map((m) =>
            m.id === id ? { ...m, content, edited: true } : m
          );
        if (thread === "group") {
          set((s) => ({ groupMessages: mark(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: { ...s.dmMessages, [thread]: mark(s.dmMessages[thread] ?? []) },
          }));
        }
      },

      applyRemoteEdit: (messageId, content, thread) => {
        get().editMessage(messageId, content, thread);
      },

      applyRemotePin: (messageId, pinned, thread) => {
        const setPin = (list: ChatMessage[]) =>
          list.map((m) => (m.id === messageId ? { ...m, pinned } : m));
        if (thread === "group") {
          set((s) => ({ groupMessages: setPin(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: { ...s.dmMessages, [thread]: setPin(s.dmMessages[thread] ?? []) },
          }));
        }
      },

      applyRemoteGroupRead: (messageId, readerId) => {
        set((s) => ({
          groupMessages: s.groupMessages.map((m) => {
            if (m.id !== messageId) return m;
            if (m.readBy?.includes(readerId)) return m;
            return { ...m, readBy: [...(m.readBy ?? []), readerId] };
          }),
        }));
      },

      hydrateThread: (thread, incoming) => {
        // merge server history into the local store, deduped by message id.
        // Existing local messages take precedence (they may have newer optimistic
        // edits); we only add server-only messages we don't already have.
        if (thread === "group") {
          set((s) => {
            const existing = new Set(s.groupMessages.map((m) => m.id));
            const fresh = incoming.filter((m) => !existing.has(m.id));
            if (fresh.length === 0) return s;
            // sort oldest-first by timestamp
            const merged = [...s.groupMessages, ...fresh].sort(
              (a, b) => a.timestamp - b.timestamp
            );
            return { groupMessages: merged };
          });
        } else {
          set((s) => {
            const prev = s.dmMessages[thread] ?? [];
            const existing = new Set(prev.map((m) => m.id));
            const fresh = incoming.filter((m) => !existing.has(m.id));
            if (fresh.length === 0) return s;
            const merged = [...prev, ...fresh].sort(
              (a, b) => a.timestamp - b.timestamp
            );
            return {
              dmMessages: { ...s.dmMessages, [thread]: merged },
            };
          });
        }
      },

      prependThread: (thread, incoming) => {
        // Prepend older messages (from pagination) to the start of the list,
        // deduped by id. Used when scrolling up to load history.
        if (thread === "group") {
          set((s) => {
            const existing = new Set(s.groupMessages.map((m) => m.id));
            const fresh = incoming.filter((m) => !existing.has(m.id));
            if (fresh.length === 0) return s;
            const merged = [...fresh, ...s.groupMessages].sort(
              (a, b) => a.timestamp - b.timestamp
            );
            return { groupMessages: merged };
          });
        } else {
          set((s) => {
            const prev = s.dmMessages[thread] ?? [];
            const existing = new Set(prev.map((m) => m.id));
            const fresh = incoming.filter((m) => !existing.has(m.id));
            if (fresh.length === 0) return s;
            const merged = [...fresh, ...prev].sort(
              (a, b) => a.timestamp - b.timestamp
            );
            return {
              dmMessages: { ...s.dmMessages, [thread]: merged },
            };
          });
        }
      },

      deleteMessage: (id, thread) => {
        const mark = (list: ChatMessage[]) =>
          list.map((m) =>
            m.id === id ? { ...m, deleted: true, content: "", fileDataUrl: undefined, reactions: [] } : m
          );
        if (thread === "group") {
          set((s) => ({ groupMessages: mark(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: { ...s.dmMessages, [thread]: mark(s.dmMessages[thread] ?? []) },
          }));
        }
      },

      togglePin: (id, thread) => {
        const toggle = (list: ChatMessage[]) =>
          list.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m));
        if (thread === "group") {
          set((s) => ({ groupMessages: toggle(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: { ...s.dmMessages, [thread]: toggle(s.dmMessages[thread] ?? []) },
          }));
        }
      },

      markMessageRead: (id, thread) => {
        const mark = (list: ChatMessage[]) =>
          list.map((m) => (m.id === id ? { ...m, status: "read" as const } : m));
        if (thread === "group") {
          set((s) => ({ groupMessages: mark(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: { ...s.dmMessages, [thread]: mark(s.dmMessages[thread] ?? []) },
          }));
        }
      },

      setGroupTyping: (userId, ts) =>
        set((s) => ({ groupTyping: { ...s.groupTyping, [userId]: ts } })),

      setDmTyping: (threadId, ts) =>
        set((s) => ({ dmTyping: { ...s.dmTyping, [threadId]: ts } })),

      setReplyDraft: (d) => set({ replyDraft: d }),

      setEditDraft: (d) => set({ editDraft: d }),

      commitEdit: (thread, messageId, content) => {
        const trimmed = content.trim();
        if (!trimmed) return;
        get().editMessage(messageId, trimmed, thread);
        set({ editDraft: null });
      },

      toggleReaction: (messageId, emoji, userId, thread) => {
        const update = (list: ChatMessage[]) =>
          list.map((m) =>
            m.id === messageId
              ? { ...m, reactions: toggleReactionInList(m.reactions, emoji, userId) }
              : m
          );
        if (thread === "group") {
          set((s) => ({ groupMessages: update(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: {
              ...s.dmMessages,
              [thread]: update(s.dmMessages[thread] ?? []),
            },
          }));
        }
      },

      setGroupInfo: (patch) =>
        set((s) => ({ groupInfo: { ...s.groupInfo, ...patch } })),

      addDmMessage: (threadId, m) =>
        set((s) => {
          const prev = s.dmMessages[threadId] ?? [];
          return {
            dmMessages: { ...s.dmMessages, [threadId]: [...prev, m] },
            dmThreads: s.dmThreads.some((t) => t.id === threadId)
              ? s.dmThreads.map((t) =>
                  t.id === threadId
                    ? { ...t, lastActivity: m.timestamp }
                    : t
                )
              : [
                  {
                    id: threadId,
                    participantIds: [
                      m.authorId,
                      threadId.split("--").find((p) => p !== m.authorId)!,
                    ] as [string, string],
                    lastActivity: m.timestamp,
                    unread: 0,
                  },
                  ...s.dmThreads,
                ],
          };
        }),

      ensureDmThread: (a, b) => {
        const id = dmThreadId(a, b);
        set((s) => {
          if (s.dmThreads.some((t) => t.id === id)) {
            return {
              activeDmThread: id,
              dmThreads: s.dmThreads.map((t) =>
                t.id === id ? { ...t, lastActivity: Date.now() } : t
              ),
            };
          }
          return {
            activeDmThread: id,
            dmThreads: [
              {
                id,
                participantIds: [a, b].sort() as [string, string],
                lastActivity: Date.now(),
                unread: 0,
              },
              ...s.dmThreads,
            ],
          };
        });
        return id;
      },

      setActiveDmThread: (id) => set({ activeDmThread: id }),

      markThreadRead: (threadId) =>
        set((s) => ({
          dmThreads: s.dmThreads.map((t) =>
            t.id === threadId ? { ...t, unread: 0 } : t
          ),
        })),

      setProfile: (userId, patch) =>
        set((s) => ({
          profiles: {
            ...s.profiles,
            [userId]: { ...s.profiles[userId], ...patch },
          },
        })),

      getProfile: (userId) => {
        const state = get();
        return (
          state.profiles[userId] ?? {
            userId,
            bio: "",
            avatarUrl: "",
          }
        );
      },

      applyRemoteMessage: (m) => {
        if (m.thread === "group") {
          set((s) =>
            s.groupMessages.some((x) => x.id === m.id)
              ? s
              : { groupMessages: [...s.groupMessages, m] }
          );
        } else {
          set((s) => {
            const prev = s.dmMessages[m.thread] ?? [];
            if (prev.some((x) => x.id === m.id)) return s;
            return {
              dmMessages: { ...s.dmMessages, [m.thread]: [...prev, m] },
            };
          });
        }
      },

      applyRemoteReaction: (messageId, emoji, userId, thread, add) => {
        const update = (list: ChatMessage[]) =>
          list.map((m) => {
            if (m.id !== messageId) return m;
            if (add) {
              const idx = m.reactions.findIndex((r) => r.emoji === emoji);
              if (idx === -1)
                return {
                  ...m,
                  reactions: [...m.reactions, { emoji, userIds: [userId] }],
                };
              const userIds = new Set(m.reactions[idx].userIds);
              userIds.add(userId);
              const next = [...m.reactions];
              next[idx] = { emoji, userIds: Array.from(userIds) };
              return { ...m, reactions: next };
            } else {
              return {
                ...m,
                reactions: m.reactions
                  .map((r) =>
                    r.emoji === emoji
                      ? { ...r, userIds: r.userIds.filter((u) => u !== userId) }
                      : r
                  )
                  .filter((r) => r.userIds.length > 0),
              };
            }
          });
        if (thread === "group") {
          set((s) => ({ groupMessages: update(s.groupMessages) }));
        } else {
          set((s) => ({
            dmMessages: {
              ...s.dmMessages,
              [thread]: update(s.dmMessages[thread] ?? []),
            },
          }));
        }
      },

      applyRemoteDelete: (messageId, thread) => {
        get().deleteMessage(messageId, thread);
      },

      applyRemoteRead: (messageId, thread) => {
        get().markMessageRead(messageId, thread);
      },

      resetAll: () =>
        set({
          groupMessages: [],
          groupInfo: defaultGroupInfo,
          groupTyping: {},
          dmThreads: [],
          dmMessages: {},
          dmTyping: {},
          profiles: seedProfiles(),
          activeDmThread: null,
          replyDraft: null,
          editDraft: null,
        }),
    }),
    {
      name: "wa-chat-store",
      storage: createJSONStorage(() => localStorage),
      // keep reactions/threads/profiles/groupInfo; everything persisted
      partialize: (s) => ({
        groupMessages: s.groupMessages,
        groupInfo: s.groupInfo,
        dmThreads: s.dmThreads,
        dmMessages: s.dmMessages,
        profiles: s.profiles,
        activeDmThread: s.activeDmThread,
      }),
      version: 2,
    }
  )
);

// keep WHATSAPP_REACTIONS referenced for tree-shaking safety / type usage
export { WHATSAPP_REACTIONS };
