#include "native.h"
#include <windowsx.h>
#include <commdlg.h>
#include <ole2.h>
#include <oleacc.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

// 0xRRGGBB.
enum {
    PANEL = 0x191b1e, BACK = 0x121315, LINE = 0x2b2e33, INK = 0xe4e2dc, SOFT = 0xa3a5a8, PICK = 0xffb366, ON = 0x2f343b,
    OVER = 0x23262a, EDGE = 0x4b525b, BAD = 0xff9a86
};
enum { BODY, HEAD, TITLE, ICON, FONT_COUNT };
// Sizes are at 96 DPI. ROOM is the most a name in front of a slider gets, and VALUE is where the percentages of the desk end.
enum { WIDE = 264, PAD = 14, ROW = 24, ROOM = 76, VALUE = 226 };

enum { SAYS, RULE, WELL, CELL, BUTTON, LINK, FOLD, SWITCH, SLIDER, SOLO, SWATCH, PLACE, TUNE, KIND_COUNT };
// What an item does. The low byte counts within a group, and cameras have the rest to themselves.
enum {
    MODE_ID = 0x100, SWITCH_ID = 0x200, CHECK_ID = 0x300, SOLO_ID = 0x400, LEVEL_ID = 0x500, TINT_ID = 0x600,
    FOLD_ID = 0x700, RESET_ID = 0x800, LENS_ID = 0x900, EDIT_ID = 0xb00, TUNE_ID = 0xc00,
    VERSION_ID = 0xd00, CAMERA_ID = 0x10000,
    RENDER_ID = 0xa00, PIN_ID, PLAY_ID, ALL_ID, ALONE_ID, KEEP_ID, UNDO_ID, FOCUS_ID, BENCH_ID, STOP_ID, LOOP_ID
};
enum { APERTURE, DISTANCE, BLOOM, GLARE, TURN };
enum { AIR, SOUNDS, CAMERAS, CLOSE, CHECKS, FOLD_COUNT };
enum { AIR_BITS = SKY_COUNT - 1 };

static const wchar_t *const modes[MODE_COUNT] = {L"Wireframe", L"Grey box", L"Fullbright", L"Textured", L"1997", L"Cinematic"};
static const wchar_t *const switches[SWITCH_COUNT] = {
    [SW_CLOUDS] = L"Clouds", [SW_FOG] = L"Sea fog", [SW_MIST] = L"Mist bank", [SW_HDRI] = L"HDRI sky", [SW_AO] = L"Ambient occlusion",
    [SW_ACES] = L"ACES film", [SW_BLOOM] = L"Bloom", [SW_GLARE] = L"Glare", [SW_FOCUS] = L"Depth of field", [SW_FAR] = L"Far focus"
};
static const float stops[] = {
    0.7f, 0.8f, 0.9f, 1, 1.1f, 1.2f, 1.4f, 1.6f, 1.8f, 2, 2.2f, 2.5f, 2.8f, 3.2f, 3.5f, 4, 4.5f, 5, 5.6f, 6.3f, 7.1f, 8, 9,
    10, 11, 13, 14, 16, 18, 20, 22
};

// The whole panel is a list of these, built again after every change. Comparing two lists says what to redraw.
typedef struct {
    int kind, id;           // an `id` of 0 can't be used
    RECT box;               // in pixels from the top of the content
    int from, to;           // the ends of a slider's track
    int font;
    UINT colour;
    bool on, off;
    float place;            // how far along its track a slider is, or a sound that plays, from 0 to 1
    wchar_t label[96], value[24];
} Item;

static HWND panel;
static const Scene *scene;
static Settings *settings;
static PanelState state;
static wchar_t status[96];
static char chosen[64];
static Item *items, *spare;
static int count, limit, tall, scroll, y, room;
static UINT dpi = 96;
static HFONT fonts[FONT_COUNT];
static HDC memory;
static HBITMAP bitmap;
static UINT32 *pixels;
static SIZE surface;
static RECT clip;
static bool folds[FOLD_COUNT], alone, modal, tracking, aged, loop;
static HRESULT refused;     // why the lights weren't saved
static POINT mouse = {-1, -1};
static int hover, press, focus, grab, thumb = -1;

static int u(int n) {
    return MulDiv(n, dpi, 96);
}

int panel_width(UINT scale) {
    return MulDiv(WIDE, scale, 96);
}

static void tell(UINT what, LPARAM camera) {
    PostMessageW(GetParent(panel), WM_PANEL, what, camera);
}

static int text_width(int font, const wchar_t *text) {
    SIZE size;
    SelectObject(memory, fonts[font]);
    GetTextExtentPoint32W(memory, text, (int)wcslen(text), &size);
    return MulDiv(size.cx, 96, dpi) + 1;
}

static const wchar_t *wide(const char *text) {
    static wchar_t out[64];
    if (!MultiByteToWideChar(CP_UTF8, 0, text, -1, out, ARRAYSIZE(out))) *out = 0;
    return out;
}

static const wchar_t *layer_name(int layer) {
    wchar_t *name = (wchar_t *)wide(scene->header->layer[layer]);
    *name = towupper(*name);
    return name;
}

// ---------- what the sliders and switches change ----------
/** Where the light desk's sliders write: to this view alone, or everywhere. */
static UINT scope(void) {
    return alone && !state.flying ? state.camera : UINT_MAX;
}

static bool lit(int bit) {
    return settings->switches >> bit & 1;
}

static float value_of(int id) {
    if (id < LENS_ID) return desk_level(scope(), id - LEVEL_ID).power;
    switch (id - LENS_ID) {
    case APERTURE: return settings->stop;
    case DISTANCE: return settings->metres > 0 ? settings->metres : scene->cameras[state.camera].focus;
    case BLOOM: return settings->halo;
    case GLARE: return settings->rays;
    default: return settings->rotation;
    }
}

static float unit(float t) {
    return t < 0 ? 0 : t > 1 ? 1 : t;
}

static float place_of(int id, float v) {
    if (id < LENS_ID) return unit(sqrtf(v) / 2);
    switch (id - LENS_ID) {
    case APERTURE: return unit((6 * log2f(v) + 3) / 30);
    case DISTANCE: return unit(log10f(fmaxf(v, 0.1f) * 10) / 3);
    case TURN: return unit((v + 180) / 360);
    default: return unit(sqrtf(v * 2));
    }
}

/** Moves a slider. Returns false when its value stays the same. */
static bool slide(int id, float t) {
    float v, old = value_of(id);
    t = unit(t);
    if (id < LENS_ID) {
        // Squared, so the dark end, where the eye notices most, gets the most room.
        v = 4 * t * t;
        v = fabsf(v - 1) < 0.03f ? 1 : roundf(v * 1000) / 1000;
    } else switch (id - LENS_ID) {
    case APERTURE: v = stops[(int)(t * 30 + 0.5f)]; break;
    case DISTANCE: v = 0.1f * powf(1000, t); v = v < 10 ? roundf(v * 100) / 100 : roundf(v * 10) / 10; break;
    case TURN: v = roundf(t * 360 - 180); break;
    default: v = roundf(t * t * 500) / 1000;
    }
    if (fabsf(v - old) < 0.0005f) return false;
    if (id < LENS_ID) {
        Level level = desk_level(scope(), id - LEVEL_ID);
        level.power = v;
        desk_set(scope(), id - LEVEL_ID, level);
        refused = S_OK;
    } else switch (id - LENS_ID) {
    case APERTURE: settings->stop = v; break;
    case DISTANCE: settings->metres = v; break;
    case BLOOM: settings->halo = v; break;
    case GLARE: settings->rays = v; break;
    default: settings->rotation = v;
    }
    return true;
}

