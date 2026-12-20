// 6.7L High Output Power Stroke — synthesized turbodiesel V8.
// An AudioWorklet renders every combustion event sample-accurately:
//   • uneven V8 firing pulse train (per-cylinder amplitude/timing variance)
//   • diesel clatter: injector pilot tick + metallic combustion knock rings
//   • exhaust resonances (muffler/pipe modes) → low drone that grows with load
//   • VGT turbo whistle + intake whoosh that lag with boost
//   • cam/gear whine, starter motor + cranking compression chugs
// Output 0 = engine bay (under the hood), output 1 = tailpipes. Each goes to a
// positional core/audio Source so it's muffled from inside the cab/camper.
import { audioCtx, Source, noiseBuffer } from '../core/audio.js';

const WORKLET = `
class BQ {
  constructor(){ this.b0=1;this.b1=0;this.b2=0;this.a1=0;this.a2=0;this.x1=0;this.x2=0;this.y1=0;this.y2=0; }
  set(t,f,q,sr){ const w=2*Math.PI*Math.min(f,sr*0.45)/sr, a=Math.sin(w)/(2*q), c=Math.cos(w), a0=1+a; let b0,b1,b2;
    if(t===0){ b0=a; b1=0; b2=-a; } else if(t===1){ b0=(1-c)/2; b1=1-c; b2=(1-c)/2; } else { b0=(1+c)/2; b1=-(1+c); b2=(1+c)/2; }
    this.b0=b0/a0; this.b1=b1/a0; this.b2=b2/a0; this.a1=-2*c/a0; this.a2=(1-a)/a0; return this; }
  run(x){ const y=this.b0*x+this.b1*this.x1+this.b2*this.x2-this.a1*this.y1-this.a2*this.y2; this.x2=this.x1; this.x1=x; this.y2=this.y1; this.y1=y; return y; }
}
const BP=0, LP=1, HP=2;
class Diesel extends AudioWorkletProcessor {
  static get parameterDescriptors(){ return ['rpm','load','boost','crank','running','brake'].map(n=>({name:n,defaultValue:0,minValue:0,maxValue:n==='rpm'?6000:1,automationRate:'k-rate'})); }
  constructor(){
    super(); const sr=sampleRate; this.sr=sr;
    this.phase=0; this.next=0.5; this.cyl=0; this.seed=12345;
    this.cylOff=[0.018,-0.012,0.026,-0.02,0.008,-0.024,0.014,-0.01];
    this.cylAmp=[1.0,0.86,1.12,0.93,1.06,0.82,1.15,0.95];
    this.exA=new BQ().set(BP,86,2.4,sr); this.exB=new BQ().set(BP,171,3.2,sr); this.exC=new BQ().set(BP,320,2.2,sr); this.exD=new BQ().set(BP,55,1.6,sr);
    this.exLP=new BQ().set(LP,900,0.7,sr); this.exLP2=new BQ().set(LP,1400,0.7,sr);
    this.flow=new BQ().set(BP,420,0.9,sr);
    this.clHP=new BQ().set(HP,1500,0.7,sr); this.clA=new BQ().set(BP,2350,7,sr); this.clB=new BQ().set(BP,3650,9,sr); this.clC=new BQ().set(BP,5400,6,sr); this.clD=new BQ().set(BP,1150,4,sr);
    this.body=new BQ().set(LP,240,0.9,sr); this.inBP=new BQ().set(BP,1600,0.9,sr); this.inLP=new BQ().set(LP,3200,0.7,sr);
    this.stBP=new BQ().set(BP,900,1.5,sr);
    this.eT=0; this.eC=0; this.eK=0; this.tAmp=0; this.cAmp=0; this.tick=-1;
    this.dT=Math.exp(-1/(sr*0.011)); this.dC=Math.exp(-1/(sr*0.0024)); this.dK=Math.exp(-1/(sr*0.0007));
    this.tPh=0; this.gPh=0; this.sPh=0; this.vib=0; this.sRpm=0; this.sB=0;
  }
  rnd(){ this.seed=(this.seed*16807)%2147483647; return this.seed/1073741823.5-1; }
  process(inputs, outputs, P){
    const o0=outputs[0][0], o1=outputs[1][0]; if(!o0||!o1) return true;
    const sr=this.sr, n=o0.length;
    const rpmT=P.rpm[0], load=P.load[0], boostT=P.boost[0], crank=P.crank[0], run=P.running[0], brake=P.brake[0];
    this.exLP.set(LP, 420+load*1100+rpmT*0.18+brake*500, 0.7, sr);
    this.exC.set(BP, 300+brake*180, 2.2+brake*2, sr);
    for(let i=0;i<n;i++){
      this.sRpm += (rpmT-this.sRpm)*0.0008;
      this.sB += (boostT-this.sB)*0.00025;
      const fFire=this.sRpm/60*4;
      this.phase += fFire/sr;
      if(this.phase>=this.next && this.sRpm>25){
        const c=this.cyl; this.cyl=(c+1)&7;
        if(run>0.5){
          this.tAmp=(0.55+0.6*load)*this.cylAmp[c]*(0.9+0.2*Math.abs(this.rnd()));
          this.cAmp=(0.85-0.55*Math.min(1,load*1.4))*(0.8+0.4*Math.abs(this.rnd()))*this.cylAmp[(c+3)&7];
          this.eC=1; this.tick=Math.floor(sr*0.0012);
        } else { this.tAmp=0.38*(crank>0.5?1:0.6)*this.cylAmp[c]; this.cAmp=0; }
        this.eT=1;
        this.next += 1 + this.cylOff[c] + this.rnd()*0.02;
      }
      if(this.phase>4096){ this.phase-=4096; this.next-=4096; }
      if(this.tick>=0){ if(this.tick===0) this.eK=1; this.tick--; }
      const nz=this.rnd();
      // ---- exhaust (output 1)
      const x=this.eT*this.tAmp*(0.65+0.35*nz);
      let ex=this.exA.run(x)*3.2+this.exB.run(x)*2.1+this.exC.run(x)*(1.1+brake*2.5)+this.exD.run(x)*2.4+x*0.35;
      ex+=this.flow.run(nz)*(0.01+0.05*load*this.sRpm/3000+0.04*brake*this.eT);
      ex=this.exLP2.run(this.exLP.run(ex));
      // ---- engine bay (output 0)
      const clat=this.clHP.run(nz*this.eC*this.cAmp);
      const tk=nz*this.eK*0.55;
      let bay=this.clA.run(clat)*2.6+this.clB.run(clat)*2.0+this.clC.run(clat+tk)*1.6+this.clD.run(clat)*1.4+clat*0.25+tk*0.3;
      bay+=this.body.run(x)*1.4;
      // turbo whistle (VGT) + intake whoosh
      const ft=1900+6800*this.sB; this.tPh+=ft/sr; if(this.tPh>1) this.tPh-=1;
      this.vib+=0.37/sr; const vib=Math.sin(this.vib*6.283)*0.004;
      bay+=Math.sin((this.tPh+vib)*6.283)*(0.004+0.05*Math.pow(this.sB,1.6))*(run>0.5?1:0);
      bay+=this.inLP.run(this.inBP.run(nz))*(0.012+0.11*this.sB*(0.3+load))*(run>0.5?1:0);
      // cam/gear whine
      const fg=this.sRpm/60*29; this.gPh+=fg/sr; if(this.gPh>1) this.gPh-=1;
      bay+=Math.sin(this.gPh*6.283)*0.006*Math.min(1,this.sRpm/800);
      // starter motor
      if(crank>0.5){ this.sPh+=(150+this.sRpm*0.25)/sr; if(this.sPh>1) this.sPh-=1; const saw=this.sPh*2-1; bay+=(saw*0.09+this.stBP.run(nz)*0.12)*(0.7+0.3*Math.sin(this.sPh*6.283*3)); }
      this.eT*=this.dT; this.eC*=this.dC; this.eK*=this.dK;
      o0[i]=Math.tanh(bay*0.9)*0.75;
      o1[i]=Math.tanh(ex*0.8)*0.85;
    }
    return true;
  }
}
registerProcessor('diesel-engine', Diesel);
`;

