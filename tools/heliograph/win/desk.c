#include "native.h"
#include <errno.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

// lights.txt has one light a line: the camera or "everywhere", the light, its power, then red, green and blue if it's tinted.
#define EVERYWHERE "everywhere"
typedef struct {
    char view[48], layer[16];
    double power, tint[3];          // doubles, so that saving never rewrites a number nobody touched
} Entry;

static const Scene *scene;
static wchar_t file[MAX_PATH];
static Entry *now, *kept;
static UINT count, kept_count;
static size_t capacity;
static int solo = -1;
static bool readable;
static const double white[3] = {1, 1, 1};

static Entry *find(Entry *list, UINT size, const char *view, const char *layer) {
    for (UINT i = 0; i < size; ++i)
        if (!strcmp(list[i].view, view) && !strcmp(list[i].layer, layer)) return &list[i];
    return NULL;
}

/** A line that makes no sense makes the whole file unreadable, because a save would drop it. */
static bool read_line(const char *line) {
    Entry entry = {.tint = {1, 1, 1}};
    int end = 0, tinted = 0;
    int found = sscanf_s(line, "%47s %15s %lf %n%lf %lf %lf %n", entry.view, (unsigned)sizeof(entry.view), entry.layer,
                         (unsigned)sizeof(entry.layer), &entry.power, &end, &entry.tint[0], &entry.tint[1], &entry.tint[2], &tinted);
    if (found == EOF || *entry.view == '#') return true;
    if ((found != 3 && found != 6) || line[found == 6 ? tinted : end] || !isfinite(entry.power) || entry.power < 0) return false;
    for (int i = 0; i < 3; ++i) if (!isfinite(entry.tint[i]) || entry.tint[i] < 0) return false;
    Entry *old = find(now, count, entry.view, entry.layer);
    *(old ? old : &now[count++]) = entry;
    return true;
}

static void keep(void) {
    memcpy(kept, now, count * sizeof(*now));
    kept_count = count;
}

HRESULT desk_open(const Scene *world, const wchar_t *path) {
    scene = world;
    if (wcscpy_s(file, ARRAYSIZE(file), path)) return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
    FILE *in = NULL;
    errno_t missing = _wfopen_s(&in, file, L"r");
    char line[256];
    size_t room = ((size_t)scene->header->cameras + 1) * LAYER_MAX;     // every slider can add one
    while (in && fgets(line, sizeof(line), in)) ++room;
    capacity = room;
    now = calloc(room, sizeof(*now));
    kept = calloc(room, sizeof(*kept));
    HRESULT hr = !now || !kept ? E_OUTOFMEMORY : missing && missing != ENOENT ? HRESULT_FROM_WIN32(ERROR_OPEN_FAILED) : S_OK;
    if (in) {
        rewind(in);
        while (SUCCEEDED(hr) && fgets(line, sizeof(line), in)) if (!read_line(line)) hr = HRESULT_FROM_WIN32(ERROR_INVALID_DATA);
        fclose(in);
    }
    if (hr == E_OUTOFMEMORY) {
        desk_close();
        return hr;
    }
    if (FAILED(hr)) count = 0;
    readable = SUCCEEDED(hr);
    keep();
    return hr;
}

bool desk_reserve(UINT cameras) {
    size_t room = max(count, kept_count) + ((size_t)cameras + 1) * LAYER_MAX;
    if (room <= capacity) return true;
    Entry *a = realloc(now, room * sizeof(*a));
    if (!a) return false;
    now = a;
    Entry *b = realloc(kept, room * sizeof(*b));
    if (!b) return false;
    kept = b;
    capacity = room;
    return true;
}

static const char *view_of(UINT camera) {
    return camera < scene->header->cameras ? scene->cameras[camera].name : EVERYWHERE;
}

