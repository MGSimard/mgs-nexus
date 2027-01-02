#include "native.h"

// src/pack.blood writes these records. A file with a number that leads outside itself is refused here, so nothing later has to check.
_Static_assert(sizeof(LabHeader) == 224 && sizeof(LabCamera) == 160 && sizeof(LabName) == 104 && sizeof(LabPaint) == 96 && sizeof(LabMark) == 192 && sizeof(LabLink) == 12 &&
               sizeof(LabFile) == 64 && sizeof(MeshRange) == 16 && sizeof(Thing) == 144, "Lab layout");
_Static_assert(SWITCH_COUNT < 32 && SW_AO - SW_CLOUDS == SKY_BITS - 1, "Lab switches");

static bool sound(const Scene *scene) {
    const LabHeader *h = scene->header;
    if (h->switches >> SWITCH_COUNT) return false;
    for (UINT i = 0; i < h->layers; ++i) if (h->layer[i][15]) return false;
    for (UINT i = 0; i < h->cameras; ++i) {
        const LabCamera *c = &scene->cameras[i];
        if (c->name[47] || c->title[39] || c->chapter[31] || !(c->pose.lens > 0) ||
            c->left >= h->cameras || c->right >= h->cameras || c->back >= h->cameras) return false;
    }
    for (UINT i = 0; i < h->objects; ++i) if (scene->names[i].text[63]) return false;
    for (UINT i = 0; i < h->paints; ++i) if (scene->paints[i].text[63]) return false;
    for (UINT i = 0; i < h->marks; ++i) if (scene->marks[i].text[63] || scene->marks[i].file >= h->files) return false;
    // Every object starts with where its marks are, and each of those with where the mark itself is.
    const BYTE *marks = scene->data + scene->offsets[MARKS];
    const UINT *list = (const UINT *)marks;
    UINT room = h->bytes[MARKS];
    for (UINT i = 0; i < h->objects; ++i) {
        UINT64 first = list[i * 2], count = list[i * 2 + 1];
        if (first % 4 || first + count * 64 > room || count > h->marks) return false;
        for (UINT k = 0; k < count; ++k) {
            const UINT *pair = (const UINT *)(marks + first + k * 64);
            if (pair[12] % 4 || (UINT64)pair[12] + 160 > room || !pair[14] || pair[14] > h->marks) return false;
            const UINT *m = (const UINT *)(marks + pair[12]);
            if (m[19] >= h->layers || m[33] > 32 || m[32] % 4 || (UINT64)m[32] + m[33]*8 > room) return false;
            if (m[4] & (64 | 128)) {
                UINT64 width = m[35] & 65535, height = m[35] >> 16;
                if (!width || !height || m[34] % 4 || m[34] + width*height*8 > room) return false;
            }
            if (m[4] & 16) {
                UINT64 x = m[37] & 1023, y = (m[37] >> 10) & 1023, z = m[37] >> 20;
                if (x < 2 || y < 2 || z < 2 || m[36] % 4 || m[36] + x*y*z*4 > room) return false;
            }
        }
    }
    for (UINT i = 0; i < h->links; ++i) {
        const LabLink *l = &scene->links[i];
        if (l->camera >= h->cameras || l->object >= h->objects || l->to >= h->cameras) return false;
    }
    UINT64 text = (UINT64)h->files * sizeof(LabFile);
    if (text > h->text) return false;
    for (UINT i = 0; i < h->files; ++i) {
        text += scene->files[i].size;
        if (scene->files[i].name[55] || text > h->text) return false;
    }
    UINT corners = h->bytes[CORNERS] / 16, indices = h->bytes[INDICES] / 4;
    const Thing *things = (const Thing *)(scene->data + scene->offsets[THINGS]);
    for (UINT i = 0; i < h->objects; ++i) {
        const MeshRange *r = &scene->ranges[i];
        if (!r->count || r->first % 3 || r->count % 3 || r->block % 3 || r->block_count % 3 ||
            (UINT64)r->first + r->count > indices || (UINT64)r->block + r->block_count > indices) return false;
        if (things[i].first != r->first / 3 || things[i].material >= h->bytes[MATERIALS] / (4 * MATERIAL_FLOATS) || things[i].lamp > h->lights) return false;
    }
    const UINT *index = (const UINT *)(scene->data + scene->offsets[INDICES]);
    for (UINT i = 0; i < indices; ++i) if (index[i] >= corners) return false;
    return true;
}

static HRESULT bind_scene(Scene *scene, UINT64 size) {
    const LabHeader *h = scene->header;
    if (size < sizeof(*h) || h->magic != 0x424c4748 || h->version != 9 || !h->objects || !h->cameras || !h->image_width ||
        h->text % 16 || !h->layers || h->layers > LAYER_MAX) return E_INVALIDARG;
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
    SECTION(names, h->objects);
    SECTION(paints, h->paints);
    SECTION(marks, h->marks);
    SECTION(links, h->links);
    SECTION(ranges, h->objects);
    SECTION(files, h->text / sizeof(LabFile));
#undef SECTION
    at += h->text % sizeof(LabFile);
    if (at > size) return E_INVALIDARG;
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
        h->bytes[LAMPS] < (UINT64)h->lights * 48 || h->bytes[CORNERS] % 16 || h->bytes[MATERIALS] % (4 * MATERIAL_FLOATS) ||
        h->bytes[INDICES] % 12 || h->bytes[MARKS] < (UINT64)h->objects * 8 || h->bytes[EMITTERS] % 8) return E_INVALIDARG;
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

const float *lab_sky(const Scene *scene, UINT switches) {
    return scene->sky[switches >> SW_CLOUDS & (SKY_COUNT - 1)];
}
