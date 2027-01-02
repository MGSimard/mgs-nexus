#include "native.h"
#include <objbase.h>
#include <shellapi.h>
#include <wincodec.h>
#include <stdio.h>
#include <stdlib.h>

// What Blood needs from Windows to read a scene, build its file and carve its stone again for one picture.

enum { START_RUN, START_BUILD, START_REFINE, START_RELOAD, START_SERVED };

static wchar_t home[MAX_PATH], textures[MAX_PATH], target[MAX_PATH], draft[MAX_PATH + 4];
wchar_t project[MAX_PATH], scene_path[MAX_PATH], project_event[80];
static wchar_t source_dir[MAX_PATH], override_file[MAX_PATH];
static bool building, rendering;

bool project_open(const wchar_t *file) {
    wchar_t full[MAX_PATH], *base;
    DWORD n = GetFullPathNameW(file, MAX_PATH, full, &base);
    if (!n || n >= MAX_PATH || !base || n < 7 || _wcsicmp(full + n - 6, L".helio") ||
        GetFileAttributesW(full) == INVALID_FILE_ATTRIBUTES) return false;
    wcscpy_s(project, MAX_PATH, full);
    CharLowerBuffW(full, n);
    UINT64 key = 14695981039346656037ull;
    for (DWORD i = 0; i < n; ++i) key = (key ^ full[i]) * 1099511628211ull;
    swprintf_s(project_event, 80, L"Local\\Heliograph-%016llx", key);
    wcscpy_s(source_dir, MAX_PATH, project);
    source_dir[base - full - 1] = 0;
    return _snwprintf_s(scene_path, MAX_PATH, _TRUNCATE, L"%ls\\target\\scene-%016llx.bin", home, key) >= 0;
}

static Scene packed;
static HANDLE file = INVALID_HANDLE_VALUE;
static bool broken, reloading;

static ULONGLONG stamp_of(const WIN32_FIND_DATAW *entry) {
    return (ULONGLONG)entry->ftLastWriteTime.dwHighDateTime << 32 | entry->ftLastWriteTime.dwLowDateTime;
}
/** When the newest file here changed, looking into folders too. 0 when there's nothing. */
static ULONGLONG newest(const wchar_t *folder, const wchar_t *pattern) {
    wchar_t path[MAX_PATH];
    WIN32_FIND_DATAW entry;
    ULONGLONG latest = 0;
    if (_snwprintf_s(path, ARRAYSIZE(path), _TRUNCATE, L"%ls\\%ls", folder, pattern) < 0) return 0;
    HANDLE list = FindFirstFileW(path, &entry);
    if (list == INVALID_HANDLE_VALUE) return 0;
    do {
        ULONGLONG at = stamp_of(&entry);
        if (entry.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) {
            if (*entry.cFileName == L'.' || _snwprintf_s(path, ARRAYSIZE(path), _TRUNCATE, L"%ls\\%ls", folder, entry.cFileName) < 0) continue;
            at = newest(path, L"*");
        }
        if (at > latest) latest = at;
    } while (FindNextFileW(list, &entry));
    FindClose(list);
    return latest;
}

/** `--refine <output> <scene>` and nine numbers for the camera. win/refine.c writes them. */
static bool read_view(wchar_t **args, int count, View *view) {
    if (count != 13 || wcscpy_s(target, ARRAYSIZE(target), args[2])) return false;
    for (int i = 0; i < 9; ++i) ((float *)view)[i] = wcstof(args[4 + i], NULL);
    return view->focal > 0;
}