static UINT hex_of(const float tint[3]) {
    UINT out = 0;
    for (int i = 0; i < 3; ++i) out = out << 8 | (UINT)(powf(unit(tint[i]), 1 / 2.2f) * 255 + 0.5f);
    return out;
}

// ---------- layout ----------
static Item *put(int kind, int id, int x, int width, int height, const wchar_t *label) {
    Item *it = &items[count++];
    it->kind = kind;
    it->id = id;
    it->box = (RECT){u(x), u(y), u(x + width), u(y + height)};
    it->font = BODY;
    it->colour = INK;
    if (label) wcsncpy_s(it->label, ARRAYSIZE(it->label), label, _TRUNCATE);
    return it;
}

static Item *say(int font, UINT colour, int x, int height, const wchar_t *text) {
    Item *it = put(SAYS, 0, x, WIDE - PAD - x, height, text);
    it->font = font;
    it->colour = colour;
    return it;
}

static void toggle(int id, const wchar_t *label, bool on, bool off) {
    Item *it = put(SWITCH, id, PAD - 6, WIDE - 2 * PAD + 12, ROW, label);
    it->on = on && !off;
    it->off = off;
    y += ROW;
}

static void flick(int bit) {
    bool off = (bit == SW_FAR && !lit(SW_FOCUS)) || (bit == SW_CLOUDS && lit(SW_HDRI));
    toggle(SWITCH_ID + bit, switches[bit], lit(bit), off);
}

static Item *slider(int id, const wchar_t *label, int end) {
    float v = value_of(id);
    Item *it = put(SLIDER, id, PAD + room + 2, end - PAD - room - 2, ROW, label);
    it->from = u(PAD + room + 16);
    it->to = u(VALUE - 46);
    it->place = place_of(id, v);
    wchar_t *out = it->value;
    size_t size = ARRAYSIZE(it->value);
    if (id < LENS_ID) swprintf_s(out, size, L"%.*f%%", v > 0 && v < 0.0995f ? 1 : 0, v * 100);
    else switch (id - LENS_ID) {
    case APERTURE: swprintf_s(out, size, L"f/%g", roundf(v * 10) / 10); break;
    case DISTANCE: swprintf_s(out, size, L"%.*f m", v < 10 ? 2 : v < 100 ? 1 : 0, v); break;
    case TURN: swprintf_s(out, size, L"%ls%.0f\u00b0", v < 0 ? L"\u2212" : L"", fabsf(v)); break;
    default: swprintf_s(out, size, L"%.3f", v);
    }
    return it;
}

static void lens(int which, const wchar_t *label) {
    say(BODY, SOFT, PAD, ROW, label);
    slider(LENS_ID + which, label, WIDE - PAD)->colour = SOFT;
    y += ROW;
}

static bool fold(int which, const wchar_t *label, UINT reset) {
    put(RULE, 0, 1, WIDE - 1, 1, NULL);
    Item *it = put(FOLD, FOLD_ID + which, PAD - 6, WIDE - 2 * PAD + 12, 34, label);
    it->font = HEAD;
    it->on = folds[which];
    if ((settings->switches ^ scene->header->switches) & reset) {
        y += 5;
        put(LINK, RESET_ID + which, WIDE - PAD - 64, 44, 24, L"Reset");
        y -= 5;
    }
    y += 34;
    return folds[which];
}

static void light_desk(void) {
    int solo = desk_solo();
    say(HEAD, SOFT, PAD, ROW, L"Light desk");
    if (solo >= 0) put(LINK, ALL_ID, WIDE - PAD - 54, 60, ROW, L"Show all");
    y += ROW;
    for (int i = 0; i < (int)scene->header->layers; ++i) {
        Level level = desk_level(scope(), i);
        bool dark = solo >= 0 && solo != i;
        Item *name = put(SOLO, SOLO_ID + i, PAD - 6, room + 12, ROW, layer_name(i));
        name->on = solo == i;
        name->colour = dark ? SOFT : INK;
        // At 100% the value steps back, so the lights that were changed stand out.
        slider(LEVEL_ID + i, name->label, VALUE)->colour = level.power == 1 || dark ? SOFT : INK;
        y += 4;
        put(SWATCH, TINT_ID + i, WIDE - PAD - 16, 16, 16, name->label)->colour = hex_of(level.tint);
        y += ROW - 4;
    }
    toggle(ALONE_ID, L"Only this view", scope() != UINT_MAX, state.flying);
    if (desk_unsaved()) {
        y += 6;
        put(BUTTON, KEEP_ID, PAD, 115, 28, L"Keep");
        put(BUTTON, UNDO_ID, PAD + 121, 115, 28, L"Undo");
        y += 28;
        if (FAILED(refused)) {
            wchar_t text[64] = L"Not saved. Fix lights.txt first.";
            if (refused != HRESULT_FROM_WIN32(ERROR_INVALID_DATA))
                swprintf_s(text, ARRAYSIZE(text), L"Not saved (0x%08lX).", (unsigned long)refused);
            say(BODY, BAD, PAD, ROW, text);
            y += ROW;
        }
    }
}

static void camera_list(void) {
    UINT total = scene->header->cameras;
    for (UINT i = 0; i < total; ++i) {
        const char *chapter = scene->cameras[i].chapter;
        UINT first = 0;
        while (strcmp(scene->cameras[first].chapter, chapter)) ++first;
        if (first != i) continue;
        bool close = !strcmp(chapter, "Objects up close");
        if (close) {
            Item *it = put(FOLD, FOLD_ID + CLOSE, PAD - 6, WIDE - 2 * PAD + 12, ROW, wide(chapter));
            it->on = folds[CLOSE];
            it->colour = SOFT;
        } else say(BODY, SOFT, PAD, ROW, wide(chapter));
        y += ROW;
        for (UINT j = i; j < total && (!close || folds[CLOSE]); ++j) {
            if (strcmp(scene->cameras[j].chapter, chapter)) continue;
            put(PLACE, CAMERA_ID + j, PAD - 6, WIDE - 2 * PAD + 12, ROW, wide(scene->cameras[j].title))->on =
                j == state.camera && !state.flying;
            y += ROW;
        }
        y += 6;
    }
}

static void sound_list(void) {
    SoundState now = sound_state();
    put(WELL, 0, PAD, 115, 28, L"Version");
    y += 2;
    put(CELL, VERSION_ID, PAD + 2, 55, 24, L"Clean")->on = !aged;
    put(CELL, VERSION_ID + 1, PAD + 58, 55, 24, L"1993")->on = aged;
    y -= 2;
    put(BUTTON, STOP_ID, PAD + 121, 115, 28, L"Stop")->off = !now.playing;
    y += 32;
    toggle(LOOP_ID, L"Loop effects and music", loop, false);
    if (FAILED(now.failure)) {
        wchar_t text[64] = L"No speakers or headphones found.";
        if (now.failure != HRESULT_FROM_WIN32(ERROR_NOT_FOUND))
            swprintf_s(text, ARRAYSIZE(text), L"Can't play sound (0x%08lX).", (unsigned long)now.failure);
        say(BODY, BAD, PAD, ROW, text);
        y += ROW;
    }
    const char *group = "";
    for (UINT i = 0; i < sound_count(); ++i) {
        Sound sound = sound_at(i);
        if (strcmp(sound.group, group)) {
            y += 6;
            say(BODY, SOFT, PAD, ROW, wide(sound.group));
            y += ROW;
            group = sound.group;
        }
        Item *it = put(TUNE, TUNE_ID + i, PAD - 6, WIDE - 2 * PAD + 12, ROW, wide(sound.title));
        it->on = sound.playing;
        it->place = sound.place;
        if (sound.wanted) wcscpy_s(it->value, ARRAYSIZE(it->value), L"Preparing");
        else if (sound.seconds > 0) swprintf_s(it->value, ARRAYSIZE(it->value), L"%.1f s", sound.seconds);
        y += ROW;
    }
    y += 10;
}

