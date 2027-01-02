#include "native.h"
#include <d3d12.h>
#include <dxgi1_6.h>
#include <d3dcompiler.h>
#include <stdio.h>

#define TRY(call) do { HRESULT status = (call); if (FAILED(status)) return status; } while (0)
#define RELEASE(p) do { if (p) { (p)->lpVtbl->Release(p); (p) = NULL; } } while (0)

enum { FRAME_COUNT = 2 };
static const DXGI_FORMAT color = DXGI_FORMAT_B8G8R8A8_UNORM;
static const DXGI_FORMAT depth = DXGI_FORMAT_D32_FLOAT;

typedef struct {
    ID3D12Resource *target;
    ID3D12CommandAllocator *allocator;
    D3D12_CPU_DESCRIPTOR_HANDLE rtv;
    UINT64 submitted;
} Frame;

static struct {
    ID3D12Device *device;
    ID3D12CommandQueue *queue;
    IDXGISwapChain3 *swap;
    ID3D12Fence *fence;
    HANDLE event;
    UINT64 serial;
    Frame frames[FRAME_COUNT];
    ID3D12GraphicsCommandList *list;
    ID3D12DescriptorHeap *rtvs, *dsvs;
    D3D12_CPU_DESCRIPTOR_HANDLE dsv;
    ID3D12Resource *z, *geometry, *upload, *readback;
    D3D12_PLACED_SUBRESOURCE_FOOTPRINT footprint;
    D3D12_VERTEX_BUFFER_VIEW streams[2];
    UINT sphere_vertices, cube_vertices, spheres, boxes, lamp;
    UINT width, height;
    ID3D12RootSignature *root;
    ID3D12PipelineState *pipeline;
} gpu;

static HRESULT wait_for(UINT64 serial) {
    UINT64 done = ID3D12Fence_GetCompletedValue(gpu.fence);
    if (done == UINT64_MAX) return ID3D12Device_GetDeviceRemovedReason(gpu.device);
    if (done >= serial) return S_OK;
    TRY(ID3D12Fence_SetEventOnCompletion(gpu.fence, serial, gpu.event));
    if (WaitForSingleObject(gpu.event, INFINITE) != WAIT_OBJECT_0) return E_FAIL;
    return ID3D12Device_GetDeviceRemovedReason(gpu.device);
}

static HRESULT drain(void) {
    TRY(ID3D12CommandQueue_Signal(gpu.queue, gpu.fence, ++gpu.serial));
    return wait_for(gpu.serial);
}

static HRESULT device_for(IDXGIFactory6 *factory, HWND window) {
    IDXGIAdapter1 *adapter = NULL;
    TRY(IDXGIFactory6_EnumAdapterByGpuPreference(factory, 0, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE,
        &IID_IDXGIAdapter1, (void **)&adapter));
    DXGI_ADAPTER_DESC1 adapter_desc;
    HRESULT hr = IDXGIAdapter1_GetDesc1(adapter, &adapter_desc);
    if (SUCCEEDED(hr) && (adapter_desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE)) hr = DXGI_ERROR_UNSUPPORTED;
    if (SUCCEEDED(hr)) hr = D3D12CreateDevice((IUnknown *)adapter, D3D_FEATURE_LEVEL_12_0,
        &IID_ID3D12Device, (void **)&gpu.device);
    RELEASE(adapter);
    if (FAILED(hr)) return hr;

    D3D12_COMMAND_QUEUE_DESC desc = {.Type = D3D12_COMMAND_LIST_TYPE_DIRECT};
    TRY(ID3D12Device_CreateCommandQueue(gpu.device, &desc, &IID_ID3D12CommandQueue, (void **)&gpu.queue));
    if (!window) return S_OK;

    DXGI_SWAP_CHAIN_DESC1 swap = {
        .Format = color, .SampleDesc.Count = 1, .BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT,
        .BufferCount = FRAME_COUNT, .SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD
    };
    IDXGISwapChain1 *chain = NULL;
    TRY(IDXGIFactory6_CreateSwapChainForHwnd(factory, (IUnknown *)gpu.queue, window, &swap, NULL, NULL, &chain));
    hr = IDXGISwapChain1_QueryInterface(chain, &IID_IDXGISwapChain3, (void **)&gpu.swap);
    RELEASE(chain);
    if (FAILED(hr)) return hr;
    return IDXGIFactory6_MakeWindowAssociation(factory, window, DXGI_MWA_NO_ALT_ENTER);
}