let modulePromise = null;
const FORCE_FALLBACK = typeof location !== 'undefined' && new URLSearchParams(location.search).has('dieselFallback');

/** Instantiate the worklet DSP class on the main thread (for offline rendering). */
function offlineDieselClass(sr) {
  let Cls = null;
  const Base = class { constructor() { this.port = { postMessage() {}, onmessage: null }; } };
  // eslint-disable-next-line no-new-func
  new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', WORKLET)(Base, (n, c) => { Cls = c; }, sr);
  return Cls;
}

/** Render a seamless loop (whole engine cycles) of the diesel at fixed params. ch0 = bay, ch1 = exhaust. */
function renderLoop(ctx, Cls, { rpm, load = 0, boost = 0, crank = 0, running = 1, seconds = 1.2 }) {
  const sr = ctx.sampleRate, proc = new Cls(), B = 128;
  const P = { rpm: [rpm], load: [load], boost: [boost], crank: [crank], running: [running], brake: [0] };
  const o0 = new Float32Array(B), o1 = new Float32Array(B), outs = [[o0], [o1]];
  for (let i = 0; i < (sr * 0.7) / B; i++) proc.process([], outs, P); // settle smoothers
  const cycle = 120 / Math.max(60, rpm);
  const len = Math.round(Math.max(1, Math.round(seconds / cycle)) * cycle * sr);
  const buf = ctx.createBuffer(2, len, sr);
  const c0 = buf.getChannelData(0), c1 = buf.getChannelData(1);
  for (let off = 0; off < len; off += B) {
    proc.process([], outs, P);
    const m = Math.min(B, len - off);
    c0.set(o0.subarray(0, m), off); c1.set(o1.subarray(0, m), off);
  }
  const f = Math.min(384, (len / 4) | 0); // crossfade the loop seam
  for (let i = 0; i < f; i++) { const t = i / f; c0[len - f + i] = c0[len - f + i] * (1 - t) + c0[i] * t; c1[len - f + i] = c1[len - f + i] * (1 - t) + c1[i] * t; }
  return buf;
}

