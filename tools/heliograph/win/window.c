#include "gpu.h"
#include <windowsx.h>
#include <shellapi.h>
#include <stdio.h>
#include <stdlib.h>

static Scene scene;
static Settings settings;
static Shot now;
static HWND window, canvas, panel;
static wchar_t shaders[MAX_PATH];
static wchar_t **args;
static const wchar_t *output;
static UINT current, edition, look, still_slot, shown, samples, chosen = NO_OBJECT;
static bool flying, playing, dirty, closing, captured, rendered, still_done;
static bool shader_error, queue_full, requested;
static bool pinned, pin_new, sliding, clicked, hovering;
static View pinned_view;
static float pace, split = 0.5f;
static POINT cursor, pressed;
static int hover = -1;
static Motion pending;
static LARGE_INTEGER frequency, previous;
static wchar_t last_title[256], status[128];
static ULONGLONG next_watch, modified;

static const wchar_t *const modes[MODE_COUNT] = {L"Wireframe", L"Grey box", L"Fullbright", L"Textured", L"1997", L"Cinematic"};
static const char *const switches[SWITCH_COUNT] = {
    "textures", "wet", "wear", "salt", "relief", "flutes", "normals", "brushed", "bevels", "inlays", "decals", "debris",
    "colour", "slats", "clouds", "fog", "mist", "hdri", "ao", "glass", "scatter", "aces", "bloom", "glare", "focus", "far"
};
// The film and the lens glow work on light that's already there.
enum { FILM_ONLY = 1 << SW_ACES | 1 << SW_BLOOM | 1 << SW_GLARE };

static int32_t error(const wchar_t *action, HRESULT hr) {
    wchar_t text[512];
    swprintf_s(text, ARRAYSIZE(text), L"%ls (0x%08lX)", action, (unsigned long)hr);
    if (output) fwprintf(stderr, L"%ls\n", text);
    else MessageBoxW(window, text, L"Heliograph", MB_OK | MB_ICONERROR);
    return 0;
}

static void update_title(void) {
    wchar_t text[256], picture[64] = L"Preparing shaders", still[64] = L"";
    UINT saving = stills_active();
    HRESULT result = stills_result();
    if (FAILED(result)) swprintf_s(still, ARRAYSIZE(still), L" | Save failed (0x%08lX)", (unsigned long)result);
    else if (queue_full) wcscpy_s(still, ARRAYSIZE(still), saving ? L" | Queue full" : L" | Ready to retry");
    else if (stills_carving()) wcscpy_s(still, ARRAYSIZE(still), L" | Carving stone");
    else if (saving) swprintf_s(still, ARRAYSIZE(still), L" | Rendering %u", saving);
    else if (requested) wcscpy_s(still, ARRAYSIZE(still), L" | Saved");
    if (samples) {
        if (settings.mode < MODE_CLASSIC) wcscpy_s(picture, ARRAYSIZE(picture), modes[settings.mode]);
        else if (shown == DRAFT) swprintf_s(picture, ARRAYSIZE(picture), L"%ls, %.0f ms", modes[settings.mode], pace);
        else swprintf_s(picture, ARRAYSIZE(picture), L"%ls, %u samples", modes[settings.mode], samples);
    }
    if (playing && hover >= 0) swprintf_s(picture, ARRAYSIZE(picture), L"To %hs", scene.cameras[hover].title);
    swprintf_s(status, ARRAYSIZE(status), L"%ls%ls%ls", picture, shader_error ? L" | Shader error" : L"", still);
    swprintf_s(text, ARRAYSIZE(text), L"%hs%ls | %ls | Heliograph", scene.cameras[current].title, flying ? L", flight" : L"", status);
    if (wcscmp(last_title, text)) {
        wcscpy_s(last_title, ARRAYSIZE(last_title), text);
        SetWindowTextW(window, text);
    }
    if (panel) panel_sync(&(PanelState){
        .camera = current, .flying = flying, .pinned = pinned, .playing = playing, .status = status,
        .chosen = chosen == NO_OBJECT ? NULL : scene.slots[chosen].name
    });
}

