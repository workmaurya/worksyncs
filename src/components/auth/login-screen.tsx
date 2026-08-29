"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MessageCircle, ShieldCheck, Loader2, Eye, EyeOff, Lock, User as UserIcon } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function LoginScreen() {
  const router = useRouter();
  const { toast } = useToast();
  const login = useAppStore((s) => s.login);
  const setProfile = useChatStore((s) => s.setProfile);

  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [shake, setShake] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !password) {
      triggerError("Please enter both your name and password.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        triggerError(data?.error ?? "Invalid credentials, access denied.");
        return;
      }
      const u = data.user;
      // mirror profile into the chat store (override seeded defaults if needed)
      setProfile(u.id, { userId: u.id, bio: u.bio, avatarUrl: u.avatarUrl });
      login({
        id: u.id,
        name: u.name,
        role: u.role,
        bio: u.bio,
        avatarUrl: u.avatarUrl,
      });
      toast({
        title: `Welcome, ${u.name}`,
        description: `Signed in as ${u.role}.`,
      });
      router.refresh();
    } catch {
      triggerError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const triggerError = (message: string) => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
    toast({
      variant: "destructive",
      title: "Access denied",
      description: message,
    });
    setPassword("");
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-wa-teal via-primary to-wa-green-dark p-4">
      {/* decorative blobs */}
      <div className="pointer-events-none absolute -left-20 -top-20 size-72 rounded-full bg-white/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-16 size-80 rounded-full bg-black/10 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '22px 22px' }} />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1, x: shake ? [0, -8, 8, -6, 6, 0] : 0 }}
        transition={{ duration: 0.4 }}
        className="relative w-full max-w-md"
      >
        <div className="rounded-3xl border border-white/20 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:bg-card/95 sm:p-8">
          {/* brand */}
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-wa-green to-wa-teal text-white shadow-lg">
              <MessageCircle className="size-8" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight">Group Workspace</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Admin &amp; Member chat · restricted access
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4" autoComplete="off">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Full name
              </Label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Abhinav"
                  className="h-11 rounded-xl pl-9"
                  autoComplete="off"
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Password
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="4-digit PIN"
                  inputMode="numeric"
                  maxLength={4}
                  className="h-11 rounded-xl pl-9 pr-10 tracking-[0.4em]"
                  autoComplete="off"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-accent"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-xl bg-gradient-to-r from-wa-green to-wa-teal text-base font-semibold text-white shadow-md transition-all hover:shadow-lg disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Verifying…
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 size-4" /> Sign in
                </>
              )}
            </Button>
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-white/70">
          Restricted access · authorised members only
        </p>
      </motion.div>
    </div>
  );
}
