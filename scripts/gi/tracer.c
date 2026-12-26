// Diffuse global-illumination baker: path-traces irradiance volumes for the rig.
//   tracer scene.bin env.hdr out.bin [rays] [threads]
// Every volume stores, per probe and per light "basis", an L1 spherical-harmonic irradiance
// (A0 + A1·n per colour channel = 12 floats, written as half floats). Bases:
//   0 day  : the HDR photo (as an area light) + its sun, through the tinted windows
//   1 sky  : a uniform white sky (scaled at runtime for dusk/night)
//   2…     : one per lamp in that volume, INDIRECT light only (the app draws the direct part)
// so lamps still switch and dim individually at runtime: the app just sums the bases.
//   last 2·P (volumes marked with pad = 1): day and sky again, but only what came in through opening p (skylight, windows, door), so that
//   the app can take away what a closed shade holds back.
#include <math.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { float x, y, z; } v3;
static inline v3 V(float x, float y, float z) { return (v3){x, y, z}; }
static inline v3 add(v3 a, v3 b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline v3 sub(v3 a, v3 b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline v3 mul(v3 a, float s) { return V(a.x * s, a.y * s, a.z * s); }
static inline v3 had(v3 a, v3 b) { return V(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(v3 a, v3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline v3 cross(v3 a, v3 b) { return V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline v3 norm(v3 a) { float l = sqrtf(dot(a, a)); return l > 0 ? mul(a, 1 / l) : V(0, 1, 0); }

typedef struct { v3 albedo, trans; float glass, cut; } Mat;
typedef struct { v3 c; float r; v3 h; float axis; } Cut;                 // rounded-rect opening the app cuts in its shaders
typedef struct { v3 pos; float spot; v3 col; float dist; v3 dir; float cosOut; float cosIn, decay, vol, soft; } Lamp;
typedef struct { v3 min; float cell; float nx, ny, nz, pad; } Vol;
typedef struct { v3 a, e1, e2, n; int mat; } Tri;
typedef struct { v3 lo; int left; v3 hi; int count; } Node;   // count>0: leaf, left = first tri

static int nTri, nMat, nLamp, nVol, nCut, nPort; static Cut *cuts; static float *cutPort;   // cutPort: opening number of a cut, −1 = none
static Mat *mats; static Lamp *lamps; static Vol *vols; static Tri *tris; static Node *nodes; static int nNodes;
static uint8_t **masks;                      // per volume: 1 = probe belongs to the volume's zone
static v3 sunDir, sunCol, groundAlb; static float rotY, envI, envClamp = 12.f;
static float *env; static int envW, envH;

// ---------------------------------------------------------------- BVH (binned SAH)
typedef struct { v3 lo, hi, c; } Prim;
static Prim *prim; static int *order;
static inline void grow(v3 *lo, v3 *hi, v3 a, v3 b) {
  lo->x = fminf(lo->x, a.x); lo->y = fminf(lo->y, a.y); lo->z = fminf(lo->z, a.z);
  hi->x = fmaxf(hi->x, b.x); hi->y = fmaxf(hi->y, b.y); hi->z = fmaxf(hi->z, b.z);
}
static inline float area(v3 lo, v3 hi) { v3 d = sub(hi, lo); return d.x < 0 ? 0 : d.x * d.y + d.y * d.z + d.z * d.x; }
static inline float ax(v3 v, int k) { return k == 0 ? v.x : k == 1 ? v.y : v.z; }
static void build(int ni, int first, int count) {
  Node *n = &nodes[ni];
  v3 lo = V(1e30f, 1e30f, 1e30f), hi = V(-1e30f, -1e30f, -1e30f), clo = lo, chi = hi;
  for (int i = first; i < first + count; i++) { Prim *p = &prim[order[i]]; grow(&lo, &hi, p->lo, p->hi); grow(&clo, &chi, p->c, p->c); }
  n->lo = lo; n->hi = hi; n->left = first; n->count = count;
  if (count <= 4) return;
  enum { B = 16 };
  float best = 1e30f; int bk = -1, bs = 0;
  for (int k = 0; k < 3; k++) {
    float c0 = ax(clo, k), c1 = ax(chi, k); if (c1 - c0 < 1e-7f) continue;
    v3 bl[B], bh[B]; int bn[B];
    for (int i = 0; i < B; i++) { bl[i] = V(1e30f, 1e30f, 1e30f); bh[i] = V(-1e30f, -1e30f, -1e30f); bn[i] = 0; }
    float s = B / (c1 - c0);
    for (int i = first; i < first + count; i++) { Prim *p = &prim[order[i]]; int b = (int)((ax(p->c, k) - c0) * s); if (b >= B) b = B - 1; if (b < 0) b = 0; bn[b]++; grow(&bl[b], &bh[b], p->lo, p->hi); }
    float ra[B]; int rn[B]; v3 l = V(1e30f, 1e30f, 1e30f), h = V(-1e30f, -1e30f, -1e30f); int cn = 0;
    for (int i = B - 1; i > 0; i--) { grow(&l, &h, bl[i], bh[i]); cn += bn[i]; ra[i] = area(l, h); rn[i] = cn; }
    l = V(1e30f, 1e30f, 1e30f); h = V(-1e30f, -1e30f, -1e30f); cn = 0;
    for (int i = 0; i < B - 1; i++) { grow(&l, &h, bl[i], bh[i]); cn += bn[i]; if (!cn || !rn[i + 1]) continue; float c = area(l, h) * cn + ra[i + 1] * rn[i + 1]; if (c < best) { best = c; bk = k; bs = i; } }
  }
  int mid;
  if (bk < 0) mid = first + count / 2;
  else {
    float c0 = ax(clo, bk), s = B / (ax(chi, bk) - c0); int i = first, j = first + count - 1;
    while (i <= j) { int b = (int)((ax(prim[order[i]].c, bk) - c0) * s); if (b >= B) b = B - 1; if (b < 0) b = 0; if (b <= bs) i++; else { int t = order[i]; order[i] = order[j]; order[j] = t; j--; } }
    mid = i; if (mid == first || mid == first + count) mid = first + count / 2;
  }
  int l = nNodes; nNodes += 2; n->left = l; n->count = 0;
  build(l, first, mid - first); build(l + 1, mid, first + count - mid);
}
static inline float slab(const Node *n, v3 o, v3 inv, float tmax) {
  float x0 = (n->lo.x - o.x) * inv.x, x1 = (n->hi.x - o.x) * inv.x, y0 = (n->lo.y - o.y) * inv.y, y1 = (n->hi.y - o.y) * inv.y, z0 = (n->lo.z - o.z) * inv.z, z1 = (n->hi.z - o.z) * inv.z;
  float a = fmaxf(fmaxf(fminf(x0, x1), fminf(y0, y1)), fmaxf(fminf(z0, z1), 0)), b = fminf(fminf(fmaxf(x0, x1), fmaxf(y0, y1)), fminf(fmaxf(z0, z1), tmax));
  return a <= b ? a : 1e30f;
}
static inline float hitTri(const Tri *t, v3 o, v3 d, float tmax) {
  v3 p = cross(d, t->e2); float det = dot(t->e1, p); if (fabsf(det) < 1e-12f) return -1;
  float inv = 1 / det; v3 s = sub(o, t->a); float u = dot(s, p) * inv; if (u < 0 || u > 1) return -1;
  v3 q = cross(s, t->e1); float v = dot(d, q) * inv; if (v < 0 || u + v > 1) return -1;
  float h = dot(t->e2, q) * inv; return h > 1e-4f && h < tmax ? h : -1;
}
static int inCut(v3 p) {
  for (int i = 0; i < nCut; i++) { const Cut *k = &cuts[i]; v3 q = sub(p, k->c); if (fabsf(q.x) >= k->h.x || fabsf(q.y) >= k->h.y || fabsf(q.z) >= k->h.z) continue;
    int a = (int)(k->axis + 0.5f); float u = a == 0 ? q.y : q.x, v = a == 2 ? q.y : q.z, hu = a == 0 ? k->h.y : k->h.x, hv = a == 2 ? k->h.y : k->h.z;
    float du = fabsf(u) - (hu - k->r), dv = fabsf(v) - (hv - k->r), mu = fmaxf(du, 0), mv = fmaxf(dv, 0); if (sqrtf(mu * mu + mv * mv) + fminf(fmaxf(du, dv), 0) - k->r < 0) return 1; }
  return 0;
}
/** the opening the segment o → o + d·t goes through, or −1 */
static int opening(v3 o, v3 d, float t) {
  for (int i = 0; i < nCut; i++) { if (cutPort[i] < 0) continue; const Cut *k = &cuts[i]; int a = (int)(k->axis + 0.5f); float da = ax(d, a); if (fabsf(da) < 1e-6f) continue;
    float q = (ax(k->c, a) - ax(o, a)) / da; if (q <= 0 || q >= t) continue; v3 h = sub(add(o, mul(d, q)), k->c); int u = a == 0 ? 1 : 0, v = a == 2 ? 1 : 2;
    if (fabsf(ax(h, u)) < ax(k->h, u) && fabsf(ax(h, v)) < ax(k->h, v)) return (int)cutPort[i]; }
  return -1;
}
static inline v3 invd(v3 d) { return V(1 / (fabsf(d.x) > 1e-9f ? d.x : 1e-9f), 1 / (fabsf(d.y) > 1e-9f ? d.y : 1e-9f), 1 / (fabsf(d.z) > 1e-9f ? d.z : 1e-9f)); }
/** nearest opaque hit; tint = product of the glass in front of it */
static int trace(v3 o, v3 d, float *tHit, v3 *tint) {
  int st[64], sp = 0, best = -1; float tm = *tHit; v3 inv = invd(d);
  float gt[16]; v3 gc[16]; int ng = 0;
  st[sp++] = 0;
  while (sp) {
    const Node *n = &nodes[st[--sp]]; if (slab(n, o, inv, tm) > tm) continue;
    if (n->count) { for (int i = 0; i < n->count; i++) { const Tri *t = &tris[n->left + i]; float h = hitTri(t, o, d, tm); if (h > 0) { const Mat *m = &mats[t->mat]; if (m->cut > 0.5f && inCut(add(o, mul(d, h)))) continue; if (m->glass > 0.5f) { if (ng < 16) { gt[ng] = h; gc[ng++] = m->trans; } } else { tm = h; best = n->left + i; } } } }
    else { float a = slab(&nodes[n->left], o, inv, tm), b = slab(&nodes[n->left + 1], o, inv, tm); int near = n->left, far = n->left + 1; if (b < a) { int t = near; near = far; far = t; float f = a; a = b; b = f; } if (b < 1e29f) st[sp++] = far; if (a < 1e29f) st[sp++] = near; }
  }
  v3 c = V(1, 1, 1); for (int i = 0; i < ng; i++) if (gt[i] < tm) c = had(c, gc[i]);
  *tint = c; *tHit = tm; return best;
}
/** transmittance of a shadow ray (0 = blocked) */
static v3 shadow(v3 o, v3 d, float tmax) {
  int st[64], sp = 0; v3 inv = invd(d), c = V(1, 1, 1); st[sp++] = 0;
  while (sp) {
    const Node *n = &nodes[st[--sp]]; if (slab(n, o, inv, tmax) > tmax) continue;
    if (n->count) { for (int i = 0; i < n->count; i++) { const Tri *t = &tris[n->left + i]; float h = hitTri(t, o, d, tmax); if (h > 0) { const Mat *m = &mats[t->mat]; if (m->cut > 0.5f && inCut(add(o, mul(d, h)))) continue; if (m->glass > 0.5f) c = had(c, m->trans); else return V(0, 0, 0); } } }
    else { st[sp++] = n->left; st[sp++] = n->left + 1; }
  }
  return c;
}

// ---------------------------------------------------------------- environment
static v3 envAt(v3 d) {
  float c = cosf(-rotY), s = sinf(-rotY); v3 q = V(c * d.x + s * d.z, d.y, -s * d.x + c * d.z);   // undo the photo's rotation
  float u = atan2f(q.z, q.x) / (2 * (float)M_PI) + 0.5f, v = 0.5f - asinf(fmaxf(-1, fminf(1, q.y))) / (float)M_PI;
  int x = (int)(u * envW), y = (int)(v * envH); if (x < 0) x = 0; if (x >= envW) x = envW - 1; if (y < 0) y = 0; if (y >= envH) y = envH - 1;
  float *p = env + 3 * (y * envW + x); return V(p[0], p[1], p[2]);
}
static void loadHDR(const char *f) {
  FILE *fp = fopen(f, "rb"); char line[256]; if (!fp) { perror(f); exit(1); }
  while (fgets(line, 256, fp) && line[0] != '\n') {}
  if (!fgets(line, 256, fp) || sscanf(line, "-Y %d +X %d", &envH, &envW) != 2) { fprintf(stderr, "bad hdr\n"); exit(1); }
  uint8_t *row = malloc(envW * 4); float *full = malloc(sizeof(float) * 3 * envW * envH);
  for (int y = 0; y < envH; y++) {
    uint8_t h[4]; if (fread(h, 1, 4, fp) != 4) exit(1);
    for (int ch = 0; ch < 4; ch++) { int x = 0; while (x < envW) { int n = fgetc(fp); if (n > 128) { int v = fgetc(fp); n -= 128; while (n--) row[4 * x++ + ch] = v; } else while (n--) row[4 * x++ + ch] = fgetc(fp); } }
    for (int x = 0; x < envW; x++) { float s = row[4 * x + 3] ? ldexpf(1.f, row[4 * x + 3] - 136) : 0; for (int c = 0; c < 3; c++) full[3 * (y * envW + x) + c] = row[4 * x + c] * s; }
  }
  fclose(fp); free(row);
  int k = envW / 256; if (k < 1) k = 1; int w = envW / k, hh = envH / k; env = calloc(3 * w * hh, sizeof(float));   // box-filter to 256 wide: less noise
  for (int y = 0; y < hh; y++) for (int x = 0; x < w; x++) for (int c = 0; c < 3; c++) { float s = 0; for (int j = 0; j < k; j++) for (int i = 0; i < k; i++) s += fminf(full[3 * ((y * k + j) * envW + x * k + i) + c], envClamp); env[3 * (y * w + x) + c] = s / (k * k); }
  free(full); envW = w; envH = hh;
}

// ---------------------------------------------------------------- sampling
typedef struct { uint64_t s; } Rng;
static inline float rnd(Rng *r) { r->s ^= r->s >> 12; r->s ^= r->s << 25; r->s ^= r->s >> 27; return (float)((r->s * 2685821657736338717ULL) >> 40) * (1.f / 16777216.f); }
static v3 cosDir(v3 n, Rng *r) {
  float a = 2 * (float)M_PI * rnd(r), u = rnd(r), s = sqrtf(u); v3 t = norm(fabsf(n.x) > 0.5f ? V(n.y, -n.x, 0) : V(0, n.z, -n.y)), b = cross(n, t);
  return norm(add(add(mul(t, s * cosf(a)), mul(b, s * sinf(a))), mul(n, sqrtf(fmaxf(0, 1 - u)))));
}
static v3 lampE(const Lamp *l, v3 p, v3 n) { // irradiance at a surface point, matching three.js' point/spot model
  v3 d = sub(l->pos, p); float r2 = dot(d, d), r = sqrtf(r2); if (r < 0.02f || (l->dist > 0 && r > l->dist)) return V(0, 0, 0);
  d = mul(d, 1 / r); float c = dot(n, d); if (c <= 0) return V(0, 0, 0);
  float f = powf(fmaxf(r, 0.14f), -l->decay);   /* no 1/r² spikes on the fixture itself */ if (l->dist > 0) { float q = r / l->dist, w = 1 - q * q * q * q; f *= w * w; }
  if (l->spot > 0.5f) { float k = -dot(d, l->dir), t = (k - l->cosOut) / fmaxf(1e-4f, l->cosIn - l->cosOut); if (t <= 0) return V(0, 0, 0); if (t < 1) f *= t * t * (3 - 2 * t); }
  if (l->soft > 0.5f) { float k = d.y, t = (k - 0.10f) / 0.85f, s = fabsf(k - 0.06f) / 0.40f; t = t < 0 ? 0 : t > 1 ? 1 : t; s = s > 1 ? 1 : s; f *= (0.03f + 1.0f * t * t * (3 - 2 * t) + 0.13f * (1 - s * s * (3 - 2 * s))) * r2 / (r2 + 0.05f); }   // dome lamp: same lobe as LOBE in lightshader.js (d points up at the lamp)
  if (f * c < 1e-5f) return V(0, 0, 0);
  v3 v = shadow(p, d, r - 0.06f); return mul(had(l->col, v), f * c);
}

// ---------------------------------------------------------------- probes
static int RAYS0 = 384, THREADS = 12; static float **out; static int *nBasis; static int **basisLamp; static uint8_t **valid;
static atomic_long next; static long total; static long *volStart;
static void probe(int vi, int pi, Rng *rng) {
  Vol *v = &vols[vi]; int nx = v->nx, ny = v->ny; int ix = pi % nx, iy = (pi / nx) % ny, iz = pi / (nx * ny), nb = nBasis[vi];
  v3 o = V(v->min.x + ix * v->cell, v->min.y + iy * v->cell, v->min.z + iz * v->cell);
  if (!masks[vi][pi]) return;
  float *dst = out[vi] + (size_t)pi * nb * 12; int back = 0; v3 L[96]; const int pb = v->pad > 0.5f ? nb - 2 * nPort : -1; const int RAYS = vi == 0 ? RAYS0 : RAYS0 * 4;   // rooms: the light comes through a few small windows
  for (int s = 0; s < RAYS; s++) {
    Rng own = { 0x9E3779B97F4A7C15ULL * (uint64_t)(s + 1) }; rng = &own; rnd(rng);   // same ray set for every probe: what noise is left varies smoothly instead of staining flat ceilings
    float y = 1 - 2 * (s + rnd(rng)) / RAYS, r = sqrtf(fmaxf(0, 1 - y * y)), a = 2.39996323f * s; v3 d0 = V(r * cosf(a), y, r * sinf(a)), d = d0, p = o, thr = V(1, 1, 1);
    for (int b = 0; b < nb; b++) L[b] = V(0, 0, 0);
    int via = -1;
    for (int bounce = 0; bounce < 6; bounce++) {
      float t = 200; v3 tint; int h = trace(p, d, &t, &tint); float tg = d.y < -1e-5f ? -p.y / d.y : 1e30f; int ground = 0;
      if (tg > 1e-4f && tg < t && tg < 30) { t = tg; ground = 1; h = -1; }
      if (pb >= 0 && via < 0) via = opening(p, d, t);
      if (h < 0 && !ground) { v3 w = had(thr, tint), e = had(w, mul(envAt(d), envI)), k = d.y > 0 ? w : had(w, groundAlb); L[0] = add(L[0], e); L[1] = add(L[1], k);
        if (via >= 0) { L[pb + 2 * via] = add(L[pb + 2 * via], e); L[pb + 2 * via + 1] = add(L[pb + 2 * via + 1], k); } break; }
      thr = had(thr, tint); v3 n, alb;
      if (ground) { n = V(0, 1, 0); alb = groundAlb; }
      else { const Tri *tr = &tris[h]; n = tr->n; alb = mats[tr->mat].albedo; if (dot(n, d) > 0) { n = mul(n, -1); if (!bounce && t < 0.35f) back++; } }
      p = add(add(p, mul(d, t)), mul(n, 1e-3f)); thr = had(thr, alb);
      float cs = dot(n, sunDir);
      if (cs > 0) { v3 e = mul(had(had(thr, sunCol), shadow(p, sunDir, 200)), cs / (float)M_PI); L[0] = add(L[0], e); if (pb >= 0) { int q = via >= 0 ? via : opening(p, sunDir, 200); if (q >= 0) L[pb + 2 * q] = add(L[pb + 2 * q], e); } }
      for (int b = 2; b < (pb >= 0 ? pb : nb); b++) L[b] = add(L[b], mul(had(thr, lampE(&lamps[basisLamp[vi][b - 2]], p, n)), 1 / (float)M_PI));
      if (bounce >= 2) { float q = fminf(0.95f, fmaxf(thr.x, fmaxf(thr.y, thr.z)) * 1.5f); if (rnd(rng) >= q) break; thr = mul(thr, 1 / q); }
      d = cosDir(n, rng);
    }
    const float K0 = (float)M_PI * 0.282095f * 0.282095f, K1 = 2 * (float)M_PI / 3 * 0.488603f * 0.488603f;
    for (int b = 0; b < nb; b++) { float *q = dst + b * 12; for (int c = 0; c < 3; c++) { float l = c == 0 ? L[b].x : c == 1 ? L[b].y : L[b].z; q[c * 4] += K0 * l; q[c * 4 + 1] += K1 * l * d0.x; q[c * 4 + 2] += K1 * l * d0.y; q[c * 4 + 3] += K1 * l * d0.z; } }
  }
  float w = 4 * (float)M_PI / RAYS; for (int i = 0; i < nb * 12; i++) dst[i] *= w;
  valid[vi][pi] = back < RAYS * 0.28f;   // buried in a wall/cabinet: filled from neighbours later
}
static void *worker(void *arg) {
  Rng r = { 0x9E3779B97F4A7C15ULL * ((uint64_t)(size_t)arg + 1) }; long i;
  while ((i = atomic_fetch_add(&next, 1)) < total) { int v = 0; while (v + 1 < nVol && i >= volStart[v + 1]) v++; probe(v, i - volStart[v], &r); }
  return 0;
}
static uint16_t half(float f) {
  union { float f; uint32_t u; } x = { f }; uint32_t s = (x.u >> 16) & 0x8000; int e = ((x.u >> 23) & 255) - 112; uint32_t m = x.u & 0x7fffff;
  if (e <= 0) { if (e < -10) return s; m |= 0x800000; return s | (m >> (14 - e)); } if (e >= 31) return s | 0x7bff; return s | (e << 10) | (m >> 13);
}
static void rd(void *p, size_t n, FILE *f) { if (fread(p, 1, n, f) != n) { fprintf(stderr, "short read\n"); exit(1); } }
int main(int argc, char **argv) {
  if (argc < 4) return 1; if (argc > 4) RAYS0 = atoi(argv[4]); if (argc > 5) THREADS = atoi(argv[5]);
  FILE *f = fopen(argv[1], "rb"); int hd[4]; float g[13]; rd(hd, 16, f); nTri = hd[0]; nMat = hd[1]; nLamp = hd[2]; nVol = hd[3]; rd(g, 52, f);
  sunDir = V(g[0], g[1], g[2]); sunCol = V(g[3], g[4], g[5]); groundAlb = V(g[6], g[7], g[8]); rotY = g[9]; envI = g[10]; nCut = (int)g[11]; nPort = (int)g[12];
  mats = malloc(nMat * sizeof(Mat)); rd(mats, nMat * sizeof(Mat), f); lamps = malloc((nLamp + 1) * sizeof(Lamp)); rd(lamps, nLamp * sizeof(Lamp), f); vols = malloc(nVol * sizeof(Vol)); rd(vols, nVol * sizeof(Vol), f);
  cuts = malloc((nCut + 1) * sizeof(Cut)); rd(cuts, nCut * sizeof(Cut), f); cutPort = malloc((nCut + 1) * sizeof(float)); rd(cutPort, nCut * sizeof(float), f);
  masks = malloc(nVol * sizeof(void *)); for (int i = 0; i < nVol; i++) { size_t n = (size_t)vols[i].nx * vols[i].ny * vols[i].nz; masks[i] = malloc(n); rd(masks[i], n, f); }
  float *pos = malloc(sizeof(float) * 9 * nTri); int *tm = malloc(sizeof(int) * nTri); rd(tm, 4L * nTri, f); rd(pos, 36L * nTri, f); fclose(f);
  prim = malloc(sizeof(Prim) * nTri); order = malloc(sizeof(int) * nTri); int n = 0;
  for (int i = 0; i < nTri; i++) { float *q = pos + 9 * i; v3 a = V(q[0], q[1], q[2]), b = V(q[3], q[4], q[5]), c = V(q[6], q[7], q[8]); if (dot(cross(sub(b, a), sub(c, a)), cross(sub(b, a), sub(c, a))) < 1e-18f) continue; Prim p; p.lo = p.hi = a; grow(&p.lo, &p.hi, b, b); grow(&p.lo, &p.hi, c, c); p.c = mul(add(p.lo, p.hi), 0.5f); prim[i] = p; order[n++] = i; }
  nodes = malloc(sizeof(Node) * (2 * n + 2)); nNodes = 1; build(0, 0, n);
  tris = malloc(sizeof(Tri) * n); for (int i = 0; i < n; i++) { float *q = pos + 9 * order[i]; Tri *t = &tris[i]; t->a = V(q[0], q[1], q[2]); t->e1 = sub(V(q[3], q[4], q[5]), t->a); t->e2 = sub(V(q[6], q[7], q[8]), t->a); t->n = norm(cross(t->e1, t->e2)); t->mat = tm[order[i]]; }
  free(pos); free(prim); loadHDR(argv[2]);
  out = malloc(nVol * sizeof(void *)); nBasis = malloc(nVol * 4); basisLamp = malloc(nVol * sizeof(void *)); valid = malloc(nVol * sizeof(void *)); volStart = malloc((nVol + 1) * sizeof(long)); total = 0;
  for (int v = 0; v < nVol; v++) { size_t np = (size_t)vols[v].nx * vols[v].ny * vols[v].nz; basisLamp[v] = malloc(4 * (nLamp + 1)); int k = 0; for (int l = 0; l < nLamp; l++) if ((int)lamps[l].vol == v && k < 60) basisLamp[v][k++] = l; nBasis[v] = k + 2 + (vols[v].pad > 0.5f ? 2 * nPort : 0); out[v] = calloc(np * nBasis[v] * 12, 4); valid[v] = calloc(np, 1); volStart[v] = total; total += np; } volStart[nVol] = total;
  fprintf(stderr, "bvh: %d tris, %d nodes; %ld probes x %d rays, %d threads\n", n, nNodes, total, RAYS0, THREADS);
  pthread_t th[64]; for (long i = 0; i < THREADS; i++) pthread_create(&th[i], 0, worker, (void *)i); for (int i = 0; i < THREADS; i++) pthread_join(th[i], 0);
  uint8_t **open0 = malloc(nVol * sizeof(void *)); for (int v = 0; v < nVol; v++) { size_t np = (size_t)vols[v].nx * vols[v].ny * vols[v].nz; open0[v] = malloc(np); memcpy(open0[v], valid[v], np); }
  FILE *o = fopen(argv[3], "wb");
  for (int v = 0; v < nVol; v++) {
    int nx = vols[v].nx, ny = vols[v].ny, nz = vols[v].nz, nb = nBasis[v], F = nb * 12; size_t np = (size_t)nx * ny * nz; long bad = 0; for (size_t i = 0; i < np; i++) bad += !valid[v][i];
    for (int pass = 0; pass < 12; pass++) { // dilate valid probes into walls
      uint8_t *nv = malloc(np); memcpy(nv, valid[v], np); long filled = 0;
      for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) { size_t i = x + (size_t)nx * (y + (size_t)ny * z); if (valid[v][i]) continue; float w = 0; float acc[96 * 12] = {0};
        for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; size_t j = X + (size_t)nx * (Y + (size_t)ny * Z); if (!valid[v][j]) continue; float q = 1.f / (dx * dx + dy * dy + dz * dz); w += q; for (int k = 0; k < F; k++) acc[k] += q * out[v][j * F + k]; }
        if (w > 0) { for (int k = 0; k < F; k++) out[v][i * F + k] = acc[k] / w; nv[i] = 1; filled++; } }
      memcpy(valid[v], nv, np); free(nv); if (!filled) break; }
    { // one light smoothing pass between open neighbours: removes sampling blotches the eye picks up on flat walls
      float *sm = malloc(np * F * sizeof(float));
      for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) { size_t i = x + (size_t)nx * (y + (size_t)ny * z); float w = 2; for (int k = 0; k < F; k++) sm[i * F + k] = 2 * out[v][i * F + k];
        const int D[6][3] = {{1,0,0},{-1,0,0},{0,1,0},{0,-1,0},{0,0,1},{0,0,-1}};
        for (int d = 0; d < 6; d++) { int X = x + D[d][0], Y = y + D[d][1], Z = z + D[d][2]; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; size_t j = X + (size_t)nx * (Y + (size_t)ny * Z); v3 a = V(vols[v].min.x + x * vols[v].cell, vols[v].min.y + y * vols[v].cell, vols[v].min.z + z * vols[v].cell); float t = vols[v].cell; v3 tint; if (open0[v][i] && open0[v][j] && trace(a, V(D[d][0], D[d][1], D[d][2]), &t, &tint) >= 0) continue; w += 1; for (int k = 0; k < F; k++) sm[i * F + k] += out[v][j * F + k]; }
        for (int k = 0; k < F; k++) sm[i * F + k] /= w; }
      free(out[v]); out[v] = sm; }
    uint16_t *hb = malloc(np * 24); for (int b = 0; b < nb; b++) { for (size_t i = 0; i < np; i++) for (int k = 0; k < 12; k++) hb[i * 12 + k] = half(out[v][i * F + b * 12 + k]); fwrite(hb, 24, np, o); } free(hb);
    fprintf(stderr, "volume %d: %dx%dx%d, %d bases, %.0f%% filled from neighbours\n", v, nx, ny, nz, nb, 100.0 * bad / np);
  }
  fclose(o); return 0;
}
