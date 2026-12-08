"use client";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center text-center gap-4 py-20 px-6">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
        <AlertTriangle className="size-7" />
      </div>
      <div>
        <h1 className="text-lg font-bold">تعذّر تحميل هذه الصفحة</h1>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-sm">حدث خطأ غير متوقّع. أعد المحاولة، وإن تكرّر فأبلغ المطوّر.</p>
        {error?.digest ? <p className="mt-1 text-[11px] text-muted-foreground/70 font-mono">#{error.digest}</p> : null}
      </div>
      <Button onClick={reset}><RotateCcw className="size-4" />إعادة المحاولة</Button>
    </div>
  );
}
