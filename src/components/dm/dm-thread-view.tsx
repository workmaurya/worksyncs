"use client";

import * as React from "react";
import {
  ChevronLeft,
  Paperclip,
  Send,
  Smile,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  Mic,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useToast } from "@/hooks/use-toast";
import { cn, uid, formatDayLabel } from "@/lib/format";
import { getSocket } from "@/lib/socket";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MessageBubble } from "@/components/shared/message-bubble";
import { TypingIndicator } from "@/components/shared/typing-indicator";
import { ScrollToBottomButton } from "@/components/shared/scroll-to-bottom-button";
import { ReplyPreview } from "@/components/shared/reply-preview";
import { CaptionDialog, type PendingFile } from "@/components/shared/caption-dialog";
import { VoiceRecorder } from "@/components/shared/voice-recorder";
import { MessageSearch } from "@/components/shared/message-search";
import { ForwardDialog } from "@/components/shared/forward-dialog";
import { persistMessage, fetchHistory } from "@/lib/persist";
import { useDraft } from "@/lib/use-draft";
import { WHATSAPP_REACTIONS, type ChatMessage, type MessageReply } from "@/lib/types";

const MAX_FILE = 1.2 * 1024 * 1024;
const EMPTY_MSGS: ChatMessage[] = [];
const TYPING_DEBOUNCE = 1500;

interface Props {
  threadId: string;
  otherId: string;
  otherName: string;
  otherAvatar: string;
  otherRole: "Admin" | "Member";
  onBack: () => void;
}

