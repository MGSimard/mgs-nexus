#include "native.h"
#include <stdio.h>
#include <math.h>

// Each reload is a new process. Cache the untransformed meshes, including
// their paint coordinates, so the packer can still compute bounds and lights.
typedef struct { UINT pos, idx, marks, paper, flags; float cell, asked; } Sizes;
static wchar_t directory[MAX_PATH];
static FILETIME built;
static INIT_ONCE setup = INIT_ONCE_STATIC_INIT;

static BOOL CALLBACK open_cache(INIT_ONCE *once, void *param, void **context) {
    wchar_t path[MAX_PATH];
    WIN32_FILE_ATTRIBUTE_DATA info;
    DWORD n = GetModuleFileNameW(NULL, path, MAX_PATH);
    if (!n || n >= MAX_PATH || !GetFileAttributesExW(path, GetFileExInfoStandard, &info)) return FALSE;
    built = info.ftLastWriteTime;
    *wcsrchr(path, L'\\') = 0;
    if (wcslen(path) + 60 >= MAX_PATH) return FALSE;
    swprintf_s(directory, MAX_PATH, L"%ls\\target\\meshes", path);
    return CreateDirectoryW(directory, NULL) || GetLastError() == ERROR_ALREADY_EXISTS;
}

static bool location(UINT64 key, UINT part, wchar_t *path) {
    if (!InitOnceExecuteOnce(&setup, open_cache, NULL, NULL)) return false;
    swprintf_s(path, MAX_PATH, L"%ls\\%016llx-%u.mesh", directory, key, part);
    return true;
}

static FILE *cached(UINT64 key, UINT part, Sizes *s) {
    wchar_t path[MAX_PATH];
    WIN32_FILE_ATTRIBUTE_DATA info;
    FILE *file;
    if (!location(key, part, path) || !GetFileAttributesExW(path, GetFileExInfoStandard, &info) ||
        CompareFileTime(&info.ftLastWriteTime, &built) < 0 || info.nFileSizeHigh || info.nFileSizeLow > 256u << 20 ||
        _wfopen_s(&file, path, L"rb")) return NULL;
    if (fread(s, sizeof(*s), 1, file) && s->flags < 4 && s->pos && !(s->pos % 3) && s->idx && !(s->idx % 3) &&
        (!s->marks || s->marks == s->pos) && (!s->paper || s->paper == s->pos / 3 * 2) &&
        sizeof(*s) + 8ull*s->pos + 4ull*s->idx + s->marks + 4ull*s->paper == info.nFileSizeLow) return file;
    fclose(file);
    return NULL;
}

int32_t hg_mesh_sizes(UINT64 key, UINT part, UINT *sizes, size_t n) {
    Sizes s;
    FILE *file = cached(key, part, &s);
    if (!file) return 0;
    fclose(file);
    if (n != sizeof(s) / sizeof(*sizes)) return 0;
    memcpy(sizes, &s, sizeof(s));
    return 1;
}

int32_t hg_mesh_read(UINT64 key, UINT part, float *pos, size_t p, float *nor, size_t n,
                     UINT *idx, size_t i, BYTE *marks, size_t m, float *paper, size_t uv) {
    Sizes s;
    FILE *file = cached(key, part, &s);
    if (!file) return 0;
    bool ok = p == s.pos && n == p && i == s.idx && m == s.marks && uv == s.paper &&
        fread(pos, 4, p, file) == p && fread(nor, 4, n, file) == n && fread(idx, 4, i, file) == i &&
        (!m || fread(marks, 1, m, file) == m) && (!uv || fread(paper, 4, uv, file) == uv);
    fclose(file);
    for (size_t j = 0; ok && j < i; ++j) if (idx[j] >= p / 3) ok = false;
    return ok;
}

