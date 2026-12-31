/**
 * One-time taxonomy backfill: canonical sector/city, raw preserved.
 * Usage: npx tsx scripts/backfill-taxonomy.ts [--apply]
 * Default is dry-run preview with the mapping report.
 */
import { runTaxonomyBackfill } from "../src/lib/services/companies";

const apply = process.argv.includes("--apply");
const report = await runTaxonomyBackfill({ dryRun: !apply });
console.log(JSON.stringify(report, null, 2));
console.log(apply ? "Applied." : "Dry run only — re-run with --apply to write.");
process.exit(0);
