"use client";
import { useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

/**
 * Renders the email exactly as the recipient receives it — the composed HTML
 * (body + media) inside a sandboxed iframe so page styles never leak in.
 */
export function MessagePreview({
  subject,
  html,
  toEmail,
  fromEmail,
  language,
}: {
  subject: string;
  html: string;
  toEmail: string;
  fromEmail?: string | null;
  language: string;
}) {
  const [open, setOpen] = useState(false);
  const dir = language === "en" ? "ltr" : "rtl";
  const doc = `<!DOCTYPE html><html dir="${dir}" lang="${language}"><head><meta charset="utf-8"/>
<style>body{font-family:'Tajawal',-apple-system,Segoe UI,Arial,sans-serif;line-height:1.7;color:#111;padding:20px;margin:0;background:#fff}img{max-width:100%}a{color:#0b63ce}</style>
</head><body>${html || "<p style='color:#999'>لا محتوى</p>"}</body></html>`;

  return (
    <>
      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setOpen(true)}>
        <Eye className="size-4" />معاينة
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>معاينة الرسالة كما يراها المستلم</DialogTitle>
            <DialogDescription>هذه هي الصيغة النهائية (المحتوى + الوسائط) التي سترسل فعلياً.</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border overflow-hidden">
            <div className="bg-muted/50 px-4 py-2.5 text-xs space-y-0.5 border-b border-border">
              <div><span className="text-muted-foreground">الموضوع: </span><span className="font-medium">{subject}</span></div>
              <div dir="ltr" className="text-muted-foreground">{fromEmail ? `${fromEmail} → ` : "→ "}{toEmail}</div>
            </div>
            <iframe title="معاينة" srcDoc={doc} className="w-full h-[55vh] bg-white" sandbox="" />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
