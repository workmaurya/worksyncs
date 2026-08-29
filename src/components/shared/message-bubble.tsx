"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Paperclip,
  Image as ImageIcon,
  CheckCheck,
  Check,
  Download,
  Ban,
  X,
  Pin,
  Forward,
} from "lucide-react";
import { cn, formatBytes, formatTime } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";
import { useChatStore } from "@/lib/chat-store";
import { ReactionBar, ReactionBadges } from "@/components/shared/reaction-bar";
import { MessageActions } from "@/components/shared/message-actions";
import { QuotedReply } from "@/components/shared/reply-preview";
import { AudioPlayer } from "@/components/shared/audio-player";
import { useAppStore } from "@/lib/store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getSocket } from "@/lib/socket";
import { useLongPress } from "@/lib/use-long-press";

interface MessageBubbleProps {
  message: ChatMessage;
  thread: "group" | string; // "group" or dm threadId
  showAvatar?: boolean;
  isMine?: boolean;
  grouped?: boolean; // tighter layout for consecutive messages from same author
  onReply?: (m: ChatMessage) => void;
  onEdit?: (m: ChatMessage) => void;
  onPin?: (m: ChatMessage) => void;
  onForward?: (m: ChatMessage) => void;
}

export function MessageBubble({ message, thread, showAvatar = true, isMine, grouped, onReply, onEdit, onPin, onForward }: MessageBubbleProps) {
  const me = useAppStore((s) => s.currentUser);
  const profileOf = useChatStore((s) => s.profiles);
  const editDraft = useChatStore((s) => s.editDraft);
  const commitEdit = useChatStore((s) => s.commitEdit);
  const setEditDraft = useChatStore((s) => s.setEditDraft);
  const [showReactions, setShowReactions] = React.useState(false);
  const [actionsOpen, setActionsOpen] = React.useState(false);
  const reactionTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const mine = isMine ?? (me?.id === message.authorId);
  const isEditing =
    editDraft?.thread === thread && editDraft?.messageId === message.id;

  // Long-press on the bubble opens the actions menu (WhatsApp-style)
  const longPressHandlers = useLongPress({
    threshold: 500,
    onLongPress: () => {
      setActionsOpen(true);
    },
  });

  const openReactions = () => {
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
    setShowReactions(true);
  };
  const scheduleClose = () => {
    if (reactionTimer.current) clearTimeout(reactionTimer.current);
    reactionTimer.current = setTimeout(() => setShowReactions(false), 180);
  };

  const handleReact = (emoji: string) => {
    if (!me) return;
    const existing = message.reactions.find((r) => r.emoji === emoji);
    const has = existing?.userIds.includes(me.id);
    useChatStore.getState().applyRemoteReaction(message.id, emoji, me.id, thread, !has);
    const socket = getSocket();
    const event = thread === "group" ? "group:reaction" : "dm:reaction";
    const payload =
      thread === "group"
        ? { messageId: message.id, emoji, userId: me.id, add: !has }
        : { messageId: message.id, emoji, userId: me.id, thread, add: !has };
    socket.emit(event, payload);
    // persist updated reactions so offline users see the reaction counts
    import("@/lib/persist").then(({ persistReactions }) => {
      const updated = useChatStore.getState().groupMessages.find((x) => x.id === message.id);
      const dmList = thread === "group" ? null : useChatStore.getState().dmMessages[thread];
      const target = updated ?? (dmList ? dmList.find((x) => x.id === message.id) : null);
      if (target) {
        persistReactions(message.id, JSON.stringify(target.reactions ?? []));
      }
    });
    setShowReactions(false);
  };

  const handleDelete = () => {
    useChatStore.getState().deleteMessage(message.id, thread);
    const socket = getSocket();
    const event = thread === "group" ? "group:delete" : "dm:delete";
    const payload =
      thread === "group"
        ? { messageId: message.id, thread }
        : { messageId: message.id, thread };
    socket.emit(event, payload);
    // persist soft-delete so offline users see the deletion
    import("@/lib/persist").then(({ persistDelete }) => persistDelete(message.id));
  };

  const handleReply = () => {
    onReply?.(message);
  };

  const handleEdit = () => {
    onEdit?.(message);
  };

  const handlePin = () => {
    onPin?.(message);
  };

  const handleForward = () => {
    onForward?.(message);
  };

  const handleCommitEdit = (content: string) => {
    const trimmed = content.trim();
    if (!trimmed) {
      setEditDraft(null);
      return;
    }
    commitEdit(thread, message.id, trimmed);
    const socket = getSocket();
    const event = thread === "group" ? "group:edit" : "dm:edit";
    const payload =
      thread === "group"
        ? { messageId: message.id, content: trimmed, thread }
        : { messageId: message.id, content: trimmed, thread };
    socket.emit(event, payload);
    // persist edit so offline users see the updated content
    import("@/lib/persist").then(({ persistEdit }) =>
      persistEdit(message.id, trimmed)
    );
  };

  const isSystem = message.type === "system";
  const authorProfile = profileOf[message.authorId];
  const avatarUrl = authorProfile?.avatarUrl;
  const authorInitial = message.authorName?.[0]?.toUpperCase() ?? "?";

  if (isSystem) {
    return (
      <div className="my-2 flex justify-center">
        <div className="rounded-lg bg-muted/80 px-3 py-1.5 text-center text-xs text-muted-foreground shadow-sm">
          {message.content}
          <div className="mt-0.5 text-[10px] opacity-70">{formatTime(message.timestamp)}</div>
        </div>
      </div>
    );
  }

  // Deleted message placeholder
  if (message.deleted) {
    return (
      <div className={cn("group flex items-end gap-2 px-2 sm:px-4", mine ? "flex-row-reverse" : "flex-row")}>
        {showAvatar && !mine && (
          <Avatar className="size-8 shrink-0 self-end opacity-40">
            <AvatarImage src={avatarUrl} alt={message.authorName} />
            <AvatarFallback className="bg-wa-teal/20 text-xs">{authorInitial}</AvatarFallback>
          </Avatar>
        )}
        {showAvatar && mine && <div className="w-2 shrink-0 self-end" />}
        <div
          className={cn(
            "flex max-w-[78%] items-center gap-1.5 rounded-2xl px-3 py-2 text-xs italic opacity-70 shadow-sm sm:max-w-[65%]",
            mine
              ? "rounded-br-sm bg-bubble-out text-bubble-out-foreground"
              : "rounded-bl-sm bg-bubble-in text-bubble-in-foreground"
          )}
        >
          <Ban className="size-3.5" />
          <span>This message was deleted</span>
          <span className="ml-auto text-[10px] opacity-60">{formatTime(message.timestamp)}</span>
        </div>
      </div>
    );
  }

  const readStatus = message.status === "read";

  return (
    <div
      className={cn("group flex items-end gap-2 px-2 sm:px-4 select-none", mine ? "flex-row-reverse" : "flex-row")}
      onMouseEnter={openReactions}
      onMouseLeave={scheduleClose}
      {...longPressHandlers}
      onContextMenu={(e) => {
        // right-click on desktop also opens the actions menu
        e.preventDefault();
        setActionsOpen(true);
      }}
    >
      {showAvatar && !mine && (
        <Avatar className="size-8 shrink-0 self-end">
          <AvatarImage src={avatarUrl} alt={message.authorName} />
          <AvatarFallback className="bg-wa-teal/20 text-xs">{authorInitial}</AvatarFallback>
        </Avatar>
      )}
      {showAvatar && mine && <div className="w-2 shrink-0 self-end" />}

      <div className={cn("relative max-w-[78%] sm:max-w-[65%]", mine ? "items-end" : "items-start")}>
        {/* Reaction trigger button */}
        <button
          type="button"
          aria-label="React"
          onClick={openReactions}
          className={cn(
            "absolute -top-2 z-10 grid size-6 place-items-center rounded-full border border-border bg-popover text-muted-foreground shadow-md transition-opacity",
            mine ? "left-0 -translate-x-1/2" : "right-0 translate-x-1/2",
            showReactions ? "opacity-0" : "opacity-0 group-hover:opacity-100"
          )}
        >
          <span className="text-sm">😊</span>
        </button>

        {/* Actions chevron */}
        <div
          className={cn(
            "absolute -top-1.5 z-10",
            mine ? "right-1" : "left-1"
          )}
        >
          <MessageActions
            message={message}
            isMine={mine}
            viewerIsAdmin={me?.role === "Admin" || me?.role === "Head"}
            onReply={handleReply}
            onCopy={() => {}}
            onDelete={handleDelete}
            onEdit={handleEdit}
            onPin={handlePin}
            onForward={handleForward}
            side={mine ? "right" : "left"}
            externalOpen={actionsOpen}
            onExternalOpenChange={setActionsOpen}
          />
        </div>

        <AnimatePresence>
          {showReactions && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.9 }}
              transition={{ duration: 0.15 }}
              className={cn(
                "absolute -top-12 z-20",
                mine ? "right-0" : "left-0"
              )}
              onMouseEnter={openReactions}
              onMouseLeave={scheduleClose}
            >
              <ReactionBar onReact={handleReact} />
            </motion.div>
          )}
        </AnimatePresence>

        <div
          className={cn(
            "relative rounded-2xl px-3 py-2 bubble-shadow",
            mine
              ? "rounded-br-sm bg-bubble-out text-bubble-out-foreground"
              : "rounded-bl-sm bg-bubble-in text-bubble-in-foreground",
            // tighter padding when grouped with the previous message
            grouped && "py-1.5"
          )}
        >
          {!mine && !grouped && (
            <div className="mb-0.5 flex items-center gap-1.5">
              <span className="text-xs font-semibold text-wa-teal dark:text-wa-green">
                {message.authorName}
              </span>
              {message.authorRole === "Head" && (
                <span className="rounded bg-amber-100 px-1 py-px text-[9px] font-bold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
                  Head
                </span>
              )}
              {message.authorRole === "Admin" && (
                <span className="rounded bg-wa-green/15 px-1 py-px text-[9px] font-bold uppercase tracking-wide text-wa-green-dark dark:text-wa-green">
                  Admin
                </span>
              )}
              {message.pinned && (
                <span className="ml-auto flex items-center gap-0.5 text-[9px] font-medium text-amber-600 dark:text-amber-400">
                  <Pin className="size-2.5" /> Pinned
                </span>
              )}
            </div>
          )}
          {mine && message.pinned && (
            <div className="mb-0.5 flex justify-end">
              <span className="flex items-center gap-0.5 text-[9px] font-medium text-amber-700 dark:text-amber-400">
                <Pin className="size-2.5" /> Pinned
              </span>
            </div>
          )}

          {/* Quoted reply preview */}
          {message.replyTo && <QuotedReply reply={message.replyTo} />}

          {/* Forwarded indicator */}
          {message.forwarded && (
            <div className="mb-1 flex items-center gap-1 text-[10px] font-medium text-wa-teal dark:text-wa-green">
              <Forward className="size-3" />
              <span>Forwarded from {message.forwarded.fromName}</span>
            </div>
          )}

          {/* Attachment */}
          {(message.type === "file" || message.type === "pdf" || message.type === "image") &&
            message.fileDataUrl && (
              <AttachmentView
                type={message.type}
                fileName={message.fileName}
                fileDataUrl={message.fileDataUrl}
                fileSize={message.fileSize}
              />
            )}

          {/* Voice note */}
          {message.type === "audio" && message.fileDataUrl && (
            <AudioPlayer
              src={message.fileDataUrl}
              duration={message.fileSize ? Math.round(message.fileSize / 1000) : undefined}
              mine={mine}
              messageId={message.id}
              className="mb-1"
            />
          )}

          {/* Text body — or inline edit form */}
          {isEditing ? (
            <InlineEdit
              initial={message.content}
              onCancel={() => setEditDraft(null)}
              onSave={handleCommitEdit}
              mine={mine}
            />
          ) : (
            message.content && (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                {message.content}
              </p>
            )
          )}

          {/* Footer */}
          <div
            className={cn(
              "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
              mine ? "text-bubble-out-foreground/70" : "text-bubble-in-foreground/50"
            )}
          >
            {message.edited && <span>edited</span>}
            <span>{formatTime(message.timestamp)}</span>
            {mine && thread === "group" ? (
              // Group read receipts: blue ticks if anyone read, + count
              <>
                {(message.readBy?.length ?? 0) > 0 && (
                  <span className="flex items-center gap-0.5">
                    <CheckCheck className="size-3 text-sky-500" />
                    {message.readBy && message.readBy.length > 1 && (
                      <span className="text-sky-500">{message.readBy.length}</span>
                    )}
                  </span>
                )}
                {(message.readBy?.length ?? 0) === 0 && (
                  <CheckCheck className="size-3" />
                )}
              </>
            ) : mine ? (
              readStatus ? (
                <CheckCheck className="size-3 text-sky-500" />
              ) : (
                <CheckCheck className="size-3" />
              )
            ) : null}
          </div>

          <ReactionBadges
            reactions={message.reactions}
            currentUserId={me?.id ?? ""}
            onToggle={handleReact}
          />
        </div>
      </div>
    </div>
  );
}

