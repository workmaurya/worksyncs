"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  EyeOff,
  Crown,
  Shield,
  User as UserIcon,
  Lock,
  UserPlus,
  Trash2,
  X,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { USERS, canSeePassword, addUser, removeUser } from "@/lib/auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { Role } from "@/lib/types";

interface Props {
  viewerRole: Role;
}

const ROLE_ICON = { Head: Crown, Admin: Shield, Member: UserIcon };
const ROLE_COLOR = { Head: "text-amber-500", Admin: "text-wa-green-dark dark:text-wa-green", Member: "text-muted-foreground" };
const ROLE_BADGE = {
  Head: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
  Admin: "bg-wa-green/15 text-wa-green-dark dark:text-wa-green",
  Member: "bg-muted text-muted-foreground",
};

export function GroupRoster({ viewerRole }: Props) {
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const profiles = useChatStore((s) => s.profiles);
  const { toast } = useToast();
  const [, forceUpdate] = React.useReducer((x) => x + 1, 0);
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newPwd, setNewPwd] = React.useState("");
  const [newRole, setNewRole] = React.useState<Role>("Member");

  // Members can't see the roster at all
  if (viewerRole === "Member") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <div className="grid size-12 place-items-center rounded-full bg-muted">
          <Lock className="size-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium">Roster access restricted</p>
        <p className="text-xs text-muted-foreground">
          Only Head and Admins can view the member list.
        </p>
      </div>
    );
  }

  const roleOrder: Record<Role, number> = { Head: 0, Admin: 1, Member: 2 };
  const sorted = [...USERS].sort((a, b) => {
    if (a.role !== b.role) return roleOrder[a.role] - roleOrder[b.role];
    return a.name.localeCompare(b.name);
  });

  const handleAddUser = () => {
    if (!newName.trim() || !newPwd.trim()) {
      toast({ variant: "destructive", title: "Missing fields", description: "Name and password are required." });
      return;
    }
    if (newPwd.length < 4) {
      toast({ variant: "destructive", title: "Password too short", description: "Use at least 4 characters." });
      return;
    }
    // check for duplicate name
    if (USERS.some((u) => u.name.toLowerCase() === newName.trim().toLowerCase())) {
      toast({ variant: "destructive", title: "Name already exists", description: "A user with this name already exists." });
      return;
    }
    addUser(newName.trim(), newPwd.trim(), newRole);
    toast({ title: "User added", description: `${newName.trim()} added as ${newRole}.` });
    setNewName("");
    setNewPwd("");
    setNewRole("Member");
    setShowAddForm(false);
    forceUpdate();
  };

  const handleRemoveUser = (id: string, name: string) => {
    const ok = removeUser(id);
    if (ok) {
      toast({ title: "User removed", description: `${name} has been removed.` });
      forceUpdate();
    } else {
      toast({ variant: "destructive", title: "Cannot remove", description: "The Head cannot be removed." });
    }
  };

  return (
    <div className="space-y-1 px-1 pb-4">
      <div className="mb-2 flex items-center justify-between px-1">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Members · {USERS.length}
        </h4>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground">
            {onlineUserIds.length} online
          </span>
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1 px-2 text-[11px]"
            onClick={() => setShowAddForm((s) => !s)}
          >
            <UserPlus className="size-3" /> Add
          </Button>
        </div>
      </div>

      {/* Add user form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mb-2 rounded-xl border border-border bg-muted/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Add new member</p>
                <button onClick={() => setShowAddForm(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="size-3.5" />
                </button>
              </div>
              <Input
                placeholder="Full name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-9 text-sm"
              />
              <Input
                placeholder="4-digit PIN"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="h-9 text-sm"
                inputMode="numeric"
                maxLength={4}
              />
              <div className="flex items-center gap-2">
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="h-9 flex-1 rounded-md border border-border bg-background px-2 text-sm outline-none"
                >
                  <option value="Member">Member</option>
                  <option value="Admin">Admin</option>
                  {viewerRole === "Head" && <option value="Head">Head</option>}
                </select>
                <Button size="sm" className="h-9 gap-1" onClick={handleAddUser}>
                  <UserPlus className="size-3.5" /> Add user
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {sorted.map((u) => {
        const profile = profiles[u.id] ?? { userId: u.id, bio: u.bio, avatarUrl: u.avatarUrl };
        const online = onlineUserIds.includes(u.id);
        const RoleIcon = ROLE_ICON[u.role];
        const canSee = canSeePassword(viewerRole, u.role);
        const canRemove = u.role !== "Head" && (viewerRole === "Head" || (viewerRole === "Admin" && u.role === "Member"));
        return (
          <div
            key={u.id}
            className={cn(
              "flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-accent/40 group",
              online && "bg-wa-green/[0.04]"
            )}
          >
            <div className="relative">
              <Avatar className="size-10">
                <AvatarImage src={profile.avatarUrl} alt={u.name} />
                <AvatarFallback className="bg-wa-teal/20 text-sm">{u.name[0]}</AvatarFallback>
              </Avatar>
              <span
                className={cn(
                  "absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-card",
                  online ? "bg-wa-green" : "bg-muted-foreground/40"
                )}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-medium">{u.name}</p>
                <RoleIcon className={cn("size-3.5", ROLE_COLOR[u.role])} aria-label={u.role} />
              </div>
              <p className="line-clamp-1 text-[11px] text-muted-foreground">
                {online ? "online" : "offline"} · {profile.bio || u.role}
              </p>
            </div>
            <PasswordCell password={u.password} canSee={canSee} role={u.role} />
            {canRemove && (
              <button
                onClick={() => handleRemoveUser(u.id, u.name)}
                className="grid size-7 shrink-0 place-items-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                aria-label="Remove user"
                title="Remove user"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        );
      })}

      <p className="mt-3 px-1 text-[10px] text-muted-foreground/70">
        {viewerRole === "Head"
          ? "As Head, you can see all PINs, add/remove users, and manage the login list."
          : "As Admin, you can see member PINs and add/remove members."}
      </p>
    </div>
  );
}

function PasswordCell({ password, canSee, role }: { password: string; canSee: boolean; role: Role }) {
  const [revealed, setRevealed] = React.useState(false);
  return (
    <div className="flex shrink-0 items-center gap-1">
      <span className="font-mono text-sm tabular-nums">
        {canSee ? (revealed ? password : "••••") : "••••"}
      </span>
      {canSee && (
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="grid size-6 place-items-center rounded text-muted-foreground hover:bg-accent"
          aria-label={revealed ? "Hide password" : "Show password"}
          title={revealed ? "Hide PIN" : "Show PIN"}
        >
          {revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </button>
      )}
      <span className={cn("ml-1 hidden rounded px-1 py-px text-[9px] font-bold uppercase sm:inline", ROLE_BADGE[role])}>
        {role === "Head" ? "Head" : role === "Admin" ? "Adm" : "Mem"}
      </span>
    </div>
  );
}