static void visit(UINT camera) {
    current = camera;
    pending.reset = 1;
    hover = -1;
    hovering = true;
}

static void render(void) {
    queue_full = !stills_room();
    if (!queue_full) pending.save = 1;
    dirty = true;
}

static void pin(void) {
    pinned = !pinned;
    pin_new = pinned;
    split = 0.5f;
    gpu_pin(pinned);
    ++look;
    dirty = true;
}

static void play(bool on) {
    playing = on;
    if (on) visit(current);
    hover = -1;
    // The mouse is only followed in Play, so its last known spot can be anywhere.
    GetCursorPos(&cursor);
    ScreenToClient(canvas, &cursor);
}

static void arrange(void) {
    RECT r;
    GetClientRect(window, &r);
    int side = panel && IsWindowVisible(panel) ? panel_width(GetDpiForWindow(window)) : 0;
    if (side > r.right / 2) side = r.right / 2;
    SetWindowPos(canvas, NULL, 0, 0, r.right - side, r.bottom, SWP_NOZORDER | SWP_NOACTIVATE);
    if (panel) SetWindowPos(panel, NULL, r.right - side, 0, side, r.bottom, SWP_NOZORDER | SWP_NOACTIVATE);
    dirty = true;
}

static void show_panel(bool on) {
    ShowWindow(panel, on ? SW_SHOWNA : SW_HIDE);
    if (!on) SetFocus(canvas);
    arrange();
}

static LRESULT CALLBACK frame_events(HWND hwnd, UINT message, WPARAM key, LPARAM data) {
    switch (message) {
    case WM_CLOSE:
        closing = true;
        return 0;
    case WM_SIZE:
        if (canvas) arrange();
        return 0;
    case WM_SETFOCUS:
        SetFocus(canvas);
        return 0;
    case WM_ERASEBKGND:
        return 1;
    case WM_GETMINMAXINFO:
        ((MINMAXINFO *)data)->ptMinTrackSize = (POINT){640, 360};
        return 0;
    case WM_DPICHANGED: {
        const RECT *r = (const RECT *)data;
        SetWindowPos(hwnd, NULL, r->left, r->top, r->right - r->left, r->bottom - r->top, SWP_NOACTIVATE | SWP_NOZORDER);
        arrange();
        return 0;
    }
    case WM_PANEL:
        if (key == PANEL_CAMERA) visit((UINT)data);
        if (key == PANEL_RENDER) render();
        if (key == PANEL_PIN) pin();
        if (key == PANEL_PLAY) play(!playing);
        if (key == PANEL_LEAVE) SetFocus(canvas);
        dirty = true;
        return 0;
    }
    return DefWindowProcW(hwnd, message, key, data);
}

static float canvas_width(void) {
    RECT r;
    GetClientRect(canvas, &r);
    return r.right > 0 ? (float)r.right : 1;
}

static bool comparing(void) {
    return pinned && !memcmp(&pinned_view, &now.view, sizeof(View));
}

static void slide(float to) {
    split = min(0.98f, max(0.02f, to));
    ++look;
    dirty = true;
}

static void press(WPARAM key) {
    if (key >= '1' && key < '1' + MODE_COUNT) settings.mode = (UINT)key - '1';
    const LabCamera *camera = &scene.cameras[current];
    switch (key) {
    case VK_ESCAPE:
        if (playing) play(false);
        else if (chosen != NO_OBJECT) chosen = NO_OBJECT;
        else closing = true;
        break;
    case VK_HOME: visit(0); break;
    case VK_LEFT: visit(camera->left); break;
    case VK_RIGHT: visit(camera->right); break;
    case VK_DOWN: visit(camera->back); break;
    case VK_TAB: if (IsWindowVisible(panel)) SetFocus(panel); break;
    case VK_F1: show_panel(!IsWindowVisible(panel)); break;
    case VK_F5: render(); break;
    case 'C': pin(); break;
    case 'G': settings.greys = !settings.greys; break;
    case 'P': play(!playing); break;
    case VK_OEM_COMMA: slide(split - 0.02f); break;
    case VK_OEM_PERIOD: slide(split + 0.02f); break;
    }
    dirty = true;
}

