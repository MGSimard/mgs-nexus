#include "gpu.h"

Gpu gpu;

enum { BACK_COUNT = 2, CONSTANT_BYTES = 65536 };

// The same record as Frame in shaders/scene.hlsl.
typedef struct {
    float eye[4], right[4], up[4], forward[4];
    float sky[32], lens[4], gain[LAYER_MAX][4];
    UINT width, height, lamps, image_width;
    float shown[2];
    UINT fine, aces, mode, top, tall, chosen;
    float bloom, glare;
    UINT old, greys;
    float split;
    UINT pitch, layers, overlay_only;
    float mark_right[4], mark_up[4], mark_out[4], mark_at[4];
} Frame;
_Static_assert(sizeof(Frame) == 480, "Frame layout");

/**
 * Light adds up in `light`. The denoiser goes back and forth between the two in `work` and ends in the first. `mixed` has the
 * whole picture after the light desk, and the first `halo` what spreads in the lens.
 */
typedef struct {
    UINT width, height;
    UINT top, rows, tall, layers;
    bool cleans;
    ID3D12Resource *light, *work[2], *mixed, *halo[2];
} Picture;

static struct { UINT width, tall, fine; bool cleans; } plan = {STILL_WIDTH, STILL_HEIGHT, 1, false};

static Picture pictures[TARGET_COUNT];
static IDXGISwapChain3 *swap;
static ID3D12Fence *fence;
static HANDLE done;
static UINT64 serial;
static ID3D12DescriptorHeap *rtvs, *dsvs;
static ID3D12Resource *back[BACK_COUNT], *still, *readback[STILL_COUNT], *constants, *smooth, *distances;
static ID3D12Resource *flight_depth, *pinned, *palette, *swatches, *found, *answer;
static D3D12_CPU_DESCRIPTOR_HANDLE flight_view, back_view[BACK_COUNT], still_view, smooth_view, depth_view;
static D3D12_PLACED_SUBRESOURCE_FOOTPRINT footprint, pin_print;
static BYTE *constant_bytes;
static float (*colours)[4];
static UINT picture_layers, constant_used, width, height, chosen = NO_OBJECT, swatch_count;
static HRESULT draw_error;
static bool recording, presenting, narrow, pinning, counting, coloured;
static float split;

static HRESULT wait_idle(void) {
    TRY(ID3D12CommandQueue_Signal(gpu.queue, fence, ++serial));
    if (ID3D12Fence_GetCompletedValue(fence) < serial) {
        TRY(ID3D12Fence_SetEventOnCompletion(fence, serial, done));
        if (WaitForSingleObject(done, INFINITE) != WAIT_OBJECT_0) return E_FAIL;
    }
    return ID3D12Device5_GetDeviceRemovedReason(gpu.device);
}

void gpu_settle(void) {
    if (done) wait_idle();
}

static HRESULT device_for(IDXGIFactory6 *factory, HWND window) {
    IDXGIAdapter1 *adapter = NULL;
    TRY(IDXGIFactory6_EnumAdapterByGpuPreference(factory, 0, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE,
        &IID_IDXGIAdapter1, (void **)&adapter));
    DXGI_ADAPTER_DESC1 adapter_desc;
    HRESULT hr = IDXGIAdapter1_GetDesc1(adapter, &adapter_desc);
    if (SUCCEEDED(hr) && (adapter_desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE)) hr = DXGI_ERROR_UNSUPPORTED;
    if (SUCCEEDED(hr)) hr = D3D12CreateDevice((IUnknown *)adapter, D3D_FEATURE_LEVEL_12_0,
        &IID_ID3D12Device5, (void **)&gpu.device);
    RELEASE(adapter);
    if (FAILED(hr)) return hr;
    D3D12_FEATURE_DATA_D3D12_OPTIONS5 rays = {0};
    TRY(ID3D12Device5_CheckFeatureSupport(gpu.device, D3D12_FEATURE_D3D12_OPTIONS5, &rays, sizeof(rays)));
    if (rays.RaytracingTier < D3D12_RAYTRACING_TIER_1_1) return DXGI_ERROR_UNSUPPORTED;

    D3D12_COMMAND_QUEUE_DESC desc = {.Type = D3D12_COMMAND_LIST_TYPE_DIRECT};
    TRY(ID3D12Device5_CreateCommandQueue(gpu.device, &desc, &IID_ID3D12CommandQueue, (void **)&gpu.queue));
    if (!window) return S_OK;

    DXGI_SWAP_CHAIN_DESC1 chain_desc = {
        .Format = color, .SampleDesc.Count = 1, .BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT,
        .BufferCount = BACK_COUNT, .SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD
    };
    IDXGISwapChain1 *chain = NULL;
    TRY(IDXGIFactory6_CreateSwapChainForHwnd(factory, (IUnknown *)gpu.queue, window, &chain_desc, NULL, NULL, &chain));
    hr = IDXGISwapChain1_QueryInterface(chain, &IID_IDXGISwapChain3, (void **)&swap);
    RELEASE(chain);
    if (FAILED(hr)) return hr;
    return IDXGIFactory6_MakeWindowAssociation(factory, window, DXGI_MWA_NO_ALT_ENTER);
}

HRESULT gpu_buffer(UINT64 bytes, D3D12_HEAP_TYPE type, D3D12_RESOURCE_STATES state, D3D12_RESOURCE_FLAGS flags, ID3D12Resource **out) {
    D3D12_HEAP_PROPERTIES heap = {.Type = type};
    D3D12_RESOURCE_DESC desc = {
        .Dimension = D3D12_RESOURCE_DIMENSION_BUFFER, .Width = bytes, .Height = 1, .DepthOrArraySize = 1,
        .MipLevels = 1, .SampleDesc.Count = 1, .Layout = D3D12_TEXTURE_LAYOUT_ROW_MAJOR, .Flags = flags
    };
    return ID3D12Device5_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &desc, state,
        NULL, &IID_ID3D12Resource, (void **)out);
}

