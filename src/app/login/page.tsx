import { LoginForm } from "./login-form";
import { Radar } from "lucide-react";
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
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground mb-4">
            <Radar className="size-6" />
          </div>
          <h1 className="text-xl font-bold">NX Targeting Intelligence</h1>
          <p className="text-sm text-muted-foreground mt-1">تسجيل دخول المدير</p>
        </div>
        <LoginForm next={searchParams.next} />
        <p className="text-center text-xs text-muted-foreground mt-6 leading-relaxed">
          منصة داخلية لإدارة الاستهداف والتسويق. الدخول مقصور على مدير واحد.
        </p>
      </div>
    </div>
  );
}