static LRESULT CALLBACK canvas_events(HWND hwnd, UINT message, WPARAM key, LPARAM data) {
    POINT at = {GET_X_LPARAM(data), GET_Y_LPARAM(data)};
    switch (message) {
    case WM_PAINT:
        ValidateRect(hwnd, NULL);
        return 0;
    case WM_ERASEBKGND:
        return 1;
    case WM_KEYDOWN:
        if (!(data & (1L << 30)) || key == VK_OEM_COMMA || key == VK_OEM_PERIOD) press(key);
        return 0;
    case WM_SETCURSOR:
        if (LOWORD(data) != HTCLIENT) break;
        GetCursorPos(&at);
        ScreenToClient(hwnd, &at);
        SetCursor(LoadCursorW(NULL, playing ? hover >= 0 ? IDC_HAND : IDC_ARROW
            : sliding || (comparing() && labs(at.x - (LONG)(split * canvas_width())) < 7) ? IDC_SIZEWE : IDC_ARROW));
        return TRUE;
    case WM_LBUTTONDOWN:
        SetFocus(hwnd);
        cursor = pressed = at;
        SetCapture(hwnd);
        captured = true;
        sliding = !playing && comparing() && labs(at.x - (LONG)(split * canvas_width())) < 7;
        return 0;
    case WM_KILLFOCUS:
        pending = (Motion){.save = pending.save, .reset = pending.reset};
        if (captured) ReleaseCapture();
        return 0;
    case WM_CAPTURECHANGED:
        captured = sliding = false;
        return 0;
    case WM_LBUTTONUP:
        if (captured && !sliding && labs(at.x - pressed.x) + labs(at.y - pressed.y) < 4) clicked = true;
        if (captured) ReleaseCapture();
        cursor = at;
        return 0;
    case WM_MOUSEMOVE:
        hovering = playing;
        if (sliding) slide((float)at.x / canvas_width());
        else if (captured && !playing && labs(at.x - pressed.x) + labs(at.y - pressed.y) >= 4) {
            pressed = (POINT){-9999, -9999};   // from here on it's a drag, even if it ends where it began
            pending.drag_x += at.x - cursor.x;
            pending.drag_y += at.y - cursor.y;
            cursor = at;
        }
        if (playing) cursor = at;
        return 0;
    case WM_MOUSEWHEEL:
        if (!playing) pending.wheel += (float)GET_WHEEL_DELTA_WPARAM(key) / WHEEL_DELTA;
        return 0;
    }
    return DefWindowProcW(hwnd, message, key, data);
}

static bool create_windows(void) {
    HINSTANCE here = GetModuleHandleW(NULL);
    WNDCLASSW outer = {.lpfnWndProc = frame_events, .hInstance = here, .hCursor = LoadCursorW(NULL, IDC_ARROW), .lpszClassName = L"Heliograph"};
    WNDCLASSW inner = {.lpfnWndProc = canvas_events, .hInstance = here, .lpszClassName = L"HeliographPicture"};
    if (!RegisterClassW(&outer) || !RegisterClassW(&inner)) return false;
    UINT dpi = GetDpiForSystem();
    RECT rect = {0, 0, 1280 + panel_width(dpi), 720};
    AdjustWindowRectExForDpi(&rect, WS_OVERLAPPEDWINDOW, FALSE, 0, dpi);
    window = CreateWindowExW(0, outer.lpszClassName, L"Heliograph", WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN,
        CW_USEDEFAULT, CW_USEDEFAULT, rect.right - rect.left, rect.bottom - rect.top, NULL, NULL, here, NULL);
    if (!window) return false;
    canvas = CreateWindowExW(0, inner.lpszClassName, L"Picture", WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS, 0, 0, 1280, 720, window, NULL, here, NULL);
    panel = canvas ? panel_open(window, &scene, &settings) : NULL;
    if (!panel) return false;
    ShowWindow(panel, SW_SHOWNA);
    // The window isn't on screen yet, so IsWindowVisible would say no to the panel.
    RECT r;
    GetClientRect(window, &r);
    int side = panel_width(GetDpiForWindow(window));
    SetWindowPos(canvas, NULL, 0, 0, r.right - side, r.bottom, SWP_NOZORDER | SWP_NOACTIVATE);
    SetWindowPos(panel, NULL, r.right - side, 0, side, r.bottom, SWP_NOZORDER | SWP_NOACTIVATE);
    return true;
}