void gpu_transition(ID3D12Resource *resource, D3D12_RESOURCE_STATES before, D3D12_RESOURCE_STATES after) {
    D3D12_RESOURCE_BARRIER barrier = {
        .Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION,
        .Transition = {resource, D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES, before, after}
    };
    ID3D12GraphicsCommandList4_ResourceBarrier(gpu.list, 1, &barrier);
}

static HRESULT root_signature(void) {
    D3D12_ROOT_PARAMETER params[ROOT_COUNT] = {
        [ROOT_PASS] = {.ParameterType = D3D12_ROOT_PARAMETER_TYPE_32BIT_CONSTANTS, .Constants = {1, 0, 3}},
        [ROOT_FRAME] = {.ParameterType = D3D12_ROOT_PARAMETER_TYPE_CBV}
    };
    for (UINT i = 0; i <= BLOCK_COUNT; ++i) {
        params[ROOT_BLOCKS + i].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[ROOT_BLOCKS + i].Descriptor.ShaderRegister = i;
    }
    for (UINT i = 0; i < 2; ++i) {
        params[ROOT_PINNED + i].ParameterType = D3D12_ROOT_PARAMETER_TYPE_SRV;
        params[ROOT_PINNED + i].Descriptor.ShaderRegister = BLOCK_COUNT + 1 + i;
    }
    for (UINT i = 0; i < 3; ++i) {
        params[ROOT_LIGHT + i].ParameterType = D3D12_ROOT_PARAMETER_TYPE_UAV;
        params[ROOT_LIGHT + i].Descriptor.ShaderRegister = i;
    }
    D3D12_DESCRIPTOR_RANGE range = {.RangeType = D3D12_DESCRIPTOR_RANGE_TYPE_SRV, .NumDescriptors = 1, .BaseShaderRegister = IMAGES};
    params[ROOT_BLOCKS + IMAGES] = (D3D12_ROOT_PARAMETER){.ParameterType = D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE,
        .DescriptorTable = {1, &range}};
    D3D12_STATIC_SAMPLER_DESC sampler = {.Filter = D3D12_FILTER_MIN_MAG_LINEAR_MIP_POINT,
        .AddressU = D3D12_TEXTURE_ADDRESS_MODE_CLAMP, .AddressV = D3D12_TEXTURE_ADDRESS_MODE_CLAMP,
        .AddressW = D3D12_TEXTURE_ADDRESS_MODE_CLAMP, .ComparisonFunc = D3D12_COMPARISON_FUNC_NEVER, .MaxLOD = D3D12_FLOAT32_MAX};
    D3D12_ROOT_SIGNATURE_DESC desc = {.NumParameters = ROOT_COUNT, .pParameters = params,
        .NumStaticSamplers = 1, .pStaticSamplers = &sampler};
    ID3DBlob *blob = NULL;
    TRY(D3D12SerializeRootSignature(&desc, D3D_ROOT_SIGNATURE_VERSION_1, &blob, NULL));
    HRESULT hr = ID3D12Device5_CreateRootSignature(gpu.device, 0, ID3D10Blob_GetBufferPointer(blob),
        ID3D10Blob_GetBufferSize(blob), &IID_ID3D12RootSignature, (void **)&gpu.root);
    RELEASE(blob);
    return hr;
}

static HRESULT make_buffer(UINT64 bytes, ID3D12Resource **out) {
    return gpu_buffer(bytes, D3D12_HEAP_TYPE_DEFAULT, D3D12_RESOURCE_STATE_COMMON, D3D12_RESOURCE_FLAG_ALLOW_UNORDERED_ACCESS, out);
}

static void free_picture(Picture *p) {
    RELEASE(p->light);
    RELEASE(p->mixed);
    for (UINT i = 0; i < 2; ++i) {
        RELEASE(p->work[i]);
        RELEASE(p->halo[i]);
    }
    *p = (Picture){0};
}

static HRESULT make_picture(UINT target, UINT w, UINT h, UINT tall, bool cleans, UINT layers) {
    Picture *p = &pictures[target];
    if (p->light && p->width == w && p->height == h && p->tall == tall && p->cleans == cleans && p->layers == layers) return S_OK;
    free_picture(p);
    UINT64 pixels = (UINT64)w * h;
    p->layers = layers;
    // Two more layers hold what the camera sees first, which guides the denoiser.
    HRESULT hr = make_buffer(pixels * (layers + 2) * 16, &p->light);
    if (SUCCEEDED(hr)) hr = make_buffer((UINT64)w * tall * 8, &p->mixed);
    for (UINT i = 0; i < 2 && SUCCEEDED(hr); ++i) {
        if (cleans) hr = make_buffer(pixels * layers * 8, &p->work[i]);
        if (SUCCEEDED(hr)) hr = make_buffer((UINT64)((w + 1) / 2) * ((tall + 1) / 2) * 8, &p->halo[i]);
    }
    if (FAILED(hr)) {
        free_picture(p);
        return hr;
    }
    p->width = w;
    p->height = p->rows = h;
    p->tall = tall;
    p->cleans = cleans;
    return S_OK;
}