function AttachmentView({
  type,
  fileName,
  fileDataUrl,
  fileSize,
}: {
  type: "file" | "pdf" | "image";
  fileName?: string;
  fileDataUrl: string;
  fileSize?: number;
}) {
  const [showFull, setShowFull] = React.useState(false);
  const [showPdfPreview, setShowPdfPreview] = React.useState(false);

  if (type === "image") {
    return (
      <div className="group/img mb-1 overflow-hidden rounded-lg">
        <div className="relative">
          <img
            src={fileDataUrl}
            alt={fileName ?? "image"}
            className="max-h-64 w-full cursor-zoom-in object-cover"
            onClick={() => setShowFull(true)}
          />
          {/* Download button overlay — visible for all users (Head/Admin/Member) */}
          <a
            href={fileDataUrl}
            download={fileName ?? "image.png"}
            onClick={(e) => e.stopPropagation()}
            className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/60 text-white opacity-0 backdrop-blur transition-opacity hover:bg-black/80 group-hover/img:opacity-100"
            aria-label="Download image"
            title="Download"
          >
            <Download className="size-4" />
          </a>
        </div>
        {showFull && (
          <div
            className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
            onClick={() => setShowFull(false)}
          >
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <img src={fileDataUrl} alt={fileName ?? "image"} className="max-h-[90vh] max-w-[90vw] rounded-lg" />
              <a
                href={fileDataUrl}
                download={fileName ?? "image.png"}
                className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-black/80"
                aria-label="Download image"
                title="Download"
              >
                <Download className="size-5" />
              </a>
              <button
                onClick={() => setShowFull(false)}
                className="absolute left-3 top-3 grid size-10 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition-colors hover:bg-black/80"
                aria-label="Close"
              >
                <X className="size-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const Icon = type === "pdf" ? FileText : Paperclip;
  const accent = type === "pdf" ? "text-rose-500" : "text-sky-500";

  return (
    <>
      <div className="mb-1 flex items-center gap-2 rounded-lg bg-black/5 p-2 transition-colors dark:bg-white/5">
        <div className={cn("grid size-9 shrink-0 place-items-center rounded-md bg-white/80 dark:bg-black/30", accent)}>
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium">{fileName ?? "attachment"}</p>
          <p className="text-[10px] opacity-70">
            {type.toUpperCase()} {fileSize ? `· ${formatBytes(fileSize)}` : ""}
          </p>
        </div>
        {type === "pdf" && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowPdfPreview(true);
            }}
            className="shrink-0 rounded-md bg-wa-green/15 px-2 py-1 text-[10px] font-semibold text-wa-green-dark transition-colors hover:bg-wa-green/25 dark:text-wa-green"
            title="Preview PDF"
            aria-label="Preview PDF"
          >
            Preview
          </button>
        )}
        <a
          href={fileDataUrl}
          download={fileName}
          onClick={(e) => e.stopPropagation()}
          className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-black/10 dark:hover:bg-white/10"
          title="Download"
          aria-label="Download"
        >
          <Download className="size-4" />
        </a>
      </div>

      {showPdfPreview && (
        <PdfPreviewModal
          fileName={fileName ?? "document.pdf"}
          dataUrl={fileDataUrl}
          onClose={() => setShowPdfPreview(false)}
        />
      )}
    </>
  );
}

function PdfPreviewModal({
  fileName,
  dataUrl,
  onClose,
}: {
  fileName: string;
  dataUrl: string;
  onClose: () => void;
}) {
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex items-center justify-between border-b border-white/10 bg-card/95 px-4 py-2.5 text-card-foreground shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="size-4 shrink-0 text-rose-500" />
          <span className="truncate text-sm font-medium">{fileName}</span>
        </div>
        <div className="flex items-center gap-1">
          <a
            href={dataUrl}
            download={fileName}
            className="flex items-center gap-1.5 rounded-md bg-wa-green/15 px-2.5 py-1 text-xs font-semibold text-wa-green-dark transition-colors hover:bg-wa-green/25 dark:text-wa-green"
          >
            <Download className="size-3.5" /> Download
          </a>
          <button
            type="button"
            onClick={onClose}
            className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent"
            aria-label="Close preview"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div
        className="relative flex-1 bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <object
          data={dataUrl}
          type="application/pdf"
          className="size-full"
          aria-label={fileName}
        >
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-gray-600">
            <FileText className="size-12 text-rose-400" />
            <p className="text-sm font-medium">
              Inline PDF preview isn't supported in this browser.
            </p>
            <a
              href={dataUrl}
              download={fileName}
              className="rounded-md bg-wa-green px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              Download to view
            </a>
          </div>
        </object>
      </div>
    </div>
  );
}

export { Check };

/** Inline edit form rendered inside the bubble when editing. */
function InlineEdit({
  initial,
  onCancel,
  onSave,
  mine,
}: {
  initial: string;
  onCancel: () => void;
  onSave: (content: string) => void;
  mine: boolean;
}) {
  const [value, setValue] = React.useState(initial);
  const ref = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    ref.current?.focus();
    ref.current?.setSelectionRange(initial.length, initial.length);
    // auto-grow
    const el = ref.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    }
  }, [initial]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSave(value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <div className="my-0.5 space-y-1.5">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          const el = e.target;
          el.style.height = "auto";
          el.style.height = el.scrollHeight + "px";
        }}
        onKeyDown={handleKey}
        rows={1}
        className={cn(
          "w-full resize-none rounded-lg border bg-background/60 px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-wa-green/40",
          mine ? "border-bubble-out-foreground/20" : "border-border"
        )}
      />
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-2 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-black/10 dark:hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => onSave(value)}
          className="rounded-md bg-wa-green px-2.5 py-0.5 text-[11px] font-semibold text-white hover:opacity-90"
        >
          Save
        </button>
      </div>
      <p className="text-[9px] opacity-50">Enter to save · Esc to cancel</p>
    </div>
  );
}