static HRESULT descriptors(D3D12_DESCRIPTOR_HEAP_TYPE type, UINT count,
                           ID3D12DescriptorHeap **heap, D3D12_CPU_DESCRIPTOR_HANDLE *start) {
    D3D12_DESCRIPTOR_HEAP_DESC desc = {.Type = type, .NumDescriptors = count};
    TRY(ID3D12Device_CreateDescriptorHeap(gpu.device, &desc, &IID_ID3D12DescriptorHeap, (void **)heap));
    ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart((*heap), start);
    return S_OK;
}

static HRESULT buffer(UINT64 bytes, D3D12_HEAP_TYPE type, D3D12_RESOURCE_STATES state, ID3D12Resource **out) {
    D3D12_HEAP_PROPERTIES heap = {.Type = type};
    D3D12_RESOURCE_DESC desc = {
        .Dimension = D3D12_RESOURCE_DIMENSION_BUFFER, .Width = bytes, .Height = 1,
        .DepthOrArraySize = 1, .MipLevels = 1, .SampleDesc.Count = 1, .Layout = D3D12_TEXTURE_LAYOUT_ROW_MAJOR
    };
    return ID3D12Device_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &desc, state,
        NULL, &IID_ID3D12Resource, (void **)out);
}

static void transition(ID3D12Resource *resource, D3D12_RESOURCE_STATES before, D3D12_RESOURCE_STATES after) {
    D3D12_RESOURCE_BARRIER barrier = {
        .Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION,
        .Transition = {resource, D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES, before, after}
    };
    ID3D12GraphicsCommandList_ResourceBarrier(gpu.list, 1, &barrier);
}

static HRESULT submit(void) {
    TRY(ID3D12GraphicsCommandList_Close(gpu.list));
    ID3D12CommandList *lists[] = {(ID3D12CommandList *)gpu.list};
    ID3D12CommandQueue_ExecuteCommandLists(gpu.queue, 1, lists);
    return S_OK;
}

static HRESULT upload(const Scene *scene) {
    if (scene->vertices > UINT_MAX / sizeof(Vertex) || scene->count > UINT_MAX / sizeof(Instance) ||
        scene->sphere_vertices > scene->vertices || scene->spheres > scene->count) return E_INVALIDARG;
    UINT vertices = (UINT)(scene->vertices * sizeof(Vertex));
    UINT instances = (UINT)(scene->count * sizeof(Instance));
    UINT64 bytes = (UINT64)vertices + instances;
    TRY(buffer(bytes, D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, &gpu.upload));
    TRY(buffer(bytes, D3D12_HEAP_TYPE_DEFAULT, D3D12_RESOURCE_STATE_COPY_DEST, &gpu.geometry));
    BYTE *mapped;
    D3D12_RANGE none = {0};
    TRY(ID3D12Resource_Map(gpu.upload, 0, &none, (void **)&mapped));
    memcpy(mapped, scene->mesh, vertices);
    memcpy(mapped + vertices, scene->objects, instances);
    ID3D12Resource_Unmap(gpu.upload, 0, NULL);
    ID3D12GraphicsCommandList_CopyBufferRegion(gpu.list, gpu.geometry, 0, gpu.upload, 0, bytes);
    transition(gpu.geometry, D3D12_RESOURCE_STATE_COPY_DEST,
        D3D12_RESOURCE_STATE_VERTEX_AND_CONSTANT_BUFFER | D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE);
    TRY(submit());
    TRY(drain());
    RELEASE(gpu.upload);

    D3D12_GPU_VIRTUAL_ADDRESS base = ID3D12Resource_GetGPUVirtualAddress(gpu.geometry);
    gpu.streams[0] = (D3D12_VERTEX_BUFFER_VIEW){base, vertices, sizeof(Vertex)};
    gpu.streams[1] = (D3D12_VERTEX_BUFFER_VIEW){base + vertices, instances, sizeof(Instance)};
    gpu.sphere_vertices = scene->sphere_vertices;
    gpu.cube_vertices = (UINT)scene->vertices - scene->sphere_vertices;
    gpu.spheres = scene->spheres;
    gpu.boxes = (UINT)scene->count - scene->spheres;
    for (gpu.lamp = 0; gpu.lamp < scene->count; ++gpu.lamp) {
        if (scene->objects[gpu.lamp].color_glow[3] > 0) return S_OK;
    }
    return E_INVALIDARG;
}

