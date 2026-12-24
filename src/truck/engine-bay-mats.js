// Surfaces and printing of the engine bay. Every material has the same three pictures (colour, relief, gloss) and the same shader, so the whole bay costs
// one shader program; the colours of single parts are in the geometry (engine-bay-kit.js). All pictures are drawn here; the wording is copied from the
// owner's reference photo (ref_engine_bay_2025.png), as far as it can be read there.
import * as THREE from 'three';
import { generateSet } from '../core/textures.js';
import { makeNoise, fbm, rng } from '../core/noise.js';
import { lzExplode } from '../core/explode.js';

/** how far the hood is open, 0…1 */
export const bayOpen = { value: 0 };
/**
 * Light under the open hood. The baked light knows this place only with the hood shut, in the dark. Open, it gets the light of the free air in front of and
 * above the nose, as much of it as the parts around let through (worked out beforehand, vColor.a). The mirror image of the surroundings fades with it.
 */
const LIGHT = `
uniform float bayOpen;
float bayLid( vec3 w, vec3 d, float rough ) { // how much of what w mirrors in direction d is the raised hood, which is dark underneath; a rough skin mirrors it blurred, the more so the further away
	vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, r = mat3( lzWorldToRig ) * d; float a = bayOpen * 0.98; vec2 t = vec2( cos( a ), sin( a ) ), n = vec2( - t.y, t.x ), q = vec2( 3.95, 1.51 ) - p.xy;
	float f = dot( r.xy, n ); if ( f <= 0.0 ) return 0.0; float l = max( dot( q, n ), 0.0 ) / max( f, 0.02 ), s = dot( r.xy * l - q, t ), b = 0.1 + 0.9 * rough * l;
	return smoothstep( 0.0, 0.25, f ) * smoothstep( - b, b, s ) * ( 1.0 - smoothstep( 1.4 - b, 1.4 + b, s ) ) * ( 1.0 - smoothstep( 0.88 - b, 0.88 + b, abs( p.z + r.z * l ) ) );
}
vec3 bayGI( vec3 w, vec3 n, int zone ) {
	vec3 shut = giIrradiance( w, n, zone ); float k = max( bayOpen, lzExplode ); if ( zone != 0 || k <= 0.0 ) return shut;
	mat3 m = mat3( lzWorldToRig ); vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, q = vec3( 5.05 + 0.25 * ( p.x - 4.5 ), 1.95, p.z * 1.15 );
	vec3 open = giIrradiance( w + ( q - p ) * m, normalize( n + vec3( 0.30, 0.45, 0.0 ) * m ), 0 );
	open = mix( vec3( dot( open, vec3( 0.2126, 0.7152, 0.0722 ) ) ), open, 0.35 ) * 2.4;      // white balance and exposure of a phone held into the bay
	return mix( shut, open, k ) * mix( 1.0, max( vColor.a, 0.0 ), k );      // (at a rounded edge the smoothing reads a little past the end: below zero, and the root of it is no number)
}
#define giIrradiance( w, n, z ) bayGI( w, n, z )
#include <envmap_physical_pars_fragment>
#undef giIrradiance
`;
const SHADOW = `
{ float k = max( bayOpen, lzExplode ), a = mix( 1.0, max( vColor.a, 0.0 ), k ); vec3 s = reflectedLight.indirectSpecular; reflectedLight.indirectSpecular = mix( s, vec3( dot( s, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * mix( vec3( 1.0 ), diffuseColor.rgb / max( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-3 ), metalnessFactor ), 0.85 * k ) * a * mix( 1.0, a, 0.5 ) * ( 1.0 + 0.7 * k ) * ( 1.0 - 0.62 * bayOpen * ( 1.0 - lzExplode ) * bayLid( lzFragWorld, transpose( mat3( viewMatrix ) ) * reflect( - geometryViewDir, normalize( mix( geometryNormal, nonPerturbedNormal, smoothstep( 0.1, 0.35, material.roughness ) ) ) ), material.roughness ) ); reflectedLight.directDiffuse *= sqrt( a ); reflectedLight.directSpecular = min( reflectedLight.directSpecular * a, vec3( mix( 4.0, 0.75, k ) ) ); }      // no white flares off a pipe
#include <aomap_fragment>
`;
export function bayLit(m) {
  m.vertexColors = true; m.userData.unique = true;
  m.onBeforeCompile = (sh) => { if (!m.userData.lzPatched) return; sh.uniforms.bayOpen = bayOpen; sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', LIGHT).replace('#include <aomap_fragment>', SHADOW); };
  m.customProgramCacheKey = () => 'engineBay'; return m;
}

// ---------------------------------------------------------------- printing
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.own = true; return t; };
const F = 'Arial, "Helvetica Neue", Helvetica, sans-serif', NARROW = '"Arial Narrow", "Liberation Sans Narrow", ' + F;
const text = (g, s, x, y, size, { w, f = 700, c, a = 'left', font = F } = {}) => { g.font = `${f} ${size}px ${font}`; g.textAlign = a; g.textBaseline = 'alphabetic'; if (c) g.fillStyle = c; g.fillText(s, x, y, w); };
const line = (g, x0, y0, x1, y1, w = 2, c = '#e9e9e6', dash = []) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); };
const tri = (g, x, y, s, fill, mark = '!', ink = '#111') => { g.fillStyle = fill; g.strokeStyle = ink; g.lineWidth = s * 0.05; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y - s * 0.52); g.lineTo(x + s * 0.55, y + s * 0.42); g.lineTo(x - s * 0.55, y + s * 0.42); g.closePath(); g.fill(); if (mark !== '!') g.stroke(); if (mark === '!') text(g, '!', x, y + s * 0.33, s * 0.72, { f: 900, a: 'center', c: ink }); else if (mark) mark(g, x, y + s * 0.12, s * 0.42, ink); };
const code = (g, x, y, s, seed = 3, c = '#111') => { const R = rng(seed), n = 14; g.fillStyle = c; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i === 0 || j === n - 1 || (i === n - 1 && j % 2) || (j === 0 && i % 2 === 0) || R() < 0.48) g.fillRect(x + i * s / n, y + j * s / n, s / n + 0.4, s / n + 0.4); };
const book = (g, x, y, s, c) => { g.strokeStyle = c; g.lineWidth = s * 0.09; g.lineJoin = 'round'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x, y - s * 0.28); g.quadraticCurveTo(x + k * s * 0.25, y - s * 0.46, x + k * s * 0.5, y - s * 0.32); g.lineTo(x + k * s * 0.5, y + s * 0.32); g.quadraticCurveTo(x + k * s * 0.25, y + s * 0.18, x, y + s * 0.36); g.closePath(); g.stroke(); } text(g, 'i', x + s * 0.25, y + s * 0.16, s * 0.46, { f: 900, a: 'center', c }); };
// signs of the battery label
const SIGN = {
  ban: (g, x, y, r, f) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); f?.(g, x, y, r); g.strokeStyle = '#c8202a'; g.lineWidth = r * 0.2; g.beginPath(); g.arc(x, y, r * 0.9, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.62, y - r * 0.62); g.lineTo(x + r * 0.62, y + r * 0.62); g.stroke(); },
  flame: (g, x, y, r) => { g.fillStyle = '#16171a'; g.beginPath(); g.moveTo(x - r * 0.3, y + r * 0.5); g.quadraticCurveTo(x - r * 0.6, y - r * 0.1, x, y - r * 0.6); g.quadraticCurveTo(x + r * 0.1, y - r * 0.1, x + r * 0.35, y - r * 0.2); g.quadraticCurveTo(x + r * 0.5, y + r * 0.3, x + r * 0.3, y + r * 0.5); g.fill(); g.fillRect(x - r * 0.5, y + r * 0.5, r, r * 0.12); },
  kids: (g, x, y, r) => { g.fillStyle = '#16171a'; for (const [d, k] of [[-0.28, 1], [0.3, 0.8]]) { g.beginPath(); g.arc(x + d * r, y - r * 0.32 * k, r * 0.15, 0, 7); g.fill(); g.fillRect(x + (d - 0.13) * r, y - r * 0.16, r * 0.26, r * 0.42 * k); g.fillRect(x + (d - 0.16) * r, y + r * 0.2 * k, r * 0.1, r * 0.34); g.fillRect(x + (d + 0.05) * r, y + r * 0.2 * k, r * 0.1, r * 0.34); } },
  eyes: (g, x, y, r) => { g.fillStyle = '#1d63b0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - r * 0.05, r * 0.56, 0, 7); g.fill(); g.fillStyle = '#1d63b0'; g.fillRect(x - r * 0.62, y - r * 0.28, r * 1.24, r * 0.34); g.fillStyle = '#16171a'; g.fillRect(x - r * 0.5, y - r * 0.22, r, r * 0.22); },
  read: (g, x, y, r) => { g.fillStyle = '#1d63b0'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.1, y - r * 0.35, r * 0.24, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - r * 0.55, y + r * 0.62); g.lineTo(x - r * 0.35, y - r * 0.02); g.lineTo(x + r * 0.55, y + r * 0.02); g.lineTo(x + r * 0.5, y + r * 0.5); g.closePath(); g.fill(); },
  acid: (g, x, y, s, c) => { g.fillStyle = c; g.fillRect(x - s * 0.62, y + s * 0.32, s * 1.2, s * 0.13); g.save(); g.translate(x, y - s * 0.28); g.rotate(-0.5); g.fillRect(-s * 0.5, -s * 0.14, s * 0.62, s * 0.24); g.restore(); g.fillRect(x + s * 0.1, y - s * 0.16, s * 0.07, s * 0.34); },
  bang: (g, x, y, s, c) => { g.fillStyle = c; for (let i = 0; i < 9; i++) { const a = -2.9 + i * 0.32; g.beginPath(); g.moveTo(x - s * 0.1, y + s * 0.2); g.lineTo(x + Math.cos(a) * s * 0.62, y + 0.1 * s + Math.sin(a) * s * 0.62); g.lineTo(x + Math.cos(a + 0.12) * s * 0.55, y + 0.1 * s + Math.sin(a + 0.12) * s * 0.55); g.fill(); } g.beginPath(); g.arc(x - s * 0.1, y + s * 0.24, s * 0.17, 0, 7); g.fill(); },
};
/** Top of the battery, 306 × 190 mm: a glossy black film with the maker's print. Left on the picture is the passenger side, the front edge is below. */
function batteryTop(g, W, H) {
  const k = W / 1500, S = (f) => { g.save(); g.scale(k, H / 940); f(); g.restore(); }, w = '#e8e8e4', T = (s, x, y, z, o = {}) => text(g, s, x, y, z, { c: w, ...o });
  g.fillStyle = '#141113'; g.fillRect(0, 0, W, H); S(() => {
    g.fillStyle = '#0d0c0d'; g.beginPath(); g.roundRect(122, 330, 1250, 508, 14); g.fill();
    // left: maker, size, contents
    g.strokeStyle = w; g.lineWidth = 3; g.strokeRect(150, 338, 154, 48); T('FoMoCo', 227, 375, 36, { a: 'center', w: 146 }); g.fillStyle = w; for (const [y, s] of [[396, 'BAGM-65-A'], [436, '750 CCA/SAE'], [475, '68 Ah C20']]) { g.fillStyle = w; g.fillRect(148, y, 160, 32); T(s, 228, y + 25, 25, { a: 'center', c: '#141113', f: 600, w: 150 }); }
    T('Dist. by:/par:/por:/', 148, 532, 17); T('تقوم بتوزيعها:', 292, 556, 19, { a: 'right' }); T('Ford Motor Company,', 148, 577, 18, { w: 170 }); T('Dearborn, MI 48121', 148, 599, 18, { w: 150 });
    g.fillStyle = '#f3f3ef'; g.fillRect(326, 336, 194, 134); SIGN.ban(g, 362, 368, 27, SIGN.flame); SIGN.eyes(g, 421, 373, 27); SIGN.ban(g, 481, 377, 27, SIGN.kids); tri(g, 367, 430, 54, '#f2c313', SIGN.acid); SIGN.read(g, 424, 431, 27); tri(g, 485, 441, 54, '#f2c313', SIGN.bang);
    T('AGM', 535, 392, 58, { c: '#d3281d', f: 900, w: 142 }); T('TECHNOLOGY', 537, 412, 19, { c: '#d3281d', f: 900, w: 136 }); ['NON-SPILLABLE', 'Lead Acid Battery', 'Batterie au plomb', 'ANTI DÉVERSEMENT', 'CONTRA DERRAMES', 'Batería de plomo y ácido'].forEach((s, i) => T(s, 538, 441 + i * 18.5 + (i > 1 ? 4 : 0) + (i > 3 ? 4 : 0), 17, { w: 146 })); T('بطارية رصاص حمضية', 682, 556, 18, { a: 'right' }); T('مانعة للتسريب', 682, 579, 18, { a: 'right' });
    g.fillStyle = '#f3f3ef'; g.fillRect(330, 512, 76, 72); code(g, 335, 517, 64, 11); T('PC3T-10655-C', 332, 602, 13, { w: 76, f: 600 }); T('MF', 434, 570, 48, { f: 900, w: 68 }); T('G519S', 434, 606, 25);
    line(g, 124, 620, 690, 636, 3); T('Made in USA with US and imported materials.', 152, 660, 19); T('Fabriqué aux États-Unis avec des matériaux américains et importés.', 152, 687, 19, { w: 486 }); T('Fabricado en los EE. UU. con materiales estadounidenses e importados.', 152, 714, 19, { w: 520 }); T('صنع في الولايات المتحدة الأمريكية بمواد منها ومواد مستوردة', 660, 746, 24, { a: 'right', w: 505 }); line(g, 124, 768, 690, 778, 3); T('DO NOT OPEN.  NE PAS OUVRIR.  NO LA ABRA.', 150, 810, 25, { w: 420, font: NARROW }); T('لا تفتح.', 660, 816, 24, { a: 'right' });
    // right: dangers in four languages
    line(g, 804, 342, 822, 836, 3); tri(g, 832, 364, 28, w); T('DANGER/POISON', 848, 375, 25, { w: 146, f: 800 }); tri(g, 1018, 370, 28, w); T('PELIGRO/VENENO', 1033, 384, 25, { w: 148, f: 800 }); T('خطر/سام', 1276, 392, 24, { a: 'right' }); tri(g, 1296, 384, 26, w); line(g, 812, 384, 1320, 400, 3);
    SIGN.eyes(g, 839, 416, 26); tri(g, 891, 422, 54, '#f2c313', SIGN.bang); const col = (x, y, L, o) => L.forEach((s, i) => T(s, x, y + i * 20.5, 18, { font: NARROW, w: 134, f: 800, ...o }));
    col(930, 429, ['SHIELD', 'EYES.'], { w: 44 }); col(820, 465, ['EXPLOSIVE GASES CAN CAUSE', 'BLINDNESS OR INJURY.'], { w: 156 }); col(994, 418, ['SE PROTÉGER LES', 'YEUX. LES GAZ', 'EXPLOSIFS PEUVENT', 'CAUSER DES BLESSURES', 'ET LA CÉCITÉ.'], { w: 122 }); col(1125, 422, ['PROTEJA LOS', 'OJOS. LOS GASES', 'EXPLOSIVOS', 'PUEDEN CAUSAR', 'DAÑOS O CEGUERA.'], { w: 96 }); col(1318, 424, ['قم بتغطية عينيك.', 'فالغازات الناتجة', 'عن الانفجار قد', 'تتسبب في العمى', 'أو الإصابة.'], { a: 'right', w: 86, f: 600 });
    line(g, 814, 490, 1334, 510, 2, w, [11, 6]); SIGN.ban(g, 845, 522, 26, SIGN.flame); col(884, 520, ['NO']); col(908, 516, ['•SPARKS', '•FLAMES', '•SMOKING'], { w: 52 }); col(976, 519, ['ÉVITEZ'], { w: 38 }); col(1022, 518, ['•LES ÉTINCELLES', '•LES FLAMMES', '•DE FUMER'], { w: 90 }); col(1128, 524, ['NO']); col(1150, 523, ['•CHISPAS', '•FLAMAS', '•CIGARROS'], { w: 58 }); col(1330, 526, ['ممنوع • الشرارات', 'اللهب • التدخين'], { a: 'right', w: 90, f: 600 });
    line(g, 816, 556, 1346, 576, 2, w, [11, 6]); tri(g, 853, 594, 58, '#f2c313', SIGN.acid); col(885, 584, ['SULFURIC ACID CAN', 'CAUSE BLINDNESS', 'OR SEVERE BURNS.'], { w: 102 }); col(996, 585, ["L'ACIDE SULFURIQUE", 'PEUT CAUSER LA CÉCITÉ OU', 'DES BRÛLURES GRAVES.'], { w: 122 }); col(1126, 588, ['ÁCIDO SULFÚRICO', 'PUEDE CAUSAR CEGUERA', 'O QUEMADURAS FUERTES.'], { w: 114 }); col(1336, 590, ['حمض الكبريتيك', 'قد يتسبب في العمى', 'أو الحروق الشديدة.'], { a: 'right', w: 84, f: 600 });
    line(g, 816, 626, 1346, 640, 2.5); SIGN.ban(g, 856, 657, 26, SIGN.kids); col(890, 653, ['KEEP OUT OF THE', 'REACH OF CHILDREN.'], { w: 108 }); col(1008, 654, ['TENIR HORS DE LA', 'PORTÉE DES ENFANTS.'], { w: 110 }); col(1134, 655, ['ALÉJESE DEL ALCANCE', 'DE LOS NIÑOS.'], { w: 106 }); col(1340, 660, ['تحفظ بعيدًا عن', 'متناول الأطفال.'], { a: 'right', w: 66, f: 600 });
    line(g, 818, 686, 1354, 694, 2.5); g.save(); g.translate(866, 724); g.rotate(Math.PI / 4); g.fillStyle = '#f2b90e'; g.fillRect(-17, -17, 34, 34); g.restore(); col(894, 709, ['FLUSH EYES', 'IMMEDIATELY WITH', 'WATER. GET', 'MEDICAL HELP FAST.'], { w: 102 }); col(1006, 709, ["RINCEZ LES YEUX À L'EAU", 'IMMÉDIATEMENT.', 'CONSULTER IMMÉDIATEMENT', 'UN MÉDECIN.'], { w: 134 }); col(1148, 709, ['ENJUAGUE LOS OJOS', 'INMEDIATAMENTE CON', 'AGUA. ACUDA RÁPIDO', 'CON EL MÉDICO.'], { w: 104 }); col(1346, 714, ['اغسل عينيك', 'على الفور', 'بالماء واحصل على', 'المساعدة الطبية بسرعة.'], { a: 'right', w: 96, f: 600 });
    line(g, 820, 772, 1360, 776, 2.5); col(902, 802, ['READ', 'INSTRUCTIONS.'], { w: 104 }); col(1022, 803, ['LIRE LES', 'INSTRUCTIONS.'], { w: 104 }); col(1144, 804, ['LEA LAS', 'INSTRUCCIONES.'], { w: 110 }); col(1354, 808, ['اقرأ التعليمات.'], { a: 'right', w: 72, f: 600 });
    g.save(); g.translate(1330, 898); g.rotate(Math.PI); text(g, '26/02/25  G54', 0, 10, 40, { c: '#2b2829', f: 600, a: 'center', w: 220 }); g.restore();       // pressed into the film, upside down
    const R = rng(5); for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(200,196,190,${0.10 + 0.25 * R()})`; const q = R(); g.fillRect(q < 0.6 ? R() * 420 : R() * 1500, 760 + R() * 180, 1.5 + R() * 2, 1.5 + R() * 2); }      // dust and salt along the front edge
  });
}
/** where each print sits on the sheet: x, y, w, h in pixels of 1024 */
export const PRINT = { warning: [0, 0, 460, 286], degas: [470, 4, 216, 216], low: [700, 4, 200, 200], tank: [0, 300, 200, 200], brake: [210, 300, 200, 200], actuator: [470, 236, 200, 88], kalas: [700, 214, 150, 100], btl: [470, 340, 200, 84], hose: [470, 440, 260, 34], tag: [700, 330, 70, 70], sensor: [780, 330, 110, 180], flow: [420, 500, 160, 50], bar: [600, 490, 160, 60], cowl: [900, 214, 110, 80], pp: [0, 520, 300, 70] };
function prints(g) {
  g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 1024, 1024); const on = (k, f) => { const [x, y, w, h] = PRINT[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  on('warning', (w, h) => { // air box: do not use starting fluid
    g.fillStyle = '#f1f1ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#ee7f1a'; g.fillRect(0, 0, w, 42); g.fillRect(0, 144, w, 40); line(g, 214, 0, 214, h, 1.5, '#555'); const k = '#17181a'; tri(g, 40, 22, 20, k, '!', '#ee7f1a'); text(g, 'WARNING', 60, 30, 20, { c: k, f: 500, w: 98 }); book(g, 180, 20, 22, k); tri(g, 232, 22, 20, k, '!', '#ee7f1a'); text(g, 'AVERTISSEMENT', 254, 30, 21, { c: k, f: 500, w: 152 }); book(g, 428, 20, 22, k); tri(g, 54, 165, 20, k, '!', '#ee7f1a'); text(g, 'AVISO', 76, 173, 20, { c: k, f: 500, w: 62 }); book(g, 160, 164, 22, k); book(g, 272, 164, 22, k); text(g, 'تحذير', 366, 173, 24, { c: k, a: 'right' }); tri(g, 392, 165, 22, k, '!', '#ee7f1a');
    const L = (x, y, s, W, dy = 20.5) => s.forEach((q, i) => text(g, q[0], x, y + i * dy, 15.5, { c: '#232426', f: q[1] ? 700 : 400, w: W }));
    L(4, 66, [['To reduce risk of possible serious', 1], ['injury or death: Do not use starter fluids', 0], ['(such as ether) with the glow plug starter', 0], ['assist on the engine.', 0]], 202); L(224, 61, [['Pour réduire le risque de blessures', 1], ['graves ou de mort, n’utilisez pas de', 0], ['fluides de démarrage (tels l’éther)', 0], ['avec ce moteur équipé de bougies', 0], ['de préchauffage.', 0]], 226, 17.8);
    L(4, 206, [['Para reducir el riesgo de lesiones', 1], ['severas o muerte: No use fluidos de', 0], ['arranque (como éter) si arranca el motor', 0]], 202); text(g, 'con la bujía caliente de arranque.', 4, 266, 15, { c: '#232426', f: 400, w: 180 }); text(g, 'BU5A-9F724-AA', 14, 281, 11.5, { c: '#232426', f: 600 });
    ['للتقليل من خطر الأذى البالغ المحتمل', 'أو الموت؛ لا تستخدم سوائل بدء', 'التشغيل (مثل الإيثر) وشمعة التوهج', 'المعززة للبدء شغالة في المحرك.'].forEach((s, i) => text(g, s, 432, 204 + i * 23, 17, { c: '#232426', f: 400, a: 'right', w: 214 })); });
  on('degas', (w) => { const c = w / 2; g.fillStyle = '#f5d312'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); g.fillStyle = '#0c0c0d'; g.beginPath(); g.arc(c, c, c * 0.885, 0, 7); g.fill(); g.translate(c, c); g.rotate(-0.10);
    const n = '#f2f2ee'; g.fillStyle = n; g.save(); g.rotate(-0.12); for (const d of [0, 4, 8]) { g.fillStyle = d === 8 ? n : '#0c0c0d'; g.strokeStyle = n; g.lineWidth = 2; g.fillRect(-14 + d, -74 - d * 0.5, 34, 28); g.strokeRect(-14 + d, -74 - d * 0.5, 34, 28); } text(g, 'i', 11, -53, 24, { f: 900, a: 'center', c: '#0c0c0d' }); g.restore();
    tri(g, -44, -26, 40, '#ee4f21', '!', '#0c0c0d'); const rad = (x, y) => { g.fillStyle = n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 58, y); g.lineTo(x + 58, y + 42); g.lineTo(x, y + 42); g.fill(); g.fillStyle = '#0c0c0d'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x + 5 + i * 9, y - 2); g.lineTo(x + 9.5 + i * 9, y + 20 + (i % 2) * 6); g.lineTo(x + 13 + i * 9, y - 2); g.fill(); } }; rad(-46, 30); rad(18, 0);
    g.fillStyle = n; g.beginPath(); g.ellipse(-14, 4, 15, 20, 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(48, -28, 17, 12, -0.5, 0, 7); g.fill(); g.strokeStyle = '#ee4f21'; g.lineWidth = 7; g.beginPath(); g.moveTo(-36, -10); g.lineTo(10, 22); g.moveTo(4, -14); g.lineTo(-30, 26); g.stroke();
    g.strokeStyle = n; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-72 + i * 9, 26); g.quadraticCurveTo(-66 + i * 9, 18, -72 + i * 9, 10); g.quadraticCurveTo(-78 + i * 9, 2, -72 + i * 9, -4); g.stroke(); } text(g, 'OK', 66, -16, 21, { f: 800, c: n, a: 'center' }); g.lineWidth = 5; g.beginPath(); g.moveTo(66, 0); g.lineTo(73, 8); g.lineTo(86, -9); g.stroke(); text(g, '34 kPa', 46, 62, 18, { f: 800, c: n, a: 'center' }); text(g, '5 psi', 40, 80, 18, { f: 800, c: n, a: 'center' }); text(g, 'BC34-8100-CB', -52, 84, 9, { c: n, w: 60 }); });
  const cap = (k, L, icon) => on(k, (w) => { const y = '#d8b21c', c = w / 2; g.fillStyle = '#121213'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); icon(c, y); g.save(); g.translate(c, c); for (const [str, r, a0, up] of L) { const st = 0.098 * (78 / r) * 1.0; [...str].forEach((ch, i) => { g.save(); g.rotate(a0 + (up ? 1 : -1) * (i - (str.length - 1) / 2) * st); g.translate(0, up ? -r : r); text(g, ch, 0, up ? 5 : 8, 15, { f: 700, c: y, a: 'center' }); g.restore(); }); } g.restore(); });
  const jug = (c, y) => { g.strokeStyle = y; g.lineWidth = 6; g.strokeRect(c - 26, c - 14, 52, 34); g.beginPath(); g.moveTo(c - 26, c + 2); g.lineTo(c + 26, c + 2); g.moveTo(c, c - 30); g.lineTo(c, c - 14); g.stroke(); };
  cap('low', [['HYDRAULIC FLUID ONLY', 76, 0, 1], ['MERCON LV', 78, 0, 0]], jug); cap('tank', [['ENGINE COOLANT', 78, 0, 1], ['DO NOT OPEN HOT', 78, 0, 0]], jug); cap('brake', [['USE DOT 4 LV FLUID ONLY', 78, 0, 1], ['CLEAN CAP BEFORE REMOVING', 78, 0, 0]], (c, y) => { g.strokeStyle = y; g.lineWidth = 6; g.beginPath(); g.arc(c, c, 24, 0, 7); g.stroke(); text(g, '!', c, c + 13, 38, { f: 900, c: y, a: 'center' }); for (const s of [-1, 1]) { g.beginPath(); g.arc(c, c, 38, s > 0 ? -0.8 : Math.PI - 0.8, s > 0 ? 0.8 : Math.PI + 0.8); g.stroke(); } });
  const paper = (k, f, c = '#eceae4') => on(k, (w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); f(w, h); });
  paper('actuator', (w, h) => { code(g, 8, 12, 62, 21); const T = (s, y, z) => text(g, s, 80, y, z, { c: '#17181a', f: 600, w: 114 }); T('PC3Q-9G444-AE  M39', 32, 15); T('Y450A  JA250  B08 98', 62, 15); });
  paper('kalas', () => { const T = (s, y) => text(g, s, 14, y, 25, { c: '#232426', f: 500, w: 124 }); T('101755', 32); T('Rev. A2', 60); T('KALAS MFG.', 88); });
  paper('tag', () => code(g, 9, 9, 52, 9), '#a9b52f'); paper('bar', (w, h) => { const R = rng(4); g.fillStyle = '#16171a'; for (let x = 10; x < w - 12;) { const b = 1.5 + 3 * R(); g.fillRect(x, 8, b, 28); x += b + 1.5 + 3 * R(); } text(g, 'PC34-6C646-BB', 12, 53, 13, { c: '#16171a', w: 130 }); });
  on('sensor', (w, h) => { g.fillStyle = '#101011'; g.fillRect(0, 0, w, h); code(g, 60, 12, 34, 17, '#a8905a'); ['ELMOS', '10R-032563', 'JX7T-10C679-BA', '0204 10', '388 60', '12V 85°C'].forEach((s, i) => text(g, s, 10, 66 + i * 19, 14, { c: '#a8905a', f: 500, w: 90 })); });
  on('btl', (w, h) => { text(g, 'BTL', w / 2, 32, 28, { c: '#e6e6e2', a: 'center' }); text(g, 'HC34-8C401-EE', w / 2, 68, 27, { c: '#e6e6e2', a: 'center', w: w - 14, font: NARROW }); });
  on('hose', (w, h) => { g.fillStyle = '#dfe4e6'; g.fillRect(118, 4, 138, 22); g.fillStyle = '#2a2b2d'; const R = rng(8); for (let x = 124; x < 250; x += 3 + R() * 5) g.fillRect(x, 8, 1 + R() * 2, 14); text(g, 'HC34-8N029-CA  BTL', 2, 22, 13, { c: '#d9d9d4', w: 110 }); });
  on('flow', (w, h) => { g.strokeStyle = '#2c2c2e'; g.lineWidth = 9; g.beginPath(); g.moveTo(16, h / 2); g.lineTo(w - 18, h / 2); g.moveTo(w - 44, 9); g.lineTo(w - 16, h / 2); g.lineTo(w - 44, h - 9); g.stroke(); });
  on('pp', (w, h) => { g.fillStyle = '#242323'; g.fillRect(0, 0, w, h); text(g, '>W/PP<', w / 2, 50, 48, { c: '#383838', a: 'center', f: 500 }); });
  paper('cowl', () => { text(g, 'X', 34, 62, 54, { c: '#1a1b1d', f: 500 }); });
}
/** Hose lettering, dotted white, once per 60 cm; the print runs along uv.x at uv.y 0.25 */
function hosePrint(g, w, h) {
  g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, w, h); const y = h * 0.25; g.save(); g.fillStyle = 'rgba(214,214,208,0.80)'; const s = h * 0.052; g.font = `600 ${s}px "Courier New", "Liberation Mono", monospace`; g.textBaseline = 'middle'; g.scale(1, 1);
  g.strokeStyle = 'rgba(214,214,208,0.8)'; g.lineWidth = 2; g.strokeRect(10, y - s * 0.62, s * 4.2, s * 1.2); g.fillText('FoMoCo', 14, y, s * 4); g.fillText('02/20/25 CIP FZTZA >EPDM< MEX O/R  B 84 1105325 21:31:05 K119N 1000', 30 + s * 4.4, y, w - s * 8); g.restore();
  g.fillStyle = '#1b1b1d'; for (let x = 0; x < w; x += 4) g.fillRect(x, y - s, 1, s * 2);      // the dots of the printer
}

// ---------------------------------------------------------------- surfaces
let made = null;
export function bayMaterials() {
  if (made) return made;
  const n = makeNoise(7), n2 = makeNoise(19), N = 256, S = (name, w, h, tile, fn, str) => { const s = generateSet('bay_' + name, w, h, fn, { normalStrength: str }); for (const k of ['map', 'normalMap', 'roughnessMap']) { s[k].repeat.set(1 / tile[0], 1 / tile[1]); s[k].anisotropy = 8; } return s; };
  // four fields of noise, worked out once and shared: fine grain, blotches, waves, broad stains
  const field = (z, fx, fy, o) => { const T = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) T[y * N + x] = fbm(z, x / N, y / N, { freqX: fx, freqY: fy, octaves: o }); return (x, y) => T[(y & 255) * N + (x & 255)]; }, grain = field(n, 60, 60, 1), blot = field(n2, 22, 22, 2), broad = field(n2, 5, 5, 3), lines = field(n, 3, 90, 1), wh = (k) => 255 * Math.min(1, Math.max(0, k)), R = rng(3);
  // moulded plastic: spark-eroded grain, a little dust, rubbed places
  const mould = S('mould', N, N, [0.050, 0.050], (u, v, x, y) => { const g = grain(x, y), d = broad(x, y), k = 0.90 + 0.10 * d + 0.06 * g; return [wh(k), wh(k), wh(k * 0.995), 0.5 + 0.5 * g, 0.88 + 0.10 * d + 0.10 * g]; }, 0.18);
  // smooth plastic, rubber, lacquer: faint waves, wipe marks and dust
  const gloss = S('gloss', N, N, [0.16, 0.16], (u, v, x, y) => { const d = broad(x, y), s = Math.max(0, broad(y + 90, x) * lines(y, x) * 3), g = grain(x, y), k = 0.93 + 0.07 * d; return [wh(k), wh(k), wh(k), 0.5 + 0.10 * d + 0.03 * g, 0.80 + 0.20 * d + 0.4 * s + 0.05 * g]; }, 0.5);
  // sand-cast aluminium: an even skin of fine grains, a third of a millimetre high at most; the colour hardly changes, so no blotches show however close one looks
  const cast = S('cast', N, N, [0.040, 0.040], (u, v, x, y) => { const g = grain(x, y), h = grain(x * 3 + 31, y * 3 + 7), l = broad(x, y), k = 0.93 + 0.055 * g + 0.030 * h + 0.025 * l; return [wh(k), wh(k), wh(k * 1.003), 0.5 + 0.34 * g + 0.16 * h, 0.90 - 0.14 * g + 0.05 * l]; }, 0.80);
  // polythene of the bottles: no picture at all, only its colour and a soft gloss
  const poly = generateSet('bay_poly', 4, 4, () => [255, 255, 255, 0.5, 1], { normalStrength: 0 });
  // drawn metal: fine lines along the part, stains
  const metal = S('metal', 128, 128, [0.12, 0.05], (u, v, x, y) => { const s = lines(x * 2, y * 2), d = broad(x * 2, y * 2), k = 0.90 + 0.09 * s + 0.09 * d; return [wh(k), wh(k), wh(k), 0.5 + 0.35 * s, 0.82 + 0.25 * d + 0.22 * s]; }, 0.18);
  // crumpled foil: folds in all directions, sharp on top, smooth between them
  const foil = S('foil', 192, 192, [0.0563, 0.0563], (u, v, x, y) => { const X = Math.round(x * 4 / 3), Y = Math.round(y * 4 / 3), a = Math.abs(blot(X, Y)), b = Math.abs(broad(X * 2 + 40, Y * 2)), c = Math.abs(blot(X * 2 + 9, Y * 2 + 77)), h = 0.9 - 0.75 * a ** 0.8 - 0.5 * b - 0.22 * c, k = 0.95 + 0.05 * broad(X, Y); return [wh(k), wh(k), wh(k * 1.005), h, 0.70 + 0.5 * a]; }, 2.6);
  // cloth tape wound round a loom: every turn overlaps the last, edges curl; weave of the cloth
  const tape = S('tape', 128, 64, [0.038, 0.05], (u, v, x, y) => { const l = blot(x * 0.6, y * 1.2), t = (u + v * 0.5 + 0.03 * broad(x, y) + 1) % 1, e = t < 0.05 ? t / 0.05 : 1, w = ((x % 4) < 2) === ((y % 4) < 2) ? 1 : 0, k = 0.80 + 0.2 * e * (0.8 + 0.2 * w) + 0.16 * l; return [wh(k), wh(k), wh(k), 0.55 * (1 - t) + 0.06 * w + 0.22 * l + 0.25 * e, 0.92 + 0.08 * w]; }, 1.4);
  // corrugated split loom: 3.4 mm pitch
  const loom = S('loom', 64, 8, [0.0136, 0.02], (u) => { const a = Math.cos(u * 4 * Math.PI * 2), h = 0.5 + 0.5 * Math.tanh(a * 2.2) / Math.tanh(2.2), k = 0.30 + 0.70 * h; return [wh(k), wh(k), wh(k), h, 0.9 - 0.15 * h]; }, 2.4);
  // plaited sleeve: strands of 1.5 mm over and under
  const weave = (u, v, m) => { const A = (u + v) * m, B = (u - v) * m, i = Math.floor(A), j = Math.floor(B), a = A - i, b = B - j, o = ((i + j) % 2 + 2) % 2, s = o ? a : b, q = o ? b : a; return [Math.sin(s * Math.PI), Math.sin(q * Math.PI), o]; };
  const braid = S('braid', 64, 64, [0.017, 0.017], (u, v) => { const [s, q, o] = weave(u, v, 4), h = s * (0.55 + 0.45 * q), k = 0.32 + 0.66 * h + (o ? 0.02 : 0); return [wh(k), wh(k), wh(k), h, 0.9 - 0.2 * h]; }, 1.7);
  // stainless ribbon braid of the exhaust's flexible joint: flat bands of six wires
  const flex = S('flex', 128, 128, [0.026, 0.026], (u, v) => { const [s, q, o] = weave(u, v, 2), A = (o ? (u + v) : (u - v)) * 2, wire = 0.5 + 0.5 * Math.cos((A % 1) * Math.PI * 2 * 6), h = Math.min(1, s * 2.6) * (0.35 + 0.65 * q) * (0.82 + 0.18 * wire), k = 0.26 + 0.78 * h; return [wh(k), wh(k * 0.97), wh(k * 0.90), h, 0.85 - 0.25 * h]; }, 2.1);
  // fleece of the battery's jacket
  const fleece = S('fleece', 64, 64, [0.030, 0.030], (u, v, x, y) => { const a = 0.6 * blot(x * 4, y * 4) + 0.6 * grain(x * 4, y * 4), k = 0.62 + 0.75 * a; return [wh(k), wh(k), wh(k), 0.5 + a, 1]; }, 1.5);
  // under the hoses' skin the yarn shows as a faint grid
  const yarn = generateSet('bay_yarn', 64, 64, (u, v) => { const h = 0.5 + 0.25 * Math.sin((u + v) * Math.PI * 2) + 0.25 * Math.sin((u - v) * Math.PI * 2); return [255, 255, 255, h, 0.80 + 0.2 * h]; }, { normalStrength: 0.10 });
  for (const k of ['normalMap', 'roughnessMap']) { yarn[k] = yarn[k].clone(); yarn[k].repeat.set(1 / 0.0045, 18); }
  const flat = generateSet('bay_flat', 4, 4, () => [255, 255, 255, 0.5, 1], { normalStrength: 0 });
  const hose = canvas(2048, 256, hosePrint); hose.wrapS = hose.wrapT = THREE.RepeatWrapping; hose.repeat.set(1 / 0.6, 1); const sheet = canvas(1024, 1024, prints), bat = canvas(1024, 640, batteryTop);
  const M = (name, s, roughness, metalness = 0, ns = 1, o = {}) => bayLit(new THREE.MeshStandardMaterial({ name, map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, normalScale: new THREE.Vector2(ns, ns), roughness, metalness, ...o }));
  return (made = {
    mould: M('bayMould', mould, 0.66), gloss: M('bayGloss', gloss, 0.40), shine: M('bayShine', gloss, 0.20), poly: M('bayPoly', poly, 0.38), cast: M('bayAlu', cast, 0.60, 0.60), steel: M('bayMetal', metal, 0.40, 0.92, 0.6), foil: M('bayFoil', foil, 0.24, 0.96), tape: M('bayTape', tape, 0.86), loom: M('bayLoom', loom, 0.52), braid: M('bayBraid', braid, 0.72), flex: M('bayFlex', flex, 0.42, 0.9), fleece: M('bayFleece', fleece, 1),
    hose: M('bayHose', { map: hose, normalMap: yarn.normalMap, roughnessMap: yarn.roughnessMap }, 0.50), print: M('bayPrint', { map: sheet, normalMap: flat.normalMap, roughnessMap: flat.roughnessMap }, 0.42), battery: M('bayLidFilm', { map: bat, normalMap: gloss.normalMap, roughnessMap: gloss.roughnessMap }, 0.24, 0, 0.6), paint: M('bayPaint', gloss, 0.36, 0.25, 0.4),
    // shown with the hood shut too, through the wheel arches and the grille: detailcull.js knows these three by name
    low: M('bayPlastic', mould, 0.70), lowCast: M('bayCastDark', cast, 0.70, 0.45), fan: M('baySatin', gloss, 0.52),
  });
}
