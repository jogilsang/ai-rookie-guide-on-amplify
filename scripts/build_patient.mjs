// Fills the patient page for one version: node scripts/build_patient.mjs <1|2> <backendUrl> <publishableKey>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [version, url, key] = process.argv.slice(2);
if (!['1', '2'].includes(version) || !url || !key) throw new Error('usage: build_patient.mjs <1|2> <url> <key>');
const v = version === '1'
  ? { COLUMN: 'customer', TOTAL: '`${body.length} orders today`' }
  : { COLUMN: 'customer_name', TOTAL: '`Total: ${body.length - 5} items`' }; // a deliberately wrong total: the bug that sends you back
let page = readFileSync(new URL('../patient/site/page.html', import.meta.url), 'utf8');
for (const [k, val] of Object.entries({ VERSION: version, URL: url, KEY: key, ...v })) page = page.replaceAll(`__${k}__`, val);
mkdirSync(new URL('../patient/dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../patient/dist/index.html', import.meta.url), page);