static HRESULT make_still(UINT count) {
    D3D12_HEAP_PROPERTIES heap = {.Type = D3D12_HEAP_TYPE_DEFAULT};
    D3D12_RESOURCE_DESC texture = {
        .Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D, .Width = STILL_WIDTH, .Height = STILL_HEIGHT,
        .DepthOrArraySize = 1, .MipLevels = 1, .SampleDesc.Count = 1,
        .Format = color, .Flags = D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET
    };
    TRY(ID3D12Device5_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &texture,
        D3D12_RESOURCE_STATE_RENDER_TARGET, NULL, &IID_ID3D12Resource, (void **)&still));
    ID3D12Device5_CreateRenderTargetView(gpu.device, still, NULL, still_view);
    UINT64 bytes;
    ID3D12Device5_GetCopyableFootprints(gpu.device, &texture, 0, 1, 0, &footprint, NULL, NULL, &bytes);
    for (UINT i = 0; i < count; ++i)
        TRY(gpu_buffer(bytes, D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_FLAG_NONE, &readback[i]));
    return S_OK;
}

HRESULT gpu_open(HWND window, const Scene *scene, const wchar_t *shaders) {
    gpu.scene = scene;
    IDXGIFactory6 *factory = NULL;
    TRY(CreateDXGIFactory2(0, &IID_IDXGIFactory6, (void **)&factory));
    HRESULT hr = device_for(factory, window);
    RELEASE(factory);
    if (FAILED(hr)) return hr;

    TRY(ID3D12Device5_CreateFence(gpu.device, 0, D3D12_FENCE_FLAG_NONE, &IID_ID3D12Fence, (void **)&fence));
    done = CreateEventW(NULL, FALSE, FALSE, NULL);
    if (!done) return HRESULT_FROM_WIN32(GetLastError());

    D3D12_DESCRIPTOR_HEAP_DESC heap = {.Type = D3D12_DESCRIPTOR_HEAP_TYPE_RTV, .NumDescriptors = BACK_COUNT + 2};
    TRY(ID3D12Device5_CreateDescriptorHeap(gpu.device, &heap, &IID_ID3D12DescriptorHeap, (void **)&rtvs));
    D3D12_DESCRIPTOR_HEAP_DESC one = {.Type = D3D12_DESCRIPTOR_HEAP_TYPE_DSV, .NumDescriptors = 2};
    TRY(ID3D12Device5_CreateDescriptorHeap(gpu.device, &one, &IID_ID3D12DescriptorHeap, (void **)&dsvs));
    ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(dsvs, &depth_view);
    flight_view.ptr = depth_view.ptr + ID3D12Device5_GetDescriptorHandleIncrementSize(gpu.device, D3D12_DESCRIPTOR_HEAP_TYPE_DSV);
    ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart(rtvs, &still_view);
    UINT stride = ID3D12Device5_GetDescriptorHandleIncrementSize(gpu.device, D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
    for (UINT i = 0; i < BACK_COUNT; ++i) back_view[i].ptr = still_view.ptr + (i + 1) * stride;
    smooth_view.ptr = still_view.ptr + (BACK_COUNT + 1) * stride;

    TRY(ID3D12Device5_CreateCommandAllocator(gpu.device, D3D12_COMMAND_LIST_TYPE_DIRECT,
        &IID_ID3D12CommandAllocator, (void **)&gpu.allocator));
    TRY(ID3D12Device5_CreateCommandList1(gpu.device, 0, D3D12_COMMAND_LIST_TYPE_DIRECT,
        D3D12_COMMAND_LIST_FLAG_NONE, &IID_ID3D12GraphicsCommandList4, (void **)&gpu.list));
    TRY(gpu_buffer(CONSTANT_BYTES, D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &constants));
    D3D12_RANGE none = {0};
    TRY(ID3D12Resource_Map(constants, 0, &none, (void **)&constant_bytes));
    TRY(gpu_buffer(256 * 16, D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &palette));
    TRY(ID3D12Resource_Map(palette, 0, &none, (void **)&colours));
    _Static_assert(sizeof(Pick) == 32, "seen in live.hlsl writes four pairs");
    TRY(make_buffer(sizeof(Pick), &found));
    TRY(gpu_buffer(sizeof(Pick), D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_FLAG_NONE, &answer));
    TRY(root_signature());
    TRY(make_still(window ? STILL_COUNT : 1));
    // A card that has never run Heliograph takes seconds over both of these, so they overlap.
    TRY(shaders_start(shaders));
    return S_OK;
}

HRESULT gpu_resize(UINT w, UINT h, bool old) {
    bool same = width == w && height == h;
    UINT layers = gpu.scene->header->layers;
    if (same && narrow == old && picture_layers == layers) return S_FALSE;
    if (!same) {
        for (UINT i = 0; i < BACK_COUNT; ++i) RELEASE(back[i]);
        if (!swap) {
            D3D12_HEAP_PROPERTIES heap = {.Type = D3D12_HEAP_TYPE_DEFAULT};
            D3D12_RESOURCE_DESC desc = {
                .Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D, .Width = w, .Height = h, .DepthOrArraySize = 1,
                .MipLevels = 1, .SampleDesc.Count = 1, .Format = color, .Flags = D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET
            };
            TRY(ID3D12Device5_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &desc,
                D3D12_RESOURCE_STATE_COMMON, NULL, &IID_ID3D12Resource, (void **)&back[0]));
            ID3D12Device5_CreateRenderTargetView(gpu.device, back[0], NULL, back_view[0]);
        } else {
            TRY(IDXGISwapChain3_ResizeBuffers(swap, BACK_COUNT, w, h, color, 0));
            for (UINT i = 0; i < BACK_COUNT; ++i) {
                TRY(IDXGISwapChain3_GetBuffer(swap, i, &IID_ID3D12Resource, (void **)&back[i]));
                ID3D12Device5_CreateRenderTargetView(gpu.device, back[i], NULL, back_view[i]);
            }
        }
        RELEASE(smooth);
        RELEASE(distances);
        RELEASE(flight_depth);
        gpu_pin(false);
    }
    // Free the old pictures first. Two sets at once can outgrow the card.
    free_picture(&pictures[FULL]);
    free_picture(&pictures[DRAFT]);
    UINT fw = w > FULL_WIDTH_MAX ? FULL_WIDTH_MAX : w, fh = (UINT)MulDiv((int)h, (int)fw, (int)w);
    if (old) {
        fh = OLD_LINES;
        fw = (UINT)MulDiv((int)w, OLD_LINES, (int)h);
    }
    if (!fh) fh = 1;
    if (!fw) fw = 1;
    pictures[FULL] = (Picture){.width = fw, .height = fh, .rows = fh, .tall = fh, .layers = layers};
    pictures[DRAFT] = (Picture){.width = (fw + 1) / 2, .height = (fh + 1) / 2, .rows = (fh + 1) / 2,
        .tall = (fh + 1) / 2, .layers = layers};
    width = w;
    height = h;
    picture_layers = layers;
    narrow = old;
    return S_OK;
}