static HRESULT root_signature(void) {
    D3D12_ROOT_PARAMETER params[] = {
        {.ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS,
         .Constants = {.Num32BitValues = 12}, .ShaderVisibility = D3D12_SHADER_VISIBILITY_ALL},
        {.ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV,
         .Descriptor = {.ShaderRegister = 0}, .ShaderVisibility = D3D12_SHADER_VISIBILITY_PIXEL}
    };
    D3D12_ROOT_SIGNATURE_DESC desc = {
        .NumParameters = ARRAYSIZE(params), .pParameters = params,
        .Flags = D3D12_ROOT_SIGNATURE_FLAG_ALLOW_INPUT_ASSEMBLER_INPUT_LAYOUT
    };
    ID3DBlob *blob = NULL;
    TRY(D3D12SerializeRootSignature(&desc, D3D_ROOT_SIGNATURE_VERSION_1, &blob, NULL));
    HRESULT hr = ID3D12Device_CreateRootSignature(gpu.device, 0, ID3D10Blob_GetBufferPointer(blob),
        ID3D10Blob_GetBufferSize(blob), &IID_ID3D12RootSignature, (void **)&gpu.root);
    RELEASE(blob);
    return hr;
}

static HRESULT compile(const wchar_t *path, const char *entry, const char *profile, ID3DBlob **code) {
    ID3DBlob *log = NULL;
    HRESULT hr = D3DCompileFromFile(path, NULL, NULL, entry, profile,
        D3DCOMPILE_ENABLE_STRICTNESS | D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, code, &log);
    if (log) {
        const char *message = ID3D10Blob_GetBufferPointer(log);
        OutputDebugStringA(message);
        fputs(message, stderr);
        RELEASE(log);
    }
    return hr;
}

