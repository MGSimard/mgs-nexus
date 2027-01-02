#include "gpu.h"
#include <math.h>
#include <psapi.h>
#include <stdio.h>
#include <stdlib.h>

bool benchmarking, baseline;
UINT bench_mode = MODE_TEXTURED;
wchar_t bench_png[MAX_PATH], bench_status[128];

enum { LEG = 165, COUNT = 3 * LEG, WARM = 30 };
static const char *stops[] = {"gallery", "shore", "court"};
static Camera poses[3];
typedef struct { double wall, cpu, card; } Timing;
static Timing frames[COUNT];
static int frame;
static LARGE_INTEGER frequency;
static double start, recorded, picture_start;
static UINT64 ticks, samples;
static ID3D12QueryHeap *queries;
static ID3D12Resource *readback;
static IDXGIAdapter3 *adapter;
static UINT64 *stamps, peak;
static FILE *report;
static bool tracing;

static double now(void) {
    LARGE_INTEGER q;
    QueryPerformanceCounter(&q);
    return q.QuadPart * 1000.0 / frequency.QuadPart;
}

static void memory(void) {
    DXGI_QUERY_VIDEO_MEMORY_INFO info;
    if (SUCCEEDED(IDXGIAdapter3_QueryVideoMemoryInfo(adapter, 0, DXGI_MEMORY_SEGMENT_GROUP_LOCAL, &info)))
        peak = max(peak, info.CurrentUsage);
}

HRESULT bench_start(const wchar_t *folder, bool displayed) {
    for (int i = 0; i < 3; ++i) {
        UINT j = 0;
        while (j < gpu.scene->header->cameras && strcmp(gpu.scene->cameras[j].name, stops[i])) ++j;
        if (j == gpu.scene->header->cameras) return E_INVALIDARG;
        poses[i] = gpu.scene->cameras[j].pose;
    }
    IDXGIFactory6 *factory = NULL;
    TRY(CreateDXGIFactory2(0, &IID_IDXGIFactory6, (void **)&factory));
    LUID luid;
    ID3D12Device5_GetAdapterLuid(gpu.device, &luid);
    HRESULT hr = IDXGIFactory6_EnumAdapterByLuid(factory, luid, &IID_IDXGIAdapter3, (void **)&adapter);
    RELEASE(factory);
    if (FAILED(hr)) return hr;
    D3D12_QUERY_HEAP_DESC desc = {.Type = D3D12_QUERY_HEAP_TYPE_TIMESTAMP, .Count = 2};
    TRY(ID3D12Device5_CreateQueryHeap(gpu.device, &desc, &IID_ID3D12QueryHeap, (void **)&queries));
    TRY(gpu_buffer(16, D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_FLAG_NONE, &readback));
    TRY(ID3D12Resource_Map(readback, 0, NULL, (void **)&stamps));
    TRY(ID3D12CommandQueue_GetTimestampFrequency(gpu.queue, &ticks));
    QueryPerformanceFrequency(&frequency);
    SYSTEMTIME time;
    GetLocalTime(&time);
    wchar_t directory[MAX_PATH], base[MAX_PATH], path[MAX_PATH];
    swprintf_s(directory, MAX_PATH, L"%ls\\renders", folder);
    CreateDirectoryW(directory, NULL);
    if (_snwprintf_s(base, MAX_PATH, _TRUNCATE, L"%ls\\benchmark-%04u%02u%02u-%02u%02u%02u-%lu", directory,
        time.wYear, time.wMonth, time.wDay, time.wHour, time.wMinute, time.wSecond, GetCurrentProcessId()) < 0 ||
        _snwprintf_s(path, MAX_PATH, _TRUNCATE, L"%ls.txt", base) < 0 ||
        _snwprintf_s(bench_png, MAX_PATH, _TRUNCATE, L"%ls.png", base) < 0) return E_FAIL;
    if (_wfopen_s(&report, path, L"wx")) return E_FAIL;
    DXGI_ADAPTER_DESC1 card;
    TRY(IDXGIAdapter3_GetDesc1(adapter, &card));
    static const char *names[] = {"Wireframe", "Grey box", "Fullbright", "Textured", "1997", "Cinematic"};
    fprintf(report, "Heliograph | %ls | %s | 2560 x 1440 | %s\nBuild %s %s | %u objects | %u light groups\n",
        card.Description, displayed ? "window" : "offscreen", baseline ? "Textured DXR" : names[bench_mode],
        __DATE__, __TIME__, gpu.scene->header->objects, gpu.scene->header->layers);
    fprintf(report, "Route 1 | 165 poses each at gallery, shore, court | 30 warm-up frames excluded\n");
    fflush(report);
    frame = -WARM;
    peak = samples = 0;
    tracing = false;
    benchmarking = true;
    return S_OK;
}