/** Turns switches on or off from a list such as "glass,wet". */
static bool set_switches(const wchar_t *list, bool on) {
    while (*list) {
        size_t length = wcscspn(list, L",");
        UINT i = 0;
        for (; i < SWITCH_COUNT; ++i) {
            wchar_t name[24];
            swprintf_s(name, ARRAYSIZE(name), L"%hs", switches[i]);
            if (wcslen(name) == length && !wcsncmp(name, list, length)) break;
        }
        if (i == SWITCH_COUNT) return false;
        settings.switches = on ? settings.switches | 1u << i : settings.switches & ~(1u << i);
        list += length + (list[length] == L',');
    }
    return true;
}

int32_t hg_open(Camera *camera) {
    int argc;
    args = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!args) return error(L"Cannot read the command line.", HRESULT_FROM_WIN32(GetLastError()));
    const wchar_t *asked_view = NULL, *asked_mode = NULL, *with = L"", *without = L"";
    const struct { const wchar_t *name; const wchar_t **value; } options[] = {
        {L"--render", &output}, {L"--camera", &asked_view}, {L"--mode", &asked_mode}, {L"--with", &with}, {L"--without", &without}
    };
    for (int i = 1; i < argc; i += 2) {
        UINT o = 0;
        while (o < ARRAYSIZE(options) && wcscmp(args[i], options[o].name)) ++o;
        if (o == ARRAYSIZE(options) || i + 1 == argc || !*args[i + 1]) {
            fwprintf(stderr, L"Usage: Heliograph.exe [--render picture.png] [--camera name] [--mode cinematic|1997] [--with glass,wet] [--without fog]\n");
            return 0;
        }
        *options[o].value = args[i + 1];
    }

    wchar_t folder[MAX_PATH], path[MAX_PATH], lights[MAX_PATH];
    DWORD length = GetModuleFileNameW(NULL, folder, ARRAYSIZE(folder));
    wchar_t *name = length && length < ARRAYSIZE(folder) ? wcsrchr(folder, L'\\') : NULL;
    if (!name) return error(L"Cannot locate Heliograph.", E_FAIL);
    *name = 0;
    if (_snwprintf_s(shaders, ARRAYSIZE(shaders), _TRUNCATE, L"%ls\\shaders", folder) < 0 ||
        _snwprintf_s(path, ARRAYSIZE(path), _TRUNCATE, L"%ls\\target\\lab.bin", folder) < 0 ||
        _snwprintf_s(lights, ARRAYSIZE(lights), _TRUNCATE, L"%ls\\lights.txt", folder) < 0)
        return error(L"Heliograph's path is too long.", E_FAIL);
    modified = shaders_stamp(shaders);
    if (!modified) return error(L"Put the shaders folder beside Heliograph.exe.", HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND));
    HRESULT hr = lab_open(&scene, path);
    if (FAILED(hr)) return error(L"Cannot load the scene. Delete target\\lab.bin and start Heliograph again.", hr);

    settings = (Settings){.mode = MODE_CINEMATIC, .switches = scene.header->switches, .stop = 1.4f, .halo = 0.048f, .rays = 0.036f};
    if (!set_switches(with, true) || !set_switches(without, false)) return error(L"Unknown switch.", E_INVALIDARG);
    if (asked_mode) {
        UINT m = 0;
        while (m < MODE_COUNT && _wcsicmp(asked_mode, modes[m])) ++m;
        if (m == MODE_COUNT || (output && m < MODE_CLASSIC)) return error(L"Unknown mode. Finished pictures are Cinematic or 1997.", E_INVALIDARG);
        settings.mode = m;
    }
    if (asked_view) {
        for (current = 0; current < scene.header->cameras; ++current) {
            wchar_t id[48];
            swprintf_s(id, ARRAYSIZE(id), L"%hs", scene.cameras[current].name);
            if (!wcscmp(id, asked_view)) break;
        }
        if (current == scene.header->cameras) return error(L"There is no camera with that name.", E_INVALIDARG);
    }
    *camera = scene.cameras[current].pose;

    hr = desk_open(&scene, lights);
    if (FAILED(hr)) error(L"Cannot read lights.txt, so every light is at its normal strength.", hr);
    if (!output && !create_windows()) return error(L"Cannot open the window.", HRESULT_FROM_WIN32(GetLastError()));
    hr = gpu_open(canvas, &scene, shaders);
    if (hr == DXGI_ERROR_UNSUPPORTED) return error(L"Heliograph needs a graphics card with DirectX Raytracing 1.1.", hr);
    if (FAILED(hr)) return error(L"Cannot start Direct3D 12.", hr);
    hr = stills_open(&scene, folder, window != NULL);
    if (FAILED(hr)) return error(L"Cannot start the PNG writer.", hr);
    if (window) {
        ShowWindow(window, SW_SHOW);
        SetFocus(canvas);
        update_title();
    }
    QueryPerformanceFrequency(&frequency);
    QueryPerformanceCounter(&previous);
    dirty = true;
    return 1;
}

