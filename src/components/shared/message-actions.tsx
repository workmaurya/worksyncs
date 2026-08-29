"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Reply,
  Copy,
  Trash2,
  Check,
  Pencil,
  Pin,
  PinOff,
  Forward,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";

interface MessageActionsProps {
  message: ChatMessage;
  isMine: boolean;
  viewerIsAdmin: boolean;
  onReply: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onEdit?: () => void;
  onPin?: () => void;
  onForward?: () => void;
  /** anchor side so the menu doesn't overflow the viewport */
  side?: "left" | "right";
  /** controlled open state (for long-press gesture on the parent bubble) */
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
}

/**
 * WhatsApp-style action chevron. Always visible at reduced opacity so it's
 * reachable on touch / non-hover devices; full opacity on hover. Tap/click
 * opens a small popover with Reply / Forward / Edit (own text msgs) / Copy / Pin (admin) / Delete.
 */
export function MessageActions({
  message,
  isMine,
  viewerIsAdmin,
  onReply,
  onCopy,
  onDelete,
  onEdit,
  onPin,
  onForward,
  side = "right",
  externalOpen,
  onExternalOpenChange,
}: MessageActionsProps) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const open = externalOpen ?? internalOpen;
  const setOpen = (v: boolean) => {
    setInternalOpen(v);
    onExternalOpenChange?.(v);
  };
  const [copied, setCopied] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [open]);

  const canDelete = (viewerIsAdmin || isMine) && !message.deleted;
  const canEdit = isMine && message.type === "text" && !message.deleted && !!onEdit;
  const canPin = viewerIsAdmin && !message.deleted && !!onPin;

  const handleCopy = () => {
    const text = message.content || message.fileName || "";
    if (text) {
      navigator.clipboard?.writeText(text).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    }
    onCopy();
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Message actions"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className={cn(
          "grid size-7 place-items-center rounded-full text-muted-foreground transition-all hover:bg-accent hover:text-foreground",
          // Always visible at reduced opacity so touch/no-hover devices can reach it;
          // full opacity on hover/focus for discoverability.
          open ? "opacity-100 bg-accent" : "opacity-60 group-hover:opacity-100 focus:opacity-100"
        )}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <circle cx="3" cy="8" r="1.5" />
          <circle cx="8" cy="8" r="1.5" />
          <circle cx="13" cy="8" r="1.5" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 4 }}
            transition={{ duration: 0.12 }}
            className={cn(
              "absolute top-7 z-30 w-40 overflow-hidden rounded-xl border border-border bg-popover py-1 shadow-2xl",
              side === "right" ? "right-0" : "left-0"
            )}
          >
            <ActionItem icon={<Reply className="size-4" />} label="Reply" onClick={() => { onReply(); setOpen(false); }} />
            {!message.deleted && onForward && (
              <ActionItem
                icon={<Forward className="size-4" />}
                label="Forward"
                onClick={() => { onForward?.(); setOpen(false); }}
              />
            )}
            {canEdit && (
              <ActionItem
                icon={<Pencil className="size-4" />}
                label="Edit"
                onClick={() => { onEdit?.(); setOpen(false); }}
              />
            )}
            <ActionItem
              icon={copied ? <Check className="size-4 text-wa-green" /> : <Copy className="size-4" />}
              label={copied ? "Copied" : "Copy"}
              onClick={handleCopy}
            />
            {canPin && (
              <ActionItem
                icon={message.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
                label={message.pinned ? "Unpin" : "Pin"}
                onClick={() => { onPin?.(); setOpen(false); }}
              />
            )}
            {canDelete && (
              <ActionItem
                icon={<Trash2 className="size-4" />}
                label="Delete"
                danger
                onClick={() => { onDelete(); setOpen(false); }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ActionItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
        danger ? "text-destructive hover:bg-destructive/10" : "text-foreground"
      )}
    >
      {icon}
      {label}
    </button>
  );
}
