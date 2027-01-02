#include "gpu.h"
#include <d3dcompiler.h>
#include <process.h>
#include <stdio.h>
#include <stdlib.h>

// Microsoft's compiler only has a C++ header. These are the few calls we need, in the order dxcapi.h declares them.
typedef struct { const void *text; SIZE_T size; UINT encoding; } DxcText;
typedef struct DxcResult DxcResult;
struct DxcResult { const struct {
    HRESULT (STDMETHODCALLTYPE *QueryInterface)(DxcResult *, REFIID, void **);
    ULONG (STDMETHODCALLTYPE *AddRef)(DxcResult *);
    ULONG (STDMETHODCALLTYPE *Release)(DxcResult *);
    HRESULT (STDMETHODCALLTYPE *GetStatus)(DxcResult *, HRESULT *);
    HRESULT (STDMETHODCALLTYPE *GetResult)(DxcResult *, ID3DBlob **);   // IDxcBlob is the same interface as ID3DBlob
    HRESULT (STDMETHODCALLTYPE *GetErrorBuffer)(DxcResult *, ID3DBlob **);
} *lpVtbl; };
typedef struct DxcCompiler DxcCompiler;
struct DxcCompiler { const struct {
    HRESULT (STDMETHODCALLTYPE *QueryInterface)(DxcCompiler *, REFIID, void **);
    ULONG (STDMETHODCALLTYPE *AddRef)(DxcCompiler *);
    ULONG (STDMETHODCALLTYPE *Release)(DxcCompiler *);
    HRESULT (STDMETHODCALLTYPE *Compile)(DxcCompiler *, const DxcText *, const wchar_t **, UINT32, void *, REFIID, void **);
} *lpVtbl; };
typedef HRESULT (STDMETHODCALLTYPE *CreateDxc)(REFCLSID, REFIID, void **);
static const GUID compiler_class = {0x73e22d93, 0xe6ce, 0x47f3, {0xb5, 0xbf, 0xf0, 0x66, 0x4f, 0x39, 0xc1, 0xb0}};
static const GUID compiler_id = {0x228b4687, 0x5a6a, 0x4730, {0x90, 0x0c, 0x97, 0x02, 0xb2, 0x20, 0x3f, 0x54}};
static const GUID result_id = {0x58346cda, 0xdde7, 0x4497, {0x94, 0x61, 0x6f, 0x87, 0xaf, 0x5e, 0x06, 0x59}};

enum { SCENE_FILE, LIGHT_FILE, CLASSIC_FILE, LIVE_FILE, NEGATIVE_FILE, FILM_FILE, RASTER_FILE, FILE_COUNT };
static const wchar_t *const names[FILE_COUNT] = {L"scene", L"light", L"classic", L"live", L"negative", L"film", L"raster"};

static wchar_t folder[MAX_PATH];
enum { FILM = COMPUTE_COUNT, BACKDROP, OBJECTS, SKY, FLIGHT_DRAW, JOB_COUNT };
static HANDLE worker;
static HRESULT outcome, results[JOB_COUNT];
static ID3DBlob *files[FILE_COUNT];
static Pipelines next;
static CreateDxc create_dxc;

static void release(Pipelines *p) {
    for (UINT i = 0; i < COMPUTE_COUNT; ++i) RELEASE(p->compute[i]);
    RELEASE(p->film);
    RELEASE(p->backdrop);
    RELEASE(p->things);
    RELEASE(p->sky);
    RELEASE(p->flight);
}

static HRESULT path_of(wchar_t *path, const wchar_t *base, const wchar_t *name) {
    return _snwprintf_s(path, MAX_PATH, _TRUNCATE, L"%ls\\%ls", base, name) < 0 ? HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE) : S_OK;
}

static HRESULT load_compiler(void) {
    if (create_dxc) return S_OK;
    wchar_t path[MAX_PATH];
    // The compiler looks for dxil.dll by name to sign what it makes. Loading ours first decides which one it finds.
    TRY(path_of(path, folder, L"..\\target\\dxil.dll"));
    if (!LoadLibraryW(path)) return HRESULT_FROM_WIN32(GetLastError());
    TRY(path_of(path, folder, L"..\\target\\dxcompiler.dll"));
    HMODULE dll = LoadLibraryW(path);
    if (!dll) return HRESULT_FROM_WIN32(GetLastError());
    create_dxc = (CreateDxc)(void *)GetProcAddress(dll, "DxcCreateInstance");
    return create_dxc ? S_OK : E_NOINTERFACE;
}

