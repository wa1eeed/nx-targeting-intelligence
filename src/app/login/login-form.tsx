"use client";
import { useState } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { loginAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";

function SubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" disabled={pending}>
      {pending ? "جارٍ الدخول..." : "دخول"}
    </Button>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useFormState(loginAction, null as { error?: string } | null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <Field label="البريد الإلكتروني" htmlFor="login-email">
        <Input id="login-email" name="email" type="email" dir="ltr" placeholder="manager@nx.sa" required autoComplete="email" className="text-left" />
      </Field>
      <Field label="كلمة المرور" htmlFor="login-password">
        <div className="relative">
          <Input id="login-password" name="password" type={show ? "text" : "password"} dir="ltr" required autoComplete="current-password" className="pe-12 text-left" />
          <button type="button" onClick={() => setShow((v) => !v)}
            aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={show}
            className="absolute inset-y-0 end-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground">
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </Field>
      {state?.error ? <p role="alert" className="rounded-[10px] bg-destructive/[0.07] px-3 py-2 text-sm font-bold text-destructive">{state.error}</p> : null}
      <SubmitBtn />
    </form>
  );
}
