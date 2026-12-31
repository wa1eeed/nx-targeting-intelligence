import { LoginForm } from "./login-form";
import { NxLogo } from "@/components/nx-logo";
import { IsalesWordmark } from "@/components/isales-wordmark";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const session = await getSession();
  if (session) redirect(searchParams.next && searchParams.next.startsWith("/") && !searchParams.next.startsWith("//") ? searchParams.next : "/");

  return (
    <div className="grid min-h-[100dvh] bg-background lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel (desktop): flat NX navy, real logo, plain value lines */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <NxLogo className="h-12 w-auto brightness-0 invert" />
        <div className="max-w-md">
          <IsalesWordmark tone="light" className="text-[34px]" />
          <p className="mt-2 text-[17px] leading-relaxed text-white/85">
            منصة iSales لاكتشاف العملاء المحتملين المؤهلين، ومراسلتها، ومتابعة الفرص حتى الصفقة.
          </p>
          <ul className="mt-6 space-y-2.5 text-[15px] text-white/85">
            {["قرار اليوم أولاً: وش يحتاجك الحين", "كل رسالة باعتمادك أو باعتماد الذكاء الاصطناعي، حسب اختيارك", "أرقام وحدة لكل سطح، بلا عدّادات متضاربة"].map((line) => (
              <li key={line} className="flex items-start gap-2">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-white/70" />
                {line}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/60">NX Solutions · <span dir="ltr">nx.sa</span></p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-in">
          <div className="mb-7 flex flex-col items-center text-center lg:items-start lg:text-start">
            <NxLogo className="mb-4 h-14 w-auto lg:hidden" />
            <h1 className="text-2xl font-extrabold">تسجيل الدخول</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              <span dir="ltr" className="font-bold text-foreground">iSales</span> منصة داخلية — الدخول للمدير فقط.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6 shadow-xs">
            <LoginForm next={searchParams.next} />
          </div>
        </div>
      </main>
    </div>
  );
}