void gpu_plan(const Shot *shot) {
    bool fine = shot->settings.mode == MODE_CINEMATIC, old = !fine && shot->settings.old;
    plan.fine = fine ? 2 : 1;
    plan.cleans = fine;
    plan.tall = old ? OLD_LINES : STILL_HEIGHT * plan.fine;
    plan.width = old ? OLD_LINES * STILL_WIDTH / STILL_HEIGHT : STILL_WIDTH * plan.fine;
}

UINT gpu_rows(UINT target) {
    return target == STILL ? plan.tall : pictures[target].height;
}

void gpu_split(float at) { split = at; }
void gpu_choose(UINT object) { chosen = object; }
void gpu_pin(bool on) {
    pinning = on;
    if (on) return;
    gpu_settle();
    RELEASE(pinned);
}

HRESULT gpu_begin(void) {
    TRY(ID3D12CommandAllocator_Reset(gpu.allocator));
    TRY(ID3D12GraphicsCommandList4_Reset(gpu.list, gpu.allocator, NULL));
    constant_used = 0;
    recording = true;
    if (benchmarking) bench_begin();
    return S_OK;
}

static D3D12_GPU_VIRTUAL_ADDRESS address(ID3D12Resource *resource) {
    return ID3D12Resource_GetGPUVirtualAddress(resource);
}

static void frame_for(UINT target, const Shot *shot, Frame *f) {
    const Scene *scene = world_scene(shot->version);
    const LabHeader *h = scene->header;
    const Picture *p = &pictures[target];
    const Settings *s = &shot->settings;
    const View *v = &shot->view;
    float half = 1 / v->focal;
    *f = (Frame){
        .eye = {v->x, v->y, v->z}, .right = {v->right_x, v->right_y, 0, half},
        .up = {v->right_y * v->forward_z, -v->right_x * v->forward_z, v->right_x * v->forward_y - v->right_y * v->forward_x,
               half * (target == STILL ? (float)STILL_HEIGHT / STILL_WIDTH : (float)height / width)},
        .forward = {v->forward_x, v->forward_y, v->forward_z},
        .layers = p->layers, .width = p->width, .height = p->rows, .top = p->top, .tall = p->tall, .lamps = h->lights, .image_width = h->image_width,
        .shown = {target == STILL ? STILL_WIDTH : (float)width, target == STILL ? STILL_HEIGHT : (float)height},
        .fine = target == STILL ? plan.fine : 1, .mode = s->mode, .aces = s->switches >> SW_ACES & 1, .greys = s->greys,
        .bloom = s->switches >> SW_BLOOM & 1 ? s->halo : 0, .glare = s->switches >> SW_GLARE & 1 ? s->rays : 0,
        .chosen = target == STILL ? 0 : chosen + 1, .old = coloured && s->old && s->mode == MODE_CLASSIC
    };
    memcpy(f->sky, lab_sky(scene, s->switches), sizeof(f->sky));
    if (target != STILL && is_mark(chosen) && (chosen & ~MARK_BIT) < h->marks) {
        const LabMark *m = &scene->marks[chosen & ~MARK_BIT];
        memcpy(f->mark_right, m->right, sizeof(m->right));
        memcpy(f->mark_up, m->up, sizeof(m->up));
        memcpy(f->mark_out, m->out, sizeof(m->out));
        memcpy(f->mark_at, m->at, sizeof(m->at));
        f->mark_right[3] = .5f * m->size[0];
        f->mark_up[3] = .5f * m->size[1];
        f->mark_out[3] = m->depth;
        f->mark_at[3] = m->radius;
    }
    f->sky[23] += s->rotation / 360;
    if (s->mode == MODE_FULLBRIGHT) f->sky[15] = 1;   // the exposure
    memcpy(f->gain, shot->gain, sizeof(f->gain));
    // The lens in millimetres is 18 x focal, and half its opening in metres is that over 2000 stops.
    float focus = s->switches >> SW_FAR & 1 ? 94 : s->metres > 0 ? s->metres : shot->focus;
    if (s->switches >> SW_FOCUS & 1 && focus > 0 && s->stop > 0)
        memcpy(f->lens, (float[4]){focus, v->focal * 18 / (2000 * s->stop), 7}, 16);
}

static HRESULT put_frame(const Frame *f, bool draws) {
    enum { STEP = (sizeof(Frame) + 255) & ~255 };
    if (constant_used + STEP > CONSTANT_BYTES) return E_OUTOFMEMORY;
    memcpy(constant_bytes + constant_used, f, sizeof(*f));
    D3D12_GPU_VIRTUAL_ADDRESS at = address(constants) + constant_used;
    constant_used += STEP;
    if (draws) ID3D12GraphicsCommandList4_SetGraphicsRootConstantBufferView(gpu.list, ROOT_FRAME, at);
    else ID3D12GraphicsCommandList4_SetComputeRootConstantBufferView(gpu.list, ROOT_FRAME, at);
    return S_OK;
}

