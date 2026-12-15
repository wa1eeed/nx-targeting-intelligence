"use client";

import { useState, useTransition } from "react";
import { Globe, EyeOff, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setLandingStatusAction, deleteLandingPageAction } from "@/lib/actions/landing-pages";

export function LandingRowActions({ id, status, title }: { id: string; status: string; title: string }) {
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const toggle = () => start(() => setLandingStatusAction(id, status === "published" ? "draft" : "published"));
  const del = () => start(() => deleteLandingPageAction(id));

  if (confirming) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] text-muted-foreground">حذف «{title}»؟</span>
        <Button size="sm" variant="destructive" disabled={pending} onClick={del}>نعم، احذف</Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>إلغاء</Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button size="sm" variant={status === "published" ? "secondary" : "default"} disabled={pending} onClick={toggle}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : status === "published" ? <EyeOff className="size-4" /> : <Globe className="size-4" />}
        {status === "published" ? "إلغاء النشر" : "نشر"}
      </Button>
      <Button size="sm" variant="ghost" className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40" disabled={pending} onClick={() => setConfirming(true)} aria-label="حذف">
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}
