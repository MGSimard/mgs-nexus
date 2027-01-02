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

typedef struct { ID3D12PipelineState *compute[COMPUTE_COUNT], *film, *backdrop, *things; } Pipelines;

// The window and a finished picture can show different switches at the same time, so each has its own objects.
enum { WORLD_VIEW, WORLD_STILL, WORLD_COUNT };
typedef struct {
    D3D12_GPU_VIRTUAL_ADDRESS blocks[BLOCK_COUNT], tree;
    UINT *objects, count;       // what the switches show, as places in the file's list of objects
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
} Gpu;
extern Gpu gpu;

HRESULT gpu_buffer(UINT64 bytes, D3D12_HEAP_TYPE type, D3D12_RESOURCE_STATES state, D3D12_RESOURCE_FLAGS flags, ID3D12Resource **out);
void gpu_transition(ID3D12Resource *resource, D3D12_RESOURCE_STATES before, D3D12_RESOURCE_STATES after);
void gpu_settle(void);
// world.c. Each of these submits its own work, so call them between frames.
HRESULT world_open(const Scene *scene);
/** Shows what these switches ask for, with the usual stone. */
HRESULT world_show(UINT world, UINT switches, UINT study);
/** Swaps the stone in WORLD_STILL for the shapes in this file, until the next world_show for it. */
HRESULT world_refine(const wchar_t *path);
void world_close(void);
void shaders_close(void);