/** Decides what this start is for: the app, the app after building its scene, or stone for one picture. */
int32_t hg_start(View *view) {
    DWORD length = GetModuleFileNameW(NULL, home, ARRAYSIZE(home));
    wchar_t *name = length && length < ARRAYSIZE(home) ? wcsrchr(home, L'\\') : NULL;
    if (!name) return -1;
    wchar_t program[MAX_PATH];
    wcscpy_s(program, ARRAYSIZE(program), name + 1);
    *name = 0;
    if (_snwprintf_s(textures, ARRAYSIZE(textures), _TRUNCATE, L"%ls\\textures", home) < 0 ||
        _snwprintf_s(target, ARRAYSIZE(target), _TRUNCATE, L"%ls\\target\\lab.bin", home) < 0) return -1;
    int count;
    wchar_t **args = CommandLineToArgvW(GetCommandLineW(), &count);
    if (!args) return -1;
    wchar_t root[MAX_PATH];
    if (_snwprintf_s(root, MAX_PATH, _TRUNCATE, L"%ls\\lab\\lab.helio", home) < 0) return -1;
    if (count == 2 && !wcscmp(args[1], L"mcp")) {
        LocalFree(args);
        project_open(root);
        return mcp_serve(home) ? -1 : START_SERVED;
    }
    if (count > 2 && !wcscmp(args[1], L"--packed")) {
        if (count < 5 || wcscmp(args[3], L"--render") || wcslen(args[2]) >= MAX_PATH) return -1;
        wcscpy_s(scene_path, MAX_PATH, args[2]);
        LocalFree(args);
        return START_RUN;
    }
    bool refine = args && count > 1 && !wcscmp(args[1], L"--refine"), planned = refine && read_view(args, count, view);
    if (refine) {
        wchar_t scene[MAX_PATH];
        swprintf_s(scene, ARRAYSIZE(scene), L"%ls\\target\\lab.bin", home);
        bool ok = planned && SUCCEEDED(lab_open(&packed, *args[3] ? args[3] : scene));
        LocalFree(args);
        return ok ? START_REFINE : -1;
    }
    bool reload = count >= 3 && !wcscmp(args[1], L"--reload");
    building = count == 3 && !wcscmp(args[1], L"build");
    rendering = count >= 3 && !wcscmp(args[1], L"render");
    bool explicit_file = count == 2 && args[1][0] != '-';
    if (!project_open(reload && count >= 4 ? args[3] : building || rendering ? args[2] : explicit_file ? args[1] : root)) return -1;
    if (reload) {
        if (count > 5 || wcslen(args[2]) >= MAX_PATH || (count == 5 && (wcslen(args[4]) >= MAX_PATH || wcscpy_s(override_file, MAX_PATH, args[4])))) return -1;
        reloading = !wcscpy_s(target, ARRAYSIZE(target), args[2]);
        LocalFree(args);
        return reloading ? START_RELOAD : -1;
    }
    LocalFree(args);
    if (building || rendering || explicit_file) {
        wcscpy_s(target, MAX_PATH, scene_path);
        return building ? START_RELOAD : START_BUILD;
    }
    wcscpy_s(scene_path, MAX_PATH, target);
    // The program makes the shapes, so a new one makes the file again too.
    ULONGLONG built = newest(home, L"target\\lab.bin");
    return built > newest(home, program) && built > newest(home, L"lab") && built > newest(textures, L"*") ? START_RUN : START_BUILD;
}

void hg_start_fail(const uint8_t *what, size_t length) {
    if (reloading) {
        FILE *out;
        if (!_wfopen_s(&out, target, L"wb")) {
            fwrite(what, 1, length, out);
            fclose(out);
        }
        return;
    }
    wchar_t text[1024];
    int count = MultiByteToWideChar(CP_UTF8, 0, (const char *)what, (int)length, text, ARRAYSIZE(text) - 1);
    text[count] = 0;
    if (building || rendering || wcsstr(GetCommandLineW(), L"--benchmark") || wcsstr(GetCommandLineW(), L"--flight") || wcsstr(GetCommandLineW(), L"--render") || wcsstr(GetCommandLineW(), L"--refine")) fwprintf(stderr, L"%ls\n", text);
    else MessageBoxW(NULL, text, L"Heliograph", MB_OK | MB_ICONERROR);
}

