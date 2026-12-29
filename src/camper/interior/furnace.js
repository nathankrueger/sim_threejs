// The 20,000 BTU furnace in the front dinette bench: a round vent in either bench's aisle face (3104, 3105, 3102, 2818; the foil duct to the front one: 3115). The louvred grille beside it is the charger's
// (converter.js; owner, 2026-12-29). Runs as the thermostat asks (sys.furnaceRunning, panels.js): blower, igniter, burner and their sounds. Warm air cannot be seen: the glowing sheets that once stood before the vents were invented.
import { registerInteractable } from '../../core/interact.js';
import { noiseLoop, playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { Smoother } from '../../core/anim.js';
import { roundVent } from './kit.js';
import { DINETTE } from './dinette.js';

export function buildFurnace(ctx) {
  const { app, root } = ctx;
  const register = (x, y, r) => { const v = roundVent(r, { slant: -0.75, screws: [] }); v.name = 'furnaceVent'; v.position.set(x, y, DINETTE.zA); root.add(v); return v; };
  const vents = [register(1.2035, 1.8680, 0.069), register(-0.172, 1.5500, 0.067)];      // both of one size, their places from 3104, 3105, 3102 and 2818
  const blower = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 900 }, { type: 'peaking', frequency: 160, Q: 1, gain: 6 }], gain: 0.55, object: vents[0], zone: 'camper', refDistance: 0.9 });
  const burner = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 300 }], gain: 0.7, object: vents[0], zone: 'camper', refDistance: 0.9 });
  const fan = new Smoother(0, 1.4), flame = new Smoother(0, 2);
  let phase = 'off', tPhase = 0;
  registerInteractable(vents.map((v) => v.children[0]), {
    id: 'climate.furnace', label: 'Furnace vents', group: 'Climate',
    action: () => { sys.thermostat.mode = sys.thermostat.mode === 'heat' ? 'off' : 'heat'; if (sys.thermostat.mode === 'heat' && sys.thermostat.setF <= sys.cabinF) sys.thermostat.setF = Math.round(sys.cabinF + 4); },
    state: () => (sys.furnaceRunning ? `Running · ${phase}` : sys.thermostat.mode === 'heat' ? 'Idle (at setpoint)' : 'Off'),
    verb: () => (sys.thermostat.mode === 'heat' ? 'Set thermostat OFF' : 'Set thermostat to HEAT'),
  });
  app.onUpdate((dt) => {
    const want = sys.furnaceRunning;
    if (want && phase === 'off') { phase = 'purge'; tPhase = 0; }
    if (!want && phase !== 'off' && phase !== 'cooldown') { phase = 'cooldown'; tPhase = 0; }
    tPhase += dt;
    if (phase === 'purge' && tPhase > 4) { phase = 'ignite'; tPhase = 0; playSfx('igniter', vents[0], { zone: 'camper', volume: 0.5 }); }
    if (phase === 'ignite' && tPhase > 1) { phase = 'heating'; tPhase = 0; playSfx('whoosh', vents[0], { zone: 'camper', volume: 0.6 }); }
    if (phase === 'cooldown' && tPhase > 6) phase = 'off';
    fan.target = phase === 'off' ? 0 : 1; fan.tick(dt);
    flame.target = phase === 'heating' ? 1 : 0; flame.tick(dt);
    blower.setLevel(fan.value);
    burner.setLevel(flame.value * 0.6);
  });
}
