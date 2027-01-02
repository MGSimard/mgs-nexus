#pragma once

#include "native.h"
#include <d3d12.h>
#include <dxgi1_6.h>

#define TRY(call) do { HRESULT status = (call); if (FAILED(status)) return status; } while (0)
#define RELEASE(p) do { if (p) { (p)->lpVtbl->Release(p); (p) = NULL; } } while (0)

enum { LIVE, CLASSIC, CINEMATIC, BEGIN, SWEEP, RESTORE, MIX, HIGHLIGHTS, BLUR, SEEN, COMPUTE_COUNT };
// The order of the registers in shaders/scene.hlsl.
enum { ROOT_PASS, ROOT_FRAME, ROOT_BLOCKS, ROOT_WORLD = ROOT_BLOCKS + BLOCK_COUNT, ROOT_PINNED, ROOT_PALETTE, ROOT_LIGHT, ROOT_FROM, ROOT_INTO, ROOT_COUNT };
static const DXGI_FORMAT color = DXGI_FORMAT_B8G8R8A8_UNORM, depth = DXGI_FORMAT_D32_FLOAT;
enum { SMOOTH = 4 };   // samples a pixel in Wireframe and Grey box

typedef struct { ID3D12PipelineState *compute[COMPUTE_COUNT], *film, *backdrop, *things, *sky, *flight; } Pipelines;

// A finished picture can have finer stone than the window, so each has its own tree.
enum { WORLD_VIEW, WORLD_STILL, WORLD_COUNT };
typedef struct {
    ID3D12DescriptorHeap *images, *preview;
    D3D12_GPU_VIRTUAL_ADDRESS blocks[BLOCK_COUNT], tree;
} World;

typedef struct {
    ID3D12Device5 *device;
    ID3D12CommandQueue *queue;
    ID3D12CommandAllocator *allocator;
    ID3D12GraphicsCommandList4 *list;
    ID3D12RootSignature *root;
    Pipelines pipelines;
    const Scene *scene;
    World worlds[WORLD_COUNT];
    const UINT *nearby;
    struct Version *live;
} Gpu;
extern Gpu gpu;

HRESULT gpu_buffer(UINT64 bytes, D3D12_HEAP_TYPE type, D3D12_RESOURCE_STATES state, D3D12_RESOURCE_FLAGS flags, ID3D12Resource **out);
void gpu_transition(ID3D12Resource *resource, D3D12_RESOURCE_STATES before, D3D12_RESOURCE_STATES after);
void gpu_settle(void);
typedef struct Version Version;
HRESULT world_build(Version **out, Scene scene, const wchar_t *path);
const Scene *world_scene(const Version *v);
const wchar_t *world_path(const Version *v);
void world_use(Version *v);
void world_keep(Version *v);
void world_drop(Version *v);
HRESULT world_still(Version *v, const wchar_t *path);

void reload_open(const wchar_t *folder);
Version *reload_poll(wchar_t error[1024], bool *keep_pose);
void reload_close(void);
void shaders_close(void);

enum { FLIGHT = TARGET_COUNT };
extern bool benchmarking, baseline;
extern UINT bench_mode;
HRESULT bench_start(const wchar_t *folder, bool displayed);
bool bench_pose(Camera *camera);
void bench_begin(void);
void bench_end(void);
void bench_frame(void);
void bench_samples(UINT width, UINT rows);
void bench_rest(void);
void bench_progress(UINT target, UINT samples_done);
void bench_picture(void);
HRESULT bench_finish(bool picture);
void bench_close(void);
extern wchar_t bench_png[MAX_PATH], bench_status[128];