HRESULT gpu_reload(const wchar_t *shader) {
    static const D3D12_INPUT_ELEMENT_DESC layout[] = {
        {"POSITION", 0, DXGI_FORMAT_R32G32B32_FLOAT, 0, 0, D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA, 0},
        {"NORMAL", 0, DXGI_FORMAT_R32G32B32_FLOAT, 0, 12, D3D12_INPUT_CLASSIFICATION_PER_VERTEX_DATA, 0},
        {"CENTER", 0, DXGI_FORMAT_R32G32B32A32_FLOAT, 1, 0, D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA, 1},
        {"SIZE", 0, DXGI_FORMAT_R32G32B32A32_FLOAT, 1, 16, D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA, 1},
        {"TINT", 0, DXGI_FORMAT_R32G32B32A32_FLOAT, 1, 32, D3D12_INPUT_CLASSIFICATION_PER_INSTANCE_DATA, 1}
    };
    ID3DBlob *vs = NULL, *ps = NULL;
    ID3D12PipelineState *next = NULL;
    HRESULT hr = compile(shader, "vertex", "vs_5_1", &vs);
    if (SUCCEEDED(hr)) hr = compile(shader, "pixel", "ps_5_1", &ps);
    if (SUCCEEDED(hr)) {
        D3D12_GRAPHICS_PIPELINE_STATE_DESC desc = {
            .pRootSignature = gpu.root,
            .VS = {ID3D10Blob_GetBufferPointer(vs), ID3D10Blob_GetBufferSize(vs)},
            .PS = {ID3D10Blob_GetBufferPointer(ps), ID3D10Blob_GetBufferSize(ps)},
            .InputLayout = {layout, ARRAYSIZE(layout)},
            .BlendState.RenderTarget[0] = {
                .SrcBlend = D3D12_BLEND_ONE, .DestBlend = D3D12_BLEND_ZERO, .BlendOp = D3D12_BLEND_OP_ADD,
                .SrcBlendAlpha = D3D12_BLEND_ONE, .DestBlendAlpha = D3D12_BLEND_ZERO,
                .BlendOpAlpha = D3D12_BLEND_OP_ADD, .LogicOp = D3D12_LOGIC_OP_NOOP,
                .RenderTargetWriteMask = D3D12_COLOR_WRITE_ENABLE_ALL
            },
            .SampleMask = UINT_MAX,
            .RasterizerState = {
                .FillMode = D3D12_FILL_MODE_SOLID, .CullMode = D3D12_CULL_MODE_BACK,
                .FrontCounterClockwise = TRUE, .DepthClipEnable = TRUE
            },
            .DepthStencilState = {
                .DepthEnable = TRUE, .DepthWriteMask = D3D12_DEPTH_WRITE_MASK_ALL,
                .DepthFunc = D3D12_COMPARISON_FUNC_LESS
            },
            .PrimitiveTopologyType = D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE,
            .NumRenderTargets = 1, .RTVFormats[0] = color, .DSVFormat = depth, .SampleDesc.Count = 1
        };
        hr = ID3D12Device_CreateGraphicsPipelineState(gpu.device, &desc,
            &IID_ID3D12PipelineState, (void **)&next);
    }
    RELEASE(vs);
    RELEASE(ps);
    if (SUCCEEDED(hr) && gpu.pipeline) hr = drain();
    if (FAILED(hr)) {
        RELEASE(next);
        return hr;
    }
    RELEASE(gpu.pipeline);
    gpu.pipeline = next;
    return S_OK;
}