static void lay_out(void) {
    const wchar_t *title = wide(scene->cameras[state.camera].title);
    wchar_t text[96];
    y = 10;
    if (state.flying) {
        int end = PAD + text_width(TITLE, L"Free camera") + 6;
        say(TITLE, INK, PAD, 22, L"Free camera");
        swprintf_s(text, ARRAYSIZE(text), L"from %ls", title);
        ++y;
        say(BODY, SOFT, end, 22, text)->box.right = u(WIDE - 8);
        --y;
    } else say(TITLE, INK, PAD, 22, title);
    y += 22;
    say(BODY, SOFT, PAD, 19, status);
    y += 19;
    if (!state.playing) {
        y += 6;
        put(BUTTON, EDIT_ID + ADD_BOX, PAD, 115, 26, L"Add box");
        put(BUTTON, EDIT_ID + ADD_LIGHT, PAD + 121, 115, 26, L"Add light");
        y += 30;
        put(BUTTON, EDIT_ID + ADD_MARK, PAD, 115, 26, L"Add mark");
        if (scene->header->marks) {
            put(LINK, EDIT_ID + PREVIOUS_MARK, PAD + 121, 55, 26, L"Prev");
            put(LINK, EDIT_ID + NEXT_MARK, PAD + 181, 55, 26, L"Next");
        }
        y += 30;
    }
    if (!state.playing && *chosen) {
        swprintf_s(text, ARRAYSIZE(text), L"Selected %ls", wide(chosen));
        say(BODY, SOFT, PAD, 19, text);
        y += 19;
        put(BUTTON, EDIT_ID + EDIT_OBJECT, PAD, 115, 26, state.mark ? L"Edit mark" : L"Edit object");
        put(BUTTON, EDIT_ID + COPY_OBJECT, PAD + 121, 115, 26, L"Copy");
        y += 31;
        if (state.mark) {
            put(LINK, EDIT_ID + RAISE_MARK, PAD, 115, ROW, L"Bring to front");
            put(LINK, EDIT_ID + LOWER_MARK, PAD + 121, 115, ROW, L"Send to back");
            y += ROW;
            say(BODY, SOFT, PAD, 19, L"Shift-drag to move the mark");
            y += 19;
        }
        put(LINK, EDIT_ID + DELETE_OBJECT, PAD + 152, 84, ROW, L"Delete");
    }
    if (!state.playing && state.undo) put(LINK, EDIT_ID + UNDO_EDIT, PAD, 116, ROW, L"Undo edit");
    if (!state.playing && (state.undo || *chosen)) y += ROW;

    y += 9;
    put(WELL, 0, PAD, WIDE - 2 * PAD, 56, L"View");
    for (int i = 0; i < MODE_COUNT; ++i) {
        y += 2 + i / 3 * 26;
        Item *it = put(CELL, MODE_ID + i, PAD + 2 + i % 3 * 232 / 3, 77, 26, modes[i]);
        it->on = settings->mode == (UINT)i;
        y -= 2 + i / 3 * 26;
    }
    y += 62;
    put(BUTTON, RENDER_ID, PAD, 115, 28, L"Render picture");
    put(BUTTON, PIN_ID, PAD + 121, 115, 28, state.pinned ? L"Clear reference" : L"Pin reference");
    y += 34;
    put(BUTTON, PLAY_ID, PAD, 115, 28, state.playing ? L"Stop playing" : L"Play")->on = state.playing;
    put(BUTTON, BENCH_ID, PAD + 121, 115, 28, L"Benchmark");
    y += 38;

    light_desk();

    y += 10;
    say(HEAD, SOFT, PAD, ROW, L"Lens & film");
    y += ROW;
    flick(SW_FOCUS);
    if (lit(SW_FOCUS)) {
        lens(APERTURE, L"Aperture");
        if (!lit(SW_FAR)) {
            lens(DISTANCE, L"Distance");
            if (settings->metres > 0) {
                put(LINK, FOCUS_ID, WIDE - PAD - 116, 122, ROW, L"Use camera focus");
                y += ROW;
            }
        }
    }
    flick(SW_FAR);
    flick(SW_BLOOM);
    if (lit(SW_BLOOM)) lens(BLOOM, L"Strength");
    flick(SW_GLARE);
    if (lit(SW_GLARE)) lens(GLARE, L"Strength");
    flick(SW_ACES);
    y += 10;

    if (fold(AIR, L"Sky & air", AIR_BITS)) {
        for (int i = SW_CLOUDS; i <= SW_AO; ++i) {
            flick(i);
            if (i == SW_HDRI && lit(i)) lens(TURN, L"Rotation");
        }
        y += 10;
    }
    if (fold(SOUNDS, L"Sounds", 0)) sound_list();
    if (fold(CAMERAS, L"Cameras", 0)) {
        camera_list();
        y += 4;
    }
    if (fold(CHECKS, L"Checks", 0)) {
        toggle(CHECK_ID, L"Five greys", settings->greys, false);
        toggle(CHECK_ID + 1, L"1997 in 256 colours", settings->old, false);
        toggle(CHECK_ID + 2, L"Full detail meshes", settings->whole, false);
        y += 10;
    }
    tall = u(y);
}

// ---------- finding, scrolling and comparing ----------
static int locate(int id) {
    for (int i = 0; id && i < count; ++i) if (items[i].id == id) return i;
    return -1;
}

static RECT shown(const Item *it) {
    RECT r = it->box;
    OffsetRect(&r, 0, -scroll);
    return r;
}

static void redraw(const Item *it) {
    RECT r = shown(it);
    InflateRect(&r, u(3), u(3));        // room for the focus ring
    InvalidateRect(panel, &r, FALSE);
}

static void mark(int id) {
    int i = locate(id);
    if (i >= 0) redraw(&items[i]);
}

static int view_height(void) {
    RECT r;
    GetClientRect(panel, &r);
    return r.bottom;
}

static RECT bar(void) {
    int view = view_height(), w = u(WIDE);
    if (tall <= view) return (RECT){0};
    int length = max(MulDiv(view, view, tall), u(28)), top = MulDiv(scroll, view - length, tall - view);
    return (RECT){w - u(6), top + u(2), w - u(2), top + length - u(2)};
}

static int under(POINT p) {
    if (p.x < 0 || (p.x >= u(WIDE - 8) && tall > view_height())) return 0;
    p.y += scroll;
    for (int i = count - 1; i >= 0; --i) {
        const Item *it = &items[i];
        if (!it->id || !PtInRect(&it->box, p)) continue;
        if (it->kind == SLIDER && (p.x < it->from - u(8) || p.x > it->to + u(8))) return 0;
        return it->off ? 0 : it->id;
    }
    return 0;
}

static void point(void) {
    int now = thumb >= 0 ? 0 : under(mouse);
    if (now == hover) return;
    mark(hover);
    hover = now;
    mark(hover);
}

static void scroll_to(int to) {
    to = max(0, min(to, tall - view_height()));
    if (to == scroll) return;
    scroll = to;
    point();
    InvalidateRect(panel, NULL, FALSE);
}

/** One Tab stop: a control that works, or the chosen one of a row of cells. */
static bool stop(const Item *it) {
    return it->id && !it->off && (it->kind != CELL || it->on);
}

static int seek(int from, int step) {
    for (int i = from; i >= 0 && i < count; i += step) if (stop(&items[i])) return i;
    return -1;
}