static HRESULT open_picture(IWICImagingFactory **factory, const wchar_t *path, IWICBitmapFrameDecode **frame) {
    IWICBitmapDecoder *decoder = NULL;
    HRESULT hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER, &IID_IWICImagingFactory, (void **)factory);
    if (SUCCEEDED(hr)) hr = IWICImagingFactory_CreateDecoderFromFilename(*factory, path, NULL, GENERIC_READ, WICDecodeMetadataCacheOnDemand, &decoder);
    if (SUCCEEDED(hr)) hr = IWICBitmapDecoder_GetFrame(decoder, 0, frame);
    if (decoder) IWICBitmapDecoder_Release(decoder);
    return hr;
}
static HRESULT scale_picture(IWICImagingFactory *factory, IWICBitmapFrameDecode *frame, UINT width, UINT height, UINT size, BYTE *pixels) {
    IWICFormatConverter *plain = NULL;
    IWICBitmapScaler *scaled = NULL;
    HRESULT hr = IWICImagingFactory_CreateFormatConverter(factory, &plain);
    if (SUCCEEDED(hr)) hr = IWICFormatConverter_Initialize(plain, (IWICBitmapSource *)frame, &GUID_WICPixelFormat32bppRGBA,
                                                           WICBitmapDitherTypeNone, NULL, 0, WICBitmapPaletteTypeCustom);
    if (SUCCEEDED(hr)) hr = IWICImagingFactory_CreateBitmapScaler(factory, &scaled);
    if (SUCCEEDED(hr)) hr = IWICBitmapScaler_Initialize(scaled, (IWICBitmapSource *)plain, width, height, WICBitmapInterpolationModeHighQualityCubic);
    if (SUCCEEDED(hr)) hr = IWICBitmapScaler_CopyPixels(scaled, NULL, width * 4, size, pixels);
    if (scaled) IWICBitmapScaler_Release(scaled);
    if (plain) IWICFormatConverter_Release(plain);
    return hr;
}

/** A name from Helio as a path, which starts in this folder. */
static bool path_of(const wchar_t *folder, const uint8_t *name, size_t length, wchar_t path[MAX_PATH]) {
    wchar_t text[MAX_PATH];
    int count = length ? MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, (const char *)name, (int)length, text, MAX_PATH - 1) : 0;
    text[count] = 0;
    for (wchar_t *c = text; *c; ++c) if (*c == L'/') *c = L'\\';
    return count && _snwprintf_s(path, MAX_PATH, _TRUNCATE, L"%ls\\%ls", folder, text) >= 0;
}

// Blood calls these two from several threads at once.
/** Only the size when there are no `pixels`. */
static bool picture(const uint8_t *name, size_t length, UINT size[2], BYTE *pixels, size_t bytes) {
    wchar_t path[MAX_PATH];
    IWICImagingFactory *factory = NULL;
    IWICBitmapFrameDecode *frame = NULL;
    bool local = length > 4 && !memcmp(name, "lab/", 4);
    if (local ? !path_of(source_dir, name + 4, length - 4, path) : !path_of(textures, name, length, path)) return false;
    HRESULT init = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    HRESULT hr = open_picture(&factory, path, &frame);
    if (SUCCEEDED(hr)) hr = pixels ? scale_picture(factory, frame, size[0], size[1], (UINT)bytes, pixels)
                                   : IWICBitmapFrameDecode_GetSize(frame, &size[0], &size[1]);
    if (frame) IWICBitmapFrameDecode_Release(frame);
    if (factory) IWICImagingFactory_Release(factory);
    if (SUCCEEDED(init)) CoUninitialize();
    return SUCCEEDED(hr);
}
int32_t hg_image_size(const uint8_t *name, size_t length, uint32_t *size, size_t count) {
    return count == 2 && picture(name, length, size, NULL, 0) && size[0] && size[1];
}
int32_t hg_image(const uint8_t *name, size_t length, uint32_t width, uint32_t height, uint8_t *pixels, size_t size) {
    return size && size == (size_t)width * height * 4 && picture(name, length, (UINT[2]){width, height}, pixels, size);
}

