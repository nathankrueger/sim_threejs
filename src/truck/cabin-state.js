// What the keys of the dash work, without anything drawn: climate, four-wheel drive, drive mode, trailer brake gain, dimmer, sound. The rules are those of Ford's 2025 owner's manual
// (automatic climate p. 138 to 140, four-wheel drive p. 235, drive modes p. 310, trailer brake p. 373, dimmer p. 119); which key has which lamp is seen in 0119. cabin-keys.js joins it to the keys, screens.js shows it.
export const COLD = 59, HOT = 86, FAN = 7, DIM = 6, GAIN = 10;                  // one step below 60 °F reads LO, one above 85 HI (LO in 7664, HI in 0119)
export const MODES = ['Normal', 'Eco', 'Tow/Haul', 'Slippery', 'Off-Road'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const degrees = (t) => (t <= COLD ? 'LO' : t >= HOT ? 'HI' : `${t}°`);

export function cabinState() {
  const climate = { on: true, left: 67, right: 67, dual: false, auto: true, fan: 2, ac: true, maxAc: false, recirc: false, maxDefrost: false, rearDefrost: false, air: 'auto', wheelHeat: false, heat: [0, 0], cool: [0, 0] };      // heat, cool: driver's and passenger's seat, 0 to 3
  const S = { climate, drive: '2H', mode: 0, traction: true, descent: false, locker: false, cruise: false, gap: 4, lane: true, gain: 5, dim: DIM, parkBrake: false, pedals: 0, page: 0, sound: { on: false, volume: 8, track: 0, playing: true }, locked: false, says: '', saysFor: 0, version: 0 };      // says: what the cluster reports for a few seconds
  const did = () => { S.version++; }, say = (text, seconds = 4) => { S.says = text; S.saysFor = seconds; did(); };
  const wake = () => { if (!climate.on) { climate.on = true; climate.auto = true; } };
  /** maximum cooling and maximum defrost each take over the fan and give it back */
  const release = () => { climate.maxAc = climate.maxDefrost = false; if (climate.kept) { climate.fan = climate.kept.fan; climate.auto = climate.kept.auto; climate.air = climate.kept.air; climate.kept = null; } };
  const seize = () => { climate.kept ||= { fan: climate.fan, auto: climate.auto, air: climate.air }; climate.fan = FAN; climate.auto = false; };
  const AIR = ['face', 'face and feet', 'feet', 'feet and windshield', 'windshield'];

  Object.assign(S, {
    /** how hard the blower runs, 0 to 1: by itself in AUTO, harder the further the cab is from what was asked for */
    blower: (cabF) => (!climate.on ? 0 : climate.auto ? clamp(0.18 + Math.abs(clamp(climate.left, 60, 85) - cabF) * 0.03, 0.18, 0.85) : climate.fan / FAN),
    power() { if (climate.on) { release(); climate.on = false; } else wake(); did(); },
    turn(side, by) { wake(); if (climate.maxAc) release(); if (side && !climate.dual) climate.dual = true; const k = side ? 'right' : 'left'; climate[k] = clamp(climate[k] + by, COLD, HOT); if (!climate.dual) climate.right = climate.left; did(); },
    dual() { wake(); climate.dual = !climate.dual; if (!climate.dual) climate.right = climate.left; did(); },
    fan(by) { wake(); if (climate.kept) release(); if (climate.auto) { climate.auto = false; climate.air = climate.air === 'auto' ? AIR[0] : climate.air; } climate.fan = clamp(climate.fan + by, 1, FAN); did(); },
    auto() { wake(); release(); climate.auto = true; climate.air = 'auto'; did(); },
    ac() { wake(); if (climate.maxAc) release(); climate.ac = !climate.ac; did(); },
    maxAc() { wake(); const to = !climate.maxAc; release(); if (to) { seize(); climate.maxAc = climate.ac = climate.recirc = true; climate.air = AIR[0]; } did(); },      // switched off, the cooling stays on
    recirc() { wake(); if (climate.maxDefrost) return false; climate.recirc = !climate.recirc; did(); return true; },
    maxDefrost() { wake(); const to = !climate.maxDefrost; release(); if (to) { seize(); climate.maxDefrost = climate.rearDefrost = true; climate.recirc = false; climate.air = AIR[4]; } did(); },
    rearDefrost() { climate.rearDefrost = !climate.rearDefrost; did(); },
    airflow() { wake(); release(); climate.auto = false; climate.air = AIR[(AIR.indexOf(climate.air) + 1) % AIR.length]; did(); },
    wheelHeat() { climate.wheelHeat = !climate.wheelHeat; did(); },
    /** each press one step down from the highest, then off; heating and cooling exclude each other */
    seat(kind, side) { const [a, b] = kind === 'heat' ? [climate.heat, climate.cool] : [climate.cool, climate.heat]; a[side] = (a[side] + 3) % 4; if (a[side]) b[side] = 0; did(); },
    /** low range only at a standstill in neutral, both ways; returns what is missing */
    fourWheel(to, gear) { if (to === S.drive) return ''; if ((to === '4L' || S.drive === '4L') && gear !== 'N') { say('For 4x4 LOW shift to N'); return 'Shift to N first: low range engages only in neutral, standing still.'; } S.drive = to; say({ '2H': '4X2', '4H': '4X4 HIGH', '4L': '4X4 LOW' }[to]); return ''; },
    nextMode() { S.mode = (S.mode + 1) % MODES.length; say(`${MODES[S.mode]} mode`); },
    trailer(by) { S.gain = clamp(S.gain + by, 0, GAIN); say(`TBC gain ${S.gain.toFixed(1)}`); },
    tractionKey() { S.traction = !S.traction; say(S.traction ? 'AdvanceTrac on' : 'AdvanceTrac off'); },
    cruiseKey() { S.cruise = !S.cruise; say(`Adaptive cruise ${S.cruise ? 'ready' : 'off'}`); }, gapKey() { S.gap = S.gap > 1 ? S.gap - 1 : 4; say(`Gap ${'▮'.repeat(S.gap)}${'▯'.repeat(4 - S.gap)}`); }, laneKey() { S.lane = !S.lane; say(`Lane-Keeping System ${S.lane ? 'on' : 'off'}`); },      // manual, p. 298, 299, 317
    lockerKey() { S.locker = !S.locker; say(`Rear axle ${S.locker ? 'locked' : 'unlocked'}`); },
    descentKey() { S.descent = !S.descent; say(`Hill descent ${S.descent ? 'on' : 'off'}`); },
    brakeKey() { S.parkBrake = !S.parkBrake; say(S.parkBrake ? 'Park brake applied' : 'Park brake released'); },
    dimmer(by) { S.dim = clamp(S.dim + by, 1, DIM); did(); },
    nextPage() { S.page = 1 - S.page; did(); },
    lock(on) { S.locked = on; did(); },
    say,
    tick(dt) { if (S.saysFor > 0 && (S.saysFor -= dt) <= 0) { S.says = ''; did(); } },
  });
  return S;
}
