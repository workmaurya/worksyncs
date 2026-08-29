"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Pin, X, ChevronDown, ChevronUp } from "lucide-react";
import { cn, formatTime } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";
import { useChatStore } from "@/lib/chat-store";

interface PinnedMessagesBarProps {
  messages: ChatMessage[];
  onJump?: (m: ChatMessage) => void;
  className?: string;
}

/**
 * Collapsible banner shown at the top of the chat area when there are
 * admin-pinned messages. Shows the most recent pinned message with a
 * count badge; expand to see all pinned messages.
 */
export function PinnedMessagesBar({ messages, onJump, className }: PinnedMessagesBarProps) {
  const [expanded, setExpanded] = React.useState(false);
  const profiles = useChatStore((s) => s.profiles);
  const pinned = messages.filter((m) => m.pinned && !m.deleted);

  if (pinned.length === 0) return null;
  const latest = pinned[pinned.length - 1];

  return (
    <div className={cn("z-10 border-b border-amber-200/60 bg-amber-50 dark:border-amber-500/20 dark:bg-amber-500/[0.07]", className)}>
      <div className="flex items-center gap-2 px-3 py-1.5">
        <Pin className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="truncate text-xs text-amber-900 dark:text-amber-200">
            <span className="font-semibold">{latest.authorName}:</span>{" "}
            {latest.type === "text"
              ? latest.content
              : latest.type === "pdf"
                ? `PDF: ${latest.fileName}`
                : latest.type === "file"
                  ? `File: ${latest.fileName}`
                  : latest.type === "image"
                    ? "Image"
                    : "message"}
          </span>
          {pinned.length > 1 && (
            <span className="shrink-0 rounded-full bg-amber-200/70 px-1.5 py-px text-[9px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              {pinned.length}
            </span>
          )}
        </button>
        {pinned.length > 1 && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="grid size-5 shrink-0 place-items-center rounded text-amber-600 hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-500/15"
            aria-label={expanded ? "Collapse pinned" : "Expand pinned"}
          >
            {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </button>
        )}
        {onJump && (
          <button
            type="button"
            onClick={() => onJump(latest)}
            className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-500/15"
          >
            Jump
          </button>
        )}
      </div>

      <AnimatePresence>
        {expanded && pinned.length > 1 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-amber-200/60 dark:border-amber-500/20"
          >
            <div className="thin-scrollbar max-h-40 overflow-y-auto px-3 py-1.5">
              {[...pinned].reverse().map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onJump?.(m)}
                  className="block w-full border-b border-amber-200/40 py-1 text-left last:border-0 dark:border-amber-500/10"
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="shrink-0 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                      {m.authorName}
                    </span>
                    <span className="text-[9px] text-amber-700/60 dark:text-amber-400/60">
                      {formatTime(m.timestamp)}
                    </span>
                  </div>
                  <p className="truncate text-xs text-amber-900 dark:text-amber-200">
                    {m.type === "text"
                      ? m.content
                      : `${m.type.toUpperCase()}: ${m.fileName ?? ""}`}
                  </p>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export { X };