export function DmThreadView({
  threadId,
  otherId,
  otherName,
  otherAvatar,
  otherRole,
  onBack,
}: Props) {
  const currentUser = useAppStore((s) => s.currentUser)!;
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const messages = useChatStore((s) => s.dmMessages[threadId]) ?? EMPTY_MSGS;
  const addDmMessage = useChatStore((s) => s.addDmMessage);
  const dmTyping = useChatStore((s) => s.dmTyping);
  const replyDraft = useChatStore((s) => s.replyDraft);
  const setReplyDraft = useChatStore((s) => s.setReplyDraft);
  const markThreadRead = useChatStore((s) => s.markThreadRead);
  const { toast } = useToast();

  const { draft, update: updateDraft, clear: clearDraft } = useDraft(threadId);
  const [text, setText] = React.useState(draft);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const [showScrollBtn, setShowScrollBtn] = React.useState(false);
  const [newMessagesBelow, setNewMessagesBelow] = React.useState(0);
  const [pendingFile, setPendingFile] = React.useState<PendingFile | null>(null);
  const [showVoice, setShowVoice] = React.useState(false);
  const [highlightId, setHighlightId] = React.useState<string | null>(null);

  // re-sync local text when switching threads (draft changes)
  React.useEffect(() => {
    setText(draft);
  }, [draft]);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const imgRef = React.useRef<HTMLInputElement>(null);
  const pdfRef = React.useRef<HTMLInputElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const typingTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = React.useRef(false);
  const lastMessageCount = React.useRef(0);

  const online = onlineUserIds.includes(otherId);
  const reply: MessageReply | null =
    replyDraft && replyDraft.thread === threadId ? replyDraft.message : null;

  // other user is typing within last 3s (tick to expire)
  const [, setTick] = React.useState(0);
  // Other user is typing — 3s active window + 1.5s grace fade for smoother UX.
  React.useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, []);
  const otherTypingTs = dmTyping[threadId] ?? 0;
  const TYPING_ACTIVE_MS = 3000;
  const TYPING_GRACE_MS = 1500;
  const otherTypingAge = otherTypingTs > 0 ? Date.now() - otherTypingTs : Infinity;
  const otherIsTyping = otherTypingAge < TYPING_ACTIVE_MS;
  const otherTypingFading =
    otherTypingAge >= TYPING_ACTIVE_MS &&
    otherTypingAge < TYPING_ACTIVE_MS + TYPING_GRACE_MS;
  const otherTypingVisible = otherIsTyping || otherTypingFading;

  // Auto-scroll on new messages only if near bottom; otherwise count new-below.
  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom) {
      el.scrollTop = el.scrollHeight;
      setNewMessagesBelow(0);
    } else if (messages.length > lastMessageCount.current) {
      setNewMessagesBelow((n) => n + (messages.length - lastMessageCount.current));
    }
    lastMessageCount.current = messages.length;
  }, [messages.length]);

  // On thread open: hydrate server history, mark read + emit/persist read receipts.
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const history = await fetchHistory(threadId, 100);
      if (!cancelled && history.length > 0) {
        useChatStore.getState().hydrateThread(threadId, history);
      }
    })();
    markThreadRead(threadId);
    const socket = getSocket();
    for (const m of messages) {
      if (m.authorId !== currentUser.id && m.status !== "read") {
        socket.emit("dm:read", { messageId: m.id, thread: threadId, readerId: currentUser.id });
        // persist read state so the sender's status column syncs offline
        import("@/lib/persist").then(({ persistRead }) => persistRead(m.id));
      }
    }
    return () => {
      cancelled = true;
    };
  }, [threadId]);

  React.useEffect(() => {
    if (reply) textareaRef.current?.focus();
  }, [reply]);

  // Infinite scroll: load older messages when scrolled to top
  const [loadingOlder, setLoadingOlder] = React.useState(false);
  const [hasMore, setHasMore] = React.useState(true);
  const prevScrollHeightRef = React.useRef(0);

  const onScroll = React.useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    setShowScrollBtn(!nearBottom);
    if (nearBottom) setNewMessagesBelow(0);

    // Infinite scroll: near top → fetch older messages
    const nearTop = el.scrollTop < 60;
    if (nearTop && !loadingOlder && hasMore && messages.length > 0) {
      prevScrollHeightRef.current = el.scrollHeight;
      setLoadingOlder(true);
      const oldestTs = messages[0]?.timestamp ?? Date.now();
      import("@/lib/persist")
        .then(({ fetchOlderMessages }) => fetchOlderMessages(threadId, oldestTs, 50))
        .then((older) => {
          if (older.length === 0) {
            setHasMore(false);
          } else {
            useChatStore.getState().prependThread(threadId, older);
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
  }, [loadingOlder, hasMore, messages, threadId]);

  const scrollToBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      setNewMessagesBelow(0);
    }
  }, []);

  const emitTyping = (typing: boolean) => {
    getSocket().emit("dm:typing", {
      thread: threadId,
      userId: currentUser.id,
      name: currentUser.name,
      typing,
    });
    isTypingRef.current = typing;
  };

  const onType = (v: string) => {
    setText(v);
    updateDraft(v);
    if (!isTypingRef.current) emitTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(false), TYPING_DEBOUNCE);
  };

  const sendText = () => {
    const v = text.trim();
    if (!v) return;
    const m: ChatMessage = {
      id: uid("dm"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: v,
      type: "text",
      timestamp: Date.now(),
      reactions: [],
      thread: threadId,
      replyTo: reply ?? undefined,
      status: "sent",
    };
    addDmMessage(threadId, m);
    getSocket().emit("dm:message", m);
    persistMessage(m);
    setText("");
    clearDraft();
    setReplyDraft(null);
    if (isTypingRef.current) emitTyping(false);
  };

  const sendVoiceNote = (dataUrl: string, durationSec: number) => {
    const m: ChatMessage = {
      id: uid("dm"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: `Voice note · ${durationSec}s`,
      type: "audio",
      fileName: `voice-note-${Date.now()}.webm`,
      fileDataUrl: dataUrl,
      fileSize: durationSec * 1000,
      timestamp: Date.now(),
      reactions: [],
      thread: threadId,
      replyTo: reply ?? undefined,
      status: "sent",
    };
    addDmMessage(threadId, m);
    getSocket().emit("dm:message", m);
    persistMessage(m);
    setReplyDraft(null);
    setShowVoice(false);
    toast({ title: "Voice note sent", description: `${durationSec}s recording` });
  };

  // Scroll the chat to a specific message (used by search "Jump")
  const jumpToMessage = React.useCallback((m: ChatMessage) => {
    const el = scrollRef.current?.querySelector(`[data-message-id="${m.id}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightId(m.id);
      setTimeout(() => setHighlightId(null), 2000);
    }
  }, []);

  // Forward a message to another DM thread
  const [forwardMsg, setForwardMsg] = React.useState<ChatMessage | null>(null);
  const handleForward = React.useCallback((m: ChatMessage) => {
    setForwardMsg(m);
  }, []);
  const sendForward = React.useCallback(
    (recipientId: string) => {
      if (!forwardMsg) return;
      const newThreadId = [currentUser.id, recipientId].sort().join("--");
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
        thread: newThreadId,
        forwarded: {
          fromName: forwardMsg.authorName,
          fromThread: forwardMsg.thread,
        },
        status: "sent",
      };
      useChatStore.getState().addDmMessage(newThreadId, forwarded);
      getSocket().emit("dm:message", forwarded);
      persistMessage(forwarded);
    },
    [forwardMsg, currentUser]
  );

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendText();
    }
  };

  const handleFile = async (
    file: File,
    type: "file" | "pdf" | "image",
    caption: string
  ) => {
    if (file.size > MAX_FILE) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Keep attachments under 1.2MB.",
      });
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const m: ChatMessage = {
      id: uid("dm"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: caption,
      type,
      fileName: file.name,
      fileDataUrl: dataUrl,
      fileSize: file.size,
      timestamp: Date.now(),
      reactions: [],
      thread: threadId,
      replyTo: reply ?? undefined,
      status: "sent",
    };
    addDmMessage(threadId, m);
    getSocket().emit("dm:message", m);
    persistMessage(m);
    setReplyDraft(null);
    toast({ title: `Sent ${type.toUpperCase()}`, description: file.name });
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>, type: "file" | "pdf" | "image") => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingFile({ file, type });
  };

  const handleReply = React.useCallback(
    (m: ChatMessage) => {
      const r: MessageReply = {
        id: m.id,
        authorName: m.authorName,
        content: m.content,
        type: m.type,
        fileName: m.fileName,
      };
      setReplyDraft({ thread: threadId, message: r });
    },
    [setReplyDraft, threadId]
  );

  const handleEdit = React.useCallback(
    (m: ChatMessage) => {
      useChatStore.getState().setEditDraft({
        thread: threadId,
        messageId: m.id,
        content: m.content,
      });
    },
    [threadId]
  );

  const handlePin = React.useCallback(
    (m: ChatMessage) => {
      const newPinned = !m.pinned;
      useChatStore.getState().togglePin(m.id, threadId);
      getSocket().emit("dm:pin", { messageId: m.id, pinned: newPinned, thread: threadId });
      import("@/lib/persist").then(({ persistPin }) => persistPin(m.id, newPinned));
    },
    [threadId]
  );

  // group by day
  const grouped: { day: string; items: ChatMessage[] }[] = [];
  for (const m of messages) {
    const label = formatDayLabel(m.timestamp);
    const last = grouped[grouped.length - 1];
    if (last && last.day === label) last.items.push(m);
    else grouped.push({ day: label, items: [m] });
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="z-10 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card px-2 sm:px-4">
        <button
          onClick={onBack}
          className="grid size-9 place-items-center rounded-full hover:bg-accent sm:hidden"
          aria-label="Back"
        >
          <ChevronLeft className="size-5" />
        </button>
        <div className="relative">
          <Avatar className="size-10">
            <AvatarImage src={otherAvatar} alt={otherName} />
            <AvatarFallback className="bg-wa-teal/20 text-sm">{otherName[0]}</AvatarFallback>
          </Avatar>
          <span
            className={cn(
              "absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-card",
              online ? "bg-wa-green" : "bg-muted-foreground/40"
            )}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold">{otherName}</p>
            {otherRole === "Admin" && (
              <ShieldCheck className="size-3.5 text-amber-500" />
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">
            {otherTypingVisible ? (
              <span
                className={cn(
                  "text-wa-green-dark dark:text-wa-green transition-opacity duration-700",
                  otherTypingFading ? "opacity-40" : "opacity-100"
                )}
              >
                typing…
              </span>
            ) : online ? (
              "online"
            ) : (
              "offline"
            )}
            {!otherTypingVisible && ` · ${otherRole}`}
          </p>
        </div>
        <MessageSearch thread={threadId} onJump={jumpToMessage} />
      </div>

      {/* Messages */}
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

        {messages.length === 0 && (
          <div className="mx-auto mt-10 max-w-sm px-4">
            <div className="rounded-2xl bg-muted/70 p-4 text-center shadow-sm">
              <p className="text-xs font-medium">No messages yet</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Say hi to {otherName} — messages and PDFs are end-to-end synced
                between you two in real time.
              </p>
            </div>
          </div>
        )}

        {grouped.map((group) => (
          <div key={group.day} className="mb-2">
            <div className="mx-auto mb-3 w-fit">
              <span className="rounded-full bg-muted/90 px-3 py-1 text-[10px] font-medium text-muted-foreground shadow-sm backdrop-blur">
                {group.day}
              </span>
            </div>
            <div className="space-y-1">
              {group.items.map((m, idx) => {
                const prev = group.items[idx - 1];
                const sameAuthor = prev && prev.authorId === m.authorId;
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
                      thread={threadId}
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
      </div>

      {/* Typing indicator — fades out gracefully */}
      {otherTypingVisible && (
        <div
          className={cn(
            "shrink-0 py-1 transition-opacity duration-1000",
            otherTypingFading ? "opacity-0" : "opacity-100"
          )}
        >
          <TypingIndicator name={otherName} />
        </div>
      )}

      {/* Input */}
      <div className="shrink-0 border-t border-border bg-card p-2 sm:p-3">
        <ReplyPreview
          reply={reply}
          onCancel={() => setReplyDraft(null)}
          className="mb-2"
        />
        <div className="flex items-end gap-1.5">
          <div className="flex items-center gap-0.5">
            <input
              ref={imgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onPick(e, "image")}
            />
            <input
              ref={pdfRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => onPick(e, "pdf")}
            />
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => onPick(e, "file")}
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-full text-muted-foreground"
              onClick={() => imgRef.current?.click()}
              title="Send image"
              aria-label="Send image"
            >
              <ImageIcon className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-full text-muted-foreground"
              onClick={() => pdfRef.current?.click()}
              title="Send PDF"
              aria-label="Send PDF"
            >
              <FileText className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden size-9 rounded-full text-muted-foreground sm:inline-flex"
              onClick={() => fileRef.current?.click()}
              title="Attach file"
              aria-label="Attach file"
            >
              <Paperclip className="size-5" />
            </Button>
          </div>

          <div className="relative flex-1">
            <Textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => onType(e.target.value)}
              onKeyDown={handleKey}
              placeholder={`Message ${otherName}…`}
              rows={1}
              className="min-h-[40px] max-h-32 resize-none rounded-2xl border-border bg-muted/40 pr-10 text-sm"
            />
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                className="absolute bottom-1.5 right-1 size-7 rounded-full text-muted-foreground"
                onClick={() => setEmojiOpen((s) => !s)}
                aria-label="Insert emoji"
              >
                <Smile className="size-5" />
              </Button>
              <AnimatePresence>
                {emojiOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.9 }}
                    className="absolute bottom-10 right-0 z-20 grid w-60 grid-cols-8 gap-0.5 rounded-2xl border border-border bg-popover p-2 shadow-xl"
                  >
                    {[...WHATSAPP_REACTIONS, "🔥", "🎉", "💯", "👏", "😍", "🤔", "😅", "🥳", "🙌", "💪", "✨"].map(
                      (e) => (
                        <button
                          key={e}
                          type="button"
                          className="grid size-6 place-items-center rounded text-lg hover:bg-accent"
                          onClick={() => {
                            setText((t) => t + e);
                            textareaRef.current?.focus();
                          }}
                        >
                          {e}
                        </button>
                      )
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <Button
            onClick={() => {
              if (text.trim()) {
                sendText();
              } else {
                setShowVoice((s) => !s);
              }
            }}
            className={cn(
              "size-10 shrink-0 rounded-full p-0 shadow-md transition-all",
              text.trim()
                ? "bg-primary text-primary-foreground hover:scale-105"
                : "bg-muted text-muted-foreground shadow-none hover:text-foreground"
            )}
            aria-label={text.trim() ? "Send message" : "Record voice note"}
            title={text.trim() ? "Send" : "Record voice note"}
          >
            {text.trim() ? <Send className="size-4" /> : <Mic className="size-5" />}
          </Button>
        </div>

        {showVoice && (
          <VoiceRecorder
            onSend={sendVoiceNote}
            onCancel={() => setShowVoice(false)}
            className="mt-2"
          />
        )}

        <CaptionDialog
          pending={pendingFile}
          onConfirm={(caption) => {
            if (pendingFile) handleFile(pendingFile.file, pendingFile.type, caption);
            setPendingFile(null);
          }}
          onCancel={() => setPendingFile(null)}
        />
      </div>

      <ForwardDialog
        message={forwardMsg}
        onClose={() => setForwardMsg(null)}
        onForward={sendForward}
      />
    </div>
  );
}