// Pose number is the clock. A slower build sees exactly the same rays.
bool bench_pose(Camera *camera) {
    if (frame >= COUNT) return false;
    int n = frame < 0 ? 0 : frame;
    *camera = poses[n / LEG];
    double phase = (double)(n % LEG) / LEG * 6.28318530718;
    float side = (float)sin(phase) * .65f, ahead = (float)(1 - cos(phase)) * .45f;
    camera->x += side * cosf(camera->yaw) - ahead * sinf(camera->yaw);
    camera->y += side * sinf(camera->yaw) + ahead * cosf(camera->yaw);
    camera->yaw -= side * .25f;
    camera->pitch += .045f * sinf((float)phase * 2);
    if (frame % 30 == 0) memory();
    if (frame <= 0) start = now();
    return true;
}

void bench_begin(void) {
    if (!tracing) ID3D12GraphicsCommandList4_EndQuery(gpu.list, queries, D3D12_QUERY_TYPE_TIMESTAMP, 0);
}

void bench_end(void) {
    if (tracing) return;
    ID3D12GraphicsCommandList4_EndQuery(gpu.list, queries, D3D12_QUERY_TYPE_TIMESTAMP, 1);
    ID3D12GraphicsCommandList4_ResolveQueryData(gpu.list, queries, D3D12_QUERY_TYPE_TIMESTAMP, 0, 2, readback, 0);
    recorded = now();
}

void bench_frame(void) {
    if (tracing || frame >= COUNT) return;
    double end = now();
    if (frame >= 0) frames[frame] = (Timing){end - start, recorded - start, (stamps[1] - stamps[0]) * 1000.0 / ticks};
    start = end;
    ++frame;
}

static int compare(const void *a, const void *b) {
    double x = *(const double *)a, y = *(const double *)b;
    return (x > y) - (x < y);
}

static void summary(void) {
    double sorted[COUNT], wall = 0, cpu = 0, card = 0;
    int missed = 0, worst = 0;
    for (int i = 0; i < COUNT; ++i) {
        Timing t = frames[i];
        sorted[i] = t.wall;
        wall += t.wall;
        cpu += t.cpu;
        card += t.card;
        if (t.wall > 1000.0 / 165) ++missed;
        if (t.wall > frames[worst].wall) worst = i;
    }
    qsort(sorted, COUNT, sizeof(double), compare);
    fprintf(report, "Mean %.3f ms | %.2f fps | median %.3f ms | p99 %.3f ms | worst %.3f ms at %d\n",
        wall / COUNT, COUNT * 1000 / wall, sorted[COUNT / 2], sorted[COUNT * 99 / 100], frames[worst].wall, worst);
    fprintf(report, "CPU before submit %.3f ms | GPU %.3f ms | over 6.061 ms %d/%d\n", cpu / COUNT, card / COUNT, missed, COUNT);
    swprintf_s(bench_status, 128, L"%.1f fps | %.2f ms worst | Report in renders", COUNT * 1000 / wall, frames[worst].wall);
    fflush(report);
}

void bench_rest(void) {
    summary();
    tracing = true;
    picture_start = now();
}

void bench_progress(UINT target, UINT samples_done) {
    if (!tracing || target == STILL) return;
    memory();
    if ((target == DRAFT && samples_done == 1) || (target == FULL && (samples_done == 1 || samples_done == 16)))
        fprintf(report, "Stationary Cinematic gallery | %s | %u spp | %.3f s since stop\n",
            target == DRAFT ? "960 x 540" : "1920 x 1080", samples_done, (now() - picture_start) / 1000);
}

void bench_picture(void) {
    picture_start = now();
}

void bench_samples(UINT width, UINT rows) {
    if (!samples) memory();
    samples += (UINT64)width * rows;
}

HRESULT bench_finish(bool picture) {
    if (picture) {
        double seconds = (now() - picture_start) / 1000;
        fprintf(report, "Gallery PNG, 1280 x 720, 48 spp including carving and save: %.3f s | %.3f M traced pixel samples/s\n",
            seconds, samples / seconds / 1e6);
    } else summary();
    PROCESS_MEMORY_COUNTERS ram = {0};
    GetProcessMemoryInfo(GetCurrentProcess(), &ram, sizeof(ram));
    fprintf(report, "Sampled peak local GPU %.1f MiB | peak process working set %.1f MiB\n", peak / 1048576., ram.PeakWorkingSetSize / 1048576.);
    fprintf(report, "frame,location,wall_ms,cpu_before_submit_ms,gpu_ms\n");
    for (int i = 0; i < COUNT; ++i) fprintf(report, "%d,%s,%.5f,%.5f,%.5f\n", i, stops[i / LEG], frames[i].wall, frames[i].cpu, frames[i].card);
    bool ok = !ferror(report) && !fflush(report);
    bench_close();
    return ok ? S_OK : E_FAIL;
}

void bench_close(void) {
    if (report) fclose(report);
    report = NULL;
    RELEASE(adapter);
    RELEASE(queries);
    RELEASE(readback);
    benchmarking = false;
}