static void focus_on(int index) {
    mark(focus);
    focus = items[index].id;
    mark(focus);
    RECT box = items[index].box;
    int view = view_height(), space = u(10);
    if (index == seek(0, 1)) scroll_to(0);
    else if (box.top - space < scroll) scroll_to(box.top - space);
    else if (box.bottom + space > scroll + view) scroll_to(box.bottom + space - view);
    NotifyWinEvent(EVENT_OBJECT_FOCUS, panel, OBJID_CLIENT, index + 1);
}

static void refresh(void) {
    Item *old = items;
    int was = count, before = tall;
    items = spare;
    spare = old;
    count = 0;
    memset(items, 0, limit * sizeof(*items));
    lay_out();

    bool moved = was != count || before != tall;
    for (int i = 0; i < count && !moved; ++i) moved = items[i].id != old[i].id;
    if (moved) {
        InvalidateRect(panel, NULL, FALSE);
        NotifyWinEvent(EVENT_OBJECT_REORDER, panel, OBJID_CLIENT, CHILDID_SELF);
        scroll_to(scroll);
    } else for (int i = 0; i < count; ++i) {
        if (!memcmp(&items[i], &old[i], sizeof(*items))) continue;
        redraw(&items[i]);
        if (items[i].on != old[i].on) NotifyWinEvent(EVENT_OBJECT_STATECHANGE, panel, OBJID_CLIENT, i + 1);
        if (wcscmp(items[i].value, old[i].value)) NotifyWinEvent(EVENT_OBJECT_VALUECHANGE, panel, OBJID_CLIENT, i + 1);
    }

    // A control such as Undo disappears when it's used. The one before it takes the focus.
    int at = locate(focus);
    if (focus && (at < 0 || !stop(&items[at]))) {
        int i = 0;
        while (i < was && old[i].id != focus) ++i;
        do at = --i >= 0 ? locate(old[i].id) : seek(0, 1);
        while (at < 0 || !stop(&items[at]));
        focus_on(at);
    }
    point();
}

static void changed(void) {
    refresh();
    tell(PANEL_CHANGED, 0);
}

// ---------- drawing ----------
static UINT mix(UINT a, UINT b, float t) {
    UINT out = 0;
    for (int s = 0; s < 24; s += 8) {
        float from = (float)(a >> s & 255), to = (float)(b >> s & 255);
        out |= (UINT)(from + (to - from) * t + 0.5f) << s;
    }
    return out;
}

static COLORREF gdi(UINT c) {
    return RGB(c >> 16, c >> 8 & 255, c & 255);
}

/** A rounded box with smooth edges, which GDI can't draw. A `width` of 0 fills it. */
static void shape(float l, float t, float r, float b, float radius, float width, UINT colour) {
    GdiFlush();     // text still waiting would land on top of the shape
    float cx = (l + r) / 2, cy = (t + b) / 2, hx = (r - l) / 2 - radius, hy = (b - t) / 2 - radius;
    int x0 = max(clip.left, (int)floorf(l)), x1 = min(clip.right, (int)ceilf(r)), y1 = min(clip.bottom, (int)ceilf(b));
    for (int py = max(clip.top, (int)floorf(t)); py < y1; ++py)
        for (int px = x0; px < x1; ++px) {
            float dx = fabsf(px + 0.5f - cx) - hx, dy = fabsf(py + 0.5f - cy) - hy;
            float d = hypotf(fmaxf(dx, 0), fmaxf(dy, 0)) + fminf(fmaxf(dx, dy), 0) - radius;
            float cover = unit(0.5f - d);
            if (width) cover = fminf(cover, unit(0.5f + d + width));
            UINT32 *p = &pixels[py * surface.cx + px];
            if (cover > 0) *p = cover < 1 ? mix(*p, colour, cover) : colour;
        }
}

/** A plain rectangle. The background is the largest thing in the panel, and `shape` would take milliseconds over it. */
static void fill(RECT r, UINT colour) {
    GdiFlush();
    IntersectRect(&r, &r, &clip);
    for (int py = r.top; py < r.bottom; ++py)
        for (int px = r.left; px < r.right; ++px) pixels[py * surface.cx + px] = colour;
}

static void box(RECT r, int radius, int width, UINT colour) {
    shape((float)r.left, (float)r.top, (float)r.right, (float)r.bottom, (float)u(radius), (float)(width ? max(1, u(width)) : 0), colour);
}

static void write_text(HDC dc, int font, UINT colour, RECT r, const wchar_t *text, UINT align) {
    SelectObject(dc, fonts[font]);
    SetTextColor(dc, gdi(colour));
    DrawTextW(dc, text, -1, &r, DT_SINGLELINE | DT_VCENTER | DT_NOPREFIX | DT_END_ELLIPSIS | align);
}

static void chevron(RECT r, bool down, UINT colour) {
    r.left = r.right - u(20);
    write_text(memory, ICON, colour, r, down ? L"\xe70d" : L"\xe76c", DT_CENTER);
}

static void draw(const Item *it) {
    RECT r = shown(it), inner = r;
    bool over = it->id && hover == it->id && (!press || press == it->id), held = over && press == it->id;
    UINT ink = it->off ? mix(PANEL, it->colour, 0.45f) : it->colour, back = held ? ON : OVER;
    int middle = (r.top + r.bottom) / 2;
    inner.left += u(6);
    inner.right -= u(6);
    switch (it->kind) {
    case SAYS:
        write_text(memory, it->font, ink, r, it->label, DT_LEFT);
        break;
    case RULE:
        fill(r, LINE);
        break;
    case WELL:
        box(r, 6, 0, BACK);
        box(r, 6, 1, LINE);
        break;
    case CELL:
        if (it->on || over) box(r, 4, 0, it->on ? ON : OVER);
        if (it->on) box(r, 4, 1, EDGE);
        write_text(memory, BODY, it->on || over ? INK : SOFT, r, it->label, DT_CENTER);
        break;
    case BUTTON:
        if (it->on || over) box(r, 6, 0, it->on ? ON : back);
        box(r, 6, 1, it->on ? EDGE : LINE);
        write_text(memory, BODY, ink, r, it->label, DT_CENTER);
        break;
    case LINK:
        if (over) box(r, 4, 0, back);
        write_text(memory, BODY, over ? INK : SOFT, inner, it->label, DT_RIGHT);
        break;
    case FOLD:
        write_text(memory, it->font, over ? INK : it->font == HEAD ? SOFT : ink, inner, it->label, DT_LEFT);
        inner.right += u(4);
        chevron(inner, it->on, over ? INK : SOFT);
        break;
    case SWITCH: {
        if (over) box(r, 4, 0, back);
        write_text(memory, BODY, ink, inner, it->label, DT_LEFT);
        RECT pill = {inner.right - u(26), middle - u(7), inner.right, middle + u(7)};
        float radius = (float)u(4), x = it->on ? pill.right - u(7) : pill.left + u(7), c = (pill.top + pill.bottom) / 2.0f;
        UINT edge = it->off ? LINE : EDGE;
        box(pill, 7, it->on ? 0 : 1, it->on ? SOFT : edge);
        shape(x - radius, c - radius, x + radius, c + radius, radius, 0, it->on ? PANEL : it->off ? LINE : SOFT);
        break;
    }
    case SLIDER: {
        float x = it->from + it->place * (it->to - it->from), c = middle, thin = u(3) / 2.0f, knob = (float)u(over ? 7 : 6);
        if (it->id < LENS_ID || it->id == LENS_ID + TURN) {     // the middle is normal
            int half = (it->from + it->to) / 2;
            fill((RECT){half, middle - u(5), half + 1, middle + u(5)}, EDGE);
        }
        shape((float)it->from, c - thin, (float)it->to, c + thin, thin, 0, LINE);
        shape((float)it->from, c - thin, x, c + thin, thin, 0, it->colour == INK ? SOFT : mix(LINE, SOFT, 0.6f));
        shape(x - knob - 1, c - knob - 1, x + knob + 1, c + knob + 1, knob + 1, 0, PANEL);
        shape(x - knob, c - knob, x + knob, c + knob, knob, 0, over ? INK : mix(PANEL, INK, 0.85f));
        write_text(memory, BODY, ink, r, it->value, DT_RIGHT);
        break;
    }
    case SOLO:
        if (it->on || over) box(r, 4, 0, it->on ? ON : back);
        write_text(memory, BODY, over ? INK : ink, inner, it->label, DT_LEFT);
        break;
    case SWATCH:
        // White is the usual colour. It's drawn dim, so the tinted lights stand out.
        box(r, 4, 0, ink == 0xffffff ? mix(PANEL, INK, 0.3f) : ink);
        if (over) box(r, 4, 1, INK);
        break;
    case PLACE:
        if (it->on || over) box(r, 4, 0, it->on ? ON : back);
        write_text(memory, BODY, ink, inner, it->label, DT_LEFT);
        break;
    case TUNE: {
        RECT icon = {inner.left, r.top, inner.left + u(12), r.bottom};
        if (it->on || over) box(r, 4, 0, it->on ? ON : back);
        write_text(memory, ICON, it->on || over ? INK : SOFT, icon, L"\xe768", DT_CENTER);
        write_text(memory, BODY, SOFT, inner, it->value, DT_RIGHT);
        inner.left += u(20);
        if (it->on) {
            fill((RECT){inner.left, r.bottom - u(3), inner.right, r.bottom - u(2)}, EDGE);
            fill((RECT){inner.left, r.bottom - u(3), inner.left + (int)(it->place * (inner.right - inner.left)), r.bottom - u(2)}, INK);
        }
        inner.right -= u(60);
        write_text(memory, BODY, ink, inner, it->label, DT_LEFT);
        break;
    }
    }
}