HRESULT gpu_open(HWND window, const Scene *scene, const wchar_t *shader) {
    IDXGIFactory6 *factory = NULL;
    TRY(CreateDXGIFactory2(0, &IID_IDXGIFactory6, (void **)&factory));
    HRESULT hr = device_for(factory, window);
    RELEASE(factory);
    if (FAILED(hr)) return hr;

    TRY(ID3D12Device_CreateFence(gpu.device, 0, D3D12_FENCE_FLAG_NONE, &IID_ID3D12Fence, (void **)&gpu.fence));
    gpu.event = CreateEventW(NULL, FALSE, FALSE, NULL);
    if (!gpu.event) return HRESULT_FROM_WIN32(GetLastError());

    D3D12_CPU_DESCRIPTOR_HANDLE rtv;
    TRY(descriptors(D3D12_DESCRIPTOR_HEAP_TYPE_RTV, FRAME_COUNT, &gpu.rtvs, &rtv));
    TRY(descriptors(D3D12_DESCRIPTOR_HEAP_TYPE_DSV, 1, &gpu.dsvs, &gpu.dsv));
    UINT stride = ID3D12Device_GetDescriptorHandleIncrementSize(gpu.device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    for (UINT i = 0; i < FRAME_COUNT; ++i) {
        gpu.frames[i].rtv.ptr = rtv.ptr + i * stride;
        TRY(ID3D12Device_CreateCommandAllocator(gpu.device, D3D12_COMMAND_LIST_TYPE_DIRECT,
            &IID_ID3D12CommandAllocator, (void **)&gpu.frames[i].allocator));
    }
    TRY(ID3D12Device_CreateCommandList(gpu.device, 0, D3D12_COMMAND_LIST_TYPE_DIRECT, gpu.frames[0].allocator,
        NULL, &IID_ID3D12GraphicsCommandList, (void **)&gpu.list));
    TRY(upload(scene));
    TRY(root_signature());
    return gpu_reload(shader);
}

static HRESULT resize(UINT width, UINT height) {
    if (gpu.width == width && gpu.height == height) return S_OK;
    if (gpu.width) {
        TRY(drain());
        for (UINT i = 0; i < FRAME_COUNT; ++i) RELEASE(gpu.frames[i].target);
        RELEASE(gpu.z);
        RELEASE(gpu.readback);
    }
    D3D12_HEAP_PROPERTIES heap = {.Type = D3D12_HEAP_TYPE_DEFAULT};
    D3D12_RESOURCE_DESC texture = {
        .Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D, .Width = width, .Height = height,
        .DepthOrArraySize = 1, .MipLevels = 1, .SampleDesc.Count = 1,
        .Format = depth, .Flags = D3D12_RESOURCE_FLAG_ALLOW_DEPTH_STENCIL
    };
    D3D12_CLEAR_VALUE clear = {.Format = depth, .DepthStencil.Depth = 1.0f};
    TRY(ID3D12Device_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &texture,
        D3D12_RESOURCE_STATE_DEPTH_WRITE, &clear, &IID_ID3D12Resource, (void **)&gpu.z));
    ID3D12Device_CreateDepthStencilView(gpu.device, gpu.z, NULL, gpu.dsv);

    if (gpu.swap) {
        TRY(IDXGISwapChain3_ResizeBuffers(gpu.swap, FRAME_COUNT, width, height, color, 0));
        for (UINT i = 0; i < FRAME_COUNT; ++i) {
            Frame *frame = &gpu.frames[i];
            TRY(IDXGISwapChain3_GetBuffer(gpu.swap, i, &IID_ID3D12Resource, (void **)&frame->target));
            ID3D12Device_CreateRenderTargetView(gpu.device, frame->target, NULL, frame->rtv);
        }
    } else {
        Frame *frame = &gpu.frames[0];
        texture.Format = color;
        texture.Flags = D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET;
        TRY(ID3D12Device_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &texture,
            D3D12_RESOURCE_STATE_RENDER_TARGET, NULL, &IID_ID3D12Resource, (void **)&frame->target));
        ID3D12Device_CreateRenderTargetView(gpu.device, frame->target, NULL, frame->rtv);
        UINT64 bytes;
        ID3D12Device_GetCopyableFootprints(gpu.device, &texture, 0, 1, 0, &gpu.footprint, NULL, NULL, &bytes);
        TRY(buffer(bytes, D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST, &gpu.readback));
    }
    gpu.width = width;
    gpu.height = height;
    return S_OK;
}

static HRESULT capture(Frame *frame, const wchar_t *output) {
    transition(frame->target, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_COPY_SOURCE);
    D3D12_TEXTURE_COPY_LOCATION from = {
        .pResource = frame->target, .Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX, .SubresourceIndex = 0
    };
    D3D12_TEXTURE_COPY_LOCATION to = {
        .pResource = gpu.readback, .Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT,
        .PlacedFootprint = gpu.footprint
    };
    ID3D12GraphicsCommandList_CopyTextureRegion(gpu.list, &to, 0, 0, 0, &from, NULL);
    TRY(submit());
    TRY(drain());
    BYTE *pixels;
    TRY(ID3D12Resource_Map(gpu.readback, 0, NULL, (void **)&pixels));
    HRESULT hr = save_png(output, gpu.width, gpu.height, gpu.footprint.Footprint.RowPitch, pixels);
    D3D12_RANGE none = {0};
    ID3D12Resource_Unmap(gpu.readback, 0, &none);
    return hr;
}

