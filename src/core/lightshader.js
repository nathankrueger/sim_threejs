// The light in the shader: what lightzones.js puts into every lit material of the rig in the place of three's own lines. One loop over sun, moon and all lamps, each only in its own room (zones.js) and
// with the mirror image of its lens; ambient light from the baked volumes (gi.js); reflections from the room's own cube picture (roomprobes.js). Text only, nothing runs here.
// Names of values all materials share begin with lz or gi: fastpath.js sends those once per picture.
import * as THREE from 'three';
import { CAMPER } from '../layout.js';
import { GI_GLSL } from './gi.js';
import { LAMP_GLSL } from './lampshadows.js';
import { PROBE_GLSL, PROBE_LOD } from './roomprobes.js';
import { DATA_GLSL } from './shaderdata.js';
import './threetext.js';
import { ZONE_GLSL, ZONE_VALUES } from './zones.js';

/** light given off by a dome lamp by direction: `up` everywhere, plus `down` toward the floor, plus `side`: the lens bulges 3 cm out of the ceiling, so its rim also shines level, `reach` up and
 *  down from there (the front of the air conditioner half a metre away is as bright as the walls, 5576); `near` (m²) stands for the size of the lens */
const LOBE = { up: '0.03', down: '1.0', from: 0.10, to: 0.95, side: '0.13', mid: '0.06', reach: '0.40', near: '0.05' };

