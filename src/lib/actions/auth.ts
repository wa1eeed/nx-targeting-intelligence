"use server";
import { redirect } from "next/navigation";
import { createSessionCookie, clearSessionCookie, verifyCredentials } from "@/lib/auth";

export async function loginAction(_prev: unknown, formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/") || "/";

  if (!verifyCredentials(email, password)) {
    return { error: "بيانات الدخول غير صحيحة." };
  }
  await createSessionCookie(email.trim().toLowerCase());
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logoutAction() {
  clearSessionCookie();
  redirect("/login");
}
