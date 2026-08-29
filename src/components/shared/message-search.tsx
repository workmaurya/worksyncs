"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, ArrowLeft, ArrowRight, FileText, Image as ImageIcon, Paperclip } from "lucide-react";
import { cn, formatTime, formatDayLabel } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useChatStore } from "@/lib/chat-store";

interface MessageSearchProps {
  thread: string;
  onJump: (m: ChatMessage) => void;
  className?: string;
}

/**
 * Inline message search bar. Queries /api/messages/search and shows a
 * scrollable results popover. Clicking a result calls onJump(message).
 */
export function MessageSearch({ thread, onJump, className }: MessageSearchProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<ChatMessage[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const profiles = useChatStore((s) => s.profiles);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = React.useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `/api/messages/search?q=${encodeURIComponent(q)}&thread=${encodeURIComponent(thread)}`
      );
      if (res.ok) {
        const data = await res.json();
        setResults(Array.isArray(data.results) ? data.results : []);
        setActiveIndex(0);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [thread]);

  const onType = (v: string) => {
    setQuery(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(v), 300);
  };

  const close = () => {
    setOpen(false);
    setQuery("");
    setResults([]);
  };

  const jumpTo = (m: ChatMessage) => {
    onJump(m);
    close();
  };

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "grid size-9 place-items-center rounded-full transition-colors",
          open ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent"
        )}
        aria-label="Search messages"
        title="Search messages"
      >
        <Search className="size-5" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-11 z-30 w-[min(90vw,28rem)] overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl"
          >
            {/* Search input */}
            <div className="flex items-center gap-2 border-b border-border p-2">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                autoFocus
                value={query}
                onChange={(e) => onType(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results.length > 0) {
                    jumpTo(results[activeIndex]);
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.min(i + 1, results.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) => Math.max(i - 1, 0));
                  } else if (e.key === "Escape") {
                    close();
                  }
                }}
                placeholder="Search messages…"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              {loading && (
                <div className="size-4 animate-spin rounded-full border-2 border-muted border-t-primary" />
              )}
              <button
                type="button"
                onClick={close}
                className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-accent"
                aria-label="Close search"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Results */}
            <div className="thin-scrollbar max-h-80 overflow-y-auto">
              {!query.trim() ? (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                  Type to search within this conversation.
                </p>
              ) : results.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                  {loading ? "Searching…" : `No results for "${query}"`}
                </p>
              ) : (
                <>
                  <div className="border-b border-border bg-muted/40 px-3 py-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {results.length} result{results.length === 1 ? "" : "s"}
                  </div>
                  {results.map((m, idx) => {
                    const profile = profiles[m.authorId];
                    const Icon =
                      m.type === "pdf" ? FileText : m.type === "image" ? ImageIcon : m.type === "file" ? Paperclip : null;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => jumpTo(m)}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={cn(
                          "flex w-full items-start gap-2 border-b border-border/50 p-2.5 text-left transition-colors last:border-0",
                          idx === activeIndex ? "bg-accent/60" : "hover:bg-accent/30"
                        )}
                      >
                        <Avatar className="size-7 shrink-0">
                          <AvatarImage src={profile?.avatarUrl} alt={m.authorName} />
                          <AvatarFallback className="bg-wa-teal/20 text-[10px]">
                            {m.authorName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-wa-teal dark:text-wa-green">
                              {m.authorName}
                            </span>
                            <span className="shrink-0 text-[9px] text-muted-foreground">
                              {formatDayLabel(m.timestamp)} {formatTime(m.timestamp)}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 flex items-center gap-1 text-xs text-muted-foreground">
                            {Icon && <Icon className="size-3 shrink-0" />}
                            <span className="truncate">
                              {m.type === "text"
                                ? m.content
                                : `${m.type.toUpperCase()}: ${m.fileName ?? ""}`}
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export { ArrowLeft, ArrowRight };
