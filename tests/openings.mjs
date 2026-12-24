// Shared by openings-out, openings-push and openings-in: opens the rig, runs openings.page.mjs in it piece by piece and collects what went wrong.
// OPENINGS=propane node --test tests/openings-out.test.mjs : only the controls whose name contains this (what they need opened first counts, too)
import { openRig } from './rig.mjs';

export async function openings(part) {
  const rig = await openRig(), run = (fn, arg) => rig.page.evaluate(fn, arg);
  await run(async () => { window.P = await import('/tests/openings.page.mjs'); window.IDS = window.P.controls(); window.P.settle(); });
  let side = await run((part) => { return window.IDS.filter((id) => window.P.indoors(id) === (part === 'in')); }, part); const only = process.env.OPENINGS; if (only) side = side.filter((id) => id.includes(only) || /^bumper\.step$/.test(id));
  /** each control on its own, `n` at a time */
  const each = async (list, what, opt) => { const out = []; for (let i = 0; i < list.length; i += 8) out.push(...await run(({ l, what, opt }) => l.map((id) => window.P[what](id, opt)), { l: list.slice(i, i + 8), what, opt })); return out; };
  /** every control in turn; what can't be used yet is tried again with all else open that is in its way (`key`: the propane tray behind its hatch, the tray under the stairs once the removable step is away) */
  const all = async (key) => {
    const done = await each(side, 'tryOne'), good = (r) => r.n, again = (r) => r.not && (!r.quiet || /^(hatch|underStairs)/.test(r.id)); let left = done.filter(again), out = done.filter(good);
    for (let k = 0; k < 3 && left.length; k++) { await run((l) => window.P.openAll(l), out.map((r) => r.id).filter((id) => key.test(id))); const more = await each(left.map((r) => r.id), 'tryOne'), now = more.filter(good); await run(() => window.P.shutAll()); out.push(...now); left = more.filter(again); if (!now.length) break; }
    console.log(`   ${out.length} of ${side.length} controls open something: ${out.map((r) => r.id).join(' ')}\n   ${out.reduce((n, r) => n + r.n, 0)} walks`); return out;
  };
  /** opens all of these and leaves them open */
  const openAll = (ids) => run((l) => window.P.openAll(l), ids);
  return { rig, run, side, each, all, openAll };
}
