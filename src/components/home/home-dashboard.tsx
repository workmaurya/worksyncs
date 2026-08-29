"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Bell,
  BookOpen,
  AlertCircle,
  Info,
  MessageSquare,
  Heart,
  Send,
  ArrowRight,
  Sparkles,
  MessageCircle,
  Users,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CommandBar } from "@/components/home/command-bar";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { USERS } from "@/lib/auth";

export function HomeDashboard() {
  const currentUser = useAppStore((s) => s.currentUser)!;
  const setProfileModalOpen = useAppStore((s) => s.setProfileModalOpen);
  const setView = useAppStore((s) => s.setView);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationsRead = useAppStore((s) => s.markNotificationsRead);
  const profile = useChatStore((s) => s.profiles[currentUser.id]);
  const groupMessages = useChatStore((s) => s.groupMessages);

  React.useEffect(() => {
    const t = setTimeout(markNotificationsRead, 1500);
    return () => clearTimeout(t);
  }, [markNotificationsRead]);

  const recentGroupMessages = groupMessages.slice(-3).reverse();

  return (
    <div className="thin-scrollbar h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl space-y-5 p-4 pb-10 sm:p-6">
        {/* Profile hero */}
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-primary to-wa-green-dark p-0 text-primary-foreground shadow-lg">
          <div className="relative p-5 sm:p-6">
            <div className="pointer-events-none absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
            <div className="relative flex items-center gap-4">
              <button
                onClick={() => setProfileModalOpen(true)}
                className="group relative"
                aria-label="Edit profile"
              >
                <Avatar className="size-16 border-2 border-white/40 shadow-md transition-transform group-hover:scale-105 sm:size-20">
                  <AvatarImage src={profile?.avatarUrl} alt={currentUser.name} />
                  <AvatarFallback className="bg-white/20 text-2xl">
                    {currentUser.name[0]}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full bg-white text-primary shadow-md">
                  <Sparkles className="size-3.5" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-wider opacity-80">Welcome back</p>
                <h1 className="truncate text-xl font-bold sm:text-2xl">{currentUser.name}</h1>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge className="bg-white/20 text-white hover:bg-white/30">
                    {currentUser.role}
                  </Badge>
                  <p className="line-clamp-1 text-xs opacity-90">{profile?.bio}</p>
                </div>
              </div>
              <button
                onClick={() => setProfileModalOpen(true)}
                className="hidden shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25 sm:block"
              >
                Edit profile
              </button>
            </div>
          </div>
        </Card>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-3">
          <StatCard
            icon={<MessageSquare className="size-4" />}
            label="Group posts"
            value={groupMessages.filter((m) => m.type !== "system").length}
            accent="text-wa-green-dark dark:text-wa-green"
            onClick={() => setView("group")}
          />
          <StatCard
            icon={<Bell className="size-4" />}
            label="Alerts"
            value={notifications.length}
            accent="text-amber-600"
          />
          {(currentUser.role === "Head" || currentUser.role === "Admin") && (
            <StatCard
              icon={<BookOpen className="size-4" />}
              label="Members"
              value={USERS.length}
              accent="text-sky-600"
            />
          )}
        </div>

        {/* Quick navigation */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setView("group")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-left shadow-sm transition-all hover:shadow-md hover:border-wa-green/40"
          >
            <div className="grid size-10 place-items-center rounded-lg bg-wa-green/10">
              <MessageCircle className="size-5 text-wa-green-dark dark:text-wa-green" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Group Chat</p>
              <p className="truncate text-[11px] text-muted-foreground">Open workspace</p>
            </div>
            <ArrowRight className="ml-auto size-4 text-muted-foreground" />
          </button>
          <button
            onClick={() => setView("dm")}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-left shadow-sm transition-all hover:shadow-md hover:border-wa-green/40"
          >
            <div className="grid size-10 place-items-center rounded-lg bg-sky-500/10">
              <Users className="size-5 text-sky-600" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Direct Messages</p>
              <p className="truncate text-[11px] text-muted-foreground">Open inbox</p>
            </div>
            <ArrowRight className="ml-auto size-4 text-muted-foreground" />
          </button>
        </div>

        {/* Recent group activity */}
        {recentGroupMessages.length > 0 && (
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <MessageSquare className="size-4 text-primary" />
                Recent group activity
              </h3>
              <button
                onClick={() => setView("group")}
                className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Open group <ArrowRight className="size-3" />
              </button>
            </div>
            <div className="space-y-2">
              {recentGroupMessages.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start gap-2 rounded-lg bg-muted/40 p-2"
                >
                  <Avatar className="size-7 shrink-0">
                    <AvatarImage
                      src={useChatStore.getState().profiles[m.authorId]?.avatarUrl}
                      alt={m.authorName}
                    />
                    <AvatarFallback className="text-xs">{m.authorName[0]}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">{m.authorName}</p>
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {m.type === "pdf"
                        ? `📎 PDF: ${m.fileName}`
                        : m.type === "file"
                          ? `📎 File: ${m.fileName}`
                          : m.content}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {formatRelative(m.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Notification feed */}
        <Card className="p-0">
          <div className="flex items-center justify-between border-b p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="size-4 text-amber-500" />
              Notification feed
            </h3>
            <Badge variant="secondary" className="text-[10px]">
              {notifications.length} total
            </Badge>
          </div>
          <div className="divide-y">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                <div className="grid size-12 place-items-center rounded-full bg-muted">
                  <Bell className="size-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium">No notifications yet</p>
                <p className="text-xs text-muted-foreground">
                  System logs, homework posts and alerts will appear here.
                </p>
              </div>
            ) : (
              notifications.map((n) => <NotificationRow key={n.id} n={n} />)
            )}
          </div>
        </Card>

        {/* Command bar */}
        <CommandBar />
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: string;
  onClick?: () => void;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center gap-1 p-3 text-center",
        onClick && "cursor-pointer transition-colors hover:bg-accent/40"
      )}
      onClick={onClick}
    >
      <span className={accent}>{icon}</span>
      <span className="text-2xl font-bold tabular-nums">{value}</span>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </Card>
  );
}

const ICONS = {
  system: Info,
  homework: BookOpen,
  assignment: AlertCircle,
  dm: MessageSquare,
  reaction: Heart,
} as const;

const COLORS: Record<string, string> = {
  system: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  homework: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
  assignment: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  dm: "bg-wa-green/15 text-wa-green-dark dark:text-wa-green",
  reaction: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400",
};

function NotificationRow({
  n,
}: {
  n: {
    id: string;
    type: keyof typeof ICONS | string;
    title: string;
    body: string;
    timestamp: number;
    read: boolean;
    actorId?: string;
  };
}) {
  const Icon = (ICONS as any)[n.type] ?? Bell;
  const profiles = useChatStore.getState().profiles;
  const actor = n.actorId ? profiles[n.actorId] : undefined;
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      className={cn("flex items-start gap-3 p-4", !n.read && "bg-primary/[0.03]")}
    >
      <div className={cn("grid size-9 shrink-0 place-items-center rounded-full", COLORS[n.type] ?? COLORS.system)}>
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{n.title}</p>
          {!n.read && <span className="size-2 shrink-0 rounded-full bg-primary" />}
        </div>
        <p className="text-xs text-muted-foreground">{n.body}</p>
        <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground/70">
          <span>{formatRelative(n.timestamp)}</span>
          {actor && (
            <>
              <span>·</span>
              <span>by {actor ? "you" : "system"}</span>
            </>
          )}
        </div>
      </div>
      {n.type === "homework" && <BookOpen className="size-4 shrink-0 text-amber-500" />}
    </motion.div>
  );
}

export { Send };
