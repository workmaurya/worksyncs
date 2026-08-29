"use client";

import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScrollToBottomButtonProps {
  visible: boolean;
  onClick: () => void;
  unreadCount?: number;
  className?: string;
}

/** Floating circular button that appears when the user scrolls up in a chat. */
export function ScrollToBottomButton({
  visible,
  onClick,
  unreadCount = 0,
  className,
}: ScrollToBottomButtonProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.6, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 10 }}
          transition={{ duration: 0.15 }}
          onClick={onClick}
          aria-label="Scroll to latest messages"
          className={cn(
            "absolute bottom-3 right-3 z-20 grid size-10 place-items-center rounded-full border border-border bg-popover shadow-lg transition-colors hover:bg-accent",
            className
          )}
        >
          <ChevronDown className="size-5 text-muted-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-wa-green px-1 text-[10px] font-bold text-white shadow">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