static int down(int key) {
    return (GetKeyState(key) & 0x8000) != 0;
}

static int32_t shaders_failed(HRESULT hr) {
    if (hr == HRESULT_FROM_WIN32(ERROR_MOD_NOT_FOUND))
        return error(L"Copy dxcompiler.dll and dxil.dll from the Windows SDK into the target folder. README.md has the command.", hr);
    return error(L"The shaders don't compile.", hr);
}

/** Takes over new shaders and starts on edited ones. Returns false when there are none to draw with. */
static bool watch_shaders(void) {
    HRESULT hr = shaders_poll();
    if (hr == S_OK) {
        shader_error = false;
        ++edition;
        dirty = true;
    } else if (FAILED(hr)) {
        shader_error = true;
        if (!shaders_ready()) {
            shaders_failed(hr);
            return false;
        }
    }
    ULONGLONG tick = GetTickCount64();
    if (tick < next_watch) return true;
    next_watch = tick + 250;
    ULONGLONG stamp = shaders_stamp(shaders);
    if (stamp && stamp != modified && shaders_start(shaders) == S_OK) modified = stamp;
    return true;
}

/** Brings the picture up to date with the panel, and works out how much of it has to be traced again. */
static HRESULT settle(void) {
    static UINT highlighted;
    static bool begun;
    Settings *old = &now.settings;
    float gain[LAYER_MAX][4];
    desk_gains(flying ? UINT_MAX : current, gain);
    bool quick = settings.mode == MODE_FULLBRIGHT || settings.mode == MODE_TEXTURED;
    UINT object = chosen == NO_OBJECT ? NO_OBJECT : lab_object(&scene, chosen, settings.switches, settings.study);
    if (!begun || old->switches != settings.switches || old->study != settings.study) TRY(world_show(WORLD_VIEW, settings.switches, settings.study));
    bool light = !begun || (old->switches ^ settings.switches) & ~(UINT)FILM_ONLY || old->study != settings.study || old->mode != settings.mode ||
        old->metres != settings.metres || old->stop != settings.stop || old->rotation != settings.rotation || now.focus != scene.cameras[current].focus;
    bool changed = memcmp(old, &settings, sizeof(settings)) || memcmp(now.gain, gain, sizeof(gain));
    if (light || (quick && (memcmp(now.gain, gain, sizeof(gain)) || highlighted != object))) ++edition;
    else if (changed || highlighted != object) ++look;
    if (light || changed || highlighted != object) dirty = true;
    begun = true;
    highlighted = object;
    gpu_choose(object);
    now.settings = settings;
    now.focus = scene.cameras[current].focus;
    now.name = flying ? "flight" : scene.cameras[current].name;
    memcpy(now.gain, gain, sizeof(gain));
    return S_OK;
}