const GLSL = /* glsl */`${ZONE_VALUES}${DATA_GLSL}
${ZONE_GLSL}// A dome light is a 27 cm lens facing down, not a glowing point: hardly any light goes up at the ceiling it hangs on, and
// right beside it the light spreads instead of rising without limit (3079, 3093). tracer.c lampE() uses the same numbers.
float lzLampLobe( float look, vec3 to ) {      // to: from here to the lamp, in the rig's axes
  if ( look >= 0.0 ) return 1.0;
  float r2 = max( dot( to, to ), 1e-5 ), c = to.y / sqrt( r2 );
  return ( ${LOBE.up} + ${LOBE.down} * smoothstep( ${LOBE.from.toFixed(2)}, ${LOBE.to.toFixed(2)}, c ) + ${LOBE.side} * ( 1.0 - smoothstep( 0.0, ${LOBE.reach}, abs( c - ${LOBE.mid} ) ) ) ) * r2 / ( r2 + ${LOBE.near} );
}
// The lamps in the fridge and in the freezer light their own box and what can be seen from them through its doorway (toward -z). Without this they shone through the shelf and
// the closed freezer door, whose rounded edges then glittered in dots (user, 2026-12-23). Each lamp brings its box and its door along (shaderdata.js).
float lzCellPass( int i, vec3 w, vec3 l ) {
  vec4 m = lzRow( i, 4 ), M = lzRow( i, 5 ), D = lzRow( i, 6 );      // two corners of the box, the hinge in their last places; then width and angle of the door
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, c = ( lzWorldToRig * vec4( l, 1.0 ) ).xyz;
  if ( all( greaterThan( p, m.xyz - 0.004 ) ) && all( lessThan( p, M.xyz + 0.004 ) ) ) return 1.0;
  { vec2 d = vec2( cos( D.y ), - sin( D.y ) ), n = vec2( d.y, - d.x ), h = vec2( m.w, M.w ), P = p.xz - h, C = c.xz - h; float u = dot( n, C ) - 0.034, v = dot( n, P ) - 0.034;      // behind the open door
    if ( v > 0.0 && u < 0.0 ) { float k = dot( d, mix( C, P, u / ( u - v ) ) ); if ( k > - 0.012 && k < D.x + 0.004 ) return 0.0; } }
  float a = m.z - c.z, b = m.z - p.z;
  if ( b <= 0.0 ) return 0.0;
  vec3 h = mix( c, p, a / ( a - b ) ), e = min( h - m.xyz, M.xyz - h ) + vec3( 0.0, 0.0, 1.0 );
  return smoothstep( - 0.004, 0.012, min( e.x, min( e.y, e.z ) ) );
}
${GI_GLSL}
// Beside the open skylight there is ten times the light of the rest of the room, and the wood and wallpaper there burned out to white. A phone holds
// such places back on their own (local tone mapping): up to a normal white wall nothing changes, beyond it the light is rolled off. lzReflCap is 1.4 / exposure.
vec3 lzHeld( vec3 e ) {
  if ( lzFragZone != 1 ) return e;
  float x = dot( e, vec3( 0.2126, 0.7152, 0.0722 ) ) * ${(1.4 / Math.PI).toFixed(5)} / lzReflCap, o = x - 1.1;
  return o > 0.0 ? e * ( ( 1.1 + o / ( 1.0 + o / 0.6 ) ) / x ) : e;
}
// The LED strips of an awning: what arrives from all of them together, as one direction whose length is the light (for a row of even points the sum along it can be written down
// exactly, so a wall, the cloth and the ground beside a strip of 3 m are lit as by a strip and not as by a lamp). s: first row, how many, the side of the rig they hang on.
vec3 lzStrips( vec3 s, vec3 w ) {
  vec3 e = vec3( 0.0 ), c = vec3( 0.0 ), p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz; if ( p.y > 3.25 && p.x > - 2.10 && abs( p.z ) < 1.19 ) return e; bool side = s.z < 1.5; vec3 away = ( side ? vec3( 0.0, 0.0, 1.0 ) : vec3( - 1.0, 0.0, 0.0 ) ) * mat3( lzWorldToRig );      // away: from the wall outwards. The roof lies above the cloth: its steps and edges faced the strips and shone
  for ( int i = int( s.x ); i < int( s.x + s.y ); i ++ ) {
    vec4 a = lzRow( i, 0 ), b = lzRow( i, 1 ); if ( a.w <= 0.0 ) continue;
    vec3 o = a.xyz - w, q = b.xyz - w, u = normalize( b.xyz - a.xyz ); float s0 = dot( o, u ), s1 = dot( q, u ); vec3 h = o - u * s0;
    float d = dot( h, h ) + 0.0006, r0 = inversesqrt( d + s0 * s0 ), r1 = inversesqrt( d + s1 * s1 ); vec3 v = h / d * ( s1 * r1 - s0 * r0 ) + u * ( r0 - r1 );
    e += v * a.w * ( 0.10 + 0.90 * smoothstep( - 0.25, 0.75, ( v.y * sqrt( 1.0 - b.w * b.w ) - dot( v, away ) * b.w ) * inversesqrt( dot( v, v ) + 1e-12 ) ) ); if ( i == int( s.x ) ) c = 0.5 * ( a.xyz + b.xyz );
  }
  if ( side && abs( p.z ) < 1.25 ) e *= 1.0 - smoothstep( 3.180, 3.215, p.y );                              // where the cloth begins, the rail and the wall's upper rim lie in the dark (night photo)
  if ( p.y > 0.9 ) return e;
  vec3 l = ( lzWorldToRig * vec4( c, 1.0 ) ).xyz; float in0 = side ? 1.0 - p.z : p.x + 2.1; if ( in0 <= 0.0 ) return e;      // under the rig its body stands in the light's way: how high does the line to the first strip pass the body's edge, and is there body at that place?
  vec3 m = mix( p, l, in0 / ( side ? l.z - p.z : p.x - l.x ) ); float there = side ? smoothstep( - 2.3, - 1.9, m.x ) * ( 1.0 - smoothstep( 4.9, 5.3, m.x ) ) : 1.0 - smoothstep( 0.9, 1.2, abs( m.z ) );
  e *= 1.0 - smoothstep( 0.0, 0.2, in0 ) * smoothstep( 0.30, 0.75, m.y ) * there;
  return e;
}
//LAMPS
${PROBE_GLSL}`;

