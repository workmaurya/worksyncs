"use client";

import * as React from "react";
import { Camera, Pencil, ShieldCheck, Save, X } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/format";
import { getSocket } from "@/lib/socket";

interface Props {
  isAdmin: boolean;
}

export function GroupInfoPanel({ isAdmin }: Props) {
  const groupInfo = useChatStore((s) => s.groupInfo);
  const setGroupInfo = useChatStore((s) => s.setGroupInfo);
  const onlineUserIds = useAppStore((s) => s.onlineUserIds);
  const { toast } = useToast();

  const [editing, setEditing] = React.useState(false);
  const [name, setName] = React.useState(groupInfo.name);
  const [description, setDescription] = React.useState(groupInfo.description);
  const [avatarUrl, setAvatarUrl] = React.useState(groupInfo.avatarUrl);

  React.useEffect(() => {
    setName(groupInfo.name);
    setDescription(groupInfo.description);
    setAvatarUrl(groupInfo.avatarUrl);
  }, [groupInfo]);

  const save = () => {
    const next = {
      name: name.trim() || groupInfo.name,
      description: description.trim(),
      avatarUrl,
    };
    setGroupInfo(next);
    getSocket().emit("group:info:update", next);
    // persist to DB so fresh clients + offline users see the edits
    import("@/lib/persist").then(({ persistGroupInfo }) => persistGroupInfo(next));
    setEditing(false);
    toast({ title: "Group info updated", description: "Changes broadcast + saved." });
  };

  const cancel = () => {
    setName(groupInfo.name);
    setDescription(groupInfo.description);
    setAvatarUrl(groupInfo.avatarUrl);
    setEditing(false);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 700 * 1024) {
      toast({
        variant: "destructive",
        title: "Image too large",
        description: "Keep the group DP under 700KB.",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4 px-1 pb-4">
      {/* avatar + name */}
      <div className="flex flex-col items-center gap-2 py-2">
        <div className="relative">
          <Avatar className="size-24 border-2 border-primary/20">
            <AvatarImage src={avatarUrl} alt={groupInfo.name} />
            <AvatarFallback className="bg-wa-green/20 text-2xl">
              {groupInfo.name[0]}
            </AvatarFallback>
          </Avatar>
          {editing && (
            <label
              htmlFor="group-dp-upload"
              className="absolute -bottom-1 -right-1 grid size-8 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground shadow-md hover:scale-110"
            >
              <Camera className="size-4" />
            </label>
          )}
          <input
            id="group-dp-upload"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleUpload}
          />
        </div>

        {editing ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 text-center font-semibold"
          />
        ) : (
          <div className="text-center">
            <p className="font-semibold">{groupInfo.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {onlineUserIds.length} member{onlineUserIds.length === 1 ? "" : "s"} online
            </p>
          </div>
        )}

        {!isAdmin && !editing && (
          <span className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            <ShieldCheck className="size-3" /> Only admins can edit
          </span>
        )}
      </div>

      {/* description */}
      <div className="space-y-1.5">
        <Label className="text-xs uppercase tracking-wide text-muted-foreground">
          Description
        </Label>
        {editing ? (
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            maxLength={240}
            placeholder="Group description…"
          />
        ) : (
          <p className="rounded-lg bg-muted/40 p-3 text-sm">{groupInfo.description}</p>
        )}
      </div>

      {editing && (
        <div className="flex gap-2">
          <Button onClick={save} className="flex-1 bg-primary">
            <Save className="mr-2 size-4" /> Save
          </Button>
          <Button variant="ghost" onClick={cancel}>
            <X className="mr-1 size-4" /> Cancel
          </Button>
        </div>
      )}

      {!editing && isAdmin && (
        <Button variant="outline" className="w-full" onClick={() => setEditing(true)}>
          <Pencil className="mr-2 size-4" /> Edit group info
        </Button>
      )}

      {!editing && !isAdmin && (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
          You have view-only access to the group info.
        </div>
      )}
    </div>
  );
}
