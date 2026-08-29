"use client";

import * as React from "react";
import { Play, Pause, Mic } from "lucide-react";
import { cn, formatDuration } from "@/lib/format";

interface AudioPlayerProps {
  src: string;
  duration?: number; // seconds (hint)
  mine?: boolean;
  messageId?: string; // for playback-position persistence
  className?: string;
}

const POSITION_KEY = "wa-audio-pos:";

/**
 * Compact inline audio player with a play/pause button and a progress bar.
 * Playback position is persisted to localStorage (keyed by message id) so it
 * can resume on reload.
 */
export function AudioPlayer({ src, duration, mine, messageId, className }: AudioPlayerProps) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = React.useState(false);
  const [progress, setProgress] = React.useState(0); // 0..1
  const [curDuration, setCurDuration] = React.useState(duration ?? 0);
  const [curTime, setCurTime] = React.useState(0);

  const storageKey = messageId ? POSITION_KEY + messageId : null;

  // Restore saved position on mount
  React.useEffect(() => {
    if (!storageKey) return;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const pos = parseFloat(saved);
        if (!isNaN(pos) && pos > 0) {
          const el = audioRef.current;
          if (el) {
            // wait for metadata to load before seeking
            const onLoaded = () => {
              if (pos < el.duration) {
                el.currentTime = pos;
                setCurTime(pos);
                setProgress(el.duration ? pos / el.duration : 0);
              }
              el.removeEventListener("loadedmetadata", onLoaded);
            };
            el.addEventListener("loadedmetadata", onLoaded);
          }
        }
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      void el.play();
    }
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg p-1.5",
        mine ? "bg-black/5 dark:bg-white/5" : "bg-black/5 dark:bg-white/5",
        className
      )}
    >
      <audio
        ref={audioRef}
        src={src}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
          setCurTime(0);
          if (storageKey) {
            try {
              localStorage.removeItem(storageKey);
            } catch {
              // ignore
            }
          }
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setProgress(el.duration ? el.currentTime / el.duration : 0);
          setCurTime(el.currentTime);
          // persist position (throttled via ~250ms tick)
          if (storageKey && el.currentTime > 1) {
            try {
              localStorage.setItem(storageKey, String(el.currentTime));
            } catch {
              // ignore
            }
          }
        }}
        onLoadedMetadata={(e) => {
          if (e.currentTarget.duration && isFinite(e.currentTarget.duration)) {
            setCurDuration(Math.round(e.currentTarget.duration));
          }
        }}
      />
      <button
        type="button"
        onClick={toggle}
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full shadow-sm transition-transform hover:scale-105",
          mine ? "bg-wa-green text-white" : "bg-wa-teal text-white"
        )}
        aria-label={playing ? "Pause" : "Play"}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4 translate-x-0.5" />}
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Mic className="size-3.5 shrink-0 opacity-60" />
        <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
          <div
            className={cn("absolute inset-y-0 left-0 rounded-full", mine ? "bg-wa-green" : "bg-wa-teal")}
            style={{ width: `${Math.max(2, progress * 100)}%` }}
          />
        </div>
        <span className="shrink-0 font-mono text-[10px] tabular-nums opacity-70">
          {playing || curTime > 0
            ? `${formatDuration(Math.floor(curTime))} / ${formatDuration(curDuration)}`
            : formatDuration(curDuration)}
        </span>
      </div>
    </div>
  );
}
