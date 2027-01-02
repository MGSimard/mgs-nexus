#include "native.h"

// src/pack.blood writes these records. A file with a number that leads outside itself is refused here, so nothing later has to check.
_Static_assert(sizeof(LabHeader) == 208 && sizeof(LabCamera) == 160 && sizeof(LabStudy) == 24 && sizeof(LabSlot) == 52 &&
               sizeof(LabLink) == 12 && sizeof(MeshRange) == 16 && sizeof(Thing) == 144, "Lab layout");
_Static_assert(SWITCH_COUNT < 32 && SW_AO - SW_CLOUDS == SKY_BITS - 1, "Lab switches");

static UINT ways(const LabSlot *slot) {
    UINT count = 1;
    for (UINT mask = slot->mask; mask; mask &= mask - 1) count *= 2;
    return count;
}

static bool sound(const Scene *scene) {
    const LabHeader *h = scene->header;
    if (h->switches >> SWITCH_COUNT) return false;
    for (UINT i = 0; i < h->layers; ++i) if (h->layer[i][15]) return false;
    for (UINT i = 0; i < h->cameras; ++i) {
        const LabCamera *c = &scene->cameras[i];
        if (c->name[47] || c->title[39] || c->chapter[31] || !(c->pose.lens > 0) ||
            c->left >= h->cameras || c->right >= h->cameras || c->back >= h->cameras) return false;
    }
    for (UINT i = 0; i < h->studies; ++i) if (scene->studies[i].name[23]) return false;
    for (UINT i = 0; i < h->slots; ++i) {
        const LabSlot *s = &scene->slots[i];
        if (s->name[39] || s->mask >> SWITCH_COUNT ||
            s->first + (UINT64)ways(s) * (s->studied ? h->studies : 1) > h->choices) return false;
    }
    for (UINT i = 0; i < h->choices; ++i)
        if (scene->choices[i] >= h->objects && scene->choices[i] != NO_OBJECT) return false;
    for (UINT i = 0; i < h->links; ++i) {
        const LabLink *l = &scene->links[i];
        if (l->camera >= h->cameras || l->slot >= h->slots || l->to >= h->cameras) return false;
    }
    UINT corners = h->bytes[CORNERS] / 16, indices = h->bytes[INDICES] / 4;
    const Thing *things = (const Thing *)(scene->data + scene->offsets[THINGS]);
    for (UINT i = 0; i < h->objects; ++i) {
        const MeshRange *r = &scene->ranges[i];
        if (!r->count || r->first % 3 || r->count % 3 || r->block % 3 || r->block_count % 3 ||
            (UINT64)r->first + r->count > indices || (UINT64)r->block + r->block_count > indices) return false;
        if (things[i].first != r->first / 3 || things[i].material >= h->bytes[MATERIALS] / 240 || things[i].lamp > h->lights) return false;
    }
    const UINT *index = (const UINT *)(scene->data + scene->offsets[INDICES]);
    for (UINT i = 0; i < indices; ++i) if (index[i] >= corners) return false;
    return true;
}

static HRESULT bind_scene(Scene *scene, UINT64 size) {
    const LabHeader *h = scene->header;
    if (size < sizeof(*h) || h->magic != 0x424c4748 || h->version != 3 || !h->objects || !h->slots || !h->cameras ||
        !h->studies || !h->image_width || !h->layers || h->layers > LAYER_MAX) return E_INVALIDARG;
    UINT64 at = sizeof(*h);
    const BYTE *file = (const BYTE *)h;
    // The sizes come first, because a count that's too high would put the next pointer outside the file.
#define SECTION(field, count) do { \
        scene->field = (const void *)(file + at); \
        at += (UINT64)(count) * sizeof(*scene->field); \
        if (at > size) return E_INVALIDARG; \
    } while (0)
    SECTION(sky, SKY_COUNT);
    SECTION(cameras, h->cameras);
    SECTION(studies, h->studies);
    SECTION(slots, h->slots);
    SECTION(choices, h->choices);
    SECTION(links, h->links);
    SECTION(ranges, h->objects);
#undef SECTION
    if (size - at > UINT_MAX) return E_INVALIDARG;
    scene->data = file + at;
    scene->size = (UINT)(size - at);
    UINT64 offset = 0;
    for (UINT i = 0; i < BLOCK_COUNT; ++i) {
        scene->offsets[i] = (UINT)offset;
        offset += ((UINT64)h->bytes[i] + 15) & ~15ull;
        if (offset > scene->size) return E_INVALIDARG;
    }
    if (offset != scene->size || h->bytes[THINGS] != (UINT64)h->objects * sizeof(Thing) ||
        h->bytes[LAMPS] < (UINT64)h->lights * 48 || h->bytes[CORNERS] % 16 || h->bytes[MATERIALS] % 240 ||
        h->bytes[INDICES] % 12 || h->bytes[EMITTERS] % 8) return E_INVALIDARG;
    return sound(scene) ? S_OK : E_INVALIDARG;
}

HRESULT map_file(const wchar_t *path, const void **bytes, UINT64 *size) {
    HANDLE file = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE, NULL,
                              OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) return HRESULT_FROM_WIN32(GetLastError());
    LARGE_INTEGER length;
    HRESULT hr = GetFileSizeEx(file, &length) ? S_OK : HRESULT_FROM_WIN32(GetLastError());
    if (SUCCEEDED(hr)) {
        HANDLE map = CreateFileMappingW(file, NULL, PAGE_READONLY, 0, 0, NULL);
        *bytes = map ? MapViewOfFile(map, FILE_MAP_READ, 0, 0, 0) : NULL;
        if (!*bytes) hr = HRESULT_FROM_WIN32(GetLastError());
        if (map) CloseHandle(map);
        *size = (UINT64)length.QuadPart;
    }
    CloseHandle(file);
    return hr;
}

HRESULT lab_open(Scene *scene, const wchar_t *path) {
    const void *file;
    UINT64 size;
    HRESULT hr = map_file(path, &file, &size);
    if (FAILED(hr)) return hr;
    scene->header = file;
    return bind_scene(scene, size);
}

void lab_close(Scene *scene) {
    if (scene->header) UnmapViewOfFile(scene->header);
}

UINT lab_object(const Scene *scene, UINT slot, UINT switches, UINT study) {
    const LabSlot *s = &scene->slots[slot];
    UINT at = 0, bit = 1;
    for (UINT mask = s->mask; mask; mask &= mask - 1, bit <<= 1) if (switches & mask & (0 - mask)) at |= bit;
    // `bit` ends at 1 << the number of switches in the mask, which is how far apart the studies are.
    return scene->choices[s->first + at + (s->studied ? study * bit : 0)];
}

const float *lab_sky(const Scene *scene, UINT switches) {
    return scene->sky[switches >> SW_CLOUDS & (SKY_COUNT - 1)];
}
