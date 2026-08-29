"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, X, Send, Trash2 } from "lucide-react";
import { cn, formatDuration } from "@/lib/format";

interface VoiceRecorderProps {
  onSend: (dataUrl: string, durationSec: number) => void;
  onCancel: () => void;
  className?: string;
  maxDuration?: number; // seconds; auto-stops when reached (default 60)
}

const MAX_DATA_URL_BYTES = 1.1 * 1024 * 1024; // leave headroom under the 1.2MB budget

/**
 * Inline voice-note recorder shown above the input bar when the user
 * presses-and-holds / taps the mic button. Uses MediaRecorder to capture
 * audio and produces a base64 data URL (webm/opus). Auto-stops at
 * `maxDuration` (default 60s) and rejects oversized recordings.
 */
export function VoiceRecorder({ onSend, onCancel, className, maxDuration = 60 }: VoiceRecorderProps) {
  const [recording, setRecording] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const mediaRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<BlobPart[]>([]);
  const streamRef = React.useRef<MediaStream | null>(null);
  const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = React.useRef<number>(0);
  const autoStoppedRef = React.useRef(false);

  const startRecording = async () => {
    setError(null);
    autoStoppedRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      };
      mr.start();
      mediaRef.current = mr;
      setRecording(true);
      startRef.current = Date.now();
      timerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - startRef.current) / 1000);
        setElapsed(sec);
        if (sec >= maxDuration) {
          autoStoppedRef.current = true;
          stopRecording(true);
        }
      }, 250);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        msg.includes("Permission")
          ? "Microphone permission denied. Allow access and try again."
          : "Could not access microphone: " + msg
      );
    }
  };

  const stopRecording = (send: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const duration = Math.max(1, Math.floor((Date.now() - startRef.current) / 1000));
    if (mediaRef.current && mediaRef.current.state !== "inactive") {
      // capture final chunk then stop
      mediaRef.current.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        if (send) {
          // reject oversized recordings (would exceed the data-URL budget)
          if (blob.size > MAX_DATA_URL_BYTES) {
            setError(
              `Recording too large (${Math.round(blob.size / 1024)} KB). Keep voice notes under ${maxDuration}s.`
            );
            cleanup();
            return;
          }
          const reader = new FileReader();
          reader.onload = () => {
            onSend(String(reader.result), duration);
            cleanup();
          };
          reader.readAsDataURL(blob);
        } else {
          cleanup();
        }
      };
      mediaRef.current.stop();
    } else {
      cleanup();
    }
    setRecording(false);
  };

  const cleanup = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    mediaRef.current = null;
    chunksRef.current = [];
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setElapsed(0);
  };

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  if (error) {
    return (
      <div className={cn("rounded-xl border border-destructive/30 bg-destructive/5 p-3", className)}>
        <div className="flex items-center gap-2">
          <X className="size-4 text-destructive" />
          <p className="flex-1 text-xs text-destructive">{error}</p>
          <button
            onClick={() => {
              setError(null);
              onCancel();
            }}
            className="rounded-md px-2 py-0.5 text-xs font-medium hover:bg-destructive/10"
          >
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-2xl border border-border bg-muted/40 p-2",
        className
      )}
    >
      {!recording && !previewUrl && (
        <>
          <button
            onClick={startRecording}
            className="flex items-center gap-2 rounded-full bg-wa-green px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-105"
          >
            <Mic className="size-4" /> Start recording
          </button>
          <button
            onClick={onCancel}
            className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-accent"
            aria-label="Cancel voice note"
          >
            <X className="size-4" />
          </button>
        </>
      )}

      {recording && (
        <>
          <motion.span
            animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            className={cn(
              "size-3 rounded-full",
              elapsed >= maxDuration - 5 ? "bg-amber-500" : "bg-rose-500"
            )}
          />
          <span
            className={cn(
              "font-mono text-sm tabular-nums",
              elapsed >= maxDuration - 5 && "text-amber-600 dark:text-amber-400"
            )}
          >
            {formatDuration(elapsed)}
            <span className="ml-0.5 text-[9px] opacity-60">/{formatDuration(maxDuration)}</span>
          </span>
          <div className="mx-1 flex h-5 flex-1 items-center gap-0.5">
            {Array.from({ length: 30 }).map((_, i) => (
              <motion.span
                key={i}
                animate={{ height: [4, 8 + Math.random() * 12, 4] }}
                transition={{
                  duration: 0.6,
                  repeat: Infinity,
                  delay: i * 0.04,
                }}
                className="w-0.5 rounded-full bg-wa-green/60"
                style={{ height: 4 }}
              />
            ))}
          </div>
          <button
            onClick={() => stopRecording(false)}
            className="grid size-8 place-items-center rounded-full text-destructive hover:bg-destructive/10"
            aria-label="Cancel recording"
            title="Cancel"
          >
            <Trash2 className="size-4" />
          </button>
          <button
            onClick={() => stopRecording(true)}
            className="grid size-8 place-items-center rounded-full bg-wa-green text-white shadow-sm transition-transform hover:scale-105"
            aria-label="Send voice note"
            title="Send"
          >
            <Send className="size-4" />
          </button>
        </>
      )}
    </div>
  );
}
