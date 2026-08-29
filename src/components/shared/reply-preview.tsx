"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, CornerUpLeft, FileText, Image as ImageIcon, Paperclip } from "lucide-react";
import type { MessageReply } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ReplyPreviewProps {
  reply: MessageReply | null;
  onCancel: () => void;
  className?: string;
}

/** WhatsApp-style quoted reply chip shown above the message input. */
export function ReplyPreview({ reply, onCancel, className }: ReplyPreviewProps) {
  return (
    <AnimatePresence>
      {reply && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.15 }}
          className={cn("overflow-hidden", className)}
        >
          <div className="flex items-stretch gap-2 rounded-lg border border-border bg-muted/50 p-2">
            <div className="w-1 shrink-0 rounded-full bg-wa-green" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <CornerUpLeft className="size-3 text-wa-green-dark dark:text-wa-green" />
                <span className="text-xs font-semibold text-wa-teal dark:text-wa-green">
                  {reply.authorName}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                {reply.type === "pdf" && <FileText className="size-3 shrink-0" />}
                {reply.type === "image" && <ImageIcon className="size-3 shrink-0" />}
                {reply.type === "file" && <Paperclip className="size-3 shrink-0" />}
                <span className="truncate">
                  {reply.type === "pdf" || reply.type === "file" || reply.type === "image"
                    ? reply.fileName || reply.content || "attachment"
                    : reply.content || ""}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="grid size-6 shrink-0 place-items-center self-start rounded-full text-muted-foreground hover:bg-accent"
              aria-label="Cancel reply"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Inline quoted preview rendered at the top of a message bubble. */
export function QuotedReply({ reply }: { reply: MessageReply }) {
  const Icon =
    reply.type === "pdf"
      ? FileText
      : reply.type === "image"
        ? ImageIcon
        : reply.type === "file"
          ? Paperclip
          : null;
  return (
    <div className="mb-1.5 flex items-stretch gap-1.5 overflow-hidden rounded-md bg-black/10 dark:bg-white/10">
      <div className="w-1 shrink-0 bg-wa-green" />
      <div className="min-w-0 flex-1 px-2 py-1">
        <p className="truncate text-[11px] font-semibold text-wa-teal dark:text-wa-green">
          {reply.authorName}
        </p>
        <p className="flex items-center gap-1 truncate text-xs opacity-80">
          {Icon && <Icon className="size-3 shrink-0" />}
          <span className="truncate">
            {reply.type === "pdf" || reply.type === "file" || reply.type === "image"
              ? reply.fileName || reply.content || "attachment"
              : reply.content || ""}
          </span>
        </p>
      </div>
    </div>
  );
}