/** A Helio file from inside the packed scene, or NULL. */
static const char *packed_text(const uint8_t *name, size_t length, UINT *size) {
    const char *text = (const char *)(packed.files + packed.header->files);
    for (UINT i = 0; i < packed.header->files; text += packed.files[i++].size) {
        if (strlen(packed.files[i].name) != length || memcmp(packed.files[i].name, name, length)) continue;
        *size = packed.files[i].size;
        return text;
    }
    return NULL;
}
// Packed sources keep the same virtual root for the F5 worker. Resolve use
// statements against the real project even when compiling a proposed edit.
static bool source_path(const uint8_t *name, size_t length, wchar_t path[MAX_PATH]) {
    if (length == 13 && !memcmp(name, "lab/lab.helio", 13)) {
        wcscpy_s(path, MAX_PATH, *override_file ? override_file : project);
        return true;
    }
    return length > 4 && !memcmp(name, "lab/", 4) && path_of(source_dir, name + 4, length - 4, path);
}

int64_t hg_text_size(const uint8_t *name, size_t length) {
    wchar_t path[MAX_PATH];
    WIN32_FILE_ATTRIBUTE_DATA entry;
    UINT size;
    if (packed.header) return packed_text(name, length, &size) ? (int64_t)size : -1;
    if (!source_path(name, length, path) || !GetFileAttributesExW(path, GetFileExInfoStandard, &entry) ||
        entry.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY || entry.nFileSizeHigh || entry.nFileSizeLow > 16 << 20) return -1;
    return entry.nFileSizeLow;
}
int32_t hg_text_read(const uint8_t *name, size_t length, uint8_t *to, size_t count) {
    wchar_t path[MAX_PATH];
    UINT size;
    DWORD got = 0;
    if (packed.header) {
        const char *text = packed_text(name, length, &size);
        if (!text || size != count) return 0;
        memcpy(to, text, count);
        return 1;
    }
    if (!source_path(name, length, path)) return 0;
    HANDLE in = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, NULL);
    if (in == INVALID_HANDLE_VALUE) return 0;
    bool whole = ReadFile(in, to, (DWORD)count, &got, NULL) && got == count;
    CloseHandle(in);
    return whole;
}

/** A file only gets its name once it's complete, so a crash never leaves half a scene behind. */
int32_t hg_file_open(void) {
    wchar_t folder[MAX_PATH];
    swprintf_s(folder, ARRAYSIZE(folder), L"%ls\\target", home);
    CreateDirectoryW(folder, NULL);
    swprintf_s(draft, ARRAYSIZE(draft), L"%ls.tmp", target);
    file = CreateFileW(draft, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    broken = file == INVALID_HANDLE_VALUE;
    return !broken;
}
static void write(const void *data, size_t bytes) {
    for (const BYTE *at = data; bytes && !broken;) {
        DWORD part = bytes > 1 << 30 ? 1 << 30 : (DWORD)bytes, written;
        broken = !WriteFile(file, at, part, &written, NULL) || written != part;
        at += part;
        bytes -= part;
    }
}
void hg_file_bytes(const uint8_t *data, size_t count) { write(data, count); }
void hg_file_words(const uint32_t *data, size_t count) { write(data, count * 4); }
void hg_file_halves(const uint16_t *data, size_t count) { write(data, count * 2); }
int32_t hg_file_close(void) {
    if (!CloseHandle(file)) broken = true;
    file = INVALID_HANDLE_VALUE;
    if (!broken && !MoveFileExW(draft, target, MOVEFILE_REPLACE_EXISTING)) broken = true;
    if (broken) DeleteFileW(draft);
    return !broken;
}

uint64_t hg_packed_size(uint32_t block) {
    return block < BLOCK_COUNT ? packed.header->bytes[block] / 4 : (uint64_t)packed.header->objects * 4;
}
void hg_packed_read(uint32_t block, uint32_t *to, size_t count) {
    memcpy(to, block < BLOCK_COUNT ? (const void *)(packed.data + packed.offsets[block]) : packed.ranges, count * 4);
}
