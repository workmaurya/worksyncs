"use client";

import * as React from "react";
import { Send, AtSign, MessageCircle, Users, Sparkles } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { getSocket } from "@/lib/socket";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { uid } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";

/**
 * WhatsApp-style command bar. Typing `@group` redirects to the Group page and
 * `@dm` redirects to the DM page. Plain text posts a quick note to the group
 * (admins only — members get the restricted alert).
 */
export function CommandBar() {
  const currentUser = useAppStore((s) => s.currentUser)!;
  const setView = useAppStore((s) => s.setView);
  const pushNotification = useAppStore((s) => s.pushNotification);
  const { toast } = useToast();
  const [value, setValue] = React.useState("");
  const [focused, setFocused] = React.useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;

    // command routing
    if (v.toLowerCase().startsWith("@group")) {
      setView("group");
      toast({ title: "Opening Group workspace", description: "Redirected via @group command." });
      setValue("");
      return;
    }
    if (v.toLowerCase().startsWith("@dm")) {
      setView("dm");
      toast({ title: "Opening Direct Messages", description: "Redirected via @dm command." });
      setValue("");
      return;
    }

    // guardrail: members cannot post quick notes to the group
    if (currentUser.role !== "Admin" && currentUser.role !== "Head") {
      toast({
        variant: "destructive",
        title: "Action Restricted: Requires Admin Privileges",
        description: "Only admins can post to the group. Use DMs to message an admin.",
      });
      setValue("");
      return;
    }

    // admins can post a quick note that goes to the group
    const m: ChatMessage = {
      id: uid("m"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: v,
      type: "text",
      timestamp: Date.now(),
      reactions: [],
      thread: "group",
    };
    useChatStore.getState().addGroupMessage(m);
    getSocket().emit("group:message", m);
    pushNotification({
      id: `n-quick-${Date.now()}`,
      type: "system",
      title: "Quick note posted to group",
      body: v.slice(0, 80),
      timestamp: Date.now(),
      read: false,
      actorId: currentUser.id,
    });
    toast({ title: "Posted to group", description: v.slice(0, 60) });
    setValue("");
  };

  return (
    <form onSubmit={submit} className="relative">
      <div
        className={cn(
          "flex items-center gap-2 rounded-2xl border bg-card p-1.5 pl-4 shadow-sm transition-all",
          focused ? "border-primary ring-2 ring-primary/20" : "border-border"
        )}
      >
        <AtSign className="size-4 shrink-0 text-muted-foreground" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Type @group or @dm to switch page…"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          aria-label="Command bar"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow transition-all hover:opacity-90 disabled:opacity-40"
          aria-label="Send"
        >
          <Send className="size-4" />
        </button>
      </div>

      {/* hint chips */}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <HintChip icon={<MessageCircle className="size-3" />} label="@group" onClick={() => { setValue("@group "); }} />
        <HintChip icon={<Users className="size-3" />} label="@dm" onClick={() => { setValue("@dm "); }} />
        {currentUser.role === "Admin" && (
          <span className="flex items-center gap-1 rounded-full bg-wa-green/10 px-2 py-0.5 text-[10px] font-medium text-wa-green-dark dark:text-wa-green">
            <Sparkles className="size-3" /> You can post quick notes
          </span>
        )}
      </div>
    </form>
  );
}

function HintChip({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-accent"
    >
      {icon}
      {label}
    </button>
  );
}