static void dispatch(UINT columns, UINT rows) {
    ID3D12GraphicsCommandList4_Dispatch(gpu.list, (columns + 7) / 8, (rows + 7) / 8, 1);
    D3D12_RESOURCE_BARRIER all = {.Type = D3D12_RESOURCE_BARRIER_TYPE_UAV};
    ID3D12GraphicsCommandList4_ResourceBarrier(gpu.list, 1, &all);
}

static void constant(UINT a, UINT b, UINT c) {
    ID3D12GraphicsCommandList4_SetComputeRoot32BitConstants(gpu.list, ROOT_PASS, 3, ((UINT[3]){a, b, c}), 0);
}

static HRESULT start(UINT pass, const Frame *f) {
    ID3D12GraphicsCommandList4_SetComputeRootSignature(gpu.list, gpu.root);
    ID3D12GraphicsCommandList4_SetPipelineState(gpu.list, gpu.pipelines.compute[pass]);
    return put_frame(f, false);
}

static void bind_blocks(const World *w, bool graphics) {
    ID3D12DescriptorHeap *heap = w->images;
    ID3D12GraphicsCommandList4_SetDescriptorHeaps(gpu.list, 1, &heap);
    D3D12_GPU_DESCRIPTOR_HANDLE images;
    ID3D12DescriptorHeap_GetGPUDescriptorHandleForHeapStart(heap, &images);
    if (graphics) ID3D12GraphicsCommandList4_SetGraphicsRootDescriptorTable(gpu.list, ROOT_BLOCKS + IMAGES, images);
    else ID3D12GraphicsCommandList4_SetComputeRootDescriptorTable(gpu.list, ROOT_BLOCKS + IMAGES, images);
    for (UINT i = 0; i < BLOCK_COUNT; ++i) {
        if (i == IMAGES) continue;
        if (graphics) ID3D12GraphicsCommandList4_SetGraphicsRootShaderResourceView(gpu.list, ROOT_BLOCKS + i, w->blocks[i]);
        else ID3D12GraphicsCommandList4_SetComputeRootShaderResourceView(gpu.list, ROOT_BLOCKS + i, w->blocks[i]);
    }
}

static void show_world(UINT target) {
    const World *w = &gpu.worlds[target == STILL ? WORLD_STILL : WORLD_VIEW];
    bind_blocks(w, false);
    ID3D12GraphicsCommandList4_SetComputeRootShaderResourceView(gpu.list, ROOT_WORLD, w->tree);
}

static void between(ID3D12Resource *from, ID3D12Resource *into) {
    ID3D12GraphicsCommandList4_SetComputeRootUnorderedAccessView(gpu.list, ROOT_FROM, address(from));
    ID3D12GraphicsCommandList4_SetComputeRootUnorderedAccessView(gpu.list, ROOT_INTO, address(into));
}

HRESULT gpu_trace(UINT target, const Shot *shot, UINT sample, UINT row, UINT rows) {
    Picture *p = &pictures[target];
    if (target != STILL) {
        UINT mode = shot->settings.mode;
        UINT layers = mode < MODE_CLASSIC ? 1 : gpu.scene->header->layers;
        TRY(make_picture(target, p->width, p->height, p->tall, mode == MODE_CINEMATIC, layers));
    }
    if (target == STILL) {
        // F5 freezes the desk. Mixing each sample before cleaning lets all
        // 2560 x 1440 pixels fit at once, without tracing overlapping bands.
        TRY(make_picture(STILL, plan.width, plan.tall, plan.tall, plan.cleans,
            plan.cleans ? 1 : world_scene(shot->version)->header->layers));
    }
    Frame f;
    frame_for(target, shot, &f);
    UINT mode = shot->settings.mode;
    TRY(start(mode == MODE_CINEMATIC ? CINEMATIC : mode == MODE_CLASSIC ? CLASSIC : LIVE, &f));
    constant(row, sample, 0);
    show_world(target);
    ID3D12GraphicsCommandList4_SetComputeRootUnorderedAccessView(gpu.list, ROOT_LIGHT, address(p->light));
    dispatch(p->width, rows);
    if (benchmarking && target == STILL) bench_samples(p->width, rows);
    return S_OK;
}

// Pass 0 averages, 1 to 5 sweep wider each time, and 6 gives detail back. They take turns writing to the two buffers.
void gpu_clean(UINT target, UINT samples, UINT pass, UINT row, UINT rows) {
    const Picture *p = &pictures[target];
    Frame f = {.layers = p->layers, .width = p->width, .height = p->rows, .tall = p->tall};
    start(pass == 0 ? BEGIN : pass == 6 ? RESTORE : SWEEP, &f);
    constant(row, samples, pass ? 1u << (pass - 1) : 0);
    ID3D12GraphicsCommandList4_SetComputeRootUnorderedAccessView(gpu.list, ROOT_LIGHT, address(p->light));
    between(p->work[(pass + 1) & 1], p->work[pass & 1]);
    dispatch(p->width, rows);
}

static void mix(UINT target, const Frame *f, UINT samples) {
    const Picture *p = &pictures[target];
    start(MIX, f);
    constant(0, samples, 0);
    ID3D12GraphicsCommandList4_SetComputeRootUnorderedAccessView(gpu.list, ROOT_LIGHT, address(p->light));
    between(p->work[0] ? p->work[0] : p->light, p->mixed);
    dispatch(p->width, p->rows);
}

static void spread(UINT target, const Frame *f) {
    const Picture *p = &pictures[target];
    UINT w = (p->width + 1) / 2, h = (p->tall + 1) / 2;
    start(HIGHLIGHTS, f);
    between(p->mixed, p->halo[0]);
    dispatch(w, h);
    for (UINT down = 0; down < 2; ++down) {
        start(BLUR, f);
        constant(0, 0, down);
        between(p->halo[down], p->halo[!down]);
        dispatch(w, h);
    }
}

