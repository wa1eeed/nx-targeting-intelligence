// Internal scheduler worker for the marketing journey.
// Runs as its own container (see docker-compose.yml). Every 60s it calls the
// app's /api/cron/journey endpoint with the shared CRON_SECRET; the app then
// executes any due delayed/time-based journey steps. Keeping the schedule in a
// tiny worker (not the Next.js app) means journey steps fire on time 24/7,
// independent of when Claude runs.

const URL_TARGET = process.env.CRON_TARGET_URL || "http://app:3000/api/cron/journey";
const SECRET = process.env.CRON_SECRET || "";
const INTERVAL_MS = Number(process.env.CRON_INTERVAL_MS || 60000);

async function tick() {
  try {
    const res = await fetch(URL_TARGET, {
      method: "POST",
      headers: { "x-cron-secret": SECRET },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body.ok === false) {
      console.error(`[journey-cron] ${new Date().toISOString()} status=${res.status}`, JSON.stringify(body));
    } else if (body.executed || body.scheduled || body.timeDue) {
      console.log(`[journey-cron] ${new Date().toISOString()}`, JSON.stringify(body));
    }
  } catch (e) {
    console.error(`[journey-cron] ${new Date().toISOString()} error:`, e?.message || e);
  }
}

if (!SECRET) {
  console.warn("[journey-cron] CRON_SECRET is empty — the endpoint will reject calls until it is set.");
}
console.log(`[journey-cron] started; polling ${URL_TARGET} every ${INTERVAL_MS}ms`);
setInterval(tick, INTERVAL_MS);
tick();
