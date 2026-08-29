"use client";

import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  name?: string;
  className?: string;
}

/** WhatsApp-style "typing…" animated bubble shown above the input bar. */
export function TypingIndicator({ name, className }: TypingIndicatorProps) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.18 }}
        className={cn("flex items-end gap-2 px-2 sm:px-4", className)}
      >
        <div className="flex max-w-[70%] items-center gap-1.5 rounded-2xl rounded-bl-sm bg-bubble-in px-3 py-2 shadow-sm">
          {name && (
            <span className="mr-1 text-[11px] font-medium text-wa-teal dark:text-wa-green">
              {name}
            </span>
          )}
          <span className="flex items-center gap-0.5">
            <span className="typing-dot size-1.5 rounded-full bg-muted-foreground" />
            <span className="typing-dot size-1.5 rounded-full bg-muted-foreground" />
            <span className="typing-dot size-1.5 rounded-full bg-muted-foreground" />
          </span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
