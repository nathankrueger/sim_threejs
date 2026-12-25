// Gelcoat gloss. Hand-laid fibreglass is shiny but never flat: the reflections of trees and sky bend
// along the panels (IMG_5546, the striplights in IMG_2772), with no orange peel, however close one looks (3060, 3061). The clear layer's normal gets a smooth,
// non-repeating ripple; the white under it stays smooth, so shading does not look dented.
import { CAMPER } from '../layout.js';
/** 1 while the truck stands under the camper, 0 when the rig is taken apart or the camper stands on its own (lightzones.js) */
export const gelCab = { value: 1 };
const PARS = /* glsl */`
varying vec3 vGelP;
uniform float gelCab;
uniform float gelPeel;                                                  // slope of the orange peel of sprayed paint: hatch doors and their frames; 0 = the hand-laid shell
vec3 gelWave( vec3 k, float ph, float slope, vec3 q ) { return k * ( slope / length( k ) * cos( dot( k, q ) + ph ) ); }
vec3 gelRipple( vec3 p, float px, float peel ) {                        // slope of the surface, m per m
  vec3 q = p + 0.16 * sin( p.yzx * 3.1 + vec3( 0.3, 1.9, 4.1 ) ) + 0.05 * sin( p.zxy * 8.3 + vec3( 2.2, 0.7, 5.0 ) );
  vec3 g = gelWave( vec3( 5.3, 4.1, -3.0 ), 0.4, 0.0055, q ) + gelWave( vec3( -3.7, 8.2, 4.4 ), 2.6, 0.0050, q )
         + gelWave( vec3( 11.3, -2.9, 6.1 ), 4.2, 0.0042, q ) + gelWave( vec3( 9.0, 14.6, -8.2 ), 1.3, 0.0030, q );
  g += ( gelWave( vec3( 34.0, 12.0, 21.0 ), 0.9, 0.0016, q ) + gelWave( vec3( -17.0, 39.0, 15.0 ), 3.7, 0.0018, q ) ) * clamp( 1.5 - px * 40.0, 0.0, 1.0 );
  if ( peel > 0.0 ) { vec3 b = p + 0.0034 * sin( p.yzx * 143.0 + 0.7 ) + 0.0023 * sin( p.zxy * 271.0 + 1.7 ) + 0.0012 * sin( p.yzx * 517.0 + p.zxy * 233.0 );      // sprayed paint on the hatch doors: orange peel a few millimetres wide (6070), gone before it gets as small as a pixel
    g += ( gelWave( vec3( 830.0, 370.0, 290.0 ), 0.4, peel, b ) + gelWave( vec3( -410.0, 790.0, 330.0 ), 2.1, peel, b ) + gelWave( vec3( 560.0, 610.0, -480.0 ), 4.4, peel * 0.8, b ) + gelWave( vec3( 1290.0, -940.0, 510.0 ), 1.2, peel * 0.5, b ) ) * clamp( 1.6 - px * 1100.0, 0.0, 1.0 ); }
  return g;
}`;

/** Adds the ripple to a clearcoated material. The position is the object's own, so it travels with the rig. `peel`: sprayed paint (hatch doors): slope of its orange peel. Its
 *  corners are not given in the rig's frame, so what depends on the place on the body is left out, and its picture says by its x where the peel is and where the paint is satin.
 *  A number, not a text of its own: shell and doors share one program. */