/** Standard-node engine used when AudioWorklet is unavailable (e.g. insecure http context). */
class FallbackEngine {
  constructor(ctx, bay, ex) {
    this.ctx = ctx;
    const Cls = offlineDieselClass(ctx.sampleRate);
    // 8 rpm steps keep playbackRate within ~±12% of a rendered step, so the exhaust/clatter
    // resonances (formants) barely shift — no "chipmunk" when revving.
    const t0 = performance.now();
    this.bases = [
      [620, 0.04], [760, 0.1], [950, 0.2], [1200, 0.32], [1500, 0.45], [1900, 0.6], [2400, 0.75], [3050, 0.9],
    ].map(([rpm, load]) => ({ rpm, load, buf: renderLoop(ctx, Cls, { rpm, load, boost: 0, seconds: 1.6 }) }));
    console.info(`[diesel] fallback loops rendered in ${(performance.now() - t0).toFixed(0)} ms`);
    const crankBuf = renderLoop(ctx, Cls, { rpm: 200, crank: 1, running: 0, seconds: 1.5 });
    const mkLayer = (buf) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const g = ctx.createGain(); g.gain.value = 0;
      const sp = ctx.createChannelSplitter(2);
      src.connect(g).connect(sp); sp.connect(bay.input, 0); sp.connect(ex.input, 1);
      src.start(0, Math.random() * buf.duration);
      return { src, g };
    };
    this.layers = this.bases.map((b) => ({ ...mkLayer(b.buf), base: b.rpm }));
    this.crank = mkLayer(crankBuf);
    // live turbo whistle + intake whoosh (bay)
    this.turbo = ctx.createOscillator(); this.turbo.type = 'sine'; this.turbo.frequency.value = 1900;
    this.turboG = ctx.createGain(); this.turboG.gain.value = 0;
    this.turbo.connect(this.turboG).connect(bay.input); this.turbo.start();
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer('white'); n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 0.9;
    this.intakeG = ctx.createGain(); this.intakeG.gain.value = 0;
    n.connect(bp).connect(this.intakeG).connect(bay.input); n.start();
  }
  set({ rpm = 0, load = 0, boost = 0, crank = 0, running = 0 }) {
    const t = this.ctx.currentTime, tc = 0.03;
    const L = this.layers;
    // rpm crossfade weights between neighbouring pre-rendered bases
    const w = L.map(() => 0);
    if (rpm <= L[0].base) w[0] = 1;
    else if (rpm >= L[L.length - 1].base) w[L.length - 1] = 1;
    else for (let i = 0; i < L.length - 1; i++) if (rpm >= L[i].base && rpm <= L[i + 1].base) { const k = (rpm - L[i].base) / (L[i + 1].base - L[i].base); w[i] = Math.cos(k * Math.PI / 2); w[i + 1] = Math.sin(k * Math.PI / 2); }
    L.forEach((l, i) => {
      l.g.gain.setTargetAtTime(running > 0.5 ? w[i] * (0.72 + 0.15 * load) : 0, t, tc);
      l.src.playbackRate.setTargetAtTime(Math.min(2, Math.max(0.5, Math.max(1, rpm) / l.base)), t, tc);
    });
    this.crank.g.gain.setTargetAtTime(crank > 0.5 ? 1 : 0, t, tc);
    this.crank.src.playbackRate.setTargetAtTime(Math.min(2, Math.max(0.5, rpm / 200 || 1)), t, tc);
    this.turbo.frequency.setTargetAtTime(1900 + 6800 * boost, t, 0.08);
    this.turboG.gain.setTargetAtTime(running > 0.5 ? 0.004 + 0.05 * Math.pow(boost, 1.6) : 0, t, 0.08);
    this.intakeG.gain.setTargetAtTime(running > 0.5 ? 0.012 + 0.11 * boost * (0.3 + load) : 0, t, 0.08);
  }
}