HRESULT gpu_draw(const View *view, UINT width, UINT height, const wchar_t *output) {
    if (!width || !height) return S_OK;
    TRY(resize(width, height));
    UINT index = gpu.swap ? IDXGISwapChain3_GetCurrentBackBufferIndex(gpu.swap) : 0;
    Frame *frame = &gpu.frames[index];
    // Only reuse an allocator after its own frame retires. Waiting for the whole queue stalls flight.
    TRY(wait_for(frame->submitted));
    TRY(ID3D12CommandAllocator_Reset(frame->allocator));
    TRY(ID3D12GraphicsCommandList_Reset(gpu.list, frame->allocator, gpu.pipeline));
    if (gpu.swap) transition(frame->target, D3D12_RESOURCE_STATE_PRESENT, D3D12_RESOURCE_STATE_RENDER_TARGET);

    const float sky[4] = {0.22f, 0.26f, 0.31f, 1.0f};
    D3D12_VIEWPORT area = {0, 0, (float)width, (float)height, 0, 1};
    D3D12_RECT scissor = {0, 0, (LONG)width, (LONG)height};
    struct {
        float x, y, z, focal, right_x, right_y, aspect;
        UINT lamp;
        float forward_x, forward_y, forward_z;
        UINT spheres;
    } camera = {
        view->x, view->y, view->z, view->focal,
        view->right_x, view->right_y, (float)width / height, gpu.lamp,
        view->forward_x, view->forward_y, view->forward_z, gpu.spheres
    };
    ID3D12GraphicsCommandList_RSSetViewports(gpu.list, 1, &area);
    ID3D12GraphicsCommandList_RSSetScissorRects(gpu.list, 1, &scissor);
    ID3D12GraphicsCommandList_OMSetRenderTargets(gpu.list, 1, &frame->rtv, FALSE, &gpu.dsv);
    ID3D12GraphicsCommandList_ClearRenderTargetView(gpu.list, frame->rtv, sky, 0, NULL);
    ID3D12GraphicsCommandList_ClearDepthStencilView(gpu.list, gpu.dsv, D3D12_CLEAR_FLAG_DEPTH, 1, 0, 0, NULL);
    ID3D12GraphicsCommandList_SetGraphicsRootSignature(gpu.list, gpu.root);
    ID3D12GraphicsCommandList_SetGraphicsRoot32BitConstants(gpu.list, 0, 12, &camera, 0);
    ID3D12GraphicsCommandList_SetGraphicsRootShaderResourceView(gpu.list, 1, gpu.streams[1].BufferLocation);
    ID3D12GraphicsCommandList_IASetPrimitiveTopology(gpu.list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    ID3D12GraphicsCommandList_IASetVertexBuffers(gpu.list, 0, 2, gpu.streams);
    ID3D12GraphicsCommandList_DrawInstanced(gpu.list, gpu.sphere_vertices, gpu.spheres, 0, 0);
    ID3D12GraphicsCommandList_DrawInstanced(gpu.list, gpu.cube_vertices, gpu.boxes, gpu.sphere_vertices, gpu.spheres);

    if (output) return capture(frame, output);
    transition(frame->target, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_PRESENT);
    TRY(submit());
    TRY(IDXGISwapChain3_Present(gpu.swap, 1, 0));
    frame->submitted = ++gpu.serial;
    return ID3D12CommandQueue_Signal(gpu.queue, gpu.fence, frame->submitted);
}

void gpu_close(void) {
    if (gpu.event) drain();
    RELEASE(gpu.list);
    for (UINT i = 0; i < FRAME_COUNT; ++i) {
        RELEASE(gpu.frames[i].target);
        RELEASE(gpu.frames[i].allocator);
    }
    RELEASE(gpu.swap);
    RELEASE(gpu.geometry);
    RELEASE(gpu.upload);
    RELEASE(gpu.readback);
    RELEASE(gpu.z);
    RELEASE(gpu.rtvs);
    RELEASE(gpu.dsvs);
    RELEASE(gpu.pipeline);
    RELEASE(gpu.root);
    RELEASE(gpu.fence);
    if (gpu.event) CloseHandle(gpu.event);
    RELEASE(gpu.queue);
    RELEASE(gpu.device);
}
