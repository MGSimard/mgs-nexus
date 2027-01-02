#include "native.h"
#include <objbase.h>
#include <shellapi.h>
#include <wincodec.h>
#include <stdio.h>
#include <stdlib.h>

// What Blood needs from Windows to build the scene file, and to carve its stone again for one picture.

typedef struct { uint32_t switches, study; View view; } Plan;
enum { START_RUN, START_BUILD, START_REFINE };

static wchar_t home[MAX_PATH], textures[MAX_PATH], target[MAX_PATH], draft[MAX_PATH + 4];
static Scene packed;
static HANDLE file = INVALID_HANDLE_VALUE;
static bool broken;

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

/** `--refine <output> <switches> <study>` and nine numbers for the camera. win/refine.c writes them. */
static bool read_plan(wchar_t **args, int count, Plan *plan) {
    if (count != 14 || wcscpy_s(target, ARRAYSIZE(target), args[2])) return false;
    plan->switches = wcstoul(args[3], NULL, 10);
    plan->study = wcstoul(args[4], NULL, 10);
    for (int i = 0; i < 9; ++i) ((float *)&plan->view)[i] = wcstof(args[5 + i], NULL);
    return plan->view.focal > 0;
}

/** Decides what this start is for: the app, the app after building its scene, or stone for one picture. */
int32_t hg_start(Plan *plan) {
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
    bool refine = args && count > 1 && !wcscmp(args[1], L"--refine"), planned = refine && read_plan(args, count, plan);
    LocalFree(args);
    if (refine) {
        wchar_t scene[MAX_PATH];
        swprintf_s(scene, ARRAYSIZE(scene), L"%ls\\target\\lab.bin", home);
        return planned && SUCCEEDED(lab_open(&packed, scene)) ? START_REFINE : -1;
    }
    // The program holds the recipes for everything in the file except the textures.
    ULONGLONG recipe = newest(home, program), pictures = newest(textures, L"*");
    return newest(home, L"target\\lab.bin") > (recipe > pictures ? recipe : pictures) ? START_RUN : START_BUILD;
}

void hg_start_fail(const uint8_t *what, size_t length) {
    wchar_t text[256];
    swprintf_s(text, ARRAYSIZE(text), L"Cannot build the scene. Something is wrong with %.*hs.", (int)length, (const char *)what);
    if (wcsstr(GetCommandLineW(), L"--render")) fwprintf(stderr, L"%ls\n", text);
    else MessageBoxW(NULL, text, L"Heliograph", MB_OK | MB_ICONERROR);
}

static HRESULT decode(const wchar_t *path, UINT width, UINT height, UINT size, BYTE *pixels) {
    IWICImagingFactory *factory = NULL;
    IWICBitmapDecoder *decoder = NULL;
    IWICBitmapFrameDecode *frame = NULL;
    IWICFormatConverter *plain = NULL;
    IWICBitmapScaler *scaled = NULL;
    HRESULT hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER, &IID_IWICImagingFactory, (void **)&factory);
    if (SUCCEEDED(hr)) hr = IWICImagingFactory_CreateDecoderFromFilename(factory, path, NULL, GENERIC_READ, WICDecodeMetadataCacheOnDemand, &decoder);
    if (SUCCEEDED(hr)) hr = IWICBitmapDecoder_GetFrame(decoder, 0, &frame);
    if (SUCCEEDED(hr)) hr = IWICImagingFactory_CreateFormatConverter(factory, &plain);
    if (SUCCEEDED(hr)) hr = IWICFormatConverter_Initialize(plain, (IWICBitmapSource *)frame, &GUID_WICPixelFormat32bppRGBA,
                                                           WICBitmapDitherTypeNone, NULL, 0, WICBitmapPaletteTypeCustom);
    if (SUCCEEDED(hr)) hr = IWICImagingFactory_CreateBitmapScaler(factory, &scaled);
    if (SUCCEEDED(hr)) hr = IWICBitmapScaler_Initialize(scaled, (IWICBitmapSource *)plain, width, height, WICBitmapInterpolationModeHighQualityCubic);
    if (SUCCEEDED(hr)) hr = IWICBitmapScaler_CopyPixels(scaled, NULL, width * 4, size, pixels);
    if (scaled) IWICBitmapScaler_Release(scaled);
    if (plain) IWICFormatConverter_Release(plain);
    if (frame) IWICBitmapFrameDecode_Release(frame);
    if (decoder) IWICBitmapDecoder_Release(decoder);
    if (factory) IWICImagingFactory_Release(factory);
    return hr;
}

/** Blood calls this from several threads at once. */
int32_t hg_image(const uint8_t *name, size_t length, uint32_t width, uint32_t height, uint8_t *pixels, size_t size) {
    wchar_t path[MAX_PATH];
    if (size != (size_t)width * height * 4 ||
        _snwprintf_s(path, ARRAYSIZE(path), _TRUNCATE, L"%ls\\%.*hs", textures, (int)length, (const char *)name) < 0) return 0;
    for (wchar_t *c = path; *c; ++c) if (*c == L'/') *c = L'\\';
    HRESULT init = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    HRESULT hr = decode(path, width, height, (UINT)size, pixels);
    if (SUCCEEDED(init)) CoUninitialize();
    return SUCCEEDED(hr);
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

uint32_t hg_packed_object(const uint8_t *name, size_t length, uint32_t switches, uint32_t study) {
    for (UINT i = 0; i < packed.header->slots; ++i) {
        const char *slot = packed.slots[i].name;
        if (strlen(slot) == length && !memcmp(slot, name, length)) return lab_object(&packed, i, switches, study);
    }
    return NO_OBJECT;
}
uint64_t hg_packed_size(uint32_t block) {
    return block < BLOCK_COUNT ? packed.header->bytes[block] / 4 : (uint64_t)packed.header->objects * 4;
}
void hg_packed_read(uint32_t block, uint32_t *to, size_t count) {
    memcpy(to, block < BLOCK_COUNT ? (const void *)(packed.data + packed.offsets[block]) : packed.ranges, count * 4);
}