static HRESULT compile(DxcCompiler *dxc, UINT file, const wchar_t *entry, const wchar_t *profile, ID3DBlob **code) {
    const UINT used[] = {SCENE_FILE, file};
    size_t size = 1;
    for (UINT i = 0; i < ARRAYSIZE(used); ++i) size += ID3D10Blob_GetBufferSize(files[used[i]]) + 64;
    char *text = malloc(size);
    if (!text) return E_OUTOFMEMORY;
    size_t at = 0;
    for (UINT i = 0; i < ARRAYSIZE(used); ++i) {
        ID3DBlob *f = files[used[i]];
        at += (size_t)sprintf_s(text + at, size - at, "\n#line 1 \"%ls.hlsl\"\n", names[used[i]]);
        memcpy(text + at, ID3D10Blob_GetBufferPointer(f), ID3D10Blob_GetBufferSize(f));
        at += ID3D10Blob_GetBufferSize(f);
    }
    wchar_t layers[32];
    swprintf_s(layers, ARRAYSIZE(layers), L"LAYERS=%u", (UINT)LAYER_MAX);
    const wchar_t *args[] = {L"-E", entry, L"-T", profile, L"-HV", L"2021", L"-O3", L"-D", layers};
    DxcText source = {text, at, CP_UTF8};
    DxcResult *result = NULL;
    HRESULT hr = dxc->lpVtbl->Compile(dxc, &source, args, ARRAYSIZE(args), NULL, &result_id, (void **)&result);
    free(text);
    if (FAILED(hr)) return hr;
    ID3DBlob *log = NULL;
    if (SUCCEEDED(result->lpVtbl->GetErrorBuffer(result, &log)) && log && ID3D10Blob_GetBufferSize(log)) {
        OutputDebugStringA(ID3D10Blob_GetBufferPointer(log));
        fwrite(ID3D10Blob_GetBufferPointer(log), 1, ID3D10Blob_GetBufferSize(log), stderr);
    }
    RELEASE(log);
    result->lpVtbl->GetStatus(result, &hr);
    if (SUCCEEDED(hr)) hr = result->lpVtbl->GetResult(result, code);
    RELEASE(result);
    return hr;
}

static D3D12_SHADER_BYTECODE bytes(ID3DBlob *b) {
    return (D3D12_SHADER_BYTECODE){ID3D10Blob_GetBufferPointer(b), ID3D10Blob_GetBufferSize(b)};
}

static HRESULT make_pass(UINT pass, DxcCompiler *dxc) {
    static const struct { const wchar_t *entry; UINT file; } passes[COMPUTE_COUNT] = {
        [LIVE] = {L"live", LIVE_FILE}, [CLASSIC] = {L"classic", CLASSIC_FILE}, [CINEMATIC] = {L"cinematic", LIGHT_FILE},
        [BEGIN] = {L"begin", NEGATIVE_FILE}, [SWEEP] = {L"sweep", NEGATIVE_FILE}, [RESTORE] = {L"restore", NEGATIVE_FILE},
        [MIX] = {L"mix", FILM_FILE}, [HIGHLIGHTS] = {L"highlights", FILM_FILE}, [BLUR] = {L"blur", FILM_FILE}, [SEEN] = {L"seen", LIVE_FILE}
    };
    ID3DBlob *code = NULL;
    TRY(compile(dxc, passes[pass].file, passes[pass].entry, L"cs_6_5", &code));
    D3D12_COMPUTE_PIPELINE_STATE_DESC desc = {.pRootSignature = gpu.root, .CS = bytes(code)};
    HRESULT hr = ID3D12Device5_CreateComputePipelineState(gpu.device, &desc, &IID_ID3D12PipelineState, (void **)&next.compute[pass]);
    RELEASE(code);
    return hr;
}

static HRESULT make_drawing(UINT job, DxcCompiler *dxc) {
    static const struct { UINT file; const wchar_t *vertex, *pixel; } parts[] = {
        {FILM_FILE, L"corner", L"develop"}, {RASTER_FILE, L"corner", L"backdrop"}, {RASTER_FILE, L"place", L"draw"},
        {RASTER_FILE, L"corner", L"horizon"}, {RASTER_FILE, L"project", L"shade"}
    };
    ID3D12PipelineState **out[] = {&next.film, &next.backdrop, &next.things, &next.sky, &next.flight};
    UINT i = job - FILM;
    ID3DBlob *vertex = NULL, *pixel = NULL;
    HRESULT hr = compile(dxc, parts[i].file, parts[i].vertex, L"vs_6_5", &vertex);
    if (SUCCEEDED(hr)) hr = compile(dxc, parts[i].file, parts[i].pixel, L"ps_6_5", &pixel);
    if (SUCCEEDED(hr)) {
        bool film = job == FILM, solid = job == OBJECTS || job == FLIGHT_DRAW;
        D3D12_GRAPHICS_PIPELINE_STATE_DESC desc = {
            .pRootSignature = gpu.root, .VS = bytes(vertex), .PS = bytes(pixel),
            .BlendState.RenderTarget[0].RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL,
            .SampleMask = UINT_MAX,
            .RasterizerState = {.FillMode = D3D12_FILL_MODE_SOLID, .CullMode = D3D12_CULL_MODE_NONE, .DepthClipEnable = solid},
            // Nearer is larger, which keeps the precision far away.
            .DepthStencilState = {.DepthEnable = solid, .DepthWriteMask = D3D12_DEPTH_WRITE_MASK_ALL, .DepthFunc = D3D12_COMPARISON_FUNC_GREATER},
            .PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE,
            .NumRenderTargets = 1, .RTVFormats[0] = color, .DSVFormat = film ? DXGI_FORMAT_UNKNOWN : depth,
            .SampleDesc.Count = film || job == SKY || job == FLIGHT_DRAW ? 1 : SMOOTH
        };
        hr = ID3D12Device5_CreateGraphicsPipelineState(gpu.device, &desc, &IID_ID3D12PipelineState, (void **)out[i]);
    }
    RELEASE(vertex);
    RELEASE(pixel);
    return hr;
}

