import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { NxLogo } from "@/components/nx-logo";

export default function NotFound() {
  return (
    <div dir="rtl" className="min-h-[100dvh] flex flex-col items-center justify-center gap-5 px-6 text-center">
<NxLogo className="h-14 w-auto" />
      <div>
        <div className="text-6xl font-extrabold grad-text leading-none">404</div>
        <h1 className="mt-3 text-lg font-bold">هذه الصفحة غير موجودة</h1>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-sm">قد يكون الرابط قديماً أو العنصر حُذف. عُد إلى مركز القيادة وتابع عملك.</p>
      </div>
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 h-11 text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors press"
      >
        مركز القيادة <ArrowRight className="size-4 rotate-180" />
      </Link>
    </div>
  );
}
