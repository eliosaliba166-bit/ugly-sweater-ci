// SPDX-License-Identifier: MIT
import { healthScore, sizeForScore } from './health.mjs';

const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' })[ch]);
export function shareCard(data, repo, date = new Date()) {
  const score = data.runs?.length ? healthScore({ failing:data.failures?.length || 0, flaky:data.flaky?.length || 0, skipped:data.skipped?.length || 0 }) : null;
  const sweater = String(data.sweater || '').replace(/^.*?<svg[^>]*>/s, '').replace(/<\/svg>\s*$/s, '');
  const name = esc(repo), size = score === null ? 'unmeasured' : sizeForScore(score).tag;
  const stamp = date.toISOString().slice(0,10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#fff8d9"/><text x="40" y="64" font-family="Arial,sans-serif" font-size="38" font-weight="700">Ugly Sweater CI · ${name}</text><svg x="372" y="76" width="456" height="425" viewBox="0 0 440 410">${sweater}</svg><text x="600" y="530" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700">Health ${score ?? 'not measured'} / 100 · SIZE ${esc(size)}</text><text x="600" y="568" text-anchor="middle" font-family="Arial,sans-serif" font-size="22">Failing ${data.failures?.length || 0} · flaky ${data.flaky?.length || 0} · skipped ${data.skipped?.length || 0} · ${stamp}</text><text x="600" y="608" text-anchor="middle" font-family="Arial,sans-serif" font-size="18">knit by Ugly Sweater CI</text></svg>`;
}
