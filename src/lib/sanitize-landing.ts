// Landing-page HTML sanitizer. Landing pages are authored by the founder or Claude
// (against the Landing Design Guide), not arbitrary public input — but they render on
// a PUBLIC, unauthenticated route, so we still strip anything that can execute script.
// Richer than the email sanitizer: full structural + text + media tags, class/id/style,
// and a single <style> CSS block are allowed; <script>, event handlers and javascript:
// URLs are removed.

const ALLOWED_TAGS = new Set([
  "html", "body", "div", "section", "header", "footer", "nav", "main", "article", "aside",
  "p", "span", "a", "strong", "b", "em", "i", "u", "small", "mark", "br", "hr",
  "ul", "ol", "li", "dl", "dt", "dd",
  "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "figure", "figcaption", "caption",
  "img", "picture", "source", "svg", "path", "g", "circle", "rect", "line", "polyline", "polygon",
  "table", "thead", "tbody", "tfoot", "tr", "td", "th",
  "button", "label", "style",
]);
const ALLOWED_ATTRS = new Set([
  "class", "id", "style", "dir", "lang", "role", "title",
  "href", "target", "rel", "src", "srcset", "sizes", "alt", "width", "height",
  "colspan", "rowspan", "loading", "type",
  // inline SVG geometry
  "viewbox", "fill", "stroke", "stroke-width", "d", "cx", "cy", "r", "x", "y", "x1", "y1", "x2", "y2", "points", "transform", "opacity",
]);

function safeUrl(val: string): boolean {
  const v = val.trim().toLowerCase();
  if (v.startsWith("javascript:") || v.startsWith("vbscript:")) return false;
  if (v.startsWith("data:") && !v.startsWith("data:image/")) return false;
  return true;
}

/** Keep only allowlisted tags/attrs; drop scripts, handlers, unsafe URLs; keep CSS. */
export function sanitizeLandingHtml(html: string): string {
  let out = html || "";
  // Drop executable / document-level elements entirely (keep <style>).
  out = out.replace(/<\s*(script|iframe|object|embed|link|meta|base|head|title|form|input|textarea|select)[\s\S]*?<\/\s*\1\s*>/gi, "");
  out = out.replace(/<\s*(script|iframe|object|embed|link|meta|base|form|input|textarea|select)\b[^>]*\/?>/gi, "");
  // Strip inline event handlers.
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Neutralise dangerous CSS inside <style> blocks.
  out = out.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_m, _attrs, css) => {
    const clean = String(css)
      .replace(/javascript:/gi, "")
      .replace(/expression\s*\(/gi, "")
      .replace(/@import[^;]+;?/gi, "");
    return `<style>${clean}</style>`;
  });
  // Rewrite each remaining tag against the allowlist.
  out = out.replace(/<\/?\s*([a-zA-Z0-9]+)((?:[^>"']|"[^"]*"|'[^']*')*)>/g, (m, tag) => {
    const t = String(tag).toLowerCase();
    if (!ALLOWED_TAGS.has(t)) return "";
    if (t === "style") return m; // already cleaned above
    const closing = /^<\s*\//.test(m);
    if (closing) return `</${t}>`;
    const attrsRaw = m.replace(/^<\s*[a-zA-Z0-9]+/, "").replace(/\/?>$/, "");
    const selfClose = /\/>$/.test(m);
    const kept: string[] = [];
    const attrRe = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let a: RegExpExecArray | null;
    while ((a = attrRe.exec(attrsRaw))) {
      const name = a[1].toLowerCase();
      const val = (a[3] ?? a[4] ?? "").trim();
      if (!ALLOWED_ATTRS.has(name)) continue;
      if ((name === "href" || name === "src" || name === "srcset") && !safeUrl(val)) continue;
      if (name === "style" && /javascript:|expression\s*\(/i.test(val)) continue;
      kept.push(`${name}="${val.replace(/"/g, "&quot;")}"`);
    }
    // Force external links to open safely.
    if (t === "a") {
      const hasTarget = kept.some((k) => k.startsWith("target="));
      if (hasTarget && !kept.some((k) => k.startsWith("rel="))) kept.push('rel="noopener noreferrer"');
    }
    return `<${t}${kept.length ? " " + kept.join(" ") : ""}${selfClose ? " /" : ""}>`;
  });
  return out;
}
