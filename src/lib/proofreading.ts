// ── Proofreading gate (owner incident 2026-12-30) ───────────────────────────
// A queued outreach message read «شفنا أعجبنا أن شركتكم…» (two opening verbs
// back to back) and «250 مشروعاً» (tanween, against the owner's standing
// no-tanween rule). The owner ordered the rule into the platform itself:
// the writing guide carries it, and this pure evaluator enforces the two
// mechanically checkable classes at draft create/update and at approval,
// naming the offending word so the writer fixes it instead of guessing.
//
// Deliberately conservative to avoid false positives:
// - URLs, email addresses, HTML tags and {{merge}} placeholders are ignored.
// - A "duplicate" is the same Arabic word twice with only spaces between;
//   punctuation or a line break between them is not flagged.
// - Numbers never join or split a pair (a digit between words breaks it).
// Full human proofreading is still required by the guide; this gate only
// catches what a machine can prove.

export type ProofreadingIssue = {
  code: "proofreading_tanween" | "proofreading_duplicate_word" | "proofreading_double_verb";
  word: string;
  messageAr: string;
};

export type ProofreadingResult = { ok: boolean; issues: ProofreadingIssue[]; reasons: string[] };

const TANWEEN = /[\u064B-\u064D]/;
// Arabic letters + combining marks, so a tanween-bearing word is one token.
const ARABIC_TOKEN = /[\u0621-\u064A\u066E-\u06D3][\u0621-\u064A\u066E-\u06D3\u064B-\u0652\u0640]*/g;

/** Opening observation verbs that must never stack («شفنا أعجبنا»). */
const OPENING_VERBS = new Set([
  "شفنا", "لاحظنا", "أعجبنا", "اعجبنا", "رأينا", "راينا",
  "شاهدنا", "وجدنا", "عرفنا", "قرأنا", "قرانا", "تابعنا",
]);

function clean(text: string): string {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, " ")
    .replace(/\{\{[^}]*\}\}/g, " ");
}

function normalize(word: string): string {
  return word.replace(/[\u064B-\u0652\u0640]/g, "");
}

export function evaluateProofreading(input: {
  subject?: string | null;
  body?: string | null;
}): ProofreadingResult {
  const issues: ProofreadingIssue[] = [];
  const seen = new Set<string>();
  const push = (issue: ProofreadingIssue) => {
    const key = `${issue.code}:${issue.word}`;
    if (seen.has(key)) return;
    seen.add(key);
    issues.push(issue);
  };

  for (const raw of [input.subject ?? "", input.body ?? ""]) {
    if (!raw.trim()) continue;
    const text = clean(raw);
    const tokens: { word: string; norm: string; start: number; end: number }[] = [];
    for (const m of text.matchAll(ARABIC_TOKEN)) {
      const word = m[0];
      tokens.push({ word, norm: normalize(word), start: m.index!, end: m.index! + word.length });
      if (TANWEEN.test(word)) {
        push({
          code: "proofreading_tanween",
          word,
          messageAr: `proofreading_tanween: كلمة «${word}» فيها تنوين، وقاعدة المالك صفر تنوين في الرسائل — اكتبها بدون تنوين (مثال: مشروعاً تصير مشروع) ثم أعد المحاولة.`,
        });
      }
    }
    for (let i = 1; i < tokens.length; i++) {
      const prev = tokens[i - 1];
      const cur = tokens[i];
      // Only spaces/tabs between the two words counts as consecutive;
      // punctuation, digits or a line break in between breaks the pair.
      if (!/^[ \t]+$/.test(text.slice(prev.end, cur.start))) continue;
      if (prev.norm.length >= 2 && prev.norm === cur.norm) {
        push({
          code: "proofreading_duplicate_word",
          word: cur.word,
          messageAr: `proofreading_duplicate_word: كلمة «${cur.word}» مكررة مرتين ورا بعض — احذف التكرار ودقق الرسالة كاملة قبل الاعتماد.`,
        });
      } else if (OPENING_VERBS.has(prev.norm) && OPENING_VERBS.has(cur.norm)) {
        push({
          code: "proofreading_double_verb",
          word: `${prev.word} ${cur.word}`,
          messageAr: `proofreading_double_verb: «${prev.word} ${cur.word}» فعلين افتتاحيين ورا بعض — اختر واحداً بس (مثال: شفنا أن شركتكم، لا شفنا أعجبنا أن شركتكم) ودقق الرسالة كاملة قبل الاعتماد.`,
        });
      }
    }
  }

  return { ok: issues.length === 0, issues, reasons: issues.map((i) => i.messageAr) };
}

/** Throw with the Arabic, word-naming reasons when the text fails the gate. */
export function assertProofreading(input: { subject?: string | null; body?: string | null }): void {
  const result = evaluateProofreading(input);
  if (!result.ok) throw new Error(result.reasons.join(" "));
}
