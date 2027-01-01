// Bent metal in every shader of the rig: each corner looks up in a small picture with depth (32 × 12 × 24 points, drive/crush.js: the truck's cage, behind it the camper's) how far the metal round it has moved, goes along,
// turns its direction with it, and gets folds where the metal is squeezed. While nothing is damaged it costs one question a corner. A corner is looked up where it was when all was whole (`home`, batch.js),
// so a part that has come off keeps its shape.
// The lit surfaces get this text only when somebody drives off (armed: precompile.js, armBend): in all of the rig's 70 shaders from the start it kept everybody waiting a second longer, for a crash that most never have.
//   bendUniforms     on: [1 or 0, camper off, …]; cab, camp: from the world into truck's and camper's axes      setCages(truck, camper)      update()
import * as THREE from 'three';

const on = new Float32Array(4), cab = new Float32Array(16), camp = new Float32Array(16), N = [32, 12, 12]; let cages = null; for (const m of [cab, camp]) m[0] = m[5] = m[10] = m[15] = 1;
const box = new Float32Array(16);      // four times four numbers: where the truck's cage begins, and 1 / its size; the camper's
const data = new Float32Array(N[0] * N[1] * N[2] * 2 * 4), map = new THREE.Data3DTexture(data, N[0], N[1], N[2] * 2); map.format = THREE.RGBAFormat; map.type = THREE.FloatType; map.minFilter = map.magFilter = THREE.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true; map.name = 'bend'; map.clone = () => map;      // one for all materials: three copies a material's values when it is made
export const bend = { armed: false, on, cab, camp, map, get active() { return on[0] > 0.5; } };

