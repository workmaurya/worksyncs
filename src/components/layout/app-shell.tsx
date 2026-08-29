"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageCircle,
  Users,
  Home as HomeIcon,
  Bell,
  Moon,
  Sun,
  LogOut,
  MoreVertical,
  WifiOff,
  Wifi,
  Settings as SettingsIcon,
  Info,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useRealtimeChat } from "@/lib/use-realtime-chat";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ProfileModal } from "@/components/shared/profile-modal";
import { HomeDashboard } from "@/components/home/home-dashboard";
import { GroupWorkspace } from "@/components/group/group-workspace";
import { DmPage } from "@/components/dm/dm-page";

export function AppShell() {
  const { theme, setTheme } = useTheme();
  const currentUser = useAppStore((s) => s.currentUser)!;
  const view = useAppStore((s) => s.view);
  const setView = useAppStore((s) => s.setView);
  const logout = useAppStore((s) => s.logout);
  const setProfileModalOpen = useAppStore((s) => s.setProfileModalOpen);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationsRead = useAppStore((s) => s.markNotificationsRead);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const profile = useChatStore((s) => s.profiles[currentUser.id]);
  const dmThreads = useChatStore((s) => s.dmThreads);
  const [connected, setConnected] = React.useState(false);

  // total unread across all DM threads (for tab badges)
  const dmUnread = dmThreads.reduce((sum, t) => sum + (t.unread || 0), 0);

  // wire realtime chat once
  useRealtimeChat(currentUser.id, currentUser.name, currentUser.role);

  React.useEffect(() => {
    let mounted = true;
    const check = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (!res.ok) return;
        const data = await res.json();
        if (mounted && Array.isArray(data.notifications)) {
          // merge: keep notifications not already known
          useAppStore.setState((s) => {
            const existing = new Set(s.notifications.map((n) => n.id));
            const fresh = data.notifications.filter(
              (n: { id: string }) => !existing.has(n.id)
            );
            return {
              notifications: [...s.notifications, ...fresh].sort(
                (a, b) => b.timestamp - a.timestamp
              ),
            };
          });
        }
      } catch {
        /* ignore */
      }
    };
    check();
    return () => {
      mounted = false;
    };
  }, []);

  // track socket connection state
  React.useEffect(() => {
    let socket: ReturnType<typeof import("@/lib/socket").getSocket> | null = null;
    let mounted = true;
    (async () => {
      const { getSocket } = await import("@/lib/socket");
      socket = getSocket();
      const sync = () => mounted && setConnected(socket?.connected ?? false);
      sync();
      socket.on("connect", sync);
      socket.on("disconnect", sync);
    })();
    return () => {
      mounted = false;
      if (socket) {
        socket.off("connect");
        socket.off("disconnect");
      }
    };
  }, []);

  const unread = notifications.filter((n) => !n.read).length;

  const tabs = [
    { id: "home" as const, label: "Home", icon: HomeIcon },
    { id: "group" as const, label: "Group", icon: MessageCircle },
    { id: "dm" as const, label: "DMs", icon: Users },
  ];

  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Top header */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between border-b border-border bg-primary px-2 text-primary-foreground shadow-sm sm:px-4">
        <div className="flex items-center gap-2">
          <div className="grid size-9 place-items-center rounded-lg bg-white/15">
            <MessageCircle className="size-5" />
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-tight">Group Workspace</p>
            <p className="text-[10px] leading-tight opacity-80">
              {onlineUserIds.length} online
            </p>
          </div>
        </div>

        {/* desktop tabs */}
        <nav className="hidden items-center gap-1 rounded-full bg-black/15 p-1 sm:flex">
          {tabs.map((t) => {
            const badge =
              t.id === "home" ? unread : t.id === "dm" ? dmUnread : 0;
            return (
              <button
                key={t.id}
                onClick={() => setView(t.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  view === t.id ? "bg-white text-primary shadow" : "text-white/80 hover:bg-white/10"
                )}
              >
                <t.icon className="size-4" />
                {t.label}
                {badge > 0 && (
                  <span
                    className={cn(
                      "ml-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white",
                      t.id === "home" ? "bg-rose-500" : "bg-wa-green"
                    )}
                  >
                    {badge > 99 ? "99+" : badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          {/* connection pill */}
          <span
            className={cn(
              "mr-1 hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium sm:flex",
              connected ? "bg-wa-green/30 text-white" : "bg-rose-500/30 text-white"
            )}
            title={connected ? "Realtime connected" : "Offline"}
          >
            {connected ? <Wifi className="size-3" /> : <WifiOff className="size-3" />}
            {connected ? "live" : "off"}
          </span>

          {/* notifications */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                className="relative grid size-9 place-items-center rounded-full hover:bg-white/15"
                aria-label="Notifications"
                onClick={markNotificationsRead}
              >
                <Bell className="size-4" />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0" align="end">
              <div className="border-b p-3">
                <p className="text-sm font-semibold">Notifications</p>
              </div>
              <div className="thin-scrollbar max-h-96 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted-foreground">
                    No notifications yet
                  </p>
                ) : (
                  notifications.slice(0, 30).map((n) => (
                    <div
                      key={n.id}
                      className="border-b px-3 py-2 last:border-0 hover:bg-accent/40"
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className={cn(
                            "mt-1 size-2 shrink-0 rounded-full",
                            n.type === "homework"
                              ? "bg-amber-500"
                              : n.type === "assignment"
                                ? "bg-rose-500"
                                : n.type === "dm"
                                  ? "bg-wa-green"
                                  : "bg-muted-foreground"
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{n.title}</p>
                          <p className="text-xs text-muted-foreground">{n.body}</p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground/70">
                            {new Date(n.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* profile + three-dot menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2 hover:bg-white/15"
                aria-label="Account menu"
              >
                <Avatar className="size-7 border border-white/30">
                  <AvatarImage src={profile?.avatarUrl} alt={currentUser.name} />
                  <AvatarFallback className="bg-white/20 text-xs text-white">
                    {currentUser.name[0]}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden text-xs font-medium sm:inline">{currentUser.name}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{currentUser.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {currentUser.role}
                  </span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setProfileModalOpen(true)}>
                <Info className="mr-2 size-4" /> Edit profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? (
                  <Sun className="mr-2 size-4" />
                ) : (
                  <Moon className="mr-2 size-4" />
                )}
                Toggle {theme === "dark" ? "light" : "dark"} mode
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setView("home");
                }}
              >
                <HomeIcon className="mr-2 size-4" /> Home dashboard
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={logout}
              >
                <LogOut className="mr-2 size-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* mobile tab bar */}
      <nav className="z-10 flex shrink-0 items-center justify-around border-b border-border bg-card px-1 py-1 sm:hidden">
        {tabs.map((t) => {
          const badge =
            t.id === "home" ? unread : t.id === "dm" ? dmUnread : 0;
          return (
            <button
              key={t.id}
              onClick={() => setView(t.id)}
              className={cn(
                "relative flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors",
                view === t.id ? "text-primary" : "text-muted-foreground"
              )}
            >
              <t.icon className="size-5" />
              {t.label}
              {badge > 0 && (
                <span className="absolute right-2 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-wa-green px-1 text-[9px] font-bold text-white">
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main view */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0"
          >
            {view === "home" && <HomeDashboard />}
            {view === "group" && <GroupWorkspace />}
            {view === "dm" && <DmPage />}
          </motion.div>
        </AnimatePresence>
      </main>

      <ProfileModal />
    </div>
  );
}

export { SettingsIcon, Switch, Badge, Button };