export function gelGloss(m, { gain = 2.3, ripple = 1.15, peel = 0 } = {}) {
  const peeled = { value: peel }; if (peel) m.userData.look = 'peel ' + peel;                    // batch.js: only parts with the same number may share a batch
  m.onBeforeCompile = (sh) => {
    sh.uniforms.gelCab = gelCab; sh.uniforms.gelPeel = peeled;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGelP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGelP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
float gelGlossy = 1.0;
#ifdef USE_MAP
if ( gelPeel > 0.0 ) gelGlossy = smoothstep( 0.1, 0.4, vMapUv.x );
#endif
{ vec3 gpx = fwidth( vGelP ), gdx = dFdx( vGelP ), gdy = dFdy( vGelP );
  vec3 gs = gelRipple( vGelP, length( gpx ), gelGlossy * gelPeel ) * ${ripple.toFixed(2)} * ( 1.0 - smoothstep( 0.8, 3.0, length( fwidth( clearcoatNormal ) ) / max( length( gpx ), 1e-6 ) ) );      // not round a corner: there the tilt would jump from facet to facet (1370)
  // the ripple is a gradient in object space: turn it into a view-space tilt through the screen derivatives
  vec3 vx = dFdx( - vViewPosition ), vy = dFdy( - vViewPosition ), r1 = cross( vy, clearcoatNormal ), r2 = cross( clearcoatNormal, vx );
  float gdet = dot( vx, r1 );
  if ( abs( gdet ) > 1e-12 ) clearcoatNormal = normalize( clearcoatNormal - ( dot( gs, gdx ) * r1 + dot( gs, gdy ) * r2 ) / gdet ); }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
if ( gelPeel > 0.0 ) material.clearcoatRoughness = max( material.clearcoatRoughness, 0.34 * ( 1.0 - gelGlossy ) );
// the lower body's undersides are not polished: a soft grey smear, no picture of the trees (6070, 5911)
else material.clearcoatRoughness = mix( material.clearcoatRoughness, 0.45, smoothstep( 0.30, 0.80, dot( normal, normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz ) ) ) * step( vGelP.y, ${(CAMPER.wingBottomY + 0.06).toFixed(3)} ) );`)
      .replace('#include <lights_fragment_end>', `
#if defined( RE_IndirectSpecular ) && defined( USE_CLEARCOAT )
{ // what faces the ground mirrors only what lies below it: a dull, nearly colourless grey, darkest over the cab roof 25 cm under it (9458, 1957)
  float gd = smoothstep( 0.45, 0.85, dot( geometryNormal, normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz ) ) );
  float gc = gd * gelCab * smoothstep( 1.30, 1.55, vGelP.x ) * ( 1.0 - 0.45 * smoothstep( 2.80, 3.15, vGelP.x ) ) * ( 1.0 - smoothstep( 0.85, 1.10, abs( vGelP.z ) ) ), gk = 1.0 - 0.70 * gc;
  clearcoatRadiance = mix( clearcoatRadiance, vec3( dot( clearcoatRadiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.7 * gd ) * gk; radiance = mix( radiance, vec3( dot( radiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.7 * gd ) * gk;
  iblIrradiance = mix( iblIrradiance, vec3( dot( iblIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.7 * gd ) * gk;
  if ( gelPeel > 0.0 ) { iblIrradiance = mix( iblIrradiance, vec3( dot( iblIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.65 ); radiance = mix( radiance, vec3( dot( radiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.65 ); clearcoatRadiance = mix( clearcoatRadiance, vec3( dot( clearcoatRadiance, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.65 * ( 1.0 - gelGlossy ) ); }      // the doors' white is neutral beside the cream wall (3060); under open sky their ledges came out blue
#ifdef LZ_RIG
  if ( gelPeel <= 0.0 ) {
  // The lower body stands between the sides of the truck's bed. Light reaches it only through the gap between wing and bed rail, 9 cm high, which the baked light (a sample every
  // 24 cm) does not know: strip and sink box take the light of the open side at their height, dimmed, darkest right under the wing (9458, 2824). With the truck gone: all of it (8450).
  mat3 gm = transpose( mat3( lzWorldToRig ) ); vec3 gn = geometryNormal * mat3( viewMatrix );
  // The wing's underside is a hand's breadth above the bed rail, closer than two samples of the baked light, and came out black. It is lit from the open side: evenly, a good third
  // of the wall's light at its edge, less toward the bed, and without the forest floor's colour (6070).
  // Its rounded outer edge turns from the open side to the bed step by step and gets duller in the same way: by a fifth to a third until it disappears behind itself (2824, 9458, 5683, 5546: 204 to 174,
  // 216 to 178). With the light of the ground below it, it had a brown band. At a flat angle it does not shine: there a polished surface gives all its
  // light to what it mirrors, here the dark forest floor, and that was a broken black line along the edge
  float gdn = dot( geometryNormal, normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz ) ), ge = smoothstep( 1.15, 1.19, abs( vGelP.z ) ), gw = mix( gd, smoothstep( 0.0, 0.5, gdn ), ge ), gz0 = abs( dot( gn, gm * vec3( 0.0, 0.0, 1.0 ) ) );
  // The lower box's front face stands across the same gap, open to the side: a neutral grey, 143 at its edge and 113 near the bed, with 215 on the side wall (9458). Its light came from
  // straight ahead, where there is only the bed: brown, and black in the corner
// The lower front wall's outer 18 cm the same way, behind the cab: 136 at the corner, 119 in the middle and 96 at the crease, with 215 on the side wall (9458); it was a brown band, near black
  float gzz = abs( vGelP.z ), gb = ( vGelP.x < 0.0 ? step( vGelP.x, ${(CAMPER.rearLower.frontX + 0.01).toFixed(3)} ) * step( ${(CAMPER.rearLower.frontX - 0.055).toFixed(3)}, vGelP.x ) * step( vGelP.y, ${(CAMPER.wingBottomY + 0.02).toFixed(3)} )
    : step( 1.24, vGelP.x ) * step( vGelP.x, 1.42 ) * step( ${(CAMPER.wingBottomY - 0.002).toFixed(3)}, vGelP.y ) * step( vGelP.y, ${(CAMPER.caboverUndersideY + 0.03).toFixed(3)} ) * smoothstep( 0.72, 1.04, gzz ) ) * smoothstep( 0.2, 0.7, dot( gn, gm * vec3( 1.0, 0.0, 0.0 ) ) ) * gelCab;
  if ( giOn > 0.5 && lzFragZone == 0 && ( vGelP.y < ${(CAMPER.wingBottomY - 0.001).toFixed(4)} && vGelP.x > ${(CAMPER.rearLower.frontX + 0.01).toFixed(3)} && abs( vGelP.z ) < 0.90 || gb > 0.0 || gelCab < 0.5 && vGelP.y < ${(CAMPER.caboverUndersideY - 0.004).toFixed(3)} && abs( vGelP.x - ${CAMPER.frontWallX.toFixed(3)} ) < 0.03 && dot( gn, gm * vec3( 1.0, 0.0, 0.0 ) ) > 0.8 ) ) {      // and with it the whole front wall behind the cab
    float gy = ${CAMPER.wingBottomY.toFixed(4)} - vGelP.y, side = smoothstep( 0.4, 0.8, abs( dot( gn, gm * vec3( 0.0, 0.0, 1.0 ) ) ) );
    float gz = smoothstep( - 0.60, 0.60, vGelP.z );      // the front face lies between the two sides
    // Behind the bed rail light comes from the open side only. So the end face of the 9 cm step (x -0.545), which looks forward, gets it askance, as much as the wall in front of it, which stands
    // 9 cm further in than the one behind it and is darker for that (9458: 62, 64 and 130; 2824: 72 against 96); asked for the light from straight ahead, the end face was nearly black
    float gf = gb > 0.0 ? 0.0 : smoothstep( 1.10, 1.20, vGelP.x ); vec3 gq = normalize( gn + gm * vec3( 0.0, 0.0, ( 1.0 - gf ) * sign( vGelP.z ) ) );
    vec3 gl = mix( giIrradiance( lzFragWorld + gm * vec3( 0.0, 0.0, - 1.45 - vGelP.z ), gq, 0 ), giIrradiance( lzFragWorld + gm * vec3( 0.0, 0.0, 1.45 - vGelP.z ), gq, 0 ), gz );
    gl *= ( 1.0 + 0.6 * ( 1.0 - gz0 ) * ( 1.0 - gf ) ) * mix( mix( 0.62, 1.0, smoothstep( 0.665, 0.700, abs( vGelP.z ) ) * gz0 ), 1.0, max( gf, 1.0 - gelCab ) ); side = max( side, 1.0 - gf );
    vec3 gk3 = gb > 0.0 ? gl * ( vGelP.x < 0.0 ? 0.9 : 1.1 ) : gl * mix( 1.0, ( 0.32 + 0.10 * smoothstep( 0.0, 0.11, gy ) ) * ( 1.0 - 0.85 * smoothstep( 0.12, 0.30, gy ) ) * mix( 1.35, 1.0, side ), gelCab );
    if ( gb > 0.0 ) gk3 = mix( gk3, vec3( dot( gk3, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.7 ); iblIrradiance = mix( iblIrradiance, gk3, gb > 0.0 ? gb : 1.0 );
  }
  if ( giOn > 0.5 && lzFragZone == 0 && gw > 0.0 && abs( vGelP.y - ${(CAMPER.wingBottomY - 0.006).toFixed(4)} ) < 0.026 && vGelP.x > ${(CAMPER.rearLower.frontX - 0.04).toFixed(3)} && vGelP.x < 1.36 && abs( vGelP.z ) > 0.55 ) {
    float gs = sign( vGelP.z ), gt = abs( vGelP.z ); vec3 gu = giIrradiance( lzFragWorld + gm * vec3( 0.0, 0.10, gs * ( 1.45 - gt ) * ( 1.0 - smoothstep( 1.17, 1.21, gt ) ) ), gm * vec3( 0.0, 0.0, gs ), 0 );
    iblIrradiance = mix( iblIrradiance, mix( gu, vec3( dot( gu, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.8 * gd * ( 1.0 - 0.7 * ge ) ) * mix( mix( 0.52, 0.40, gelCab ), 1.0, gz0 * ge ) * mix( 0.50, 1.0, smoothstep( 0.62, 1.15, gt ) ), gw );
    material.clearcoat *= 1.0 - gw * smoothstep( 0.5, 0.9, 1.0 - saturate( dot( geometryClearcoatNormal, geometryViewDir ) ) );
  }
  }
#endif
#ifdef USE_MAP
  if ( gelPeel > 0.0 ) { float gk2 = smoothstep( 0.02, 0.55, sampledDiffuseColor.r ); clearcoatRadiance *= gk2; radiance *= gk2; clearcoatSpecularDirect *= gk2; }      // in the dark lines of the picture nothing shines: they are slots
#endif
  vec3 gr = clearcoatRadiance * mix( ${gain.toFixed(2)}, 1.0, gd ); clearcoatRadiance = gr / ( 1.0 + dot( gr, vec3( 0.333 ) ) * 0.045 ); }   // soft shoulder: sun gaps in the trees shine without sparkling
#endif
#include <lights_fragment_end>
clearcoatSpecularDirect = min( clearcoatSpecularDirect, vec3( 2.2 ) );`);
  };
  m.customProgramCacheKey = () => `gelGloss5|${gain}|${ripple}`;
  return m;
}
