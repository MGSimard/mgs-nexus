#include "native.h"
#include <math.h>
#include <stdlib.h>

// Splits the picture's colours into 256 groups, always the one with the most spread (median cut).
typedef struct { float c[3]; UINT count; } Bin;
typedef struct { Bin *bins; UINT count; int axis; float score; } Group;

static float half(uint16_t h) {
    int e = h >> 10 & 31;
    float m = (float)(h & 1023);
    return e ? ldexpf(m + 1024, e - 25) : ldexpf(m, -24);
}

static int by_red(const void *a, const void *b) { float d = ((const Bin *)a)->c[0] - ((const Bin *)b)->c[0]; return (d > 0) - (d < 0); }
static int by_green(const void *a, const void *b) { float d = ((const Bin *)a)->c[1] - ((const Bin *)b)->c[1]; return (d > 0) - (d < 0); }
static int by_blue(const void *a, const void *b) { float d = ((const Bin *)a)->c[2] - ((const Bin *)b)->c[2]; return (d > 0) - (d < 0); }

static Group group(Bin *bins, UINT count) {
    Group g = {.bins = bins, .count = count};
    float lo[3] = {1, 1, 1}, hi[3] = {0}, all = 0;
    for (UINT i = 0; i < count; ++i) {
        all += bins[i].count;
        for (int k = 0; k < 3; ++k) {
            lo[k] = min(lo[k], bins[i].c[k]);
            hi[k] = max(hi[k], bins[i].c[k]);
        }
    }
    for (int k = 1; k < 3; ++k) if (hi[k] - lo[k] > hi[g.axis] - lo[g.axis]) g.axis = k;
    g.score = count < 2 ? 0 : (hi[g.axis] - lo[g.axis]) * sqrtf(all);
    return g;
}

void pick_palette(const uint16_t *pixels, UINT count, float palette[256][4]) {
    enum { BINS = 1 << 16 };
    Bin *bins = calloc(BINS, sizeof(*bins));
    if (!bins) return;
    for (UINT i = 0; i < count; ++i) {
        float c[3], top = 1;
        for (int k = 0; k < 3; ++k) {
            c[k] = half(pixels[i * 4 + k]);
            top = max(top, c[k]);
        }
        for (int k = 0; k < 3; ++k) c[k] = powf(c[k] / top, 1 / 2.2f);
        Bin *b = &bins[(UINT)(c[0] * 31) << 11 | (UINT)(c[1] * 63) << 5 | (UINT)(c[2] * 31)];
        for (int k = 0; k < 3; ++k) b->c[k] += c[k];
        ++b->count;
    }
    UINT used = 0;
    for (UINT i = 0; i < BINS; ++i) {
        if (!bins[i].count) continue;
        Bin b = bins[i];
        for (int k = 0; k < 3; ++k) b.c[k] /= b.count;
        bins[used++] = b;
    }
    Group groups[256] = {group(bins, used)};
    UINT made = 1;
    while (made < 256) {
        UINT best = 0;
        for (UINT i = 1; i < made; ++i) if (groups[i].score > groups[best].score) best = i;
        Group g = groups[best];
        if (!(g.score > 0)) break;
        qsort(g.bins, g.count, sizeof(Bin), g.axis == 0 ? by_red : g.axis == 1 ? by_green : by_blue);
        UINT64 all = 0, sum = 0;
        for (UINT i = 0; i < g.count; ++i) all += g.bins[i].count;
        UINT m = 0;
        while (m < g.count - 1 && sum * 2 < all) sum += g.bins[m++].count;
        groups[best] = group(g.bins, m);
        groups[made++] = group(g.bins + m, g.count - m);
    }
    for (UINT i = 0; i < 256; ++i) {
        const Group *g = &groups[i < made ? i : 0];
        double c[3] = {0}, n = 0;
        for (UINT j = 0; j < g->count; ++j) {
            n += g->bins[j].count;
            for (int k = 0; k < 3; ++k) c[k] += (double)g->bins[j].c[k] * g->bins[j].count;
        }
        for (int k = 0; k < 3; ++k) palette[i][k] = (float)(n ? c[k] / n : 0);
    }
    free(bins);
}
