"use client";

import { motion, AnimatePresence } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScrollToTopButtonProps {
  visible: boolean;
  onClick: () => void;
  unreadCount?: number;
  className?: string;
}

/** Floating button that appears when scrolled up, to jump back to the latest. */
export function ScrollToTopButton({
  visible,
  onClick,
  className,
}: ScrollToTopButtonProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          initial={{ opacity: 0, scale: 0.6, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: -10 }}
          transition={{ duration: 0.15 }}
          onClick={onClick}
          aria-label="Scroll to latest messages"
          className={cn(
            "absolute bottom-3 left-1/2 z-20 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-border bg-popover shadow-lg transition-colors hover:bg-accent",
            className
          )}
        >
          <ChevronUp className="size-5 text-muted-foreground" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
