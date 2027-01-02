#include "native.h"
#include <windowsx.h>
#include <shellapi.h>
#include <stdio.h>

static const wchar_t title[] = L"Roughness & metal | Heliograph";
static HWND window;
static wchar_t shader[MAX_PATH];
static wchar_t **args;
static const wchar_t *output;
static bool dirty, closing, captured, rendered;
static POINT cursor;
static Motion pending;
static LARGE_INTEGER frequency, previous;
static ULONGLONG next_watch, modified;

static int32_t error(const wchar_t *action, HRESULT hr) {
    wchar_t text[512];
    swprintf_s(text, ARRAYSIZE(text), L"%ls (0x%08lX)", action, (unsigned long)hr);
    if (output) fwprintf(stderr, L"%ls\n", text);
    else MessageBoxW(window, text, L"Heliograph", MB_OK | MB_ICONERROR);
    return 0;
}

static LRESULT CALLBACK events(HWND hwnd, UINT message, WPARAM key, LPARAM data) {
    switch (message) {
    case WM_CLOSE:
        closing = true;
        return 0;
    case WM_PAINT:
        ValidateRect(hwnd, NULL);
        dirty = true;
        return 0;
    case WM_SIZE:
        dirty = true;
        return 0;
    case WM_DPICHANGED: {
        const RECT *r = (const RECT *)data;
        SetWindowPos(hwnd, NULL, r->left, r->top, r->right - r->left, r->bottom - r->top,
                     SWP_NOACTIVATE | SWP_NOZORDER);
        return 0;
    }
    case WM_KEYDOWN:
        if (key == VK_ESCAPE) closing = true;
        if (key == VK_HOME) pending.reset = 1;
        return 0;
    case WM_LBUTTONDOWN:
        cursor = (POINT){GET_X_LPARAM(data), GET_Y_LPARAM(data)};
        SetCapture(hwnd);
        captured = true;
        return 0;
    case WM_KILLFOCUS:
        pending = (Motion){0};
        if (captured) ReleaseCapture();
        return 0;
    case WM_CAPTURECHANGED:
        captured = false;
        return 0;
    case WM_LBUTTONUP:
        if (captured) ReleaseCapture();
        return 0;
    case WM_MOUSEMOVE:
        if (captured) {
            POINT p = {GET_X_LPARAM(data), GET_Y_LPARAM(data)};
            pending.drag_x += p.x - cursor.x;
            pending.drag_y += p.y - cursor.y;
            cursor = p;
        }
        return 0;
    case WM_MOUSEWHEEL:
        pending.wheel += (float)GET_WHEEL_DELTA_WPARAM(key) / WHEEL_DELTA;
        return 0;
    }
    return DefWindowProcW(hwnd, message, key, data);
}

static HWND create_window(void) {
    WNDCLASSW wc = {
        .lpfnWndProc = events,
        .hInstance = GetModuleHandleW(NULL),
        .hCursor = LoadCursorW(NULL, IDC_ARROW),
        .lpszClassName = L"Heliograph"
    };
    if (!RegisterClassW(&wc)) return NULL;
    RECT rect = {0, 0, 1280, 720};
    AdjustWindowRectExForDpi(&rect, WS_OVERLAPPEDWINDOW, FALSE, 0, GetDpiForSystem());
    return CreateWindowExW(0, wc.lpszClassName, title, WS_OVERLAPPEDWINDOW,
        CW_USEDEFAULT, CW_USEDEFAULT, rect.right - rect.left, rect.bottom - rect.top,
        NULL, NULL, wc.hInstance, NULL);
}

static ULONGLONG shader_time(void) {
    WIN32_FILE_ATTRIBUTE_DATA info;
    if (!GetFileAttributesExW(shader, GetFileExInfoStandard, &info)) return 0;
    FILETIME t = info.ftLastWriteTime;
    return ((ULONGLONG)t.dwHighDateTime << 32) | t.dwLowDateTime;
}

