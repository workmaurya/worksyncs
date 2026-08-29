"use client";

import { create } from "zustand";
import type { View, AppNotification, ChatUser } from "@/lib/types";

interface AppState {
  // session
  currentUser: ChatUser | null;
  isAuthenticated: boolean;

  // navigation
  view: View;

  // UI flags
  profileModalOpen: boolean;
  groupInfoOpen: boolean;
  onlineUserIds: string[];

  // notifications (session-only; mirrored to chat-store for persistence)
  notifications: AppNotification[];

  // actions
  login: (user: ChatUser) => void;
  logout: () => void;
  setView: (view: View) => void;
  setProfileModalOpen: (open: boolean) => void;
  setGroupInfoOpen: (open: boolean) => void;
  setOnlineUserIds: (ids: string[]) => void;
  pushNotification: (n: AppNotification) => void;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  updateProfile: (patch: Partial<Pick<ChatUser, "bio" | "avatarUrl">>) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  currentUser: null,
  isAuthenticated: false,
  view: "home",
  profileModalOpen: false,
  groupInfoOpen: false,
  onlineUserIds: [],
  notifications: [],

  login: (user) =>
    set({ currentUser: user, isAuthenticated: true, view: "home" }),

  logout: () =>
    set({
      currentUser: null,
      isAuthenticated: false,
      view: "home",
      profileModalOpen: false,
      groupInfoOpen: false,
    }),

  setView: (view) => set({ view }),

  setProfileModalOpen: (open) => set({ profileModalOpen: open }),
  setGroupInfoOpen: (open) => set({ groupInfoOpen: open }),

  setOnlineUserIds: (ids) => set({ onlineUserIds: ids }),

  pushNotification: (n) =>
    set((s) => ({ notifications: [n, ...s.notifications].slice(0, 60) })),

  markNotificationsRead: () =>
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearNotifications: () => set({ notifications: [] }),

  updateProfile: (patch) =>
    set((s) =>
      s.currentUser
        ? { currentUser: { ...s.currentUser, ...patch } }
        : s
    ),
}));
