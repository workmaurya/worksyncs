"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { WHATSAPP_REACTIONS } from "@/lib/types";

interface ReactionBarProps {
  onReact: (emoji: string) => void;
  className?: string;
}

const EXTRA_EMOJIS = ["🔥", "🎉", "💯", "👏", "😍", "🤔"];

export function ReactionBar({ onReact, className }: ReactionBarProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-0.5 rounded-full border border-border bg-popover/95 p-1 shadow-xl backdrop-blur",
        className
      )}
      role="toolbar"
      aria-label="React with emoji"
    >
      {[...WHATSAPP_REACTIONS, ...EXTRA_EMOJIS].map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onReact(emoji)}
          className="grid size-8 place-items-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-accent active:scale-95"
          aria-label={`React ${emoji}`}
        >
          <span aria-hidden>{emoji}</span>
        </button>
      ))}
    </div>
  );
}

interface ReactionBadgesProps {
  reactions: { emoji: string; userIds: string[] }[];
  currentUserId: string;
  onToggle: (emoji: string) => void;
  className?: string;
}

export function ReactionBadges({ reactions, currentUserId, onToggle, className }: ReactionBadgesProps) {
  if (reactions.length === 0) return null;
  return (
    <div className={cn("mt-1 flex flex-wrap items-center gap-1", className)}>
      {reactions.map((r) => {
        const mine = r.userIds.includes(currentUserId);
        return (
          <button
            key={r.emoji}
            type="button"
            onClick={() => onToggle(r.emoji)}
            className={cn(
              "reaction-pop flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors",
              mine
                ? "border-wa-green/60 bg-wa-green/15 text-foreground"
                : "border-border bg-muted/70 text-muted-foreground hover:bg-accent"
            )}
            title={r.userIds.join(", ")}
          >
            <span className="text-sm" aria-hidden>{r.emoji}</span>
            <span className="tabular-nums">{r.userIds.length}</span>
          </button>
        );
      })}
    </div>
  );
}