static void paint(HDC dc, RECT area) {
    RECT client;
    GetClientRect(panel, &client);
    if (client.right > surface.cx || client.bottom > surface.cy || !bitmap) {
        BITMAPINFO info = {.bmiHeader = {.biSize = sizeof(info.bmiHeader), .biWidth = client.right, .biHeight = -client.bottom,
                            .biPlanes = 1, .biBitCount = 32}};
        void *bits;
        HBITMAP next = CreateDIBSection(memory, &info, DIB_RGB_COLORS, &bits, NULL, 0);
        if (!next) return;
        SelectObject(memory, next);
        if (bitmap) DeleteObject(bitmap);
        bitmap = next;
        pixels = bits;
        surface = (SIZE){client.right, client.bottom};
    }
    if (!IntersectRect(&clip, &area, &client)) return;
    HRGN region = CreateRectRgnIndirect(&clip);
    SelectClipRgn(memory, region);
    DeleteObject(region);
    fill(clip, PANEL);
    for (int i = 0; i < count; ++i) {
        RECT r = shown(&items[i]), touched;
        if (IntersectRect(&touched, &r, &clip)) draw(&items[i]);
    }
    int at = locate(focus);
    if (at >= 0 && GetFocus() == panel) {
        const Item *it = &items[at];
        RECT r = shown(it);
        if (it->kind == SLIDER) r = (RECT){it->from - u(10), r.top + u(1), it->to + u(10), r.bottom - u(1)};
        else if (it->kind != SWITCH && it->kind != PLACE && it->kind != TUNE && it->kind != FOLD) InflateRect(&r, u(2), u(2));
        box(r, 6, 2, PICK);
    }
    RECT track = bar();
    if (track.right) box(track, 2, 0, thumb >= 0 || mouse.x >= u(WIDE - 8) ? SOFT : EDGE);
    fill((RECT){0, 0, max(1, u(1)), client.bottom}, LINE);
    GdiFlush();
    BitBlt(dc, clip.left, clip.top, clip.right - clip.left, clip.bottom - clip.top, memory, clip.left, clip.top, SRCCOPY);
}

// ---------- acting ----------
static void choose_tint(int layer) {
    static COLORREF saved[16];
    Level level = desk_level(scope(), layer);
    CHOOSECOLORW dialog = {
        .lStructSize = sizeof(dialog), .hwndOwner = GetAncestor(panel, GA_ROOT), .rgbResult = gdi(hex_of(level.tint)),
        .lpCustColors = saved, .Flags = CC_FULLOPEN | CC_RGBINIT
    };
    COLORREF before = dialog.rgbResult;
    bool keys = GetFocus() == panel;
    modal = true;
    bool picked = ChooseColorW(&dialog);
    if (keys) SetFocus(panel);
    modal = false;
    if (!picked || dialog.rgbResult == before) return;
    float top = 0.001f;
    for (int i = 0; i < 3; ++i) {
        level.tint[i] = powf((dialog.rgbResult >> 8 * i & 255) / 255.0f, 2.2f);
        top = fmaxf(top, level.tint[i]);
    }
    for (int i = 0; i < 3; ++i) level.tint[i] /= top;
    desk_set(scope(), layer, level);
    refused = S_OK;
    changed();
}

/** Scrolls far enough to show what a fold holds, but never past its own title. */
static void reveal(int which) {
    int at = locate(FOLD_ID + which), end = tall;
    for (int i = at + 1; i < count; ++i)
        if (items[i].kind == RULE) { end = items[i].box.top; break; }
    int need = end - view_height();
    if (scroll < need) scroll_to(min(need, items[at].box.top));
}

static void hear(void) {
    sound_set(aged, loop);
    refresh();
}

/** Keeps the list moving while something plays or is being made. */
static void follow_sounds(void) {
    refresh();
    SetTimer(panel, 1, 33, NULL);
}

static void act(int id) {
    int n = id & 255;
    switch (id >= CAMERA_ID ? CAMERA_ID : id & ~255) {
    case CAMERA_ID: tell(PANEL_CAMERA, id - CAMERA_ID); return;
    case EDIT_ID: tell(PANEL_EDIT, n); return;
    case MODE_ID: settings->mode = n; break;
    case SWITCH_ID: settings->switches ^= 1u << n; break;
    case CHECK_ID: {
        UINT *check = n == 0 ? &settings->greys : n == 1 ? &settings->old : &settings->whole;
        *check = !*check;
        break;
    }
    case SOLO_ID: desk_alone(desk_solo() == n ? -1 : n); break;
    case TINT_ID: choose_tint(n); return;
    case TUNE_ID: sound_play(n); follow_sounds(); return;
    case VERSION_ID: aged = n; hear(); return;
    case FOLD_ID:
        folds[n] = !folds[n];
        if (n == SOUNDS && folds[n]) {
            sound_prepare();
            follow_sounds();
        } else refresh();
        if (folds[n]) reveal(n);
        return;
    case RESET_ID: {
        settings->switches = (settings->switches & ~AIR_BITS) | (scene->header->switches & AIR_BITS);
        break;
    }
    case RENDER_ID:
        switch (id) {
        case RENDER_ID: tell(PANEL_RENDER, 0); return;
        case PIN_ID: tell(PANEL_PIN, 0); return;
        case BENCH_ID: tell(PANEL_BENCH, 0); return;
        case PLAY_ID: tell(PANEL_PLAY, 0); return;
        case ALONE_ID: alone = !alone; refresh(); return;
        case KEEP_ID: refused = desk_save(); refresh(); return;
        case STOP_ID: sound_stop(); refresh(); return;
        case LOOP_ID: loop = !loop; hear(); return;
        case ALL_ID: desk_alone(-1); break;
        case UNDO_ID: desk_undo(); refused = S_OK; break;
        case FOCUS_ID: settings->metres = 0; break;
        }
        break;
    default: return;
    }
    changed();
}

