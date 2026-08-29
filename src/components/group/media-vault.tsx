"use client";

import * as React from "react";
import { FileText, Paperclip, Image as ImageIcon, Download, Inbox } from "lucide-react";
import { useChatStore } from "@/lib/chat-store";
import { formatBytes, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export function MediaVault() {
  const groupMessages = useChatStore((s) => s.groupMessages);

  const files = groupMessages.filter(
    (m) => (m.type === "file" || m.type === "pdf" || m.type === "image") && m.fileDataUrl
  );

  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <div className="grid size-12 place-items-center rounded-full bg-muted">
          <Inbox className="size-5 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium">Media vault is empty</p>
        <p className="text-xs text-muted-foreground">
          PDFs, files and images shared in the group will appear here.
        </p>
      </div>
    );
  }

  const images = files.filter((f) => f.type === "image");
  const docs = files.filter((f) => f.type === "pdf" || f.type === "file");

  return (
    <div className="space-y-4 px-1 pb-4">
      {images.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <ImageIcon className="size-3.5" /> Images · {images.length}
          </h4>
          <div className="grid grid-cols-3 gap-1.5">
            {images.map((m) => (
              <a
                key={m.id}
                href={m.fileDataUrl}
                download={m.fileName}
                className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-muted"
              >
                <img
                  src={m.fileDataUrl}
                  alt={m.fileName ?? "image"}
                  className="size-full object-cover transition-transform group-hover:scale-105"
                />
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent p-1 opacity-0 transition-opacity group-hover:opacity-100">
                  <span className="truncate text-[9px] text-white">{m.authorName}</span>
                  <Download className="size-3 text-white" />
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {docs.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <FileText className="size-3.5" /> Documents · {docs.length}
          </h4>
          <div className="space-y-1.5">
            {docs.map((m) => {
              const isPdf = m.type === "pdf";
              const Icon = isPdf ? FileText : Paperclip;
              return (
                <a
                  key={m.id}
                  href={m.fileDataUrl}
                  download={m.fileName}
                  className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2 transition-colors hover:bg-accent"
                >
                  <div
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-md",
                      isPdf ? "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400" : "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400"
                    )}
                  >
                    <Icon className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{m.fileName}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {m.authorName} · {formatRelative(m.timestamp)}
                      {m.fileSize ? ` · ${formatBytes(m.fileSize)}` : ""}
                    </p>
                  </div>
                  <Download className="size-4 shrink-0 text-muted-foreground" />
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
