"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Camera, ShieldCheck, Loader2, RotateCcw } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getSocket } from "@/lib/socket";
import { USERS } from "@/lib/auth";

export function ProfileModal() {
  const open = useAppStore((s) => s.profileModalOpen);
  const setOpen = useAppStore((s) => s.setProfileModalOpen);
  const currentUser = useAppStore((s) => s.currentUser);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const profile = useChatStore((s) => (currentUser ? s.profiles[currentUser.id] : undefined));
  const setProfile = useChatStore((s) => s.setProfile);
  const { toast } = useToast();

  const [bio, setBio] = React.useState("");
  const [avatarUrl, setAvatarUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open && currentUser) {
      setBio(profile?.bio ?? currentUser.bio ?? "");
      setAvatarUrl(profile?.avatarUrl ?? currentUser.avatarUrl ?? "");
    }
  }, [open, currentUser?.id]);

  if (!currentUser) return null;

  const save = async () => {
    setSaving(true);
    try {
      const patch = { bio: bio.trim(), avatarUrl: avatarUrl.trim() };
      setProfile(currentUser.id, patch);
      updateProfile(patch);
      // broadcast to other clients
      const socket = getSocket();
      socket.emit("profile:update", { userId: currentUser.id, ...patch });
      toast({
        title: "Profile updated",
        description: "Your changes are live across the workspace.",
      });
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const resetAvatar = () => {
    const seed = encodeURIComponent(currentUser.name);
    setAvatarUrl(
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}&radius=20&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`
    );
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 700 * 1024) {
      toast({
        variant: "destructive",
        title: "Image too large",
        description: "Please pick an image under 700KB (stored as data URL).",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            Update your bio and profile picture. Changes persist in localStorage and broadcast live.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3 py-2">
          <div className="relative">
            <Avatar className="size-24 border-2 border-primary/20">
              <AvatarImage src={avatarUrl} alt={currentUser.name} />
              <AvatarFallback className="text-2xl">{currentUser.name[0]}</AvatarFallback>
            </Avatar>
            <label
              htmlFor="avatar-upload"
              className="absolute -bottom-1 -right-1 grid size-8 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform hover:scale-110"
              title="Upload avatar"
            >
              <Camera className="size-4" />
            </label>
            <input
              id="avatar-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
            />
          </div>
          <div className="text-center">
            <p className="font-semibold">{currentUser.name}</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-wa-green/15 px-2 py-0.5 text-[10px] font-bold uppercase text-wa-green-dark dark:text-wa-green">
              <ShieldCheck className="size-3" /> {currentUser.role}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="avatar-url">Profile picture URL</Label>
            <Input
              id="avatar-url"
              value={avatarUrl.startsWith("data:") ? "(uploaded image)" : avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://…"
              disabled={avatarUrl.startsWith("data:")}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={resetAvatar}
            >
              <RotateCcw className="mr-1 size-3" /> Reset to default avatar
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell members about yourself…"
              rows={3}
              maxLength={180}
            />
            <p className="text-right text-[10px] text-muted-foreground">
              {bio.length}/180
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving} className="bg-primary">
            {saving ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" /> Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
