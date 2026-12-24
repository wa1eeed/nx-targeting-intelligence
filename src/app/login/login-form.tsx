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
    <Button type="submit" className="w-full" disabled={pending}>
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
        <Input id="login-email" name="email" type="email" dir="ltr" placeholder="manager@nx.sa" required autoComplete="email" className="bg-white text-neutral-900" />
      </Field>
      <Field label="كلمة المرور" htmlFor="login-password">
        <div className="relative">
          <Input id="login-password" name="password" type={show ? "text" : "password"} dir="ltr" required autoComplete="current-password" className="bg-white pe-12 text-neutral-900" />
          <button type="button" onClick={() => setShow((v) => !v)}
            aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={show}
            className="absolute inset-y-0 end-0 grid w-11 place-items-center text-neutral-500 hover:text-neutral-900">
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </Field>
      {state?.error ? <p role="alert" className="text-sm font-semibold text-red-700">{state.error}</p> : null}
      <SubmitBtn />
    </form>
  );
}