/** Where a click at this spot leads in Play, or -1. Otherwise only what it hits. */
static int link_at(POINT at, UINT *slot) {
    RECT r;
    GetClientRect(canvas, &r);
    float x = (float)at.x / max(1, r.right), y = (float)at.y / max(1, r.bottom);
    UINT object = NO_OBJECT;
    *slot = NO_OBJECT;
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return -1;
    if (playing) {
        const LabCamera *c = &scene.cameras[current];
        UINT to = y > 0.9f ? c->back : x < 0.07f ? c->left : x > 0.93f ? c->right : current;
        if (to != current) return (int)to;
    }
    if (FAILED(gpu_pick(&now, x, y, &object)) || object == NO_OBJECT) return -1;
    for (UINT i = 0; i < scene.header->slots && *slot == NO_OBJECT; ++i)
        if (lab_object(&scene, i, settings.switches, settings.study) == object) *slot = i;
    for (UINT i = 0; playing && i < scene.header->links; ++i)
        if (scene.links[i].camera == current && scene.links[i].slot == *slot) return (int)scene.links[i].to;
    return -1;
}

static void point(void) {
    UINT slot;
    if (clicked) {
        int to = link_at(cursor, &slot);
        if (playing && to >= 0) visit((UINT)to);
        if (!playing) chosen = slot == chosen ? NO_OBJECT : slot;
        dirty = true;
    } else if (hovering && playing) {
        int to = link_at(cursor, &slot);
        if (to != hover) PostMessageW(canvas, WM_SETCURSOR, (WPARAM)canvas, MAKELPARAM(HTCLIENT, WM_MOUSEMOVE));
        hover = to;
    }
    clicked = hovering = false;
}

static void describe(Screen *screen, bool visible) {
    const Shot *shot = stills_next();
    *screen = (Screen){
        .draft = visible ? gpu_rows(DRAFT) : 0, .full = visible ? gpu_rows(FULL) : 0, .still = shot ? gpu_rows(STILL) : 0,
        .mode = settings.mode, .still_mode = shot ? shot->settings.mode : MODE_CINEMATIC, .edition = edition, .look = look
    };
}

