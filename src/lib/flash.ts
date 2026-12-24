import { cookies } from "next/headers";

/**
 * Flash messages: a server action drops a short-lived cookie, the app layout
 * reads it on the re-render that follows the action, and the client <Toaster/>
 * shows it once then clears the cookie. This lets every existing server-action
 * form surface a toast without being rewritten into a client component.
 */
export type FlashType = "success" | "error" | "info";
export type Flash = { id: string; type: FlashType; message: string; href?: string; hrefLabel?: string };

const NAME = "nx_flash";

export function setFlash(message: string, type: FlashType = "success", link?: { href: string; label: string }) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  // Internal paths only — a flash must never carry an external link.
  const safe = link && link.href.startsWith("/") && !link.href.startsWith("//") ? link : undefined;
  cookies().set(NAME, JSON.stringify({ id, type, message, href: safe?.href, hrefLabel: safe?.label }), {
    path: "/",
    maxAge: 30,
    httpOnly: false, // the client clears it after showing
    sameSite: "lax",
  });
}

export function readFlash(): Flash | null {
  const v = cookies().get(NAME)?.value;
  if (!v) return null;
  try {
    const f = JSON.parse(v) as Flash;
    if (f && typeof f.message === "string" && f.message) {
      const href = typeof f.href === "string" && f.href.startsWith("/") && !f.href.startsWith("//") ? f.href : undefined;
      return { id: f.id, type: f.type === "error" || f.type === "info" ? f.type : "success", message: f.message, href, hrefLabel: href && typeof f.hrefLabel === "string" ? f.hrefLabel : undefined };
    }
  } catch {
    /* ignore malformed */
  }
  return null;
}
