// Email HTML helpers — pure functions, safe to import from both server and client.
// NX emails are authored by the founder or Claude (not arbitrary public input), so
// this is an allowlist sanitizer for formatting safety, not a hostile-input fortress.

const ALLOWED_TAGS = new Set([
  "p", "br", "div", "span", "a", "strong", "b", "em", "i", "u",
  "ul", "ol", "li", "h1", "h2", "h3", "blockquote",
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
    const selfClose = t === "br" ? " /" : "";
    return `<${t}${kept.length ? " " + kept.join(" ") : ""}${selfClose}>`;
  });
  return out;
}

/** Extract a clean plain-text version of an HTML body (for the email's text part). */
export function htmlToPlainText(html: string): string {
  return (html || "")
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

/** Plain text → safe paragraph HTML (blank line = paragraph, single \n = <br>). */
export function plainTextToHtml(text: string): string {
  return (text ?? "")
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((para) => `<p style="margin:0 0 14px;">${escapeHtml(para.trim()).replace(/\n/g, "<br/>")}</p>`)
    .join("");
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
