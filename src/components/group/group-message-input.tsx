"use client";

import * as React from "react";
import {
  Paperclip,
  Send,
  Smile,
  Lock,
  FileText,
  Image as ImageIcon,
  ShieldAlert,
  Mic,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { useChatStore } from "@/lib/chat-store";
import { useToast } from "@/hooks/use-toast";
import { cn, uid } from "@/lib/format";
import { getSocket } from "@/lib/socket";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ReplyPreview } from "@/components/shared/reply-preview";
import { CaptionDialog, type PendingFile } from "@/components/shared/caption-dialog";
import { VoiceRecorder } from "@/components/shared/voice-recorder";
import { persistMessage } from "@/lib/persist";
import { useDraft } from "@/lib/use-draft";
import { WHATSAPP_REACTIONS, type ChatMessage, type MessageReply } from "@/lib/types";

const MAX_FILE = 1.2 * 1024 * 1024; // 1.2MB data URL budget
const TYPING_DEBOUNCE = 1500;

interface Props {
  isAdmin: boolean;
}

export function GroupMessageInput({ isAdmin }: Props) {
  const currentUser = useAppStore((s) => s.currentUser)!;
  const pushNotification = useAppStore((s) => s.pushNotification);
  const addGroupMessage = useChatStore((s) => s.addGroupMessage);
  const replyDraft = useChatStore((s) => s.replyDraft);
  const setReplyDraft = useChatStore((s) => s.setReplyDraft);
  const { toast } = useToast();

  const { draft, update: updateDraft, clear: clearDraft } = useDraft("group");
  const [text, setText] = React.useState(draft);
  const [emojiOpen, setEmojiOpen] = React.useState(false);
  const [pendingFile, setPendingFile] = React.useState<PendingFile | null>(null);
  const [showVoice, setShowVoice] = React.useState(false);

  // sync local text when the persisted draft changes externally (e.g. thread switch)
  React.useEffect(() => {
    setText(draft);
  }, [draft]);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const pdfRef = React.useRef<HTMLInputElement>(null);
  const imgRef = React.useRef<HTMLInputElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const typingTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = React.useRef(false);

  const reply: MessageReply | null =
    replyDraft && replyDraft.thread === "group" ? replyDraft.message : null;

  // Focus the textarea when starting a reply
  React.useEffect(() => {
    if (reply) textareaRef.current?.focus();
  }, [reply]);

  const emitTyping = (typing: boolean) => {
    getSocket().emit("group:typing", {
      userId: currentUser.id,
      name: currentUser.name,
      typing,
    });
    isTypingRef.current = typing;
  };

  const sendText = () => {
    const v = text.trim();
    if (!v) return;
    const m: ChatMessage = {
      id: uid("m"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: v,
      type: "text",
      timestamp: Date.now(),
      reactions: [],
      thread: "group",
      replyTo: reply ?? undefined,
      status: "sent",
    };
    addGroupMessage(m);
    getSocket().emit("group:message", m);
    persistMessage(m);
    pushNotification({
      id: `n-grp-${m.id}`,
      type: "homework",
      title: `${currentUser.name} posted in the group`,
      body: v.slice(0, 80),
      timestamp: m.timestamp,
      read: false,
      actorId: currentUser.id,
    });
    setText("");
    setEmojiOpen(false);
    setReplyDraft(null);
    clearDraft();
    if (isTypingRef.current) emitTyping(false);
  };

  const sendVoiceNote = (dataUrl: string, durationSec: number) => {
    const m: ChatMessage = {
      id: uid("m"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: `Voice note · ${durationSec}s`,
      type: "audio",
      fileName: `voice-note-${Date.now()}.webm`,
      fileDataUrl: dataUrl,
      // store duration in ms so the AudioPlayer hint + size column are reused
      fileSize: durationSec * 1000,
      timestamp: Date.now(),
      reactions: [],
      thread: "group",
      replyTo: reply ?? undefined,
      status: "sent",
    };
    addGroupMessage(m);
    getSocket().emit("group:message", m);
    persistMessage(m);
    setReplyDraft(null);
    setShowVoice(false);
    toast({ title: "Voice note sent", description: `${durationSec}s recording` });
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendText();
    }
  };

  const onType = (v: string) => {
    setText(v);
    updateDraft(v);
    if (!isTypingRef.current) emitTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => emitTyping(false), TYPING_DEBOUNCE);
  };

  const handleFile = async (
    file: File,
    type: "file" | "pdf" | "image",
    caption: string
  ) => {
    if (file.size > MAX_FILE) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Please keep attachments under 1.2MB (stored as data URL).",
      });
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(file);
    });
    const m: ChatMessage = {
      id: uid("m"),
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: caption,
      type,
      fileName: file.name,
      fileDataUrl: dataUrl,
      fileSize: file.size,
      timestamp: Date.now(),
      reactions: [],
      thread: "group",
      replyTo: reply ?? undefined,
      status: "sent",
    };
    addGroupMessage(m);
    getSocket().emit("group:message", m);
    persistMessage(m);
    pushNotification({
      id: `n-grp-${m.id}`,
      type: type === "pdf" ? "homework" : "system",
      title: `${currentUser.name} uploaded a ${type.toUpperCase()}`,
      body: `${file.name}${caption ? ` — ${caption}` : ""}`,
      timestamp: m.timestamp,
      read: false,
      actorId: currentUser.id,
    });
    toast({
      title: `${type.toUpperCase()} shared`,
      description: file.name,
    });
    setReplyDraft(null);
  };

  const onPick = (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "file" | "pdf" | "image"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPendingFile({ file, type });
  };

  // Member read-only bar
  if (!isAdmin) {
    return (
      <div className="shrink-0 border-t border-border bg-card p-3">
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-3 text-center">
          <Lock className="size-4 text-muted-foreground" />
          <span className="text-sm font-medium text-muted-foreground">
            Only admins can send messages
          </span>
          <span className="ml-1 hidden text-xs text-muted-foreground/70 sm:inline">
            · You can still react with emojis
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="shrink-0 border-t border-border bg-card p-2 sm:p-3">
      <ReplyPreview
        reply={reply}
        onCancel={() => setReplyDraft(null)}
        className="mb-2"
      />
      <div className="flex items-end gap-1.5">
        {/* attach menu */}
        <div className="flex items-center gap-0.5">
          <input
            ref={imgRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onPick(e, "image")}
          />
          <input
            ref={pdfRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => onPick(e, "pdf")}
          />
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => onPick(e, "file")}
          />
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full text-muted-foreground"
            onClick={() => imgRef.current?.click()}
            title="Upload image"
            aria-label="Upload image"
          >
            <ImageIcon className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full text-muted-foreground"
            onClick={() => pdfRef.current?.click()}
            title="Upload PDF homework"
            aria-label="Upload PDF"
          >
            <FileText className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden size-9 rounded-full text-muted-foreground sm:inline-flex"
            onClick={() => fileRef.current?.click()}
            title="Attach file"
            aria-label="Attach file"
          >
            <Paperclip className="size-5" />
          </Button>
        </div>

        {/* textarea */}
        <div className="relative flex-1">
          <Textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Type a group message…"
            rows={1}
            className="min-h-[40px] max-h-32 resize-none rounded-2xl border-border bg-muted/40 pr-10 text-sm"
          />
          {/* emoji */}
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="absolute bottom-1.5 right-1 size-7 rounded-full text-muted-foreground"
              onClick={() => setEmojiOpen((s) => !s)}
              aria-label="Insert emoji"
            >
              <Smile className="size-5" />
            </Button>
            <AnimatePresence>
              {emojiOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.9 }}
                  className="absolute bottom-10 right-0 z-20 grid w-60 grid-cols-8 gap-0.5 rounded-2xl border border-border bg-popover p-2 shadow-xl"
                >
                  {[...WHATSAPP_REACTIONS, "🔥", "🎉", "💯", "👏", "😍", "🤔", "😅", "🥳", "🙌", "💪", "✨"].map(
                    (e) => (
                      <button
                        key={e}
                        type="button"
                        className="grid size-6 place-items-center rounded text-lg hover:bg-accent"
                        onClick={() => {
                          setText((t) => t + e);
                          textareaRef.current?.focus();
                        }}
                      >
                        {e}
                      </button>
                    )
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* send / mic swap (WhatsApp-style): when empty, mic opens the voice recorder */}
        <Button
          onClick={() => {
            if (text.trim()) {
              sendText();
            } else {
              setShowVoice((s) => !s);
            }
          }}
          className={cn(
            "size-10 shrink-0 rounded-full p-0 shadow-md transition-all",
            text.trim()
              ? "bg-primary text-primary-foreground hover:scale-105"
              : "bg-muted text-muted-foreground shadow-none hover:text-foreground"
          )}
          aria-label={text.trim() ? "Send message" : "Record voice note"}
          title={text.trim() ? "Send" : "Record voice note"}
        >
          {text.trim() ? <Send className="size-4" /> : <Mic className="size-5" />}
        </Button>
      </div>

      {showVoice && (
        <VoiceRecorder
          onSend={sendVoiceNote}
          onCancel={() => setShowVoice(false)}
          className="mt-2"
        />
      )}
      <div className="mt-1 px-1 text-[10px] text-muted-foreground/70">
        <ShieldAlert className="mr-1 inline size-3" />
        Admin posting — text, PDF homework & file attachments allowed. Enter to send.
      </div>

      <CaptionDialog
        pending={pendingFile}
        onConfirm={(caption) => {
          if (pendingFile) handleFile(pendingFile.file, pendingFile.type, caption);
          setPendingFile(null);
        }}
        onCancel={() => setPendingFile(null)}
      />
    </div>
  );
}
