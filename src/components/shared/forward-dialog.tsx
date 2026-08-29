"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Forward, Search, ShieldCheck, Check, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { USERS, ADMINS } from "@/lib/auth";
import { useChatStore } from "@/lib/chat-store";
import { useAppStore } from "@/lib/store";
import type { ChatMessage } from "@/lib/types";

interface ForwardDialogProps {
  message: ChatMessage | null;
  onClose: () => void;
  onForward: (recipientId: string) => void;
}

/**
 * Modal for picking a recipient to forward a message to. Members can only
 * forward to admins (same DM restriction as the rest of the app).
 */
export function ForwardDialog({ message, onClose, onForward }: ForwardDialogProps) {
  const currentUser = useAppStore((s) => s.currentUser);
  const profiles = useChatStore((s) => s.profiles);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const [search, setSearch] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  if (!message || !currentUser) return null;

  const isAdmin = currentUser.role === "Admin" || currentUser.role === "Head";
  // Members can only forward to admins; admins can forward to anyone
  const contacts = (isAdmin ? USERS : ADMINS).filter(
    (u) => u.id !== currentUser.id
  );
  const filtered = contacts.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSend = () => {
    if (selectedId) {
      onForward(selectedId);
      setSelectedId(null);
      setSearch("");
      onClose();
    }
  };

  const handleClose = () => {
    setSelectedId(null);
    setSearch("");
    onClose();
  };

  return (
    <Dialog open={!!message} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Forward className="size-4" /> Forward message
          </DialogTitle>
          <DialogDescription>
            Send this message to a direct-message thread. The recipient will
            see it as a forwarded message from you.
          </DialogDescription>
        </DialogHeader>

        {/* Preview of the message being forwarded */}
        <div className="rounded-xl border border-border bg-muted/40 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Forwarding
          </p>
          <p className="mt-1 line-clamp-3 text-sm">
            {message.type === "text"
              ? message.content
              : message.type === "pdf"
                ? `📎 PDF: ${message.fileName}`
                : message.type === "image"
                  ? "📷 Image"
                  : message.type === "audio"
                    ? "🎤 Voice note"
                    : message.type === "file"
                      ? `📎 File: ${message.fileName}`
                      : "message"}
          </p>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5">
          <Search className="size-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        {/* Contacts */}
        <div className="thin-scrollbar max-h-60 space-y-0.5 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No contacts match.
            </p>
          ) : (
            filtered.map((c) => {
              const profile = profiles[c.id];
              const online = onlineUserIds.includes(c.id);
              const selected = selectedId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors",
                    selected ? "bg-wa-green/15 ring-1 ring-wa-green/40" : "hover:bg-accent"
                  )}
                >
                  <div className="relative">
                    <Avatar className="size-9">
                      <AvatarImage src={profile?.avatarUrl} alt={c.name} />
                      <AvatarFallback className="bg-wa-teal/20 text-xs">
                        {c.name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <span
                      className={cn(
                        "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card",
                        online ? "bg-wa-green" : "bg-muted-foreground/40"
                      )}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-sm font-medium">{c.name}</p>
                      {c.role === "Admin" && (
                        <ShieldCheck className="size-3 text-amber-500" />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {online ? "online" : "offline"} · {c.role}
                    </p>
                  </div>
                  {selected && (
                    <Check className="size-4 shrink-0 text-wa-green" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={handleClose}>
            <X className="mr-1 size-4" /> Cancel
          </Button>
          <Button onClick={handleSend} disabled={!selectedId} className="bg-primary">
            <Forward className="mr-1 size-4" /> Forward
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { motion };