static HRESULT make_texture(UINT samples, DXGI_FORMAT format, D3D12_RESOURCE_FLAGS flags, D3D12_RESOURCE_STATES state, const D3D12_CLEAR_VALUE *clear, ID3D12Resource **out) {
    D3D12_HEAP_PROPERTIES heap = {.Type = D3D12_HEAP_TYPE_DEFAULT};
    D3D12_RESOURCE_DESC desc = {
        .Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D, .Width = width, .Height = height, .DepthOrArraySize = 1,
        .MipLevels = 1, .SampleDesc.Count = samples, .Format = format, .Flags = flags
    };
    return ID3D12Device5_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &desc, state, clear,
        &IID_ID3D12Resource, (void **)out);
}

static void drawing(ID3D12PipelineState *pipeline, const Frame *f, const D3D12_RECT *scissor) {
    D3D12_VIEWPORT area = {0, 0, f->shown[0], f->shown[1], 0, 1};
    ID3D12GraphicsCommandList4_SetGraphicsRootSignature(gpu.list, gpu.root);
    ID3D12GraphicsCommandList4_SetPipelineState(gpu.list, pipeline);
    put_frame(f, true);
    ID3D12GraphicsCommandList4_RSSetViewports(gpu.list, 1, &area);
    ID3D12GraphicsCommandList4_RSSetScissorRects(gpu.list, 1, scissor);
    ID3D12GraphicsCommandList4_IASetPrimitiveTopology(gpu.list, D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
}

static bool in_view(const LabName *box, const Frame *f) {
    for (UINT plane = 0; plane < 4; ++plane) {
        const float *axis = plane < 2 ? f->right : f->up;
        float side = 0;
        for (UINT j = 0; j < 3; ++j) {
            float n = axis[3] * f->forward[j] + (plane & 1 ? axis[j] : -axis[j]);
            side += n * ((n > 0 ? box->high[j] : box->low[j]) - f->eye[j]);
        }
        if (side < -.001f) return false;
    }
    return true;
}

static HRESULT fly(const Frame *f, UINT index) {
    if (!flight_depth) {
        D3D12_CLEAR_VALUE far_away = {.Format = depth};
        TRY(make_texture(1, depth, D3D12_RESOURCE_FLAG_ALLOW_DEPTH_STENCIL, D3D12_RESOURCE_STATE_DEPTH_WRITE, &far_away, &flight_depth));
        ID3D12Device5_CreateDepthStencilView(gpu.device, flight_depth, NULL, flight_view);
    }
    D3D12_RECT all = {0, 0, (LONG)width, (LONG)height};
    ID3D12GraphicsCommandList4_OMSetRenderTargets(gpu.list, 1, &back_view[index], FALSE, &flight_view);
    ID3D12GraphicsCommandList4_ClearDepthStencilView(gpu.list, flight_view, D3D12_CLEAR_FLAG_DEPTH, 0, 0, 0, NULL);
    drawing(gpu.pipelines.sky, f, &all);
    const World *w = &gpu.worlds[WORLD_VIEW];
    World preview = *w;
    preview.images = w->preview;
    bind_blocks(&preview, true);
    ID3D12GraphicsCommandList4_DrawInstanced(gpu.list, 3, 1, 0, 0);
    ID3D12GraphicsCommandList4_SetPipelineState(gpu.list, gpu.pipelines.flight);
    const Thing *things = (const Thing *)(gpu.scene->data + gpu.scene->offsets[THINGS]);
    const UINT *marks = (const UINT *)(gpu.scene->data + gpu.scene->offsets[MARKS]);
    for (UINT i = 0; i < gpu.scene->header->objects; ++i) {
        if (!in_view(&gpu.scene->names[i], f)) continue;
        const MeshRange *r = &gpu.scene->ranges[i];
        bool full = things[i].paper != 0 || marks[i*2+1] != 0;
        UINT args[] = {full ? r->first : r->block, i, gpu.nearby[i]};
        ID3D12GraphicsCommandList4_SetGraphicsRoot32BitConstants(gpu.list, ROOT_PASS, 3, args, 0);
        ID3D12GraphicsCommandList4_DrawInstanced(gpu.list, full ? r->count : r->block_count, 1, 0, 0);
    }
    return S_OK;
}

/** Wireframe and Grey box. They come out of the card's ordinary triangle hardware, smoothed, straight into the window. */
static HRESULT draw_things(const Frame *f, const Shot *shot, ID3D12Resource *into) {
    if (!smooth) {
        D3D12_CLEAR_VALUE far_away = {.Format = depth};
        TRY(make_texture(SMOOTH, color, D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET, D3D12_RESOURCE_STATE_RENDER_TARGET, NULL, &smooth));
        TRY(make_texture(SMOOTH, depth, D3D12_RESOURCE_FLAG_ALLOW_DEPTH_STENCIL, D3D12_RESOURCE_STATE_DEPTH_WRITE, &far_away, &distances));
        ID3D12Device5_CreateRenderTargetView(gpu.device, smooth, NULL, smooth_view);
        ID3D12Device5_CreateDepthStencilView(gpu.device, distances, NULL, depth_view);
    }
    D3D12_RECT all = {0, 0, (LONG)width, (LONG)height};
    ID3D12GraphicsCommandList4_OMSetRenderTargets(gpu.list, 1, &smooth_view, FALSE, &depth_view);
    ID3D12GraphicsCommandList4_ClearDepthStencilView(gpu.list, depth_view, D3D12_CLEAR_FLAG_DEPTH, 0, 0, 0, NULL);
    drawing(gpu.pipelines.backdrop, f, &all);
    ID3D12GraphicsCommandList4_DrawInstanced(gpu.list, 3, 1, 0, 0);
    drawing(gpu.pipelines.things, f, &all);
    const World *w = &gpu.worlds[WORLD_VIEW];
    bind_blocks(w, true);
    for (UINT i = 0; i < gpu.scene->header->objects; ++i) {
        if (!in_view(&gpu.scene->names[i], f)) continue;
        const MeshRange *r = &gpu.scene->ranges[i];
        UINT first = shot->settings.whole ? r->first : r->block, count = shot->settings.whole ? r->count : r->block_count;
        ID3D12GraphicsCommandList4_SetGraphicsRoot32BitConstants(gpu.list, ROOT_PASS, 2, ((UINT[2]){first, i}), 0);
        ID3D12GraphicsCommandList4_DrawInstanced(gpu.list, count, 1, 0, 0);
    }
    gpu_transition(smooth, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_RESOLVE_SOURCE);
    gpu_transition(into, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_RESOLVE_DEST);
    ID3D12GraphicsCommandList4_ResolveSubresource(gpu.list, into, 0, smooth, 0, color);
    gpu_transition(into, D3D12_RESOURCE_STATE_RESOLVE_DEST, D3D12_RESOURCE_STATE_RENDER_TARGET);
    gpu_transition(smooth, D3D12_RESOURCE_STATE_RESOLVE_SOURCE, D3D12_RESOURCE_STATE_RENDER_TARGET);
    return S_OK;
}

static void copy_out(ID3D12Resource *texture, ID3D12Resource *buffer, D3D12_PLACED_SUBRESOURCE_FOOTPRINT print) {
    D3D12_TEXTURE_COPY_LOCATION source = {.pResource = texture, .Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX};
    D3D12_TEXTURE_COPY_LOCATION copy = {.pResource = buffer, .Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT, .PlacedFootprint = print};
    gpu_transition(texture, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_COPY_SOURCE);
    ID3D12GraphicsCommandList4_CopyTextureRegion(gpu.list, &copy, 0, 0, 0, &source, NULL);
    gpu_transition(texture, D3D12_RESOURCE_STATE_COPY_SOURCE, D3D12_RESOURCE_STATE_RENDER_TARGET);
}

/** Copies the finished window into a buffer, which the film then lays over later pictures. */
static HRESULT keep_picture(ID3D12Resource *from) {
    D3D12_RESOURCE_DESC desc;
    UINT64 bytes;
    ID3D12Resource_GetDesc(from, &desc);
    ID3D12Device5_GetCopyableFootprints(gpu.device, &desc, 0, 1, 0, &pin_print, NULL, NULL, &bytes);
    TRY(make_buffer(bytes, &pinned));
    copy_out(from, pinned, pin_print);
    return S_OK;
}

bool gpu_show(UINT target, const Shot *shot, UINT samples, UINT slot) {
    bool flight = target == FLIGHT;
    if (flight) target = FULL;
    const Picture *p = &pictures[target];
    UINT mode = shot->settings.mode;
    bool file = target == STILL, flat = flight || mode <= MODE_GREY;
    Frame f;
    frame_for(target, shot, &f);
    f.overlay_only = flat;
    if (!flat) mix(target, &f, samples);
    if (!flat && (f.bloom > 0 || f.glare > 0)) spread(target, &f);

    UINT index = file || !swap ? 0 : IDXGISwapChain3_GetCurrentBackBufferIndex(swap);
    ID3D12Resource *into = file ? still : back[index];
    bool over = !file && pinned && !pinning && split > 0;
    if (over) {
        f.split = split;
        f.pitch = pin_print.Footprint.RowPitch;
    }
    if (!file) gpu_transition(into, D3D12_RESOURCE_STATE_PRESENT, D3D12_RESOURCE_STATE_RENDER_TARGET);
    // Triangles have no light to develop, so the film only adds the pinned picture and its divider.
    if (flat) {
        HRESULT hr = flight ? fly(&f, index) : draw_things(&f, shot, into);
        if (FAILED(hr)) draw_error = hr;
    }
    bool volume = f.mark_out[3] > 0;
    if (!flat || over || volume) {
        D3D12_RECT area = {0, 0, flat && !volume ? min((LONG)width, (LONG)(split * width) + 2) : (LONG)f.shown[0], (LONG)f.shown[1]};
        ID3D12GraphicsCommandList4_OMSetRenderTargets(gpu.list, 1, file ? &still_view : &back_view[index], FALSE, NULL);
        drawing(gpu.pipelines.film, &f, &area);
        ID3D12GraphicsCommandList4_SetGraphicsRoot32BitConstants(gpu.list, ROOT_PASS, 3, ((UINT[3]){0, samples}), 0);
        ID3D12GraphicsCommandList4_SetGraphicsRootUnorderedAccessView(gpu.list, ROOT_FROM, address(flat ? found : p->mixed));
        ID3D12GraphicsCommandList4_SetGraphicsRootUnorderedAccessView(gpu.list, ROOT_INTO, address(flat ? found : p->halo[0]));
        ID3D12GraphicsCommandList4_SetGraphicsRootShaderResourceView(gpu.list, ROOT_PALETTE, address(palette));
        ID3D12GraphicsCommandList4_SetGraphicsRootShaderResourceView(gpu.list, ROOT_PINNED, address(over ? pinned : palette));
        if (!flat || over) ID3D12GraphicsCommandList4_DrawInstanced(gpu.list, 3, 1, 0, 0);
        if (volume) {
            UINT spans = f.mark_at[3] > 0 ? 48 : 1;
            ID3D12GraphicsCommandList4_SetGraphicsRoot32BitConstants(gpu.list, ROOT_PASS, 3, ((UINT[3]){0, 0, spans}), 0);
            ID3D12GraphicsCommandList4_DrawInstanced(gpu.list, (4 * spans + 8) * 6, 1, 0, 0);
        }
    }
    if (file) {
        copy_out(still, readback[slot], footprint);
        return true;
    }
    if (!swap && !benchmarking && mode < MODE_CLASSIC) copy_out(into, readback[0], footprint);
    if (pinning) pinning = FAILED(keep_picture(into));
    gpu_transition(into, D3D12_RESOURCE_STATE_RENDER_TARGET, D3D12_RESOURCE_STATE_PRESENT);
    if (!flight && mode == MODE_CLASSIC && shot->settings.old) {
        // The colours have to be picked on the processor, so they're those of the sample before.
        UINT count = p->width * p->tall;
        if (swatch_count != count) {
            RELEASE(swatches);
            swatch_count = 0;
        }
        if (swatches || SUCCEEDED(gpu_buffer((UINT64)count * 8, D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_FLAG_NONE, &swatches))) {
            gpu_transition(p->mixed, D3D12_RESOURCE_STATE_UNORDERED_ACCESS, D3D12_RESOURCE_STATE_COPY_SOURCE);
            ID3D12GraphicsCommandList4_CopyResource(gpu.list, swatches, p->mixed);
            swatch_count = count;
            counting = true;
        }
    }
    presenting = swap != NULL;
    return false;
}

static void count_colours(void) {
    const uint16_t *pixels;
    counting = false;
    if (FAILED(ID3D12Resource_Map(swatches, 0, NULL, (void **)&pixels))) return;
    pick_palette(pixels, swatch_count, colours);
    D3D12_RANGE none = {0};
    ID3D12Resource_Unmap(swatches, 0, &none);
    coloured = true;
}

HRESULT gpu_pick(const Shot *shot, float x, float y, Pick *hit) {
    const Picture *p = &pictures[FULL];
    Frame f;
    frame_for(FULL, shot, &f);
    TRY(gpu_begin());
    TRY(start(SEEN, &f));
    constant(min((UINT)(x * p->width), p->width - 1), min((UINT)(y * p->tall), p->tall - 1), 0);
    show_world(FULL);
    ID3D12GraphicsCommandList4_SetComputeRootUnorderedAccessView(gpu.list, ROOT_INTO, address(found));
    ID3D12GraphicsCommandList4_Dispatch(gpu.list, 1, 1, 1);
    gpu_transition(found, D3D12_RESOURCE_STATE_UNORDERED_ACCESS, D3D12_RESOURCE_STATE_COPY_SOURCE);
    ID3D12GraphicsCommandList4_CopyResource(gpu.list, answer, found);
    TRY(gpu_submit(NULL));
    const Pick *seen;
    TRY(ID3D12Resource_Map(answer, 0, NULL, (void **)&seen));
    *hit = *seen;
    D3D12_RANGE none = {0};
    ID3D12Resource_Unmap(answer, 0, &none);
    return S_OK;
}

// Waiting here keeps one thing on the card at a time. The time it took decides how much to ask for next.
HRESULT gpu_submit(float *milliseconds) {
    LARGE_INTEGER frequency, start, end;
    if (!recording) return E_UNEXPECTED;
    if (FAILED(draw_error)) return draw_error;
    recording = false;
    if (benchmarking) bench_end();
    TRY(ID3D12GraphicsCommandList4_Close(gpu.list));
    ID3D12CommandList *lists[] = {(ID3D12CommandList *)gpu.list};
    QueryPerformanceFrequency(&frequency);
    QueryPerformanceCounter(&start);
    ID3D12CommandQueue_ExecuteCommandLists(gpu.queue, 1, lists);
    TRY(wait_idle());
    QueryPerformanceCounter(&end);
    if (milliseconds) *milliseconds = (float)((double)(end.QuadPart - start.QuadPart) * 1000 / frequency.QuadPart);
    if (counting) count_colours();
    if (!presenting) return S_OK;
    presenting = false;
    return IDXGISwapChain3_Present(swap, benchmarking ? 0 : 1, 0);
}

// The writer thread calls this after the picture's submission finished, so there's nothing left to wait for.
HRESULT gpu_save(UINT slot, const wchar_t *output) {
    BYTE *pixels;
    TRY(ID3D12Resource_Map(readback[slot], 0, NULL, (void **)&pixels));
    HRESULT hr = save_png(output, STILL_WIDTH, STILL_HEIGHT, footprint.Footprint.RowPitch, pixels);
    D3D12_RANGE none = {0};
    ID3D12Resource_Unmap(readback[slot], 0, &none);
    return hr;
}

void gpu_free_still(void) {
    free_picture(&pictures[STILL]);
}

void gpu_close(void) {
    shaders_close();
    gpu_settle();
    for (UINT i = 0; i < TARGET_COUNT; ++i) free_picture(&pictures[i]);
    for (UINT i = 0; i < BACK_COUNT; ++i) RELEASE(back[i]);
    for (UINT i = 0; i < STILL_COUNT; ++i) RELEASE(readback[i]);
    RELEASE(still);
    RELEASE(constants);
    RELEASE(smooth);
    RELEASE(distances);
    RELEASE(flight_depth);
    RELEASE(pinned);
    RELEASE(palette);
    RELEASE(swatches);
    RELEASE(found);
    RELEASE(answer);
    world_drop(gpu.live);
    RELEASE(gpu.list);
    RELEASE(gpu.allocator);
    RELEASE(swap);
    RELEASE(rtvs);
    RELEASE(dsvs);
    RELEASE(gpu.root);
    RELEASE(fence);
    if (done) CloseHandle(done);
    RELEASE(gpu.queue);
    RELEASE(gpu.device);
}
