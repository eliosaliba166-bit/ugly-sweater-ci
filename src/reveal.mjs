// SPDX-License-Identifier: MIT
import { timelineFrames } from './timeline.mjs';

export function sweaterReveal(data = {}, { reducedMotion = false } = {}) {
  const finalHealth = Number.isFinite(data.health) ? data.health : 100;
  const rawFrames = timelineFrames(data);
  const frames = rawFrames.map((frame, index) => ({
    order: index,
    run: frame.run,
    patch: frame.patch,
    sweater: frame.sweater.replace(/<circle\b(?=[^>]*class="bulb")[^>]*>.*?<\/circle>/g, ''),
    health: Math.round(finalHealth * (index + 1) / Math.max(1, rawFrames.length + 1))
  }));
  const final = { order: frames.length, patch: 'flaky bulbs', health: finalHealth, sweater: data.sweater || frames.at(-1)?.sweater || '' };
  return reducedMotion ? [final] : [...frames, final];
}