int32_t hg_open(const Vertex *mesh, size_t vertices, uint32_t sphere_vertices,
                const Instance *objects, size_t count, uint32_t spheres) {
    int argc;
    args = CommandLineToArgvW(GetCommandLineW(), &argc);
    if (!args) return error(L"Cannot read the command line.", HRESULT_FROM_WIN32(GetLastError()));
    if (argc == 3 && !wcscmp(args[1], L"--render") && *args[2]) {
        output = args[2];
    } else if (argc != 1) {
        fwprintf(stderr, L"Usage: Heliograph.exe [--render picture.png]\n");
        return 0;
    }

    DWORD length = GetModuleFileNameW(NULL, shader, ARRAYSIZE(shader));
    if (!length || length >= ARRAYSIZE(shader)) return error(L"Cannot locate Heliograph.", E_FAIL);
    wchar_t *name = wcsrchr(shader, L'\\');
    if (!name || (size_t)(name - shader) + 1 + ARRAYSIZE(L"preview.hlsl") > ARRAYSIZE(shader))
        return error(L"Shader path is too long.", E_FAIL);
    wcscpy_s(name + 1, ARRAYSIZE(shader) - (name + 1 - shader), L"preview.hlsl");
    modified = shader_time();
    if (!modified) return error(L"Put preview.hlsl beside Heliograph.exe.", HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND));

    if (!output) {
        window = create_window();
        if (!window) return error(L"Cannot open the window.", HRESULT_FROM_WIN32(GetLastError()));
    }
    Scene scene = {mesh, vertices, sphere_vertices, objects, count, spheres};
    HRESULT hr = gpu_open(window, &scene, shader);
    if (FAILED(hr)) return error(L"Cannot start the Direct3D 12 preview.", hr);
    if (window) ShowWindow(window, SW_SHOW);
    QueryPerformanceFrequency(&frequency);
    QueryPerformanceCounter(&previous);
    dirty = true;
    return 1;
}

static int down(int key) {
    return (GetKeyState(key) & 0x8000) != 0;
}

int32_t hg_poll(Motion *motion) {
    if (output) {
        *motion = (Motion){0};
        return !rendered;
    }
    for (;;) {
        MSG msg;
        while (PeekMessageW(&msg, NULL, 0, 0, PM_REMOVE)) {
            if (msg.message == WM_QUIT) closing = true;
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
        if (closing) return 0;

        RECT rect;
        GetClientRect(window, &rect);
        if (!IsIconic(window) && rect.right > 0 && rect.bottom > 0) {
            ULONGLONG now = GetTickCount64();
            if (now >= next_watch) {
                next_watch = now + 250;
                ULONGLONG stamp = shader_time();
                if (stamp && stamp != modified) {
                    modified = stamp;
                    HRESULT hr = gpu_reload(shader);
                    SetWindowTextW(window, SUCCEEDED(hr) ? title : L"Shader error | Heliograph");
                    dirty = true;
                }
            }
            if (GetFocus() == window) {
                pending.forward = (float)(down('W') - down('S'));
                pending.right = (float)(down('D') - down('A'));
                pending.climb = (float)(down('E') - down('Q'));
                pending.fast = down(VK_SHIFT);
            }
            if (dirty || pending.forward || pending.right || pending.climb ||
                pending.drag_x || pending.drag_y || pending.wheel || pending.reset) {
                LARGE_INTEGER tick;
                QueryPerformanceCounter(&tick);
                pending.seconds = (float)((double)(tick.QuadPart - previous.QuadPart) / frequency.QuadPart);
                previous = tick;
                pending.drag_x /= rect.right;
                pending.drag_y /= rect.right;
                *motion = pending;
                pending = (Motion){0};
                dirty = false;
                return 1;
            }
        }
        MsgWaitForMultipleObjectsEx(0, NULL, 250, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
        QueryPerformanceCounter(&previous);
    }
}

int32_t hg_draw(const View *camera) {
    RECT rect = {0, 0, 1280, 720};
    if (window) GetClientRect(window, &rect);
    HRESULT hr = gpu_draw(camera, rect.right, rect.bottom, output);
    if (FAILED(hr)) return error(output ? L"Cannot render to the requested PNG." : L"Cannot draw the preview.", hr);
    rendered = true;
    return 1;
}

void hg_close(void) {
    gpu_close();
    if (window) DestroyWindow(window);
    if (args) LocalFree(args);
}
