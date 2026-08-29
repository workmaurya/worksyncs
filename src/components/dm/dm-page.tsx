"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  Search,
  Users,
  ShieldCheck,
  Lock,
  Plus,
  MessageSquarePlus,
  ShieldAlert,
  ArrowLeft,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useToast } from "@/hooks/use-toast";
import { ADMINS, USERS } from "@/lib/auth";
import { cn, formatRelative } from "@/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { MessageBubble } from "@/components/shared/message-bubble";
import { DmThreadView } from "@/components/dm/dm-thread-view";
import type { ChatMessage } from "@/lib/types";

export function DmPage() {
  const currentUser = useAppStore((s) => s.currentUser)!;
  const setView = useAppStore((s) => s.setView);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const dmThreads = useChatStore((s) => s.dmThreads);
  const dmMessages = useChatStore((s) => s.dmMessages);
  const activeDmThread = useChatStore((s) => s.activeDmThread);
  const setActiveDmThread = useChatStore((s) => s.setActiveDmThread);
  const ensureDmThread = useChatStore((s) => s.ensureDmThread);
  const profiles = useChatStore((s) => s.profiles);
  const { toast } = useToast();

  const [showNewChat, setShowNewChat] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const isAdmin = currentUser.role === "Admin" || currentUser.role === "Head";

  // For members: only admins are allowed contacts
  const allowedContacts = isAdmin
    ? USERS.filter((u) => u.id !== currentUser.id)
    : ADMINS;

  // Build thread list with the "other" participant
  const threadList = dmThreads
    .map((t) => {
      const otherId = t.participantIds.find((p) => p !== currentUser.id)!;
      const otherUser = USERS.find((u) => u.id === otherId);
      const profile = profiles[otherId];
      const msgs = dmMessages[t.id] ?? [];
      const last = msgs[msgs.length - 1];
      return {
        thread: t,
        otherId,
        otherName: otherUser?.name ?? "Unknown",
        otherRole: otherUser?.role ?? "Member",
        otherAvatar: profile?.avatarUrl,
        online: onlineUserIds.includes(otherId),
        lastMessage: last,
        unread: t.unread,
      };
    })
    .sort((a, b) => (b.thread.lastActivity ?? 0) - (a.thread.lastActivity ?? 0));

  const activeThread = activeDmThread
    ? threadList.find((t) => t.thread.id === activeDmThread) ?? null
    : null;

  const filteredContacts = allowedContacts.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const startConversation = (otherId: string) => {
    const otherUser = USERS.find((u) => u.id === otherId);
    if (!otherUser) return;
    // Guardrail: members cannot DM other members
    if (!isAdmin && otherUser.role === "Member") {
      toast({
        variant: "destructive",
        title: "Action Restricted: Requires Admin Privileges",
        description: "Members can only DM Head or Admins to submit homework or ask questions.",
      });
      return;
    }
    ensureDmThread(currentUser.id, otherId);
    setShowNewChat(false);
    // mark read on open
    setTimeout(() => useChatStore.getState().markThreadRead(useChatStore.getState().activeDmThread ?? ""), 50);
  };

  return (
    <div className="flex h-full">
      {/* Thread list */}
      <div
        className={cn(
          "flex w-full flex-col border-r border-border bg-card sm:w-80 md:w-96",
          activeThread && "hidden sm:flex"
        )}
      >
        <div className="z-10 flex h-14 shrink-0 items-center justify-between border-b border-border px-2 sm:px-4">
          <button
            onClick={() => setView("home")}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Back to home"
            title="Back to home"
          >
            <ChevronLeft className="size-5" />
          </button>
          <div>
            <h2 className="text-sm font-semibold">Direct Messages</h2>
            <p className="text-[10px] text-muted-foreground">
              {isAdmin ? "Inbox · all members & co-admins" : "Message an admin"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full"
            onClick={() => setShowNewChat(true)}
            aria-label="New chat"
            title="Start a new DM"
          >
            <MessageSquarePlus className="size-5" />
          </Button>
        </div>

        {/* search */}
        <div className="border-b border-border p-2">
          <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {/* threads / contacts */}
        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
          {threadList.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <div className="grid size-12 place-items-center rounded-full bg-muted">
                <Users className="size-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">No conversations yet</p>
              <p className="text-xs text-muted-foreground">
                {isAdmin
                  ? "Members will show up here when they DM you."
                  : "Tap the + button to start a DM with an admin."}
              </p>
            </div>
          ) : (
            threadList.map((t) => (
              <button
                key={t.thread.id}
                onClick={() => {
                  setActiveDmThread(t.thread.id);
                  useChatStore.getState().markThreadRead(t.thread.id);
                }}
                className={cn(
                  "flex w-full items-center gap-3 border-b border-border/50 px-3 py-2.5 text-left transition-colors hover:bg-accent/40",
                  activeThread?.thread.id === t.thread.id && "bg-accent/60"
                )}
              >
                <div className="relative">
                  <Avatar className="size-11">
                    <AvatarImage src={t.otherAvatar} alt={t.otherName} />
                    <AvatarFallback className="bg-wa-teal/20 text-sm">
                      {t.otherName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <span
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-card",
                      t.online ? "bg-wa-green" : "bg-muted-foreground/40"
                    )}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1">
                      <p className="truncate text-sm font-medium">{t.otherName}</p>
                      {t.otherRole === "Admin" && (
                        <ShieldCheck className="size-3 shrink-0 text-amber-500" />
                      )}
                    </div>
                    {t.lastMessage && (
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {formatRelative(t.lastMessage.timestamp)}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {t.lastMessage
                      ? t.lastMessage.type === "text"
                        ? (t.lastMessage.authorId === currentUser.id ? "You: " : "") +
                          t.lastMessage.content
                        : t.lastMessage.type === "pdf"
                          ? `📎 PDF: ${t.lastMessage.fileName}`
                          : t.lastMessage.type === "image"
                            ? "📷 Image"
                            : `📎 ${t.lastMessage.fileName}`
                      : "No messages yet"}
                  </p>
                </div>
                {t.unread > 0 && (
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-wa-green text-[10px] font-bold text-white">
                    {t.unread}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Thread view */}
      <div className={cn("min-w-0 flex-1", !activeThread && "hidden sm:block")}>
        {activeThread ? (
          <DmThreadView
            threadId={activeThread.thread.id}
            otherId={activeThread.otherId}
            otherName={activeThread.otherName}
            otherAvatar={activeThread.otherAvatar ?? ""}
            otherRole={activeThread.otherRole}
            onBack={() => setActiveDmThread(null)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 bg-muted/20 p-6 text-center">
            <div className="grid size-16 place-items-center rounded-full bg-muted">
              <Users className="size-7 text-muted-foreground" />
            </div>
            <div>
              <p className="text-base font-semibold">Select a conversation</p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                {isAdmin
                  ? "Your inbox shows chat threads from all members and co-admins."
                  : "You can DM admins to submit homework or ask questions."}
              </p>
            </div>
            {!isAdmin && (
              <Button
                onClick={() => setShowNewChat(true)}
                className="mt-1 bg-primary"
              >
                <Plus className="mr-2 size-4" /> Message an admin
              </Button>
            )}
          </div>
        )}
      </div>

      {/* New chat sheet */}
      <Sheet open={showNewChat} onOpenChange={setShowNewChat}>
        <SheetContent className="w-full sm:max-w-md" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>
              {isAdmin ? "Start a conversation" : "Message an admin"}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-2 space-y-3">
            {!isAdmin && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <p>
                  As a member you can only DM the Head or Admins to
                  submit homework or ask questions.
                </p>
              </div>
            )}
            <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5">
              <Search className="size-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search contacts…"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <div className="thin-scrollbar max-h-[60vh] space-y-1 overflow-y-auto">
              {filteredContacts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No contacts match.
                </p>
              ) : (
                filteredContacts.map((c) => {
                  const profile = profiles[c.id];
                  const online = onlineUserIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => startConversation(c.id)}
                      className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-accent"
                    >
                      <div className="relative">
                        <Avatar className="size-10">
                          <AvatarImage src={profile?.avatarUrl} alt={c.name} />
                          <AvatarFallback className="bg-wa-teal/20 text-sm">
                            {c.name[0]}
                          </AvatarFallback>
                        </Avatar>
                        <span
                          className={cn(
                            "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card",
                            online ? "bg-wa-green" : "bg-muted-foreground/40"
                          )}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {c.role} · {profile?.bio}
                        </p>
                      </div>
                      {c.role === "Admin" && (
                        <ShieldCheck className="size-4 text-amber-500" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export { Lock, ArrowLeft };
