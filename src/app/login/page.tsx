import { LoginForm } from "./login-form";
import { Radar, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const session = await getSession();
  if (session) redirect("/");

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden p-6">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-[-10%] size-[36rem] rounded-full opacity-30 blur-3xl grad-bg" />
        <div className="absolute bottom-[-20%] left-[-10%] size-[30rem] rounded-full bg-primary/20 opacity-30 blur-3xl" />
      </div>

      <div className="w-full max-w-sm animate-in">
        <div className="flex flex-col items-center mb-7 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl grad-bg text-white shadow-pop ring-1 ring-white/15 mb-4">
            <Radar className="size-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">NX Targeting <span className="grad-text">Intelligence</span></h1>
          <p className="text-sm text-muted-foreground mt-1.5">منصة الاستهداف والتسويق والمبيعات الذكية</p>
        </div>

        <div className="rounded-3xl border border-border/70 bg-card/80 glass shadow-pop p-6">
          <div className="mb-5 text-center">
            <h2 className="text-base font-bold">تسجيل دخول المدير</h2>
            <p className="text-xs text-muted-foreground mt-1">أدخل بياناتك للوصول إلى مركز القيادة</p>
          </div>
          <LoginForm next={searchParams.next} />
        </div>

        <div className="mt-6 flex items-center justify-center gap-x-4 gap-y-1.5 flex-wrap text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><ShieldCheck className="size-3.5 text-emerald-500" />دخول آمن</span>
          <span className="inline-flex items-center gap-1"><Zap className="size-3.5 text-amber-500" />أتمتة ذكية</span>
          <span className="inline-flex items-center gap-1"><Sparkles className="size-3.5 text-primary" />مدعومة بـ Claude</span>
        </div>
        <p className="text-center text-[11px] text-muted-foreground/70 mt-5 leading-relaxed">
          منصة داخلية لإدارة الاستهداف والتسويق — الدخول مقصور على مدير واحد.
        </p>
      </div>
    </div>
  );
}