static void key_down(WPARAM key, bool again) {
    int at = locate(focus);
    if (key == VK_ESCAPE) tell(PANEL_LEAVE, 0);
    if (key == VK_TAB) {
        int step = GetKeyState(VK_SHIFT) < 0 ? -1 : 1, next = at < 0 ? -1 : seek(at + step, step);
        if (next < 0) tell(PANEL_LEAVE, 0);
        else focus_on(next);
    }
    if (at < 0) return;
    const Item *it = &items[at];
    if ((key == VK_SPACE || key == VK_RETURN) && !again && it->kind != SLIDER) act(focus);
    int step = key == VK_RIGHT || key == VK_UP ? 1 : key == VK_LEFT || key == VK_DOWN ? -1 : 0;
    if (it->kind == CELL && step) {
        // The views have two rows of three.
        int next = focus + (key == VK_UP || key == VK_DOWN ? -step * (focus < SWITCH_ID ? 3 : 1) : step);
        if (next >> 8 != focus >> 8 || locate(next) < 0) return;
        act(next);
        focus_on(locate(next));
    }
    if (it->kind != SLIDER) return;
    if (key == VK_PRIOR) step = 10;
    if (key == VK_NEXT) step = -10;
    if (key == VK_HOME) step = -1000;
    if (key == VK_END) step = 1000;
    float pace = focus == LENS_ID + APERTURE ? 1 / 30.0f : focus == LENS_ID + TURN ? 1 / 360.0f : 0.01f, t = it->place;
    // A small step can round back to where it was, as it does at 100%, so go on until the value moves.
    while (step) {
        t = unit(t + step * pace);
        if (slide(focus, t)) {
            changed();
            return;
        }
        if (t <= 0 || t >= 1) return;
    }
}

static void drag_to(int x) {
    int at = locate(press);
    if (at >= 0 && slide(press, (float)(x - grab - items[at].from) / (items[at].to - items[at].from))) changed();
}

static void mouse_down(POINT p) {
    RECT track = bar();
    SetCapture(panel);
    mouse = p;
    if (track.right && p.x >= u(WIDE - 8)) {
        int length = track.bottom - track.top;
        thumb = p.y >= track.top && p.y < track.bottom ? p.y - track.top : length / 2;
        SendMessageW(panel, WM_MOUSEMOVE, MK_LBUTTON, MAKELPARAM(p.x, p.y));
        InvalidateRect(panel, &track, FALSE);
        return;
    }
    press = under(p);
    mark(press);
    int at = locate(press);
    if (at < 0 || items[at].kind != SLIDER) return;
    // Taking hold of the knob away from its middle mustn't move it.
    grab = p.x - (int)(items[at].from + items[at].place * (items[at].to - items[at].from));
    if (abs(grab) > u(7)) grab = 0;
    if (!grab) drag_to(p.x);
}

static void mouse_move(POINT p) {
    bool bright = mouse.x >= u(WIDE - 8);
    mouse = p;
    if (!tracking) tracking = TrackMouseEvent(&(TRACKMOUSEEVENT){sizeof(TRACKMOUSEEVENT), TME_LEAVE, panel, 0});
    int at = locate(press);
    RECT track = bar();
    if (thumb >= 0 && track.right) {
        int view = view_height(), length = track.bottom - track.top + 2 * u(2);
        scroll_to(MulDiv(p.y - thumb - u(2), tall - view, view - length));
    } else if (at >= 0 && items[at].kind == SLIDER) drag_to(p.x);
    else point();
    if (bright != (mouse.x >= u(WIDE - 8))) InvalidateRect(panel, &track, FALSE);
}

static void mouse_up(void) {
    int id = press == under(mouse) ? press : 0, at = locate(id);
    ReleaseCapture();       // clears `press`
    if (at >= 0 && items[at].kind != SLIDER) act(id);
    tell(PANEL_LEAVE, 0);   // flying goes on after a click
}

// ---------- screen readers ----------
// Microsoft Active Accessibility, with the items as numbered children. They count from 1, in the order on the screen.
static const GUID ids[] = {
    {0x618736e0, 0x3c3d, 0x11cf, {0x81, 0x0c, 0x00, 0xaa, 0x00, 0x38, 0x9b, 0x71}},     // IAccessible
    {0x00020400, 0x0000, 0x0000, {0xc0, 0, 0, 0, 0, 0, 0, 0x46}},                       // IDispatch
    {0x00000000, 0x0000, 0x0000, {0xc0, 0, 0, 0, 0, 0, 0, 0x46}}                        // IUnknown
};
static const BYTE roles[KIND_COUNT] = {
    [SAYS] = ROLE_SYSTEM_STATICTEXT, [RULE] = ROLE_SYSTEM_SEPARATOR, [WELL] = ROLE_SYSTEM_GROUPING,
    [CELL] = ROLE_SYSTEM_RADIOBUTTON, [BUTTON] = ROLE_SYSTEM_PUSHBUTTON, [LINK] = ROLE_SYSTEM_PUSHBUTTON,
    [FOLD] = ROLE_SYSTEM_PUSHBUTTON, [SWITCH] = ROLE_SYSTEM_CHECKBUTTON, [SLIDER] = ROLE_SYSTEM_SLIDER,
    [SOLO] = ROLE_SYSTEM_PUSHBUTTON, [SWATCH] = ROLE_SYSTEM_PUSHBUTTON,
    [PLACE] = ROLE_SYSTEM_RADIOBUTTON, [TUNE] = ROLE_SYSTEM_PUSHBUTTON
};

