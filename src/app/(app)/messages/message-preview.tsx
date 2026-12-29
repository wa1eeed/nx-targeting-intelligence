"use client";
import { useState } from "react";
import { Eye, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Attachment = { filename: string; url: string };

/**
 * Renders the email exactly as the recipient receives it — the composed HTML
 * (body + inline media) inside a sandboxed iframe so page styles never leak in,
 * plus the attachment list shown separately (as an email client shows it).
 */
export function MessagePreview({
  subject,
  html,
  toEmail,
  fromEmail,
  language,
  attachments = [],
  label = "معاينة",
  variant = "ghost",
}: {
  subject: string;
  html: string;
  toEmail: string;
  fromEmail?: string | null;
  language: string;
  attachments?: Attachment[];
  label?: string;
  /** Messages queue passes "outline" (clear secondary action, 44px);
   *  other surfaces keep the quiet ghost default. */
  variant?: "ghost" | "outline";
}) {
  const [open, setOpen] = useState(false);
  const dir = language === "en" ? "ltr" : "rtl";
  const doc = `<!DOCTYPE html><html dir="${dir}" lang="${language}"><head><meta charset="utf-8"/>
<style>body{font-family:'Tajawal',-apple-system,Segoe UI,Arial,sans-serif;line-height:1.7;color:#111;padding:20px;margin:0;background:#fff}img{max-width:100%}a{color:#0b63ce}</style>
</head><body>${html || "<p style='color:#999'>لا محتوى</p>"}</body></html>`;

  return (
    <>
      <Button variant={variant} className={variant === "outline" ? "min-h-11 px-4 text-sm" : "min-h-11 text-xs"} onClick={() => setOpen(true)}>
        <Eye className="size-4" />{label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>شكل الرسالة عند العميل</DialogTitle>
            <DialogDescription>هذا شكلها بالضبط، بالنص والصور، قبل ما تطلع.</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="bg-muted/50 px-4 py-2.5 text-xs space-y-0.5 border-b border-border">
              <div><span className="text-muted-foreground">الموضوع: </span><span className="font-medium">{subject}</span></div>
              <div dir="ltr" className="text-muted-foreground">{fromEmail ? `${fromEmail} → ` : "→ "}{toEmail}</div>
            </div>
            <iframe title="معاينة" srcDoc={doc} className="w-full h-[55vh] bg-white" sandbox="" />
            {attachments.length ? (
              <div className="border-t border-border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
                  <Paperclip className="size-3.5" />المرفقات ({attachments.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {attachments.map((a, i) => (
                    <a
                      key={i}
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs hover:bg-accent"
                      dir="ltr"
                    >
                      <Paperclip className="size-3.5 text-primary" />
                      {a.filename}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