export class DieselSound {
  constructor({ bay, exhaust }) {
    this.bayObj = bay; this.exObj = exhaust;
    this.node = null; this.fb = null; this.mode = null; this.ready = false;
    this._last = {}; this._pending = null;
  }
  /** Build the engine voice once (needs an AudioContext; call from a user gesture). */
  ensure() {
    if (this.mode) return Promise.resolve(true);
    if (this._pending) return this._pending;
    this._pending = (async () => {
      const ctx = audioCtx();
      if (!ctx) return false;
      this.bay = new Source({ object: this.bayObj, zone: 'outside', refDistance: 2.4, rolloff: 1.05, volume: 0.95 });
      this.ex = new Source({ object: this.exObj, zone: 'outside', refDistance: 2.6, rolloff: 1.0, volume: 1.0 });
      if (ctx.audioWorklet && !FORCE_FALLBACK) {
        try {
          if (!modulePromise) {
            const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
            modulePromise = ctx.audioWorklet.addModule(url);
          }
          await modulePromise;
          this.node = new AudioWorkletNode(ctx, 'diesel-engine', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [1, 1] });
          this.node.connect(this.bay.input, 0);
          this.node.connect(this.ex.input, 1);
          this.mode = 'worklet';
          console.warn('[diesel] engine sound: AudioWorklet path (sample-accurate synth)');
        } catch (e) { console.warn('[diesel] AudioWorklet failed, falling back', e); this.node = null; }
      }
      if (!this.mode) {
        this.fb = new FallbackEngine(ctx, this.bay, this.ex);
        this.mode = 'fallback';
        console.warn(`[diesel] engine sound: FALLBACK path (pre-rendered loops; AudioWorklet ${ctx.audioWorklet ? 'disabled' : 'unavailable — insecure context?'})`);
      }
      this.ready = true;
      this.set(this._last);
      return true;
    })();
    return this._pending;
  }
  set(p) {
    Object.assign(this._last, p);
    if (this.mode === 'worklet') {
      const t = this.node.context.currentTime;
      for (const [k, v] of Object.entries(p)) { const prm = this.node.parameters.get(k); if (prm) prm.setTargetAtTime(v, t, 0.015); }
    } else if (this.mode === 'fallback') this.fb.set(this._last);
  }
  /** Exhaust-brake / VGT release "pfft" on throttle lift. */
  pfft(strength = 1) {
    if (!this.bay) return;
    const ctx = audioCtx(), t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = noiseBuffer('white');
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(700, t + 0.45); bp.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35 * strength, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    n.connect(bp).connect(g).connect(this.bay.input);
    n.start(t, Math.random() * 2, 0.7);
  }
}
