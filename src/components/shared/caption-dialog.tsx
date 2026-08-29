"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Image as ImageIcon, Paperclip, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn, formatBytes } from "@/lib/format";

export interface PendingFile {
  file: File;
  type: "file" | "pdf" | "image";
}

interface CaptionDialogProps {
  pending: PendingFile | null;
  onConfirm: (caption: string) => void;
  onCancel: () => void;
}

const ICONS = {
  pdf: FileText,
  image: ImageIcon,
  file: Paperclip,
};

const ACCENTS = {
  pdf: "text-rose-500 bg-rose-100 dark:bg-rose-500/15",
  image: "text-emerald-500 bg-emerald-100 dark:bg-emerald-500/15",
  file: "text-sky-500 bg-sky-100 dark:bg-sky-500/15",
};

/**
 * Replaces the native browser `prompt()` with a polished modal for adding
 * an optional caption before sending a file/image/PDF attachment.
 */
export function CaptionDialog({ pending, onConfirm, onCancel }: CaptionDialogProps) {
  const [caption, setCaption] = React.useState("");
  const taRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (pending) {
      setCaption("");
      setTimeout(() => taRef.current?.focus(), 80);
    }
  }, [pending]);

  if (!pending) return null;
  const { file, type } = pending;
  const Icon = ICONS[type];

  const confirm = () => onConfirm(caption.trim());
  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      confirm();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onCancel();
    }
  };

  return (
    <Dialog open={!!pending} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Send attachment</DialogTitle>
          <DialogDescription>
            Add an optional caption, then send.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
          <div
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-lg",
              ACCENTS[type]
            )}
          >
            <Icon className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {type.toUpperCase()} · {formatBytes(file.size)}
            </p>
          </div>
        </div>

        <Textarea
          ref={taRef}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Add a caption… (optional)"
          rows={2}
          maxLength={240}
          className="resize-none"
        />

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            <X className="mr-1 size-4" /> Cancel
          </Button>
          <Button onClick={confirm} className="bg-primary">
            Send {type === "pdf" ? "PDF" : type === "image" ? "image" : "file"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export { AnimatePresence, motion };
