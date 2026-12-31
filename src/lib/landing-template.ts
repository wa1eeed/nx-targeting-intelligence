// A professional, NX-branded starter skeleton for a new landing page: responsive, RTL,
// navy + teal identity, truth-only placeholder copy to edit. Used when a page is created
// without HTML (so drafts are immediately previewable, not blank). Passes
// sanitizeLandingHtml (structural/text tags + a <style> block; no scripts).

export function defaultLandingHtml(title: string): string {
  const safe = (title || "عنوان الصفحة").replace(/[<>]/g, "");
  return `<style>
  .nx-lp { font-family: 'Tajawal', system-ui, sans-serif; color: #0f172a; line-height: 1.7; }
  .nx-lp * { box-sizing: border-box; }
  .nx-wrap { max-width: 1040px; margin: 0 auto; padding: 0 20px; }
  .nx-hero { background: linear-gradient(135deg, #16314f, #1e3a5f 55%, #22566a); color: #fff; padding: 88px 0 72px; text-align: center; }
  .nx-hero h1 { font-size: clamp(28px, 5vw, 52px); font-weight: 800; margin: 0 0 14px; letter-spacing: -0.5px; }
  .nx-hero p { font-size: clamp(16px, 2.4vw, 20px); color: rgba(255,255,255,.85); max-width: 640px; margin: 0 auto 28px; }
  .nx-cta { display: inline-block; background: #14b8a6; color: #04312c; font-weight: 800; font-size: 17px; padding: 14px 32px; border-radius: 14px; text-decoration: none; }
  .nx-cta.ghost { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.4); margin-right: 10px; }
  .nx-section { padding: 64px 0; }
  .nx-section h2 { font-size: clamp(24px, 4vw, 34px); font-weight: 800; text-align: center; margin: 0 0 8px; color: #16314f; }
  .nx-section .sub { text-align: center; color: #64748b; max-width: 560px; margin: 0 auto 40px; }
  .nx-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
  .nx-card { background: #f8fafc; border: 1px solid #e8eef4; border-radius: 18px; padding: 26px; }
  .nx-card .ic { width: 46px; height: 46px; border-radius: 12px; background: #1e3a5f14; color: #1e3a5f; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; margin-bottom: 14px; }
  .nx-card h3 { margin: 0 0 6px; font-size: 19px; font-weight: 700; color: #16314f; }
  .nx-card p { margin: 0; color: #475569; font-size: 15px; }
  .nx-band { background: #0f2740; color: #fff; text-align: center; border-radius: 24px; padding: 48px 24px; margin: 0 20px; }
  .nx-band h2 { color: #fff; }
  .nx-foot { text-align: center; color: #64748b; padding: 40px 0 56px; font-size: 14px; }
  @media (max-width: 760px) { .nx-grid { grid-template-columns: 1fr; } .nx-hero { padding: 64px 0 52px; } .nx-cta.ghost { display:block; margin: 12px auto 0; } }
</style>
<div class="nx-lp" dir="rtl">
  <header class="nx-hero">
    <div class="nx-wrap">
      <h1>${safe}</h1>
      <p>اكتب هنا جملة واحدة تلخّص القيمة اللي نقدمها لهذا العميل — واضحة وصادقة.</p>
      <a class="nx-cta" href="https://wa.me/9665xxxxxxxx">تواصل عبر واتساب</a>
      <a class="nx-cta ghost" href="https://example.com">تعرّف أكثر</a>
    </div>
  </header>

  <section class="nx-section">
    <div class="nx-wrap">
      <h2>ليش تختارنا</h2>
      <p class="sub">استبدل هذه النقاط بفوائد حقيقية وموثّقة تهمّ هذا القطاع.</p>
      <div class="nx-grid">
        <div class="nx-card"><div class="ic">1</div><h3>الفائدة الأولى</h3><p>وصف موجز للفائدة وكيف تحلّ مشكلة فعلية للعميل.</p></div>
        <div class="nx-card"><div class="ic">2</div><h3>الفائدة الثانية</h3><p>وصف موجز لميزة ملموسة بأرقام أو نتائج صحيحة.</p></div>
        <div class="nx-card"><div class="ic">3</div><h3>الفائدة الثالثة</h3><p>وصف موجز لما يميّز NX عن البدائل في هذا المجال.</p></div>
      </div>
    </div>
  </section>

  <section class="nx-section">
    <div class="nx-wrap">
      <div class="nx-band">
        <h2>جاهزون للبدء؟</h2>
        <p style="color:rgba(255,255,255,.85); max-width:520px; margin:8px auto 24px;">دعوة واضحة لخطوة واحدة — موعد، مكالمة، أو طلب عرض.</p>
        <a class="nx-cta" href="https://wa.me/9665xxxxxxxx">احجز مكالمة</a>
      </div>
    </div>
  </section>

  <footer class="nx-foot">
    <div class="nx-wrap">اسم شركتنا · <a href="https://example.com" style="color:#1e3a5f; text-decoration:none;">www.example.com</a></div>
  </footer>
</div>`;
}