Level desk_level(UINT camera, UINT layer) {
    const Entry *e = now && layer < scene->header->layers ? find(now, count, view_of(camera), scene->header->layer[layer]) : NULL;
    return e ? (Level){(float)e->power, {(float)e->tint[0], (float)e->tint[1], (float)e->tint[2]}} : (Level){1, {1, 1, 1}};
}

void desk_set(UINT camera, UINT layer, Level level) {
    if (!now || layer >= scene->header->layers) return;
    Entry entry = {.power = round(level.power * 1000) / 1000};
    strcpy_s(entry.view, sizeof(entry.view), view_of(camera));
    strcpy_s(entry.layer, sizeof(entry.layer), scene->header->layer[layer]);
    bool plain = true;
    for (int i = 0; i < 3; ++i) {
        entry.tint[i] = round(level.tint[i] * 1000) / 1000;
        plain &= entry.tint[i] > 0.995;
    }
    if (plain) memcpy(entry.tint, white, sizeof(white));
    Entry *old = find(now, count, entry.view, entry.layer);
    if (entry.power != 1 || !plain) *(old ? old : &now[count++]) = entry;
    else if (old) {
        memmove(old, old + 1, (size_t)(now + count - old - 1) * sizeof(*old));
        --count;
    }
}

void desk_gains(UINT camera, float gain[LAYER_MAX][4]) {
    for (UINT i = 0; i < LAYER_MAX; ++i) {
        Level all = desk_level(UINT_MAX, i), own = desk_level(camera, i);
        bool lit = solo < 0 || solo == (int)i;
        // Without a camera of its own, flight would count the same level twice.
        if (camera >= scene->header->cameras) own = (Level){1, {1, 1, 1}};
        for (int k = 0; k < 3; ++k) gain[i][k] = lit ? all.power * all.tint[k] * own.power * own.tint[k] : 0;
        gain[i][3] = 0;
    }
}

int desk_solo(void) {
    return solo;
}

void desk_alone(int layer) {
    solo = layer;
}

bool desk_unsaved(void) {
    if (count != kept_count) return true;
    for (UINT i = 0; i < count; ++i) {
        const Entry *old = find(kept, kept_count, now[i].view, now[i].layer);
        if (!old || old->power != now[i].power || memcmp(old->tint, now[i].tint, sizeof(old->tint))) return true;
    }
    return false;
}

HRESULT desk_save(void) {
    // Saving over a file that couldn't be read would throw away whatever it still holds.
    if (!readable) return HRESULT_FROM_WIN32(ERROR_INVALID_DATA);
    wchar_t draft[MAX_PATH + 4];
    swprintf_s(draft, ARRAYSIZE(draft), L"%ls.tmp", file);
    FILE *out;
    if (_wfopen_s(&out, draft, L"w")) return HRESULT_FROM_WIN32(ERROR_OPEN_FAILED);
    fputs("# camera  light  power  red green blue\n", out);
    for (UINT i = 0; i < count; ++i) {
        const Entry *e = &now[i];
        fprintf(out, "%s %s %.10g", e->view, e->layer, e->power);
        if (memcmp(e->tint, white, sizeof(white))) fprintf(out, " %.10g %.10g %.10g", e->tint[0], e->tint[1], e->tint[2]);
        fputc('\n', out);
    }
    bool written = !ferror(out);
    HRESULT hr = !fclose(out) && written ? S_OK : HRESULT_FROM_WIN32(ERROR_WRITE_FAULT);
    if (SUCCEEDED(hr) && !MoveFileExW(draft, file, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
        hr = HRESULT_FROM_WIN32(GetLastError());
    if (FAILED(hr)) DeleteFileW(draft);
    else keep();
    return hr;
}

void desk_undo(void) {
    if (!now) return;
    memcpy(now, kept, kept_count * sizeof(*now));
    count = kept_count;
}

void desk_close(void) {
    free(now);
    free(kept);
    now = kept = NULL;
    count = kept_count = 0;
    solo = -1;
    readable = false;
}