void hg_mesh_write(UINT64 key, UINT part, UINT flags, float cell, float asked, const float *pos, size_t p, const float *nor, size_t n,
                   const UINT *idx, size_t i, const BYTE *marks, size_t m, const float *paper, size_t uv) {
    wchar_t path[MAX_PATH], draft[MAX_PATH + 24];
    if (p != n || !location(key, part, path)) return;
    swprintf_s(draft, ARRAYSIZE(draft), L"%ls.%lu.tmp", path, GetCurrentProcessId());
    FILE *file;
    if (_wfopen_s(&file, draft, L"wb")) return;
    Sizes s = {(UINT)p, (UINT)i, (UINT)m, (UINT)uv, flags, cell, asked};
    bool ok = fwrite(&s, sizeof(s), 1, file) && fwrite(pos, 4, p, file) == p &&
        fwrite(nor, 4, n, file) == n && fwrite(idx, 4, i, file) == i &&
        (!m || fwrite(marks, 1, m, file) == m) && (!uv || fwrite(paper, 4, uv, file) == uv);
    if (fclose(file) || !ok || !MoveFileExW(draft, path, MOVEFILE_REPLACE_EXISTING)) DeleteFileW(draft);
}

// LLVM's Windows distribution exports the C API without its development headers.
// Only constants from checked Helio dimensions enter the profile function.
#define API(X) \
    X(void, LinkInMCJIT, (void)) \
    X(void, InitializeX86TargetInfo, (void)) \
    X(void, InitializeX86Target, (void)) \
    X(void, InitializeX86TargetMC, (void)) \
    X(void, InitializeX86AsmPrinter, (void)) \
    X(void *, ContextCreate, (void)) \
    X(void, ContextDispose, (void *)) \
    X(void *, CreateMemoryBufferWithMemoryRangeCopy, (const char *, size_t, const char *)) \
    X(int, ParseIRInContext, (void *, void *, void **, char **)) \
    X(int, CreateExecutionEngineForModule, (void **, void *, char **)) \
    X(UINT64, GetFunctionAddress, (void *, const char *)) \
    X(void, DisposeExecutionEngine, (void *)) \
    X(void, DisposeMessage, (char *))
#define DECLARE(result, name, args) static result (*name) args;
API(DECLARE)
static INIT_ONCE runtime = INIT_ONCE_STATIC_INIT;
static bool available;

static BOOL CALLBACK compiler(INIT_ONCE *once, void *param, void **context) {
    wchar_t path[MAX_PATH];
    DWORD n = GetEnvironmentVariableW(L"HELIOGRAPH_LLVM", path, MAX_PATH);
    if (!n) n = ExpandEnvironmentStringsW(L"%USERPROFILE%\\scoop\\apps\\llvm\\current\\bin\\LLVM-C.dll", path, MAX_PATH);
    if (!n || n >= MAX_PATH) return TRUE;
    HMODULE dll = LoadLibraryExW(path, NULL, LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!dll) return TRUE;
#define LOAD(result, name, args) name = (result (*) args)GetProcAddress(dll, "LLVM" #name); if (!name) return TRUE;
    API(LOAD)
    LinkInMCJIT();
    InitializeX86TargetInfo();
    InitializeX86Target();
    InitializeX86TargetMC();
    InitializeX86AsmPrinter();
    available = true;
    return TRUE;
}

static UINT64 bits(double d) {
    UINT64 u;
    memcpy(&u, &d, sizeof(u));
    return u;
}

int32_t hg_heights(double base, double rise, double *values, size_t count) {
    InitOnceExecuteOnce(&runtime, compiler, NULL, NULL);
    if (!available) return 0;
    char ir[256];
    sprintf_s(ir, sizeof(ir), "define double @height(double %%x) {\n%%y = fmul double %%x, 0x%016llX\n"
        "%%z = fadd double %%y, 0x%016llX\nret double %%z\n}\n", bits(rise), bits(base));
    void *ctx = ContextCreate(), *module = NULL, *engine = NULL;
    void *buffer = CreateMemoryBufferWithMemoryRangeCopy(ir, strlen(ir), "Helio");
    char *error = NULL;
    bool ok = false;
    if (!ParseIRInContext(ctx, buffer, &module, &error) &&
        !CreateExecutionEngineForModule(&engine, module, &error)) {
        double (*height)(double) = (double (*)(double))GetFunctionAddress(engine, "height");
        if (height) {
            for (size_t i = 0; i < count; ++i) values[i] = height(values[i]);
            ok = true;
        }
        DisposeExecutionEngine(engine);
    }
    if (error) DisposeMessage(error);
    ContextDispose(ctx);
    return ok;
}
