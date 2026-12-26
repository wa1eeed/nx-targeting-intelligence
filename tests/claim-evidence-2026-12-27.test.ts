import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateClaimEvidence } from "../src/lib/claim-evidence";

const muqawil = [{ source: "https://www.muqawil.org/en/contractors/20050554/143", note: "تسجيل مقاول", date: "2026-12-26" }];

test("Alariaf incident: no-website claim contradicted by recorded website", () => {
  const r = evaluateClaimEvidence({
    body: "لم نجد لكم موقعاً رسمياً ظاهراً. غياب الموقع يعني أن الطلب يذهب لغيركم.",
    targetingReason: "مصنفون درجة ثالثة، ولم نجد لكم موقعاً رسمياً ظاهراً",
    company: { website: "https://alariafco.com/", domain: "alariafco.com", dataSources: muqawil },
  });
  assert.equal(r.ok, false);
  assert.match(r.reasons.join(" "), /claim_contradicted/);
});

test("no-website claim with only a registry profile (empty website field) is blocked", () => {
  const r = evaluateClaimEvidence({
    body: "with no official website located",
    company: { website: null, domain: "example.com", dataSources: muqawil },
  });
  assert.equal(r.ok, false);
  assert.match(r.reasons.join(" "), /claim_evidence_missing/);
});

test("no-website claim passes only with dated website-check evidence and no website", () => {
  const r = evaluateClaimEvidence({
    body: "لم نجد لكم موقعاً رسمياً ظاهراً",
    company: {
      website: null, domain: "example.com",
      dataSources: [{ source: "https://example.com/", note: "فحص الموقع والنطاق والبحث 2026-12-27: لا موقع رسمي ظاهر", date: "2026-12-27" }],
    },
  });
  assert.equal(r.ok, true, r.reasons.join(" "));
});

test("website-defect claim needs dated evidence from the site itself", () => {
  const blocked = evaluateClaimEvidence({
    body: "يظهر موقعكم الحالي بصفحات تحت الإنشاء",
    company: { website: "https://mep-tec-sa.com/", domain: "mep-tec.com", dataSources: muqawil },
  });
  assert.equal(blocked.ok, false);
  const ok = evaluateClaimEvidence({
    body: "عدادات صفرية للعمالة والعملاء",
    company: {
      website: "https://al-hada.com.sa/", domain: "al-hada.com.sa",
      dataSources: [{ source: "https://al-hada.com.sa/", note: "فحص الموقع: 0 Qualified WORKERS 0 Valuable CLIENTS", date: "2026-12-27" }],
    },
  });
  assert.equal(ok.ok, true, ok.reasons.join(" "));
});

test("personalised claim without any dated source is blocked; with source passes", () => {
  assert.equal(evaluateClaimEvidence({ body: "x", targetingReason: "منذ 2004", company: { website: "https://a.sa", dataSources: [] } }).ok, false);
  assert.equal(evaluateClaimEvidence({ body: "x", targetingReason: "منذ 2004", company: { website: "https://a.sa", dataSources: muqawil } }).ok, true);
});

test("gate is wired into approval and send; settings state approval basis = campaign mode", () => {
  const emails = readFileSync("src/lib/services/emails.ts", "utf8");
  assert.ok((emails.match(/evaluateClaimEvidence/g) ?? []).length >= 3, "import + approve + send");
  const settings = readFileSync("src/app/(app)/settings/scheduling-form.tsx", "utf8");
  assert.match(settings, /من يقرر إن الرسالة تطلع؟ اختيارك في الحملة نفسها/);
  assert.doesNotMatch(readFileSync("src/app/(app)/settings/page.tsx", "utf8"), /الإرسال يتطلب اعتماداً ويتحقق/);
});
