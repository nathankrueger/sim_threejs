// Changes to three.js's own shader text that hold for every material, made once when this file is loaded (lightshader.js imports it, before any shader is written). Each looks for the very words
// it replaces and throws when an update of three has changed them.
import * as THREE from 'three';

// Edge smoothing (MSAA) runs the shader for pixels a triangle only partly covers, and by default hands it values taken at the pixel's middle,
// which can lie past the triangle's edge: past a wall's edge the sun shines, so edges everywhere were strewn with bright dots. `centroid`
// takes the values inside the covered part instead. Only for places that are looked up (shadow map, light zone): the shaders take slopes of
// vViewPosition for bump maps, and slopes of centroid values are wrong along every triangle edge.
const CENTROID = [[/(^|[^\w])varying (vec4 vDirectionalShadowCoord|vec4 vSpotLightCoord)/g, '$1centroid varying $2']];
export const PLAIN = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nocentroid');      // the old way, for scripts/sundots.mjs to compare with
export const centroid = (src) => PLAIN ? src : CENTROID.reduce((q, [a, b]) => q.replace(a, b), src);
for (const k of ['shadowmap_pars_vertex', 'shadowmap_pars_fragment']) THREE.ShaderChunk[k] = centroid(THREE.ShaderChunk[k]);
// The sun's soft shadow edge: three takes five samples and turns them by a noise of its own for every pixel, which on white fibreglass shows as a grid of dots (5813, 5911).
// Nine samples between the pixels of the shadow map, weighted so that together they are one even tent five map pixels wide (Castaño, "Shadow Mapping Summary"): the same
// softness, and nothing changes from pixel to pixel but the shadow itself.
{ const k = 'shadowmap_pars_fragment', src = THREE.ShaderChunk[k], a = src.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = src.indexOf(') * 0.2;', a); if (a < 0 || b < 0 || b - a > 1600) throw new Error('shadow filter layout changed');
  THREE.ShaderChunk[k] = src.slice(0, a) + `vec2 q = shadowCoord.xy * shadowMapSize, o = floor( q + 0.5 ), f = q + 0.5 - o; o = ( o - 0.5 ) / shadowMapSize;
				vec3 wu = vec3( 4.0 - 3.0 * f.x, 7.0, 1.0 + 3.0 * f.x ), wv = vec3( 4.0 - 3.0 * f.y, 7.0, 1.0 + 3.0 * f.y );
				vec3 pu = vec3( ( 3.0 - 2.0 * f.x ) / wu.x - 2.0, ( 3.0 + f.x ) / 7.0, f.x / wu.z + 2.0 ) / shadowMapSize.x + o.x, pv = vec3( ( 3.0 - 2.0 * f.y ) / wv.x - 2.0, ( 3.0 + f.y ) / 7.0, f.y / wv.z + 2.0 ) / shadowMapSize.y + o.y;
				float sum = 0.0; for ( int i = 0; i < 3; i ++ ) for ( int j = 0; j < 3; j ++ ) sum += wu[ i ] * wv[ j ] * texture( shadowMap, vec3( pu[ i ], pv[ j ], shadowCoord.z ) );
				shadow = sum / 144.0;` + src.slice(b + ') * 0.2;'.length); }

// LAMP_ONCE: a lamp's mirror image has the shape of its lens (lzLensSpecular), so three's own, a point's, need not be worked out for it as well: it was, for every lamp and pixel, and thrown away
{ const K = 'lights_physical_pars_fragment'; let c = THREE.ShaderChunk[K]; const put = (a, b) => { if (c.split(a).length !== 2) throw new Error(K + ' layout changed'); c = c.replace(a, b); };
  if (!c.includes('lzLamp')) { put('clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat(', 'if ( ! lzLamp ) clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat('); put('vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'vec3 specularBRDF = vec3( 0.0 ); if ( ! lzLamp ) specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );'); THREE.ShaderChunk[K] = 'bool lzLamp = false;\n' + c; } }
