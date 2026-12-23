// Gelcoat gloss. Hand-laid fibreglass is shiny but never flat: the reflections of trees and sky bend
// along the panels (IMG_5546, the striplights in IMG_2772). The clear layer's normal gets a smooth,
// non-repeating ripple; the white under it stays smooth, so shading does not look dented.
const PARS = /* glsl */`
varying vec3 vGelP;
vec3 gelWave( vec3 k, float ph, float slope, vec3 q ) { return k * ( slope / length( k ) * cos( dot( k, q ) + ph ) ); }
vec3 gelRipple( vec3 p, float px ) {                        // slope of the surface, m per m
  vec3 q = p + 0.16 * sin( p.yzx * 3.1 + vec3( 0.3, 1.9, 4.1 ) ) + 0.05 * sin( p.zxy * 8.3 + vec3( 2.2, 0.7, 5.0 ) );
  vec3 g = gelWave( vec3( 5.3, 4.1, -3.0 ), 0.4, 0.0055, q ) + gelWave( vec3( -3.7, 8.2, 4.4 ), 2.6, 0.0050, q )
         + gelWave( vec3( 11.3, -2.9, 6.1 ), 4.2, 0.0042, q ) + gelWave( vec3( 9.0, 14.6, -8.2 ), 1.3, 0.0030, q );
  g += ( gelWave( vec3( 34.0, 12.0, 21.0 ), 0.9, 0.0016, q ) + gelWave( vec3( -17.0, 39.0, 15.0 ), 3.7, 0.0018, q ) ) * clamp( 1.5 - px * 40.0, 0.0, 1.0 );
  float near = clamp( 1.4 - px * 900.0, 0.0, 1.0 );          // orange peel: only from arm's length
  if ( near > 0.0 ) g += near * ( gelWave( vec3( 610.0, 240.0, 330.0 ), 0.0, 0.0022, q ) + gelWave( vec3( -290.0, 560.0, -410.0 ), 1.0, 0.0022, q ) + gelWave( vec3( 420.0, -390.0, 520.0 ), 2.0, 0.0022, q ) );
  return g;
}`;

/** Adds the ripple to a clearcoated material. The position is the object's own, so it travels with the rig. */
export function gelGloss(m, { gain = 2.3, ripple = 1.15 } = {}) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGelP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGelP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
{ vec3 gpx = fwidth( vGelP ), gdx = dFdx( vGelP ), gdy = dFdy( vGelP );
  vec3 gs = gelRipple( vGelP, length( gpx ) ) * ${ripple.toFixed(2)};
  // the ripple is a gradient in object space: turn it into a view-space tilt through the screen derivatives
  vec3 vx = dFdx( - vViewPosition ), vy = dFdy( - vViewPosition ), r1 = cross( vy, clearcoatNormal ), r2 = cross( clearcoatNormal, vx );
  float gdet = dot( vx, r1 );
  if ( abs( gdet ) > 1e-12 ) clearcoatNormal = normalize( clearcoatNormal - ( dot( gs, gdx ) * r1 + dot( gs, gdy ) * r2 ) / gdet ); }`)
      .replace('#include <lights_fragment_end>', `
#if defined( RE_IndirectSpecular ) && defined( USE_CLEARCOAT )
{ vec3 gr = clearcoatRadiance * ${gain.toFixed(2)}; clearcoatRadiance = gr / ( 1.0 + dot( gr, vec3( 0.333 ) ) * 0.045 ); }   // soft shoulder: sun gaps in the trees shine without sparkling
#endif
#include <lights_fragment_end>
clearcoatSpecularDirect = min( clearcoatSpecularDirect, vec3( 2.2 ) );`);
  };
  m.customProgramCacheKey = () => `gelGloss|${gain}|${ripple}`;
  return m;
}
