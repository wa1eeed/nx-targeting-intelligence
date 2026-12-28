// Email HTML helpers — pure functions, safe to import from both server and client.
// NX emails are authored by the founder or Claude (not arbitrary public input), so
// this is an allowlist sanitizer for formatting safety, not a hostile-input fortress.

const ALLOWED_TAGS = new Set([
  "p", "br", "div", "span", "a", "strong", "b", "em", "i", "u",
  "ul", "ol", "li", "h1", "h2", "h3", "blockquote", "hr",
  // Inbound replies can carry images (inline, as data: URIs) and table layouts —
  // keep them so a customer's reply shows as they wrote it.
  "img", "table", "thead", "tbody", "tr", "td", "th",
]);
const ALLOWED_ATTRS = new Set(["dir", "style", "href", "target", "rel", "src", "alt", "width", "height", "colspan", "rowspan"]);

/** Does this body already contain block/inline HTML (vs. plain text)? */
export function looksLikeHtml(body: string): boolean {
  return /<(p|br|div|span|a|strong|b|em|i|u|ul|ol|li|h[1-6]|table|tr|td|img|blockquote)\b|<\/(p|div|span|a|ul|ol|li|h[1-6]|table)\s*>/i.test(body || "");
}

/** Keep only allowlisted tags/attributes; drop scripts, handlers, and unsafe URLs. */
export function sanitizeEmailHtml(html: string): string {
  let out = html || "";
  // Remove dangerous elements (with or without content) entirely.
  out = out.replace(/<\s*(script|style|iframe|object|embed|link|meta|title|head)[\s\S]*?<\/\s*\1\s*>/gi, "");
  out = out.replace(/<\s*(script|style|iframe|object|embed|link|meta)\b[^>]*\/?>/gi, "");
  // Strip inline event handlers anywhere.
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Rewrite each remaining tag against the allowlist.
  out = out.replace(/<\/?\s*([a-zA-Z0-9]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (m, tag) => {
    const t = String(tag).toLowerCase();
    if (!ALLOWED_TAGS.has(t)) return "";
    const closing = /^<\s*\//.test(m);
    if (closing) return `</${t}>`;
    const attrsRaw = m.replace(/^<\s*[a-zA-Z0-9]+/, "").replace(/\/?>$/, "");
    const kept: string[] = [];
    const attrRe = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let a: RegExpExecArray | null;
    while ((a = attrRe.exec(attrsRaw))) {
      const name = a[1].toLowerCase();
      const val = (a[3] ?? a[4] ?? "").trim();
      if (!ALLOWED_ATTRS.has(name)) continue;
      if (/javascript:/i.test(val)) continue;
      if (name === "href" && !/^(https?:|mailto:|#)/i.test(val)) continue;
      // Images: only inline data-URI images (no remote fetch) or plain http(s).
      if (name === "src" && !/^(https?:|data:image\/)/i.test(val)) continue;
      if (name === "style" && /url\s*\(|expression|javascript:/i.test(val)) continue;
      kept.push(`${name}="${val.replace(/"/g, "&quot;")}"`);
    }
    const selfClose = t === "br" || t === "hr" ? " /" : "";
    return `<${t}${kept.length ? " " + kept.join(" ") : ""}${selfClose}>`;
  });
  return out;
}

/** Extract a clean plain-text version of an HTML body (for the email's text part). */
export function htmlToPlainText(html: string): string {
  return (html || "")
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
      const text = String(label).replace(/<[^>]+>/g, "").trim();
      const url = String(href).replace(/&amp;/g, "&");
      return text && text !== url ? `${text}: ${url}` : url;
    })
    .replace(/<\s*hr\b[^>]*>/gi, "\n---\n")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/\s*(p|div|li|h[1-6]|tr|blockquote)\s*>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .trim();
}

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

/** Which script dominates a paragraph? Arabic block vs Latin letters. */
function paragraphDir(para: string): "rtl" | "ltr" {
  const ar = (para.match(/[\u0600-\u06FF]/g) || []).length;
  const en = (para.match(/[A-Za-z]/g) || []).length;
  return ar >= en ? "rtl" : "ltr";
}

function buttonHtml(url: string, dir: "rtl" | "ltr"): string {
  const label = dir === "rtl" ? "شاهد المميزات و التفاصيل" : "View features and details";
  const href = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<p style="margin:18px 0;text-align:${dir === "rtl" ? "right" : "left"};"><a href="${href}" dir="${dir}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;line-height:1;padding:13px 26px;border-radius:10px;">${label}</a></p>`;
}

/** Inline URLs become a labelled link, never the raw address on screen. */
function linkify(escaped: string, dir: "rtl" | "ltr"): string {
  return escaped.replace(URL_RE, (url) => {
    const clean = url.replace(/[.,;:!?؟،]+$/, "");
    const tail = url.slice(clean.length);
    const href = clean.replace(/"/g, "&quot;");
    const label = dir === "rtl" ? "الرابط" : "this link";
    return `<a href="${href}" dir="ltr" style="color:#0f766e;font-weight:600;text-decoration:underline;">${label}</a>${tail}`;
  });
}

/**
 * Plain text → safe HTML with per-language direction (owner 2026-12-28):
 * Arabic paragraphs render RTL/right, English LTR/left, a divider line sits
 * between the two language sections, and a link on its own line (or after a
 * short lead-in) renders as a button instead of the raw URL.
 */
export function plainTextToHtml(text: string): string {
  const paras = (text ?? "").trim().split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let prevDir: "rtl" | "ltr" | null = null;
  for (const para of paras) {
    const lines = para.split("\n").map((l) => l.trim()).filter(Boolean);
    const urlLine = lines.find((l) => /^https?:\/\/\S+$/.test(l));
    const dir = paragraphDir(lines.filter((l) => l !== urlLine).join(" ") || para);
    if (prevDir && dir !== prevDir) {
      out.push(`<hr style="border:none;border-top:1px solid #e5e7eb;margin:22px 0;" />`);
    }
    prevDir = dir;
    const align = dir === "rtl" ? "right" : "left";
    const textLines = lines.filter((l) => l !== urlLine);
    if (textLines.length) {
      const html = textLines.map((l) => linkify(escapeHtml(l), dir)).join("<br/>");
      out.push(`<p dir="${dir}" style="margin:0 0 14px;direction:${dir};text-align:${align};">${html}</p>`);
    }
    if (urlLine) out.push(buttonHtml(urlLine, dir));
  }
  return out.join("");
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** One entry point: a body (plain or HTML) → clean, safe HTML for sending/preview. */
export function toSafeEmailHtml(body: string): string {
  const b = (body ?? "").trim();
  if (!b) return "";
  return looksLikeHtml(b) ? sanitizeEmailHtml(b) : plainTextToHtml(b);
}