THREE.ShaderChunk.uv_pars_vertex += `
#if ! defined( BEND_DECL ) && ( ! defined( STANDARD ) || defined( BENDS ) )
#define BEND_DECL
uniform vec4 exBend; uniform mat4 exBendCab; uniform mat4 exBendCamp; uniform vec4 exBendAt[ 4 ]; uniform highp sampler3D bendMap;
vec4 bent( vec3 p, float camper ) { vec3 q = camper > 0.5 ? ( p - exBendAt[ 2 ].xyz ) * exBendAt[ 3 ].xyz : ( p - exBendAt[ 0 ].xyz ) * exBendAt[ 1 ].xyz; vec3 m = clamp( q, 0.0, 1.0 ); float far = length( ( q - m ) * 6.0 ); if ( far > 1.0 ) return vec4( 0.0 );
	m = vec3( ( m.x * 31.0 + 0.5 ) / 32.0, ( m.y * 11.0 + 0.5 ) / 12.0, ( m.z * 11.0 + 0.5 + camper * 12.0 ) / 24.0 ); return textureLod( bendMap, m, 0.0 ) * ( 1.0 - far ); }
vec3 bendFold( vec3 p ) { vec3 a = p, b = p.yzx + 3.1, c = p.zxy + 5.3, x = vec3( a.x, b.x, c.x ), y = vec3( a.y, b.y, c.y ), z = vec3( a.z, b.z, c.z ); return sin( x * 23.0 + y * 9.0 + 1.7 ) * cos( z * 19.0 - y * 13.0 ) + 0.5 * sin( x * 47.0 - z * 41.0 ) * cos( y * 43.0 + z * 7.0 ); }
bool inCamper( vec3 p ) { return abs( p.z ) < 1.34 && ( p.y > 1.56 && p.x < 1.38 && p.x > - 2.6 || p.y > 0.98 && abs( p.z ) < 0.67 && p.x > - 1.32 && p.x < 1.36 || p.y > 0.95 && p.x < - 1.30 && p.x > - 3.2 || p.y > 2.16 && p.x > 1.3 && p.x < 3.6 ); }
#endif
`;
{ const mark = '#ifdef EX_DECL', b = THREE.ShaderChunk.begin_vertex; if (!b.includes(mark)) throw new Error('bend.js comes after explode.js');
  THREE.ShaderChunk.begin_vertex = b + `
#if defined( BEND_DECL )
	if ( exBend.x > 0.5 ) {
		#ifdef USE_BATCHING
			mat4 bendH = mat4( vec4( PART( 6 ).xyz, 0.0 ), vec4( PART( 7 ).xyz, 0.0 ), vec4( PART( 8 ).xyz, 0.0 ), vec4( PART( 9 ).xyz, 1.0 ) ); vec3 bendP = ( bendH * vec4( transformed, 1.0 ) ).xyz; float bendC = PART( 9 ).w;
		#else
			mat4 bendW = modelMatrix;
			#ifdef USE_INSTANCING
				bendW = modelMatrix * instanceMatrix;
			#endif
			mat4 bendH = exBendCab * bendW; vec3 bendP = ( bendH * vec4( transformed, 1.0 ) ).xyz; float bendC = inCamper( bendP ) ? 1.0 : 0.0;
			if ( exBend.y > 0.5 ) { mat4 h2 = exBendCamp * bendW; vec3 p2 = ( h2 * vec4( transformed, 1.0 ) ).xyz; if ( inCamper( p2 ) ) { bendH = h2; bendP = p2; bendC = 1.0; } else bendC = 0.0; }
		#endif
		// the place itself and, for the direction, three beside it. In a loop whose end only the page knows (exBend.z = 4): written out four times, in every shader of the rig, this kept the page waiting a second longer
		const float bendE = 0.07; vec4 bendG[ 4 ]; for ( int i = 0; i < int( exBend.z ); i ++ ) bendG[ i ] = bent( bendP + bendE * vec3( i == 1, i == 2, i == 3 ), bendC );
		vec4 bendD = bendG[ 0 ]; if ( dot( bendD, bendD ) > 1e-7 ) {
			mat3 bendI = inverse( mat3( bendH ) ); vec3 bendF = bendFold( bendP ) * bendD.w * min( 0.034, length( bendD.xyz ) * 0.20 ); vec3 bendQ = bendI * ( bendD.xyz + bendF ); transformed += bendQ; exOff += bendQ;      // (windows are cut where the skin was: camper/exterior/util.js takes exOff off again)
			#if defined( STANDARD ) && ! defined( FLAT_SHADED )
				{ vec3 dx = ( bendG[ 1 ].xyz - bendD.xyz ) / bendE, dy = ( bendG[ 2 ].xyz - bendD.xyz ) / bendE, dz = ( bendG[ 3 ].xyz - bendD.xyz ) / bendE; vec3 n = normalize( transpose( bendI ) * objectNormal ); mat3 J = mat3( vec3( 1.0, 0.0, 0.0 ) + dx, vec3( 0.0, 1.0, 0.0 ) + dy, vec3( 0.0, 0.0, 1.0 ) + dz );
				vec3 c0 = cross( J[ 1 ], J[ 2 ] ), c1 = cross( J[ 2 ], J[ 0 ] ), c2 = cross( J[ 0 ], J[ 1 ] ); vec3 m = c0 * n.x + c1 * n.y + c2 * n.z; float l = length( m ); m = l > 1e-3 ? m / l : n; if ( dot( m, n ) < - 0.2 ) m = - m; m = normalize( m + bendF * 9.0 );
				vec3 back = transpose( mat3( bendH ) ) * m; // from the rig's axes to the shape's own, and from there as three does it
				#ifdef USE_BATCHING
					{ mat3 bm = mat3( batchingMatrix ); back /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) ); back = bm * back; }
				#endif
				#ifdef USE_INSTANCING
					{ mat3 im = mat3( instanceMatrix ); back /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) ); back = im * back; }
				#endif
				vNormal = normalize( normalMatrix * back );
				#ifdef FLIP_SIDED
					vNormal = - vNormal;
				#endif
				}
			#endif
		}
	}
#endif
`; }
for (const k of Object.keys(THREE.ShaderLib)) Object.assign(THREE.ShaderLib[k].uniforms, { exBend: { value: on }, exBendCab: { value: cab }, exBendCamp: { value: camp }, exBendAt: { value: box }, bendMap: { value: map } });

export function setCages(truck, camper) { cages = [truck, camper]; cages.forEach((c, i) => { box.set(c.min, i * 8); for (let a = 0; a < 3; a++) box[i * 8 + 4 + a] = 1 / (c.max[a] - c.min[a]); }); }
/** once a frame while something is damaged */
export function updateBend(app, off) {
  const m = new THREE.Matrix4(); on[0] = cages?.some((c) => c.any) ? 1 : 0; on[1] = off ? 1 : 0; on[2] = 4; if (!on[0]) return; cab.set(m.copy(app.truck.matrixWorld).invert().elements); camp.set(m.copy(app.camper.matrixWorld).invert().elements);
  let put = false; cages.forEach((c, i) => { if (!c.dirty) return; c.dirty = false; data.set(c.data, i * c.data.length); put = true; }); if (put) map.needsUpdate = true;
}
