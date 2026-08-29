"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MoreVertical,
  Settings as SettingsIcon,
  Info,
  ShieldCheck,
  Lock,
  ChevronLeft,
  Users,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { cn, formatDayLabel } from "@/lib/format";
import { getSocket } from "@/lib/socket";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Moon, Sun } from "lucide-react";
import { MessageBubble } from "@/components/shared/message-bubble";
import { GroupMessageInput } from "@/components/group/group-message-input";
import { GroupInfoPanel } from "@/components/group/group-info-panel";
import { GroupRoster } from "@/components/group/group-roster";
import { MediaVault } from "@/components/group/media-vault";
import { TypingIndicator } from "@/components/shared/typing-indicator";
import { ScrollToBottomButton } from "@/components/shared/scroll-to-bottom-button";
import { ScrollToTopButton } from "@/components/shared/scroll-to-top-button";
import { PinnedMessagesBar } from "@/components/shared/pinned-messages-bar";
import { MessageSearch } from "@/components/shared/message-search";
import { ForwardDialog } from "@/components/shared/forward-dialog";
import { uid } from "@/lib/format";
import { persistMessage } from "@/lib/persist";
import type { ChatMessage, MessageReply } from "@/lib/types";

export function GroupWorkspace() {
  const currentUser = useAppStore((s) => s.currentUser)!;
  const setView = useAppStore((s) => s.setView);
  const { theme, setTheme } = useTheme();

  const groupMessages = useChatStore((s) => s.groupMessages);
  const groupInfo = useChatStore((s) => s.groupInfo);
  const groupTyping = useChatStore((s) => s.groupTyping);
  const setReplyDraft = useChatStore((s) => s.setReplyDraft);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const setGroupInfoOpen = useAppStore((s) => s.setGroupInfoOpen);
  const groupInfoOpen = useAppStore((s) => s.groupInfoOpen);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [infoTab, setInfoTab] = React.useState<"info" | "media" | "roster">("info");
  const [showScrollBtn, setShowScrollBtn] = React.useState(false);
  const [newMessagesBelow, setNewMessagesBelow] = React.useState(0);
  const lastMessageCount = React.useRef(0);

  // Auto-scroll to bottom on new messages — but only if user is already near bottom.
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom) {
      el.scrollTop = el.scrollHeight;
      setNewMessagesBelow(0);
    } else if (groupMessages.length > lastMessageCount.current) {
      setNewMessagesBelow((n) => n + (groupMessages.length - lastMessageCount.current));
    }
    lastMessageCount.current = groupMessages.length;
  }, [groupMessages.length]);

  // Emit group read receipts for messages visible in the viewport that the
  // current user hasn't read yet (excluding their own messages).
  React.useEffect(() => {
    if (!currentUser) return;
    const socket = getSocket();
    const unread = groupMessages.filter(
      (m) =>
        m.authorId !== currentUser.id &&
        !m.deleted &&
        !m.readBy?.includes(currentUser.id)
    );
    if (unread.length === 0) return;
    // Batch-emit read receipts (debounced via rAF to avoid flooding)
    const raf = requestAnimationFrame(() => {
      for (const m of unread) {
        socket.emit("group:read", {
          messageId: m.id,
          thread: "group",
          readerId: currentUser.id,
        });
        // optimistic local update
        useChatStore.getState().applyRemoteGroupRead(m.id, currentUser.id);
        // persist readBy to DB
        const updated = useChatStore.getState().groupMessages.find((x) => x.id === m.id);
        if (updated) {
          import("@/lib/persist").then(({ persistReadBy }) =>
            persistReadBy(m.id, JSON.stringify(updated.readBy ?? []))
          );
        }
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [groupMessages, currentUser]);

  // Infinite scroll: load older messages when scrolled to top
  const [loadingOlder, setLoadingOlder] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const [showScrollTop, setShowScrollTop] = React.useState(false);
  const prevScrollHeightRef = React.useRef(0);

  const onScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    setShowScrollBtn(!nearBottom);
    if (nearBottom) setNewMessagesBelow(0);
    // Show scroll-to-top when scrolled up significantly (more than 400px from top)
    setShowScrollTop(el.scrollTop > 400 && !nearBottom);

    // Infinite scroll: near top → fetch older messages
    const nearTop = el.scrollTop < 60;
    if (nearTop && !loadingOlder && hasMore && groupMessages.length > 0) {
      prevScrollHeightRef.current = el.scrollHeight;
      setLoadingOlder(true);
      const oldestTs = groupMessages[0]?.timestamp ?? Date.now();
      import("@/lib/persist")
        .then(({ fetchOlderMessages }) => fetchOlderMessages("group", oldestTs, 50))
        .then((older) => {
          if (older.length === 0) {
            setHasMore(false);
          } else {
            useChatStore.getState().prependThread("group", older);
            // restore scroll position after prepend
            requestAnimationFrame(() => {
              const el2 = scrollRef.current;
              if (el2) {
                const newHeight = el2.scrollHeight;
                el2.scrollTop = newHeight - prevScrollHeightRef.current;
              }
            });
          }
        })
        .finally(() => setLoadingOlder(false));
    }
  }, [loadingOlder, hasMore, groupMessages]);

  const scrollToBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      setNewMessagesBelow(0);
    }
  }, []);

  const handleReply = React.useCallback((m: ChatMessage) => {
    const reply: MessageReply = {
      id: m.id,
      authorName: m.authorName,
      content: m.content,
      type: m.type,
      fileName: m.fileName,
    };
    setReplyDraft({ thread: "group", message: reply });
  }, [setReplyDraft]);

  const handleEdit = React.useCallback(
    (m: ChatMessage) => {
      useChatStore.getState().setEditDraft({
        thread: "group",
        messageId: m.id,
        content: m.content,
      });
    },
    []
  );

  const handlePin = React.useCallback(
    (m: ChatMessage) => {
      const newPinned = !m.pinned;
      useChatStore.getState().togglePin(m.id, "group");
      getSocket().emit("group:pin", { messageId: m.id, pinned: newPinned, thread: "group" });
      import("@/lib/persist").then(({ persistPin }) => persistPin(m.id, newPinned));
    },
    []
  );

  // Scroll the chat to a specific message (used by search "Jump" + pinned "Jump")
  const [highlightId, setHighlightId] = React.useState<string | null>(null);
  const jumpToMessage = React.useCallback((m: ChatMessage) => {
    const el = scrollRef.current?.querySelector(`[data-message-id="${m.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightId(m.id);
      setTimeout(() => setHighlightId(null), 2000);
    }
  }, []);

  // Forward a message to a DM thread
  const [forwardMsg, setForwardMsg] = React.useState<ChatMessage | null>(null);
  const handleForward = React.useCallback((m: ChatMessage) => {
    setForwardMsg(m);
  }, []);
  const sendForward = React.useCallback(
    (recipientId: string) => {
      if (!forwardMsg) return;
      const threadId = [currentUser.id, recipientId].sort().join("--");
      const forwarded: ChatMessage = {
        id: uid("m"),
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        content: forwardMsg.content,
        type: forwardMsg.type,
        fileName: forwardMsg.fileName,
        fileDataUrl: forwardMsg.fileDataUrl,
        fileSize: forwardMsg.fileSize,
        timestamp: Date.now(),
        reactions: [],
        thread: threadId,
        forwarded: {
          fromName: forwardMsg.authorName,
          fromThread: forwardMsg.thread,
        },
        status: "sent",
      };
      useChatStore.getState().addDmMessage(threadId, forwarded);
      getSocket().emit("dm:message", forwarded);
      persistMessage(forwarded);
    },
    [forwardMsg, currentUser]
  );

  // Active typers (excluding self, within last 3s). Tick every 1s to expire stale entries.
  // Active typers (excluding self). Use a 3s active window + 1.5s grace fade
  // so the indicator doesn't vanish abruptly when typing:false arrives.
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, []);
  const TYPING_ACTIVE_MS = 3000;
  const TYPING_GRACE_MS = 1500;
  const { activeCount, fadingCount } = React.useMemo(() => {
    const now = Date.now();
    let active = 0;
    let fading = 0;
    for (const [uid, ts] of Object.entries(groupTyping)) {
      if (uid === currentUser.id) continue;
      const age = now - ts;
      if (age < TYPING_ACTIVE_MS) active++;
      else if (age < TYPING_ACTIVE_MS + TYPING_GRACE_MS) fading++;
    }
    return { activeCount: active, fadingCount: fading };
  }, [groupTyping, currentUser.id]);

  const typingVisible = activeCount > 0 || fadingCount > 0;
  const typingDisplay =
    activeCount === 0
      ? null
      : activeCount === 1
        ? "typing…"
        : activeCount === 2
          ? "2 people typing…"
          : `${activeCount} people typing…`;
  const typingFading = activeCount === 0 && fadingCount > 0;

  const isAdmin = currentUser.role === "Admin" || currentUser.role === "Head";

  // group messages by day for WhatsApp-style date separators
  const grouped: { day: string; items: typeof groupMessages }[] = [];
  for (const m of groupMessages) {
    const label = formatDayLabel(m.timestamp);
    const last = grouped[grouped.length - 1];
    if (last && last.day === label) last.items.push(m);
    else grouped.push({ day: label, items: [m] });
  }

  return (
    <div className="flex h-full flex-col">
      {/* Group header */}
      <div className="z-10 flex h-14 shrink-0 items-center justify-between border-b border-border bg-card px-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={() => setView("home")}
            className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Back to home"
            title="Back to home"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            onClick={() => {
              setInfoTab("info");
              setGroupInfoOpen(true);
            }}
            className="flex min-w-0 items-center gap-2 text-left"
          >
            <Avatar className="size-10 shrink-0">
              <AvatarImage src={groupInfo.avatarUrl} alt={groupInfo.name} />
              <AvatarFallback className="bg-wa-green/20 text-xs">
                {groupInfo.name[0]}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{groupInfo.name}</p>
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                {typingDisplay ? (
                  <span className="text-wa-green-dark dark:text-wa-green">{typingDisplay}</span>
                ) : (
                  <>
                    <span
                      className={cn(
                        "inline-block size-1.5 rounded-full",
                        onlineUserIds.length > 1 ? "bg-wa-green" : "bg-muted-foreground"
                      )}
                    />
                    {onlineUserIds.length > 1
                      ? `${onlineUserIds.length} online`
                      : "tap for info"}
                  </>
                )}
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <MessageSearch
            thread="group"
            onJump={jumpToMessage}
          />
          <Button
            variant="ghost"
            size="icon"
            className="size-9"
            onClick={() => {
              setInfoTab("media");
              setGroupInfoOpen(true);
            }}
            aria-label="Media vault"
            title="Media vault"
          >
            <Info className="size-5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-9" aria-label="Menu">
                <MoreVertical className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => { setInfoTab("info"); setGroupInfoOpen(true); }}>
                <Info className="mr-2 size-4" /> Group info
              </DropdownMenuItem>
              {(currentUser.role === "Head" || currentUser.role === "Admin") && (
                <DropdownMenuItem onClick={() => { setInfoTab("roster"); setGroupInfoOpen(true); }}>
                  <Users className="mr-2 size-4" /> Roster
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => { setInfoTab("media"); setGroupInfoOpen(true); }}>
                <Info className="mr-2 size-4" /> Media vault
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
                {theme === "dark" ? (
                  <Sun className="mr-2 size-4" />
                ) : (
                  <Moon className="mr-2 size-4" />
                )}
                Toggle {theme === "dark" ? "light" : "dark"} mode
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Messages */}
      {/* Pinned messages banner (admin-pinned) */}
      <PinnedMessagesBar messages={groupMessages} onJump={jumpToMessage} />

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="chat-backdrop thin-scrollbar relative min-h-0 flex-1 overflow-y-auto py-3"
      >
        {/* Loading indicator for infinite scroll */}
        {loadingOlder && (
          <div className="flex justify-center py-2">
            <div className="size-5 animate-spin rounded-full border-2 border-muted border-t-wa-green" />
          </div>
        )}

        {groupMessages.length === 0 && (
          <div className="mx-auto mt-10 max-w-sm px-4">
            <div className="rounded-2xl bg-muted/70 p-5 text-center shadow-sm">
              <ShieldCheck className="mx-auto mb-2 size-8 text-primary" />
              <p className="text-sm font-semibold">Welcome to the group</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {groupInfo.description}
              </p>
              {isAdmin ? (
                <p className="mt-2 text-xs text-wa-green-dark dark:text-wa-green">
                  You can post messages, files and PDFs.
                </p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  You have read-only access — react with emojis on any message.
                </p>
              )}
            </div>
          </div>
        )}

        {grouped.map((group) => (
          <div key={group.day} className="mb-2">
            <div className="sticky top-2 z-0 mx-auto mb-3 w-fit">
              <span className="rounded-full bg-muted/90 px-3 py-1 text-[10px] font-medium text-muted-foreground shadow-sm backdrop-blur">
                {group.day}
              </span>
            </div>
            <div className="space-y-1">
              {group.items.map((m, idx) => {
                const prev = group.items[idx - 1];
                const sameAuthor = prev && prev.authorId === m.authorId;
                // group tighter if same author within 2 minutes
                const grouped =
                  sameAuthor && m.timestamp - prev.timestamp < 2 * 60 * 1000;
                const showAvatar = !sameAuthor;
                return (
                  <div
                    key={m.id}
                    data-message-id={m.id}
                    className={cn(
                      "rounded-lg transition-colors duration-500",
                      highlightId === m.id && "ring-2 ring-wa-green/60 ring-offset-1 ring-offset-[var(--chat-bg)] bg-wa-green/5"
                    )}
                  >
                    <MessageBubble
                      message={m}
                      thread="group"
                      showAvatar={showAvatar}
                      grouped={grouped}
                      onReply={handleReply}
                      onEdit={handleEdit}
                      onPin={handlePin}
                      onForward={handleForward}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        <ScrollToBottomButton
          visible={showScrollBtn}
          onClick={scrollToBottom}
          unreadCount={newMessagesBelow}
          className="bottom-2"
        />

        <ScrollToTopButton
          visible={showScrollTop}
          onClick={() => {
            const el = scrollRef.current;
            if (el) el.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="bottom-14"
        />
      </div>

      {/* Typing indicator (always visible above input) — fades out gracefully */}
      {typingVisible && (
        <div
          className={cn(
            "shrink-0 py-1 transition-opacity duration-1000",
            typingFading ? "opacity-0" : "opacity-100"
          )}
        >
          <TypingIndicator />
        </div>
      )}

      {/* Input bar — role-aware */}
      <GroupMessageInput isAdmin={isAdmin} />

      {/* Forward dialog */}
      <ForwardDialog
        message={forwardMsg}
        onClose={() => setForwardMsg(null)}
        onForward={sendForward}
      />

      {/* Info panel sheet */}
      <Sheet
        open={groupInfoOpen}
        onOpenChange={setGroupInfoOpen}
      >
        <SheetContent className="w-full sm:max-w-md" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>Group workspace</SheetTitle>
          </SheetHeader>
          <div className="mt-2 flex gap-1 rounded-lg bg-muted p-1">
            <TabBtn active={infoTab === "info"} onClick={() => setInfoTab("info")}>
              Info
            </TabBtn>
            <TabBtn active={infoTab === "media"} onClick={() => setInfoTab("media")}>
              Media
            </TabBtn>
            {(currentUser.role === "Head" || currentUser.role === "Admin") && (
              <TabBtn active={infoTab === "roster"} onClick={() => setInfoTab("roster")}>
                Roster
              </TabBtn>
            )}
          </div>
          <div className="thin-scrollbar mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={infoTab}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.15 }}
              >
                {infoTab === "info" && <GroupInfoPanel isAdmin={isAdmin} />}
                {infoTab === "media" && <MediaVault />}
                {infoTab === "roster" && <GroupRoster viewerRole={currentUser.role} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
        active ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

export { Lock, SettingsIcon };