/** Finds the item a caller means. `it` stays NULL for the panel itself. */
static HRESULT child(VARIANT v, const Item **it) {
    *it = NULL;
    if (!panel || v.vt != VT_I4 || v.lVal < 0 || v.lVal > count) return E_INVALIDARG;
    if (v.lVal) *it = &items[v.lVal - 1];
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_query(IAccessible *self, REFIID id, void **out) {
    *out = NULL;
    for (int i = 0; i < (int)ARRAYSIZE(ids); ++i) if (IsEqualGUID(id, &ids[i])) *out = self;
    return *out ? S_OK : E_NOINTERFACE;
}

static ULONG STDMETHODCALLTYPE acc_ref(IAccessible *self) { (void)self; return 1; }

static HRESULT STDMETHODCALLTYPE acc_info_count(IAccessible *self, UINT *out) { (void)self; *out = 0; return S_OK; }

static HRESULT STDMETHODCALLTYPE acc_info(IAccessible *self, UINT i, LCID lang, ITypeInfo **out) {
    (void)self; (void)i; (void)lang;
    *out = NULL;
    return E_NOTIMPL;
}

static HRESULT STDMETHODCALLTYPE acc_ids(IAccessible *self, REFIID id, LPOLESTR *names, UINT n, LCID lang, DISPID *out) {
    (void)self; (void)id; (void)names; (void)n; (void)lang; (void)out;
    return E_NOTIMPL;
}

static HRESULT STDMETHODCALLTYPE acc_invoke(IAccessible *self, DISPID what, REFIID id, LCID lang, WORD flags,
                                            DISPPARAMS *in, VARIANT *out, EXCEPINFO *why, UINT *bad) {
    (void)self; (void)what; (void)id; (void)lang; (void)flags; (void)in; (void)out; (void)why; (void)bad;
    return E_NOTIMPL;
}

static HRESULT STDMETHODCALLTYPE acc_parent(IAccessible *self, IDispatch **out) {
    (void)self;
    *out = NULL;
    return panel ? AccessibleObjectFromWindow(panel, (DWORD)OBJID_WINDOW, &ids[1], (void **)out) : S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_count(IAccessible *self, long *out) { (void)self; *out = panel ? count : 0; return S_OK; }

static HRESULT STDMETHODCALLTYPE acc_child(IAccessible *self, VARIANT v, IDispatch **out) {
    (void)self; (void)v;
    *out = NULL;
    return S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_name(IAccessible *self, VARIANT v, BSTR *out) {
    const Item *it;
    wchar_t text[128];
    (void)self;
    *out = NULL;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    const wchar_t *after = !it ? L"" : it->kind == SOLO ? L" only" : it->kind == SWATCH ? L" tint"
        : it->kind == SLIDER && it->id < LENS_ID ? L" level" : it->id == LENS_ID + BLOOM ? L" of bloom"
        : it->id == LENS_ID + GLARE ? L" of glare"
        : it->id == RESET_ID + AIR ? L" sky & air" : it->id == ALL_ID ? L" lights" : L"";
    swprintf_s(text, ARRAYSIZE(text), L"%ls%ls", it ? it->label : L"Heliograph controls", after);
    *out = *text ? SysAllocString(text) : NULL;
    return *out ? S_OK : S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_value(IAccessible *self, VARIANT v, BSTR *out) {
    const Item *it;
    wchar_t text[24] = L"";
    (void)self;
    *out = NULL;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    if (it && it->kind == SWATCH) swprintf_s(text, ARRAYSIZE(text), L"#%06x", it->colour);
    else if (it) wcscpy_s(text, ARRAYSIZE(text), it->value);
    *out = *text ? SysAllocString(text) : NULL;
    return *out ? S_OK : S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_nothing(IAccessible *self, VARIANT v, BSTR *out) {
    (void)self; (void)v;
    *out = NULL;
    return S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_role(IAccessible *self, VARIANT v, VARIANT *out) {
    const Item *it;
    (void)self;
    out->vt = VT_EMPTY;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    *out = (VARIANT){.vt = VT_I4, .lVal = it ? roles[it->kind] : ROLE_SYSTEM_PANE};
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_state(IAccessible *self, VARIANT v, VARIANT *out) {
    const Item *it;
    (void)self;
    out->vt = VT_EMPTY;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    long is = 0;
    if (it) {
        RECT r = shown(it);
        if (r.bottom <= 0 || r.top >= view_height()) is |= STATE_SYSTEM_OFFSCREEN;
        if (!it->id) is |= STATE_SYSTEM_READONLY;
        else if (it->off) is |= STATE_SYSTEM_UNAVAILABLE;
        else is |= STATE_SYSTEM_FOCUSABLE | (it->id == focus && GetFocus() == panel ? STATE_SYSTEM_FOCUSED : 0);
        if (it->kind == FOLD) is |= it->on ? STATE_SYSTEM_EXPANDED : STATE_SYSTEM_COLLAPSED;
        else if (it->on) is |= it->kind == SOLO || it->kind == BUTTON || it->kind == TUNE ? STATE_SYSTEM_PRESSED : STATE_SYSTEM_CHECKED;
    }
    *out = (VARIANT){.vt = VT_I4, .lVal = is};
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_topic(IAccessible *self, BSTR *file, VARIANT v, long *out) {
    (void)self; (void)v;
    *file = NULL;
    *out = 0;
    return S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_focus(IAccessible *self, VARIANT *out) {
    (void)self;
    *out = (VARIANT){.vt = VT_EMPTY};
    if (!panel || GetFocus() != panel) return S_FALSE;
    *out = (VARIANT){.vt = VT_I4, .lVal = locate(focus) + 1};
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_selection(IAccessible *self, VARIANT *out) {
    (void)self;
    *out = (VARIANT){.vt = VT_EMPTY};
    return S_FALSE;
}

static HRESULT STDMETHODCALLTYPE acc_action(IAccessible *self, VARIANT v, BSTR *out) {
    const Item *it;
    (void)self;
    *out = NULL;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    if (!it || !it->id || it->off || it->kind == SLIDER) return S_FALSE;
    *out = SysAllocString(L"Press");
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_select(IAccessible *self, long how, VARIANT v) {
    const Item *it;
    (void)self;
    if (FAILED(child(v, &it)) || !(how & SELFLAG_TAKEFOCUS)) return E_INVALIDARG;
    if (!it || !it->id || it->off) return S_FALSE;
    SetFocus(panel);
    focus_on((int)(it - items));
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_location(IAccessible *self, long *x, long *top, long *w, long *h, VARIANT v) {
    const Item *it;
    RECT r;
    (void)self;
    *x = *top = *w = *h = 0;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    if (it) r = shown(it);
    else GetClientRect(panel, &r);
    MapWindowPoints(panel, NULL, (POINT *)&r, 2);
    *x = r.left;
    *top = r.top;
    *w = r.right - r.left;
    *h = r.bottom - r.top;
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_navigate(IAccessible *self, long way, VARIANT v, VARIANT *out) {
    const Item *it;
    (void)self;
    *out = (VARIANT){.vt = VT_EMPTY};
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    long to = way == NAVDIR_FIRSTCHILD ? 1 : way == NAVDIR_LASTCHILD ? count : way == NAVDIR_NEXT && it ? v.lVal + 1
        : way == NAVDIR_PREVIOUS && it ? v.lVal - 1 : 0;
    if (to < 1 || to > count) return S_FALSE;
    *out = (VARIANT){.vt = VT_I4, .lVal = to};
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_hit(IAccessible *self, long x, long top, VARIANT *out) {
    POINT p = {x, top};
    RECT client;
    (void)self;
    *out = (VARIANT){.vt = VT_EMPTY};
    if (!panel) return S_FALSE;
    ScreenToClient(panel, &p);
    GetClientRect(panel, &client);
    if (!PtInRect(&client, p)) return S_FALSE;
    *out = (VARIANT){.vt = VT_I4, .lVal = CHILDID_SELF};
    p.y += scroll;
    for (int i = 0; i < count; ++i) if (PtInRect(&items[i].box, p)) out->lVal = i + 1;
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_press(IAccessible *self, VARIANT v) {
    const Item *it;
    (void)self;
    if (FAILED(child(v, &it))) return E_INVALIDARG;
    if (!it || !it->id || it->off || it->kind == SLIDER) return S_FALSE;
    // The colour picker and the menu run their own loops, and the caller would wait for those.
    PostMessageW(panel, WM_COMMAND, it->id, 0);
    return S_OK;
}

static HRESULT STDMETHODCALLTYPE acc_put(IAccessible *self, VARIANT v, BSTR text) {
    (void)self; (void)v; (void)text;
    return E_NOTIMPL;
}

static IAccessibleVtbl methods = {
    acc_query, acc_ref, acc_ref, acc_info_count, acc_info, acc_ids, acc_invoke, acc_parent, acc_count, acc_child, acc_name,
    acc_value, acc_nothing, acc_role, acc_state, acc_nothing, acc_topic, acc_nothing, acc_focus, acc_selection, acc_action,
    acc_select, acc_location, acc_navigate, acc_hit, acc_press, acc_put, acc_put
};
static IAccessible reader = {&methods};

// ---------- the window ----------
static int CALLBACK found(const LOGFONTW *font, const TEXTMETRICW *metrics, DWORD type, LPARAM out) {
    (void)font; (void)metrics; (void)type;
    *(bool *)out = true;
    return 0;
}

static HFONT load_font(const wchar_t *face, const wchar_t *fallback, int size, int weight, int quality) {
    LOGFONTW font = {.lfHeight = -u(size), .lfWeight = weight, .lfCharSet = DEFAULT_CHARSET, .lfQuality = (BYTE)quality};
    bool there = false;
    wcscpy_s(font.lfFaceName, ARRAYSIZE(font.lfFaceName), face);
    EnumFontFamiliesExW(memory, &font, found, (LPARAM)&there, 0);
    if (!there) wcscpy_s(font.lfFaceName, ARRAYSIZE(font.lfFaceName), fallback);
    return CreateFontIndirectW(&font);
}

static void rescale(void) {
    scroll = MulDiv(scroll, GetDpiForWindow(panel), dpi);
    dpi = GetDpiForWindow(panel);
    HFONT old[FONT_COUNT];
    memcpy(old, fonts, sizeof(old));
    // GDI gives Semibold a family of its own. Asking the normal one for that weight gets Bold.
    fonts[BODY] = load_font(L"Segoe UI Variable Text", L"Segoe UI", 13, FW_NORMAL, CLEARTYPE_QUALITY);
    fonts[HEAD] = load_font(L"Segoe UI Variable Text Semibold", L"Segoe UI Semibold", 12, FW_SEMIBOLD, CLEARTYPE_QUALITY);
    fonts[TITLE] = load_font(L"Segoe UI Variable Text Semibold", L"Segoe UI Semibold", 15, FW_SEMIBOLD, CLEARTYPE_QUALITY);
    fonts[ICON] = load_font(L"Segoe Fluent Icons", L"Segoe MDL2 Assets", 9, FW_NORMAL, ANTIALIASED_QUALITY);
    room = max(text_width(BODY, L"Aperture"), max(text_width(BODY, L"Distance"), text_width(BODY, L"Rotation")));
    for (UINT i = 0; i < scene->header->layers; ++i) room = max(room, text_width(BODY, layer_name(i)));
    room = min(room, ROOM);
    for (int i = 0; i < FONT_COUNT; ++i) if (old[i]) DeleteObject(old[i]);
    refresh();
    InvalidateRect(panel, NULL, FALSE);
}

static LRESULT CALLBACK events(HWND hwnd, UINT message, WPARAM key, LPARAM data) {
    POINT p = {GET_X_LPARAM(data), GET_Y_LPARAM(data)};
    switch (message) {
    case WM_ERASEBKGND:
        return 1;
    case WM_PAINT: {
        PAINTSTRUCT ps;
        HDC dc = BeginPaint(hwnd, &ps);
        if (items) paint(dc, ps.rcPaint);
        EndPaint(hwnd, &ps);
        return 0;
    }
    case WM_PRINTCLIENT: {
        RECT all;
        GetClientRect(hwnd, &all);
        paint((HDC)key, all);
        return 0;
    }
    case WM_SIZE:
        if (!panel) return 0;
        scroll_to(scroll);
        InvalidateRect(hwnd, NULL, FALSE);
        return 0;
    case WM_DPICHANGED_AFTERPARENT:
        rescale();
        return 0;
    case WM_SETFOCUS:
        if (!modal) focus_on(GetKeyState(VK_SHIFT) < 0 ? seek(count - 1, -1) : seek(0, 1));
        else mark(focus);
        return 0;
    case WM_KILLFOCUS:
        mark(focus);
        if (!modal) focus = 0;
        return 0;
    case WM_GETDLGCODE:
        return DLGC_WANTALLKEYS;
    case WM_KEYDOWN:
        key_down(key, data & (1L << 30));
        return 0;
    case WM_TIMER: {
        SoundState now = sound_state();
        if (!folds[SOUNDS] || (!now.playing && !now.making)) KillTimer(hwnd, 1);
        refresh();
        return 0;
    }
    case WM_COMMAND:
        act((int)key);
        return 0;
    case WM_LBUTTONDOWN:
        mouse_down(p);
        return 0;
    case WM_MOUSEMOVE:
        mouse_move(p);
        return 0;
    case WM_LBUTTONUP:
        if (GetCapture() == hwnd) mouse_up();
        return 0;
    case WM_CAPTURECHANGED:
        mark(press);
        press = 0;
        thumb = -1;
        InvalidateRect(hwnd, &(RECT){u(WIDE - 8), 0, u(WIDE), view_height()}, FALSE);
        return 0;
    case WM_MOUSELEAVE:
        mouse = (POINT){-1, -1};
        tracking = false;
        point();
        InvalidateRect(hwnd, &(RECT){u(WIDE - 8), 0, u(WIDE), view_height()}, FALSE);
        return 0;
    case WM_MOUSEWHEEL: {
        static int left;        // fine wheels send less than a notch at a time
        UINT lines = 3;
        SystemParametersInfoW(SPI_GETWHEELSCROLLLINES, 0, &lines, 0);
        int notch = lines == WHEEL_PAGESCROLL ? view_height() : (int)lines * u(ROW);
        left += GET_WHEEL_DELTA_WPARAM(key) * notch;
        int by = left / WHEEL_DELTA;
        left -= by * WHEEL_DELTA;
        scroll_to(scroll - by);
        return 0;
    }
    case WM_GETOBJECT:
        if ((DWORD)data == (DWORD)OBJID_CLIENT) return LresultFromObject(&ids[0], key, (IUnknown *)&reader);
        break;
    case WM_DESTROY:
        for (int i = 0; i < FONT_COUNT; ++i) DeleteObject(fonts[i]);
        DeleteDC(memory);
        DeleteObject(bitmap);
        free(items);
        free(spare);
        panel = NULL;
        items = NULL;
        return 0;
    }
    return DefWindowProcW(hwnd, message, key, data);
}

/** Room for about a hundred controls, then each camera and each sound with its title. */
static int needed(UINT cameras) {
    return 136 + 2 * cameras + 2 * sound_count();
}

HWND panel_open(HWND parent, const Scene *world, Settings *changes) {
    WNDCLASSW wc = {
        .lpfnWndProc = events, .hInstance = GetModuleHandleW(NULL), .hCursor = LoadCursorW(NULL, IDC_ARROW),
        .lpszClassName = L"HeliographPanel"
    };
    scene = world;
    settings = changes;
    limit = needed(scene->header->cameras);
    items = calloc(limit, sizeof(*items));
    spare = calloc(limit, sizeof(*spare));
    memory = CreateCompatibleDC(NULL);
    if (!items || !spare || !memory || !RegisterClassW(&wc)) return NULL;
    SetBkMode(memory, TRANSPARENT);
    CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);     // a screen reader in another program reaches the panel through COM
    panel = CreateWindowExW(0, wc.lpszClassName, L"Heliograph controls", WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS, 0, 0,
                            panel_width(GetDpiForWindow(parent)), 0, parent, NULL, wc.hInstance, NULL);
    if (panel) rescale();
    return panel;
}

bool panel_reserve(UINT cameras) {
    int need = needed(cameras);
    if (need <= limit) return true;
    Item *a = realloc(items, need * sizeof(*a));
    if (!a) return false;
    items = a;
    Item *b = realloc(spare, need * sizeof(*b));
    if (!b) return false;
    spare = b;
    limit = need;
    return true;
}

void panel_sync(const PanelState *next) {
    if (!panel) return;
    state = *next;
    wcsncpy_s(status, ARRAYSIZE(status), next->status ? next->status : L"", _TRUNCATE);
    strncpy_s(chosen, ARRAYSIZE(chosen), next->chosen ? next->chosen : "", _TRUNCATE);
    refresh();
}