/** Each thread needs its own compiler. */
static unsigned __stdcall make(void *context) {
    UINT job = (UINT)(UINT_PTR)context;
    DxcCompiler *dxc = NULL;
    HRESULT hr = create_dxc(&compiler_class, &compiler_id, (void **)&dxc);
    if (SUCCEEDED(hr)) hr = job < COMPUTE_COUNT ? make_pass(job, dxc) : make_drawing(job, dxc);
    RELEASE(dxc);
    results[job] = hr;
    return 0;
}

static HRESULT run(void) {
    TRY(load_compiler());
    HRESULT hr = S_OK;
    // Every stage comes from one reading, so a save halfway can't mix two versions.
    for (UINT i = 0; i < FILE_COUNT && SUCCEEDED(hr); ++i) {
        wchar_t path[MAX_PATH], name[32];
        swprintf_s(name, ARRAYSIZE(name), L"%ls.hlsl", names[i]);
        hr = path_of(path, folder, name);
        if (SUCCEEDED(hr)) hr = D3DReadFileToBlob(path, &files[i]);
    }
    if (SUCCEEDED(hr)) {
        HANDLE threads[JOB_COUNT];
        UINT count = 0;
        for (UINT i = 0; i < JOB_COUNT; ++i) {
            results[i] = E_FAIL;
            threads[count] = (HANDLE)_beginthreadex(NULL, 0, make, (void *)(UINT_PTR)i, 0, NULL);
            if (threads[count]) ++count;
        }
        if (count) WaitForMultipleObjects(count, threads, TRUE, INFINITE);
        while (count) CloseHandle(threads[--count]);
        for (UINT i = 0; i < JOB_COUNT && SUCCEEDED(hr); ++i) hr = results[i];
    }
    for (UINT i = 0; i < FILE_COUNT; ++i) RELEASE(files[i]);
    return hr;
}

static unsigned __stdcall work(void *context) {
    (void)context;
    outcome = run();
    if (FAILED(outcome)) release(&next);
    return 0;
}

ULONGLONG shaders_stamp(const wchar_t *base) {
    ULONGLONG newest = 0;
    for (UINT i = 0; i < FILE_COUNT; ++i) {
        wchar_t path[MAX_PATH], name[32];
        WIN32_FILE_ATTRIBUTE_DATA info;
        swprintf_s(name, ARRAYSIZE(name), L"%ls.hlsl", names[i]);
        if (FAILED(path_of(path, base, name)) || !GetFileAttributesExW(path, GetFileExInfoStandard, &info)) return 0;
        ULONGLONG t = ((ULONGLONG)info.ftLastWriteTime.dwHighDateTime << 32) | info.ftLastWriteTime.dwLowDateTime;
        if (t > newest) newest = t;
    }
    return newest;
}

HRESULT shaders_start(const wchar_t *base) {
    if (worker) return S_FALSE;
    wcscpy_s(folder, ARRAYSIZE(folder), base);
    worker = (HANDLE)_beginthreadex(NULL, 0, work, NULL, 0, NULL);
    return worker ? S_OK : E_FAIL;
}

HRESULT shaders_poll(void) {
    if (!worker || WaitForSingleObject(worker, 0) != WAIT_OBJECT_0) return S_FALSE;
    CloseHandle(worker);
    worker = NULL;
    if (FAILED(outcome)) return outcome;
    // Every submission is waited for, so nothing on the card still uses the old set.
    release(&gpu.pipelines);
    gpu.pipelines = next;
    next = (Pipelines){0};
    return S_OK;
}

HANDLE shaders_thread(void) { return worker; }
bool shaders_ready(void) { return gpu.pipelines.film != NULL; }

void shaders_close(void) {
    if (worker) {
        WaitForSingleObject(worker, INFINITE);
        CloseHandle(worker);
    }
    release(&next);
    release(&gpu.pipelines);
}