/** The pieces of shader text lightzones.js puts into every lit material: glsl (declarations and functions), LENS (a lamp's mirror image), lf (three's lights_fragment_begin with our loop over all lights),
 *  ep (three's reflections and ambient light, taken from the rooms' own). lampShadows: with the shadows of the ceiling lamps (lampshadows.js) */
export function lightingText(lampShadows) {
  let lf = THREE.ShaderChunk.lights_fragment_begin;
  const anchor = 'vec3 geometryPosition = - vViewPosition;';
  if (!lf.includes(anchor)) throw new Error('lights_fragment_begin layout changed');
  lf = lf.replace(anchor, anchor + '\nlzFragWorld = lzViewToWorld( - vLzView );\nlzFragZone = ownRoom < - 0.5 ? lzZoneW( lzFragWorld ) : ownRoom < 2.5 ? int( ownRoom + 0.5 ) : ownRoom < 3.5 ? ( lzOuterFace ? 0 : 2 ) : ( lzExplode > 0.5 ? 0 : 2 );\nif ( lzFragZone == 0 ) { lzFragZone = lzInWall( lzFragWorld, transpose( mat3( viewMatrix ) ) * normal ); lzWallSide = lzFragZone == 1; }\nelse if ( lzFragZone == 1 ) { vec3 lzq = ( lzWorldToRig * vec4( lzFragWorld, 1.0 ) ).xyz; lzWallSide = lzq.x < lzBoxMin[ 0 ].x + 0.090 && lzq.y > lzBoxMin[ 0 ].y + 0.135 && abs( lzq.z ) < 0.5;\n  if ( lzq.y < lzWing.x && abs( lzq.z ) > lzWing.y ) { vec3 lzn = mat3( lzWorldToRig ) * ( transpose( mat3( viewMatrix ) ) * normal ); if ( lzn.z > 0.9 && lzq.z > 0.0 && lzq.z < ' + (CAMPER.basementHalfWidth + 0.0018).toFixed(4) + ' || lzn.y < - 0.9 && abs( lzq.y - ' + (CAMPER.wingBottomY - 0.001).toFixed(4) + ' ) < 0.0008 ) lzFragZone = 0; } }');      // the last line: the skin over the sink cabinet's hole in the basement's wall and in the wing (camper/exterior/shell.js)
  // One loop for every light: sun, moon and the rig's lamps. three pastes the whole calculation once per light into every shader (30 times here), which made shaders slow to
  // compile and to run. The lamps have no shadow maps, so one real loop does the same job, skipping those that are off, out of range or in another zone; sun and moon are its first
  // two rounds, so that the calculation stands in the text once and not four times (a fifth to a third less compiling, and in the shade the sun is not worked out at all).
  const from = lf.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'), to = lf.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (from < 0 || to < from || !lf.includes('getDirectionalLightInfo( directionalLight, directLight );')) throw new Error('light loops layout changed');
  const loop = `
#if NUM_SPOT_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 || NUM_DIR_LIGHT_SHADOWS > 1 || NUM_SUN_LIGHTS > 0
#error only the first directional light may have a shadow map (lightzones.js)
#endif
#if defined( RE_Direct )
	// what is the same for all lamps, once: this place, its direction and the mirrored line of sight, in the rig's axes
	mat3 lzTurn = mat3( 1.0 ); vec3 lzHere = vec3( 0.0 ), lzUpright = vec3( 0.0 ), lzMirror = vec3( 0.0 ), lzMirrorC = vec3( 0.0 );
	if ( lzLampN.x + lzLampN.y > 0.5 ) {
		lzTurn = mat3( lzWorldToRig ) * transpose( mat3( viewMatrix ) ); lzHere = ( lzWorldToRig * vec4( lzFragWorld, 1.0 ) ).xyz; lzUpright = lzTurn * geometryNormal; lzMirror = lzTurn * reflect( - geometryViewDir, geometryNormal );
		#ifdef USE_CLEARCOAT
		lzMirrorC = lzTurn * reflect( - geometryViewDir, geometryClearcoatNormal );
		#endif
	}
	for ( int k = 0; k < NUM_DIR_LIGHTS + int( lzLampN.x + lzLampN.y ); k ++ ) {
		int i = k - NUM_DIR_LIGHTS;
		vec4 lzL = vec4( 0.0 ); vec3 lzTo = vec3( 0.0 ), lzTop = vec3( 0.0 );      // lzTo: from here to the lamp, in the rig's axes
		directLight.visible = true;
		#if NUM_DIR_LIGHTS > 0
		if ( i < 0 ) {
			directLight.color = directionalLights[ k ].color; directLight.direction = directionalLights[ k ].direction;
			if ( k > 0 ) {
				if ( lzFragZone != 0 ) continue;                             // the moon has no shadow map: keep it out of the camper and the cab
			} else {
				float lzUp = dot( geometryNormal, directLight.direction ); if ( noSun > 0.5 || lzUp <= 0.0 ) continue;
				directLight.color *= smoothstep( 0.0, 0.07, lzUp );          // a round edge is made of facets, and each one falls into its own shadow a little early: let the sun fade out before that shows as a sawtooth
				directLight.color *= lzWallSide ? 0.0 : lzFragZone == 1 ? 0.28 : lzFragZone == 2 ? 0.55 : 1.0;   // sun through tinted glass; the room side of a window frame or door never faces the sun outside (the shadow test is too coarse for parts this thin)
				#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
				if ( receiveShadow ) { DirectionalLightShadow lzSh = directionalLightShadows[ 0 ]; directLight.color *= getShadow( directionalShadowMap[ 0 ], lzSh.shadowMapSize, lzSh.shadowIntensity, lzSh.shadowBias, lzSh.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
				#endif
			}
			if ( directLight.color.r + directLight.color.g + directLight.color.b <= 0.0 ) continue;
		} else
		#endif
		{
			vec4 lzT = lzRow( i, 3 ); if ( int( lzT.x ) != lzFragZone ) continue;
			vec4 lzP = lzRow( i, 0 ); vec3 lzWay = ( viewMatrix * vec4( lzP.xyz, 1.0 ) ).xyz - geometryPosition; float lzD2 = dot( lzWay, lzWay ); lzL = lzRow( i, 2 );
			if ( lzT.w < 0.5 ) { // out of reach, or the whole lens lies behind this surface: nothing arrives, and nothing more has to be worked out (a ceiling and its lamps, the far side of everything)
				if ( lzP.w > 0.0 && lzD2 >= lzP.w * lzP.w ) continue;
				float lzFront = dot( geometryNormal, lzWay );
				#ifdef USE_CLEARCOAT
				lzFront = max( lzFront, dot( geometryClearcoatNormal, lzWay ) );
				#endif
				if ( lzFront + length( lzL.xyz ) <= 0.0 ) continue;
			}
			vec4 lzQ = lzRow( i, 1 ); bool lzSpot = i >= int( lzLampN.x ); directLight.direction = lzWay * inversesqrt( max( lzD2, 1e-12 ) ); directLight.color = lzQ.rgb; lzTo = lzTurn * lzWay;
			if ( lzT.w > 0.5 ) { // rows of LEDs along an awning (lzStrips)
				vec3 lzV = lzStrips( lzRow( i, 4 ).xyz, lzFragWorld ); float lzM = length( lzV ); directLight.direction = ( viewMatrix * vec4( lzV / max( lzM, 1e-6 ), 0.0 ) ).xyz; if ( dot( directLight.direction, geometryNormal ) <= 0.0 ) continue;
				directLight.color *= max( 0.0, lzM - 0.012 );                  // so that it ends some 9 m away
			} else {
			if ( lzSpot ) { vec4 lzK = lzRow( i, 5 ); directLight.color *= getSpotAttenuation( lzK.x, lzK.y, dot( directLight.direction, normalize( ( viewMatrix * vec4( lzRow( i, 4 ).xyz, 0.0 ) ).xyz ) ) ); }
			// getDistanceAttenuation() without its two powers: with the square of the distance at hand
			float lzFade = 1.0 / max( lzQ.w == 2.0 ? lzD2 : pow( sqrt( lzD2 ), lzQ.w ), 0.01 ); if ( lzP.w > 0.0 ) { float lzC = lzD2 / ( lzP.w * lzP.w ); lzFade *= pow2( saturate( 1.0 - lzC * lzC ) ); } directLight.color *= lzFade; }
			if ( directLight.color.r + directLight.color.g + directLight.color.b <= 0.0 ) continue;
			lzTop = lzQ.rgb / max( max( lzQ.r, lzQ.g ), max( lzQ.b, 1e-6 ) ) * abs( lzL.w );
			if ( ! lzSpot ) {
				if ( lzFragZone == 1 ) directLight.color *= lzLampLobe( lzL.w, lzTo );
				if ( lzT.z > 0.5 ) directLight.color *= lzCellPass( i, lzFragWorld, lzP.xyz );
				${lampShadows ? 'if ( lzFragZone == 1 && dot( directLight.direction, geometryNormal ) > 0.0 ) directLight.color *= lzLampShadow( int( lzT.y ), lzHere, lzUpright );' : ''}
			}
		}
		#ifdef STANDARD
		vec3 lzS = reflectedLight.directSpecular;
		#ifdef USE_CLEARCOAT
		vec3 lzC = clearcoatSpecularDirect;
		#endif
		#endif
		#ifdef STANDARD
		lzLamp = i >= 0;                                                     // its mirror image is worked out below: not here as well (see LAMP_ONCE)
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#ifdef STANDARD
		if ( i >= 0 ) { // a lamp has the size of its lens: shiny things mirror that shape, never brighter than the lens itself, instead of a glaring dot
			reflectedLight.directSpecular = lzS + lzLensSpecular( lzTo, lzMirror, lzTurn, lzL.xyz, geometryNormal, geometryViewDir, material.roughness, material.specularColorBlended, material.specularF90, directLight.color, lzTop );
			#ifdef USE_CLEARCOAT
			clearcoatSpecularDirect = lzC + lzLensSpecular( lzTo, lzMirrorC, lzTurn, lzL.xyz, geometryClearcoatNormal, geometryViewDir, material.clearcoatRoughness, material.clearcoatF0, material.clearcoatF90, directLight.color, lzTop );
			#endif
		} else if ( k > 0 ) { // the moon has no size here either: polished lids and screw heads flashed like stars. Its mirror image stays a faint sheen, a few times a moonlit white wall
			vec3 lzT = directLight.color * 0.8 + 1e-6, lzD = reflectedLight.directSpecular - lzS; reflectedLight.directSpecular = lzS + lzD / ( 1.0 + lzD / lzT );
			#ifdef USE_CLEARCOAT
			lzD = clearcoatSpecularDirect - lzC; clearcoatSpecularDirect = lzC + lzD / ( 1.0 + lzD / lzT );
			#endif
		}
		#endif
	}
#endif
`;
  lf = lf.slice(0, from) + loop + lf.slice(to);
  // baked GI already contains the sky/hemisphere ambient, with walls in the way
  const am = 'vec3 iblIrradiance = vec3( 0.0 );';
  if (!lf.includes(am)) throw new Error('ambient layout changed');
  lf = lf.replace(/(#if defined\( RE_IndirectSpecular \))/, '#if defined( RE_IndirectDiffuse )\n\tif ( giOn > 0.5 ) irradiance = vec3( 0.0 );\n#endif\n$1');

  let ep = THREE.ShaderChunk.envmap_physical_pars_fragment;
  const irr = 'vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );';
  const rad = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
  if (!ep.includes(irr) || !ep.includes(rad)) throw new Error('envmap_physical_pars_fragment layout changed');
  // Chrome (tricks.js) says so with a roughness of 2 and more; what lies over 2 is how far its mirrored line of sight turns from this pixel to the next. It takes the picture of the room blurred by
  // just that much (a lobe as wide as the turn: its width goes with the square of the roughness): looked up sharp, every pixel along the edge of a tap's neck met another spot of the room, in rows of dark and light dots (5576, 2796)
  const head = 'const in vec3 normal, const in float roughness ) {', first = ep.indexOf(head, ep.indexOf('vec3 getIBLRadiance('));
  if (first < 0) throw new Error('getIBLRadiance layout changed');
  // Only a shader that can draw chrome computes that (LZ_CHROME, tricks.js): in the text of all of them, every lit pixel of the picture paid for the taps
  ep = ep.slice(0, first) + `const in vec3 normal, const in float lzRough ) {
	#ifdef LZ_CHROME
		bool lzShiny = lzRough < 0.1 || lzRough > 1.5; float roughness = lzRough > 1.5 ? clamp( sqrt( ( lzRough - 2.0 ) * 0.30 ), 0.05, 0.8 ) : lzRough;
	#else
		bool lzShiny = lzRough < 0.1; float roughness = lzRough;
	#endif` + ep.slice(first + head.length);
  ep = ep.replace(irr, irr + `\n\t\t\tif ( giOn > 0.5 ) return lzHeld( giIrradiance( lzFragWorld, worldNormal, lzFragZone ) );\n\t\t\tif ( lzUseProbe() ) return PI * lzProbe( worldNormal, ${PROBE_LOD.toFixed(1)}, false );`);
  ep = ep.replace(rad, rad + `\n\t\t\tbool lzPr = lzUseProbe(); vec3 lzGr = giOn > 0.5 && ( ! lzPr || lzFragZone == 1 ) ? giIrradiance( lzFragWorld, reflectVec, lzFragZone ) : vec3( 0.0 );      // (looked up in one place: the text of it is long)\n\t\t\tif ( lzPr ) { float lzr = clamp( roughness, 0.0, 1.0 ); vec3 lzR = lzProbe( reflectVec, ${PROBE_LOD.toFixed(1)} * lzr * ( 2.0 - lzr ), true );
				if ( giOn > 0.5 && lzFragZone == 1 ) { // a side room lit much brighter than the cabin the probe saw (bath with its lamp on): chrome there reflects its own bright walls
					vec3 lzG = lzGr * RECIPROCAL_PI; float lzA = dot( lzProbe( reflectVec, ${PROBE_LOD.toFixed(1)}, false ), vec3( 0.333 ) );
					float lzQ = dot( lzG, vec3( 0.333 ) ) / max( lzA, 1e-4 );
					// the wet bath is its own white room, which the probe in the cabin cannot see: its gloss mirrors its own walls, never the kitchen
					vec3 lzp = ( lzWorldToRig * vec4( lzFragWorld, 1.0 ) ).xyz; bool lzb = all( greaterThan( lzp, lzBathMin ) ) && all( lessThan( lzp, lzBathMax ) );
					float lzc = lzShiny ? 0.62 : 0.14;                  // chrome (roughness under 0.1) keeps the light and dark of its surroundings
					lzR = lzb ? lzG * ( 1.0 - lzc + lzc * clamp( dot( lzR, vec3( 0.333 ) ) / max( lzA, 1e-4 ), 0.0, 2.5 ) ) : mix( lzR, lzG * ( 0.55 + 0.45 * clamp( lzR / max( lzA, 1e-4 ), 0.0, 2.5 ) ), smoothstep( 7.0, 16.0, lzQ ) );
				}
				// the window itself is held back like a phone's HDR (lzOutGain), but the probe saw it at full strength: a mirror image never outshines the thing itself.
				// Seen edge-on even black plastic mirrors well, and thin rims by the windows broke up into white dashes
				float lzm = max( lzR.r, max( lzR.g, lzR.b ) ), lzk = lzReflCap * 0.5; if ( lzShiny ) {
					float lzG1 = min( 1.0, lzOutGain ), lzKn = lzReflCap * mix( 1.0, 0.35, smoothstep( 0.06, 0.20, lzr ) ), lzn = mix( 1.0, lzG1, smoothstep( lzReflCap, lzReflCap * 3.6, lzm ) );
					// Blurred by a tap's bend, a broad edge lies between wall and window, neither of them as bright as the window nor held back like it: it shone out as a white line beside the dark
					// one (from the entrance). So from the knee on it goes over into the held-back window without ever growing brighter
#ifdef LZ_CHROME
					if ( lzRough > 1.5 && lzm > lzKn ) lzn = mix( mix( lzKn, lzm * lzG1, smoothstep( lzKn, lzReflCap * 3.6, lzm ) ) / lzm, lzn, smoothstep( 0.5, 1.0, lzG1 ) );      // (at night the window is not held back, and nothing changes)
#endif
					lzR *= lzn; lzm *= lzn; }      // chrome: the window in the mirror image is held back like the window itself, so it stays a picture with light and dark, not one white patch (6178)
				if ( lzm > lzk ) lzR *= ( lzk + ( lzm - lzk ) / ( 1.0 + ( lzm - lzk ) / lzk ) ) / lzm;
				return lzR; }
			float lzOcc = 1.0;
			if ( giOn > 0.5 ) { // reflections: indoors without a probe use the baked light; outdoors fade where the rig blocks the sky
				if ( lzFragZone != 0 ) return lzGr * RECIPROCAL_PI;
				vec3 fr = PI * textureLod( envMap, envMapRotation * reflectVec, ENVMAP_MAX_LOD ).rgb * envMapIntensity;
				lzOcc = smoothstep( 0.02, 0.5, dot( lzGr, vec3( 0.333 ) ) / max( dot( fr, vec3( 0.333 ) ), 1e-4 ) );   // open surfaces keep full reflections
			}`);
  { // dim the specular return of getIBLRadiance only (first plain return after its reflectVec transform)
    const at = ep.indexOf('return envMapColor.rgb * envMapIntensity;', ep.indexOf(rad));
    if (at > 0) ep = ep.slice(0, at) + 'return envMapColor.rgb * envMapIntensity * lzOcc;' + ep.slice(at + 'return envMapColor.rgb * envMapIntensity;'.length);
  }
  if (!ep.includes('* lzOcc')) throw new Error('getIBLRadiance layout changed');
  // Mirror image of a lamp's lens, a box with half size h: aim at the point of the lens nearest to the mirrored line of sight, and spread the light
  // over the lens (Karis, "Real Shading in Unreal Engine 4", representative point). Kept under what the lens itself looks like in that mirror.
  const LENS = `
vec3 lzLensSpecular( vec3 l, vec3 r, mat3 m, vec3 h, vec3 n, vec3 v, float rough, vec3 f0, float f90, vec3 light, vec3 top ) {
	if ( top.r + top.g + top.b <= 0.0 ) return vec3( 0.0 );
	float d = max( length( l ), 0.01 ), a = pow2( max( rough, 0.045 ) );
	vec3 q = l + clamp( dot( l, r ) * r - l, - h, h ), u = l / d, s = h * sqrt( max( 1.0 - u * u, 0.0 ) ) / ( 2.0 * d );
	vec3 w = normalize( q * m ), hv = normalize( w + v );
	float nl = saturate( dot( n, w ) ), nv = saturate( dot( n, v ) ), k = a * a * a / ( ( a + s.x ) * ( a + s.y ) * ( a + s.z ) );
	vec3 f = F_Schlick( f0, f90, saturate( dot( v, hv ) ) ), x = light * f * ( nl * k * V_GGX_SmithCorrelated( a, nl, nv ) * D_GGX( a, saturate( dot( n, hv ) ) ) );
	vec3 lim = top * f + 1e-6;
	return x / ( 1.0 + x / lim );
}
`;
  return { lf, ep, LENS, glsl: GLSL.replace('//LAMPS', lampShadows ? LAMP_GLSL : '') };
}
