"use client";
import { useFormState, useFormStatus } from "react-dom";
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
  return (
        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next ?? "/"} />
          <Field label="البريد الإلكتروني" htmlFor="login-email">
            <Input id="login-email" name="email" type="email" dir="ltr" placeholder="manager@nx.sa" required autoComplete="email" />
          </Field>
          <Field label="كلمة المرور" htmlFor="login-password">
            <Input id="login-password" name="password" type="password" dir="ltr" required autoComplete="current-password" />
          </Field>
          {state?.error ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}
          <SubmitBtn />
        </form>
  );
}
