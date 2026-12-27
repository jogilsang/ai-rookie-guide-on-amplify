// Fills the checkout page for one version: node scripts/build_rollout.mjs <1|2>. Version 2 has a deliberate bug.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const version = process.argv[2];
if (!['1', '2'].includes(version)) throw new Error('usage: build_rollout.mjs <1|2>');
const pay = version === '1'
  ? "o.textContent='Order placed. Thank you.';o.className='';"
  : "o.textContent='Payment failed: the button asks for something that is not there.';o.className='bad';";
const page = readFileSync(new URL('../rollout/site/page.html', import.meta.url), 'utf8').replaceAll('__VERSION__', version).replace('__PAY__', pay);
mkdirSync(new URL('../rollout/dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../rollout/dist/index.html', import.meta.url), page);