/** Returns 1 when there's something to draw, 0 to close and -1 when something broke. */
int32_t hg_poll(uint32_t busy, Motion *motion, Camera *camera, Screen *screen) {
    HRESULT hr;
    if (output) {
        static bool asked;
        if (rendered) return 0;
        *motion = (Motion){0};
        if (!shaders_ready()) {
            WaitForSingleObject(shaders_thread(), INFINITE);
            hr = shaders_poll();
            if (hr != S_OK) return shaders_failed(hr) - 1;
        }
        if (!asked) {
            asked = true;
            motion->save = 1;
            hr = settle();
        } else {
            hr = stills_prepare();
            if (SUCCEEDED(hr) && stills_carving()) {
                WaitForSingleObject(refine_handle(), INFINITE);
                hr = stills_prepare();
            }
        }
        if (FAILED(hr)) return error(L"Cannot build the scene.", hr) - 1;
        describe(screen, false);
        return 1;
    }
    for (;;) {
        MSG msg;
        while (PeekMessageW(&msg, NULL, 0, 0, PM_REMOVE)) {
            if (msg.message == WM_QUIT) closing = true;
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
            if (pending.save || pending.reset) break;
        }
        if (closing) return 0;
        if (!watch_shaders()) return -1;

        RECT rect;
        GetClientRect(canvas, &rect);
        bool visible = !IsIconic(window) && rect.right > 0 && rect.bottom > 0;
        if (visible) {
            static LONG wide, high;
            if (wide != rect.right || high != rect.bottom) pinned = false;
            wide = rect.right;
            high = rect.bottom;
            hr = gpu_resize(rect.right, rect.bottom, settings.mode == MODE_CLASSIC && settings.old);
            if (FAILED(hr)) return error(L"Cannot resize the picture.", hr) - 1;
            if (hr == S_OK) {
                ++edition;
                dirty = true;
            }
            if (GetFocus() == canvas && !playing) {
                pending.forward = (float)(down('W') - down('S'));
                pending.right = (float)(down('D') - down('A'));
                pending.climb = (float)(down('E') - down('Q'));
                pending.fast = down(VK_SHIFT);
            }
        }
        bool moving = pending.forward || pending.right || pending.climb || pending.drag_x || pending.drag_y || pending.wheel;
        if (shaders_ready()) {
            if (visible && samples) point();
            if (pending.reset) flying = false;
            else if (moving) flying = true;
            hr = settle();
            if (SUCCEEDED(hr)) hr = stills_prepare();
            if (FAILED(hr)) return error(L"Cannot build the scene.", hr) - 1;
        }
        if (shaders_ready() && ((visible && (busy || dirty || moving || pending.reset)) || stills_next())) {
            LARGE_INTEGER tick;
            QueryPerformanceCounter(&tick);
            pending.seconds = (float)((double)(tick.QuadPart - previous.QuadPart) / frequency.QuadPart);
            previous = tick;
            if (visible) {
                pending.drag_x /= rect.right;
                pending.drag_y /= rect.right;
            }
            if (pending.reset) *camera = scene.cameras[current].pose;
            *motion = pending;
            pending = (Motion){0};
            dirty = false;
            describe(screen, visible);
            return 1;
        }
        update_title();
        HANDLE waits[2];
        DWORD count = 0;
        if (shaders_thread()) waits[count++] = shaders_thread();
        if (stills_carving()) waits[count++] = refine_handle();
        MsgWaitForMultipleObjectsEx(count, waits, 250, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
        QueryPerformanceCounter(&previous);
    }
}

/** Asks for a finished picture of this view. It's traced between the window's own frames. */
void hg_request(const View *v) {
    Shot shot = now;
    shot.view = *v;
    if (shot.settings.mode != MODE_CLASSIC) shot.settings.mode = MODE_CINEMATIC;
    stills_queue(&shot);
    requested = dirty = true;
}

int32_t hg_begin(const View *v) {
    now.view = *v;
    if (pin_new) pinned_view = *v;
    gpu_split(comparing() ? split : 0);
    HRESULT hr = gpu_begin();
    return SUCCEEDED(hr) ? 1 : error(L"Cannot start a frame.", hr);
}

int32_t hg_trace(uint32_t target, uint32_t sample, uint32_t row, uint32_t rows) {
    HRESULT hr = gpu_trace(target, target == STILL ? stills_next() : &now, sample, row, rows);
    return SUCCEEDED(hr) ? 1 : error(L"Cannot trace the picture.", hr);
}

void hg_clean(uint32_t target, uint32_t count, uint32_t pass, uint32_t row, uint32_t rows) {
    gpu_clean(target, count, pass, row, rows);
}

void hg_show(uint32_t target, uint32_t count) {
    if (target == STILL) {
        still_slot = stills_slot();
        still_done = gpu_show(target, stills_next(), count, still_slot);
        return;
    }
    shown = target;
    samples = count;
    gpu_show(target, &now, count, 0);
    if (pin_new) {
        // That picture is the one that was kept. The next one shows it beside the live one.
        pin_new = false;
        ++look;
        dirty = true;
    }
}

/** Returns how long the card took in milliseconds, or -1 when it failed. */
float hg_submit(void) {
    float took = 0;
    HRESULT hr = gpu_submit(&took);
    if (SUCCEEDED(hr) && still_done) {
        still_done = false;
        if (output) {
            hr = gpu_save(still_slot, output);
            rendered = true;
        }
        if (SUCCEEDED(hr)) hr = stills_traced();
        if (!stills_next()) gpu_free_still();
    }
    if (FAILED(hr)) return (float)error(output ? L"Cannot render to the requested PNG." : L"Cannot draw the picture.", hr) - 1;
    if (!window) return took;
    // A new title every frame would flicker, and nobody could read it.
    static ULONGLONG next_title;
    ULONGLONG tick = GetTickCount64();
    pace = took;
    if (tick >= next_title) {
        next_title = tick + 200;
        update_title();
    }
    return took;
}

void hg_close(void) {
    stills_close();
    gpu_close();
    desk_close();
    lab_close(&scene);
    if (window) DestroyWindow(window);
    if (args) LocalFree(args);
}
