import { LoginForm } from "./login-form";
import { NxLogo } from "@/components/nx-logo";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  const session = await getSession();
  if (session) redirect(searchParams.next && searchParams.next.startsWith("/") && !searchParams.next.startsWith("//") ? searchParams.next : "/");

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-[#f4f6f9] p-6 text-neutral-900">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 right-[-10%] size-[36rem] rounded-full opacity-30 blur-3xl grad-bg" />
        <div className="absolute bottom-[-20%] left-[-10%] size-[30rem] rounded-full bg-primary/20 opacity-30 blur-3xl" />
      </div>

      <div className="w-full max-w-sm animate-in">
        <div className="flex flex-col items-center mb-7 text-center">
<NxLogo className="h-16 w-auto mb-4" />
          <h1 className="text-2xl font-extrabold tracking-tight">NX Targeting <span className="text-primary">Intelligence</span></h1>
          <p className="text-sm text-neutral-600 mt-1.5">منصة داخلية — الدخول للمدير فقط</p>
        </div>

        <div className="rounded-3xl border border-neutral-200 bg-white shadow-pop p-6">
          <div className="mb-5 text-center">
            <h2 className="text-base font-bold">تسجيل دخول المدير</h2>
            <p className="text-xs text-neutral-600 mt-1">أدخل بياناتك للوصول إلى مركز القيادة</p>
          </div>
          <LoginForm next={searchParams.next} />
        </div>

      </div>
    </div>
  );
}
