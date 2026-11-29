import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { env } from "./env";
import { timingSafeEqual } from "./utils";

const COOKIE_NAME = "nx_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function secretKey() {
  return new TextEncoder().encode(env.authSecret || "insecure-dev-secret-change-me");
}

export type Session = { email: string };

export async function createSessionCookie(email: string) {
  const token = await new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());

  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function clearSessionCookie() {
  cookies().set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function getSession(): Promise<Session | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (typeof payload.email === "string") return { email: payload.email };
    return null;
  } catch {
    return null;
  }
}

/** Verify credentials against the single configured manager. */
export function verifyCredentials(email: string, password: string): boolean {
  if (!env.adminEmail || !env.adminPassword) return false;
  const emailOk = timingSafeEqual(email.trim().toLowerCase(), env.adminEmail.toLowerCase());
  const passOk = timingSafeEqual(password, env.adminPassword);
  return emailOk && passOk;
}

export { COOKIE_NAME };
