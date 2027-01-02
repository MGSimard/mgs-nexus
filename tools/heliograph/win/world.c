#include "gpu.h"
#include <stdlib.h>

// Puts the scene on the card and builds the trees its ray tracing hardware walks: one for each mesh, and one in each world
// over all the objects. Buffers need no transitions here, because they go back to COMMON after every submission.

typedef D3D12_GPU_VIRTUAL_ADDRESS Address;
typedef struct {
    D3D12_RAYTRACING_GEOMETRY_DESC shape;
    UINT64 at, size;        // where its tree starts among the others, and how much it takes
} Mesh;

struct Version {
    Scene scene;
    wchar_t path[MAX_PATH];
    UINT refs;
    World worlds[WORLD_COUNT];
    ID3D12DescriptorHeap *images, *preview;
    ID3D12Resource *atlas, *reduced, *blocks[BLOCK_COUNT], **owners, *fine, *fine_trees;
    Address *tree_of;
    UINT *nearby;
    struct {
        ID3D12Resource *tree, *scratch, *instances;
        D3D12_RAYTRACING_INSTANCE_DESC *placed;
    } own[WORLD_COUNT];
    ID3D12CommandQueue *queue;
    ID3D12CommandAllocator *allocator;
    ID3D12GraphicsCommandList4 *list;
    ID3D12Fence *fence;
    UINT64 serial;
};

static HRESULT begin(Version *v) {
    TRY(ID3D12CommandAllocator_Reset(v->allocator));
    return ID3D12GraphicsCommandList4_Reset(v->list, v->allocator, NULL);
}

static HRESULT submit(Version *v) {
    TRY(ID3D12GraphicsCommandList4_Close(v->list));
    ID3D12CommandList *lists[] = {(ID3D12CommandList *)v->list};
    ID3D12CommandQueue_ExecuteCommandLists(v->queue, 1, lists);
    TRY(ID3D12CommandQueue_Signal(v->queue, v->fence, ++v->serial));
    TRY(ID3D12Fence_SetEventOnCompletion(v->fence, v->serial, NULL));
    return ID3D12Device5_GetDeviceRemovedReason(gpu.device);
}

static UINT64 aligned(UINT64 bytes) {
    return (bytes + D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BYTE_ALIGNMENT - 1) & ~(UINT64)(D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BYTE_ALIGNMENT - 1);
}

static Address address(ID3D12Resource *resource) {
    return ID3D12Resource_GetGPUVirtualAddress(resource);
}

static void barrier(Version *v) {
    D3D12_RESOURCE_BARRIER all = {.Type = D3D12_RESOURCE_BARRIER_TYPE_UAV};
    ID3D12GraphicsCommandList4_ResourceBarrier(v->list, 1, &all);
}

static HRESULT room_for(UINT64 bytes, D3D12_RESOURCE_STATES state, ID3D12Resource **out) {
    return gpu_buffer(bytes, D3D12_HEAP_TYPE_DEFAULT, state, D3D12_RESOURCE_FLAG_ALLOW_UNORDERED_ACCESS, out);
}

/** Goes through a small buffer, so the scene isn't in memory a second time. */
static HRESULT send(Version *v, ID3D12Resource *to, UINT64 at, const BYTE *bytes, UINT64 size) {
    enum { STEP = 64 << 20 };
    ID3D12Resource *upload = NULL;
    BYTE *mapped;
    D3D12_RANGE none = {0};
    TRY(gpu_buffer(size < STEP ? size : STEP, D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &upload));
    HRESULT hr = ID3D12Resource_Map(upload, 0, &none, (void **)&mapped);
    for (UINT64 done = 0; done < size && SUCCEEDED(hr); done += STEP) {
        UINT64 part = size - done < STEP ? size - done : STEP;
        memcpy(mapped, bytes + done, part);
        hr = begin(v);
        if (FAILED(hr)) break;
        ID3D12GraphicsCommandList4_CopyBufferRegion(v->list, to, at + done, upload, 0, part);
        hr = submit(v);
    }
    RELEASE(upload);
    return hr;
}

static Mesh mesh_at(Address corners, UINT corner_count, Address indices, UINT first, UINT count) {
    return (Mesh){.shape = {
        .Type = D3D12_RAYTRACING_GEOMETRY_TYPE_TRIANGLES,
        .Flags = D3D12_RAYTRACING_GEOMETRY_FLAG_OPAQUE,
        .Triangles = {
            .IndexFormat = DXGI_FORMAT_R32_UINT, .VertexFormat = DXGI_FORMAT_R32G32B32_FLOAT,
            .IndexCount = count, .VertexCount = corner_count,
            .IndexBuffer = indices + (UINT64)first * 4, .VertexBuffer = {corners, 16}
        }
    }};
}

static D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS inputs_for(const Mesh *mesh) {
    return (D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS){
        .Type = D3D12_RAYTRACING_ACCELERATION_STRUCTURE_TYPE_BOTTOM_LEVEL,
        .Flags = D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BUILD_FLAG_PREFER_FAST_TRACE |
                 D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BUILD_FLAG_ALLOW_COMPACTION,
        .NumDescs = 1, .DescsLayout = D3D12_ELEMENTS_LAYOUT_ARRAY, .pGeometryDescs = &mesh->shape
    };
}

typedef struct { ID3D12Resource *loose, *scratch, *sizes, *read; } Bench;

static HRESULT plant_on(Version *v, Bench *b, Mesh *meshes, UINT count, ID3D12Resource **out) {
    UINT64 loose = 0, bench = 32 << 20;
    for (UINT i = 0; i < count; ++i) {
        D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS inputs = inputs_for(&meshes[i]);
        D3D12_RAYTRACING_ACCELERATION_STRUCTURE_PREBUILD_INFO info;
        ID3D12Device5_GetRaytracingAccelerationStructurePrebuildInfo(gpu.device, &inputs, &info);
        if (!info.ResultDataMaxSizeInBytes) return E_INVALIDARG;
        meshes[i].at = loose;
        meshes[i].size = aligned(info.ScratchDataSizeInBytes);
        loose += aligned(info.ResultDataMaxSizeInBytes);
        if (meshes[i].size > bench) bench = meshes[i].size;
    }
    TRY(room_for(loose, D3D12_RESOURCE_STATE_RAYTRACING_ACCELERATION_STRUCTURE, &b->loose));
    TRY(room_for(bench, D3D12_RESOURCE_STATE_COMMON, &b->scratch));
    TRY(room_for((UINT64)count * 8, D3D12_RESOURCE_STATE_COMMON, &b->sizes));
    TRY(gpu_buffer((UINT64)count * 8, D3D12_HEAP_TYPE_READBACK, D3D12_RESOURCE_STATE_COPY_DEST, D3D12_RESOURCE_FLAG_NONE, &b->read));

    TRY(begin(v));
    UINT64 used = 0;
    for (UINT i = 0; i < count; ++i) {
        // Builds run side by side until the scratch space is full. The next ones wait for it.
        if (used + meshes[i].size > bench) {
            barrier(v);
            used = 0;
        }
        D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_DESC desc = {
            address(b->loose) + meshes[i].at, inputs_for(&meshes[i]), 0, address(b->scratch) + used
        };
        D3D12_RAYTRACING_ACCELERATION_STRUCTURE_POSTBUILD_INFO_DESC size = {
            address(b->sizes) + i * 8, D3D12_RAYTRACING_ACCELERATION_STRUCTURE_POSTBUILD_INFO_COMPACTED_SIZE
        };
        ID3D12GraphicsCommandList4_BuildRaytracingAccelerationStructure(v->list, &desc, 1, &size);
        used += meshes[i].size;
    }
    barrier(v);
    D3D12_RESOURCE_BARRIER copy = {
        .Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION,
        .Transition = {b->sizes, D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES, D3D12_RESOURCE_STATE_UNORDERED_ACCESS, D3D12_RESOURCE_STATE_COPY_SOURCE}
    };
    ID3D12GraphicsCommandList4_ResourceBarrier(v->list, 1, &copy);
    ID3D12GraphicsCommandList4_CopyResource(v->list, b->read, b->sizes);
    TRY(submit(v));
    RELEASE(b->scratch);

    const UINT64 *sizes;
    D3D12_RANGE none = {0};
    TRY(ID3D12Resource_Map(b->read, 0, NULL, (void **)&sizes));
    UINT64 tight = 0;
    for (UINT i = 0; i < count; ++i) tight += meshes[i].size = aligned(sizes[i]);
    ID3D12Resource_Unmap(b->read, 0, &none);
    TRY(room_for(tight, D3D12_RESOURCE_STATE_RAYTRACING_ACCELERATION_STRUCTURE, out));
    TRY(begin(v));
    tight = 0;
    for (UINT i = 0; i < count; ++i) {
        ID3D12GraphicsCommandList4_CopyRaytracingAccelerationStructure(v->list, address(*out) + tight,
            address(b->loose) + meshes[i].at, D3D12_RAYTRACING_ACCELERATION_STRUCTURE_COPY_MODE_COMPACT);
        meshes[i].at = tight;
        tight += meshes[i].size;
    }
    return submit(v);
}

/** Builds a tree for each mesh. They are first built with room to spare, then packed together. */
static HRESULT plant(Version *v, Mesh *meshes, UINT count, ID3D12Resource **out) {
    Bench b = {0};
    HRESULT hr = plant_on(v, &b, meshes, count, out);
    RELEASE(b.loose);
    RELEASE(b.scratch);
    RELEASE(b.sizes);
    RELEASE(b.read);
    return hr;
}

static D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS top_of(UINT count, Address instances) {
    return (D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS){
        .Type = D3D12_RAYTRACING_ACCELERATION_STRUCTURE_TYPE_TOP_LEVEL,
        .Flags = D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BUILD_FLAG_PREFER_FAST_TRACE,
        .NumDescs = count, .DescsLayout = D3D12_ELEMENTS_LAYOUT_ARRAY, .InstanceDescs = instances
    };
}

/** Builds the tree over what a world shows. */
static HRESULT raise(Version *v, UINT world, const Address *tree_for) {
    const World *w = &v->worlds[world];
    const Thing *things = (const Thing *)(v->scene.data + v->scene.offsets[THINGS]);
    UINT count = v->scene.header->objects;
    for (UINT i = 0; i < count; ++i) {
        const Thing *t = &things[i];
        // Cutouts go back to the shader, which checks their image. The card settles everything else alone.
        D3D12_RAYTRACING_INSTANCE_DESC placed = {
            .InstanceID = i,
            // Shadow rays in 1997 look for mask 1, because its lamps sit inside the objects that glow. With 0xff here those would shut them in.
            .InstanceMask = t->hidden == 1 ? 0xfe : 0xff,
            .Flags = t->cutout ? D3D12_RAYTRACING_INSTANCE_FLAG_FORCE_NON_OPAQUE : D3D12_RAYTRACING_INSTANCE_FLAG_NONE,
            .AccelerationStructure = tree_for[i]
        };
        memcpy(placed.Transform, t->forward, sizeof(placed.Transform));
        v->own[world].placed[i] = placed;
    }
    TRY(begin(v));
    D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_DESC desc = {
        w->tree, top_of(count, address(v->own[world].instances)), 0, address(v->own[world].scratch)
    };
    ID3D12GraphicsCommandList4_BuildRaytracingAccelerationStructure(v->list, &desc, 0, NULL);
    barrier(v);
    return submit(v);
}

static void usual_blocks(Version *v, World *w) {
    w->images = v->images;
    w->preview = v->preview;
    for (UINT i = 0; i < BLOCK_COUNT; ++i)
        if (i != IMAGES) w->blocks[i] = address(v->blocks[i]);
}

static HRESULT make_world(Version *v, UINT world) {
    World *w = &v->worlds[world];
    UINT count = v->scene.header->objects;
    D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS inputs = top_of(count, 0);
    D3D12_RAYTRACING_ACCELERATION_STRUCTURE_PREBUILD_INFO info;
    D3D12_RANGE none = {0};
    ID3D12Device5_GetRaytracingAccelerationStructurePrebuildInfo(gpu.device, &inputs, &info);
    TRY(room_for(info.ResultDataMaxSizeInBytes, D3D12_RESOURCE_STATE_RAYTRACING_ACCELERATION_STRUCTURE, &v->own[world].tree));
    TRY(room_for(info.ScratchDataSizeInBytes, D3D12_RESOURCE_STATE_COMMON, &v->own[world].scratch));
    TRY(gpu_buffer((UINT64)count * sizeof(D3D12_RAYTRACING_INSTANCE_DESC), D3D12_HEAP_TYPE_UPLOAD,
        D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &v->own[world].instances));
    TRY(ID3D12Resource_Map(v->own[world].instances, 0, &none, (void **)&v->own[world].placed));
    w->tree = address(v->own[world].tree);
    usual_blocks(v, w);
    return S_OK;
}

static ID3D12Resource *share(ID3D12Resource *resource) {
    ID3D12Resource_AddRef(resource);
    return resource;
}

static bool same_block(const Scene *a, const Scene *b, UINT block) {
    UINT bytes = a->header->bytes[block];
    return bytes == b->header->bytes[block] && !memcmp(a->data + a->offsets[block], b->data + b->offsets[block], bytes);
}

// A repack may renumber every vertex. The tree only depends on triangle order and positions.
static bool same_mesh(const Scene *a, UINT i, const Scene *b, UINT j) {
    const MeshRange *x = &a->ranges[i], *y = &b->ranges[j];
    if (x->count != y->count) return false;
    const UINT *left = (const UINT *)(a->data + a->offsets[INDICES]) + x->first;
    const UINT *right = (const UINT *)(b->data + b->offsets[INDICES]) + y->first;
    for (UINT k = 0; k < x->count; ++k)
        if (memcmp(a->data + a->offsets[CORNERS] + 16 * left[k], b->data + b->offsets[CORNERS] + 16 * right[k], 12)) return false;
    return true;
}

static HRESULT plant_all(Version *v, const Version *old, Mesh *meshes, UINT *mesh_of) {
    const Scene *scene = &v->scene;
    const LabHeader *h = scene->header;
    Address corners = address(v->blocks[CORNERS]), indices = address(v->blocks[INDICES]);
    bool identical = old && v->blocks[CORNERS] == old->blocks[CORNERS] && v->blocks[INDICES] == old->blocks[INDICES];
    UINT count = 0;
    for (UINT i = 0; i < h->objects; ++i) {
        const MeshRange *range = &scene->ranges[i];
        UINT j = 0;
        while (j < i && (scene->ranges[j].first != range->first || scene->ranges[j].count != range->count)) ++j;
        if (j < i) {
            if (v->owners[j]) {
                v->owners[i] = share(v->owners[j]);
                v->tree_of[i] = v->tree_of[j];
            } else mesh_of[i] = mesh_of[j];
            continue;
        }
        if (old) {
            const Scene *prev = &old->scene;
            UINT n = prev->header->objects;
            j = i;
            if (j >= n || strncmp(scene->names[i].text, prev->names[j].text, 64)) {
                j = 0;
                while (j < n && strncmp(scene->names[i].text, prev->names[j].text, 64)) ++j;
            }
            if (j < n && ((identical && range->first == prev->ranges[j].first && range->count == prev->ranges[j].count)
                || same_mesh(scene, i, prev, j))) {
                v->owners[i] = share(old->owners[j]);
                v->tree_of[i] = old->tree_of[j];
                continue;
            }
        }
        mesh_of[i] = count;
        meshes[count++] = mesh_at(corners, h->bytes[CORNERS] / 16, indices, range->first, range->count);
    }
    if (!count) return S_OK;
    ID3D12Resource *batch = NULL;
    HRESULT hr = plant(v, meshes, count, &batch);
    if (SUCCEEDED(hr)) {
        for (UINT i = 0; i < h->objects; ++i) if (!v->owners[i]) {
            v->owners[i] = share(batch);
            v->tree_of[i] = address(batch) + meshes[mesh_of[i]].at;
        }
    }
    RELEASE(batch);
    return hr;
}

static bool same_placement(const Version *v, const Version *old) {
    UINT n = v->scene.header->objects;
    if (!old || n != old->scene.header->objects) return false;
    const Thing *a = (const Thing *)(v->scene.data + v->scene.offsets[THINGS]);
    const Thing *b = (const Thing *)(old->scene.data + old->scene.offsets[THINGS]);
    for (UINT i = 0; i < n; ++i)
        if (v->tree_of[i] != old->tree_of[i] || a[i].hidden != b[i].hidden || a[i].cutout != b[i].cutout ||
            memcmp(a[i].forward, b[i].forward, sizeof(a[i].forward))) return false;
    return true;
}

// Rank by irradiance at the object's centre. Flight carries three lamp indices
// in the third draw constant, with zero marking the end of the list.
static UINT nearby(const Scene *scene, UINT object) {
    const LabName *box = &scene->names[object];
    const float *lamp = (const float *)(scene->data + scene->offsets[LAMPS]);
    float best[3] = {0};
    UINT id[3] = {0};
    for (UINT j = 0; j < scene->header->lights && j < 1023; ++j, lamp += 12) {
        float distance = .02f;
        for (int axis = 0; axis < 3; ++axis) {
            float delta = lamp[axis] - .5f * (box->low[axis] + box->high[axis]);
            distance += delta * delta;
        }
        float score = (lamp[4] + lamp[5] + lamp[6]) / distance;
        for (int k = 0; k < 3; ++k) if (score > best[k]) {
            for (int n = 2; n > k; --n) {
                best[n] = best[n - 1];
                id[n] = id[n - 1];
            }
            best[k] = score;
            id[k] = j + 1;
            break;
        }
    }
    return id[0] | id[1] << 10 | id[2] << 20;
}

static HRESULT upload_images(Version *v, bool preview) {
    const LabHeader *h = v->scene.header;
    UINT pitch = h->image_width, bytes = h->bytes[IMAGES];
    if (pitch > 16384 || pitch % 32 || bytes % (pitch * 8)) return E_INVALIDARG;
    UINT scale = preview ? 4 : 1;
    UINT width = pitch / scale, stride = (width * 8 + 255) & ~255u;
    UINT lines = bytes / (pitch * 8), height = max(1u, (lines + scale - 1) / scale);
    ID3D12Resource **atlas = preview ? &v->reduced : &v->atlas;
    ID3D12DescriptorHeap **images = preview ? &v->preview : &v->images;
    D3D12_HEAP_PROPERTIES heap = {.Type = D3D12_HEAP_TYPE_DEFAULT};
    D3D12_RESOURCE_DESC texture = {
        .Dimension = D3D12_RESOURCE_DIMENSION_TEXTURE2D, .Width = width, .Height = height,
        .DepthOrArraySize = 1, .MipLevels = 1, .SampleDesc.Count = 1, .Format = DXGI_FORMAT_R16G16B16A16_FLOAT
    };
    TRY(ID3D12Device5_CreateCommittedResource(gpu.device, &heap, D3D12_HEAP_FLAG_NONE, &texture,
        D3D12_RESOURCE_STATE_COPY_DEST, NULL, &IID_ID3D12Resource, (void **)atlas));
    D3D12_DESCRIPTOR_HEAP_DESC desc = {.Type = D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV,
        .NumDescriptors = 1, .Flags = D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE};
    TRY(ID3D12Device5_CreateDescriptorHeap(gpu.device, &desc, &IID_ID3D12DescriptorHeap, (void **)images));
    D3D12_CPU_DESCRIPTOR_HANDLE view;
    ID3D12DescriptorHeap_GetCPUDescriptorHandleForHeapStart((*images), &view);
    ID3D12Device5_CreateShaderResourceView(gpu.device, *atlas, NULL, view);
    UINT rows = min(height, (16u << 20) / stride);
    ID3D12Resource *upload = NULL;
    TRY(gpu_buffer(rows * stride, D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &upload));
    D3D12_RANGE none = {0};
    BYTE *mapped;
    HRESULT hr = ID3D12Resource_Map(upload, 0, &none, (void **)&mapped);
    for (UINT y = 0; y < height && SUCCEEDED(hr); y += rows) {
        UINT count = min(rows, height - y);
        const BYTE *pixels = v->scene.data + v->scene.offsets[IMAGES];
        if (bytes && !preview) memcpy(mapped, pixels + y * stride, count * stride);
        if (bytes && preview) {
            for (UINT row = 0; row < count; ++row) {
                const _Float16 *in = (const _Float16 *)pixels;
                _Float16 *out = (_Float16 *)(mapped + row * stride);
                for (UINT x = 0; x < width; ++x) {
                    float sum[4] = {0};
                    for (UINT j = 0; j < scale; ++j) {
                        const _Float16 *p = in + (min((y + row) * scale + j, lines - 1) * pitch + x * scale) * 4;
                        for (UINT k = 0; k < scale; ++k)
                            for (UINT c = 0; c < 4; ++c) sum[c] += (float)p[4*k+c];
                    }
                    for (UINT c = 0; c < 4; ++c) out[4*x+c] = (_Float16)(sum[c] / (scale * scale));
                }
            }
        }
        D3D12_TEXTURE_COPY_LOCATION source = {.pResource = upload, .Type = D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT,
            .PlacedFootprint.Footprint = {texture.Format, width, count, 1, stride}};
        D3D12_TEXTURE_COPY_LOCATION dest = {.pResource = *atlas, .Type = D3D12_TEXTURE_COPY_TYPE_SUBRESOURCE_INDEX};
        hr = begin(v);
        if (FAILED(hr)) break;
        ID3D12GraphicsCommandList4_CopyTextureRegion(v->list, &dest, 0, y, 0, &source, NULL);
        if (y + count == height) {
            D3D12_RESOURCE_BARRIER ready = {.Type = D3D12_RESOURCE_BARRIER_TYPE_TRANSITION,
                .Transition = {*atlas, 0, D3D12_RESOURCE_STATE_COPY_DEST,
                    D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE | D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE}};
            ID3D12GraphicsCommandList4_ResourceBarrier(v->list, 1, &ready);
        }
        hr = submit(v);
    }
    RELEASE(upload);
    return hr;
}

static HRESULT build(Version *v) {
    const Scene *scene = &v->scene;
    D3D12_COMMAND_QUEUE_DESC desc = {.Type = D3D12_COMMAND_LIST_TYPE_DIRECT};
    TRY(ID3D12Device5_CreateCommandQueue(gpu.device, &desc, &IID_ID3D12CommandQueue, (void **)&v->queue));
    TRY(ID3D12Device5_CreateFence(gpu.device, 0, D3D12_FENCE_FLAG_NONE, &IID_ID3D12Fence, (void **)&v->fence));
    TRY(ID3D12Device5_CreateCommandAllocator(gpu.device, desc.Type, &IID_ID3D12CommandAllocator, (void **)&v->allocator));
    TRY(ID3D12Device5_CreateCommandList1(gpu.device, 0, desc.Type, D3D12_COMMAND_LIST_FLAG_NONE,
        &IID_ID3D12GraphicsCommandList4, (void **)&v->list));
    UINT objects = scene->header->objects;
    // reload_poll publishes only after this worker exits. F5 can still be using
    // the old version, so shared resources stay immutable until both let go.
    const Version *old = gpu.live;
    if (old && scene->header->image_width == old->scene.header->image_width && same_block(scene, &old->scene, IMAGES)) {
        v->atlas = share(old->atlas);
        v->reduced = share(old->reduced);
        v->images = old->images;
        v->preview = old->preview;
        ID3D12DescriptorHeap_AddRef(v->images);
        ID3D12DescriptorHeap_AddRef(v->preview);
    } else {
        TRY(upload_images(v, false));
        TRY(upload_images(v, true));
    }
    for (UINT i = 0; i < BLOCK_COUNT; ++i) {
        if (i == IMAGES) continue;
        if (old && same_block(scene, &old->scene, i)) {
            v->blocks[i] = share(old->blocks[i]);
            continue;
        }
        UINT bytes = scene->header->bytes[i];
        TRY(gpu_buffer(max(bytes, 16u), D3D12_HEAP_TYPE_DEFAULT, D3D12_RESOURCE_STATE_COMMON, D3D12_RESOURCE_FLAG_NONE, &v->blocks[i]));
        if (bytes) TRY(send(v, v->blocks[i], 0, scene->data + scene->offsets[i], bytes));
    }
    v->nearby = calloc(objects, sizeof(UINT));
    if (!v->nearby) return E_OUTOFMEMORY;
    for (UINT i = 0; i < objects; ++i) v->nearby[i] = nearby(scene, i);
    v->owners = calloc(objects, sizeof(*v->owners));
    v->tree_of = calloc(objects, sizeof(*v->tree_of));
    Mesh *meshes = calloc(objects, sizeof(*meshes));
    UINT *mesh_of = calloc(objects, sizeof(*mesh_of));
    HRESULT hr = v->owners && v->tree_of && meshes && mesh_of ? plant_all(v, old, meshes, mesh_of) : E_OUTOFMEMORY;
    free(meshes);
    free(mesh_of);
    if (FAILED(hr)) return hr;
    if (same_placement(v, old)) {
        v->own[WORLD_VIEW].tree = share(old->own[WORLD_VIEW].tree);
        v->worlds[WORLD_VIEW].tree = old->worlds[WORLD_VIEW].tree;
        usual_blocks(v, &v->worlds[WORLD_VIEW]);
        return S_OK;
    }
    TRY(make_world(v, WORLD_VIEW));
    return raise(v, WORLD_VIEW, v->tree_of);
}

static void drop_fine(Version *v) {
    RELEASE(v->fine);
    RELEASE(v->fine_trees);
    usual_blocks(v, &v->worlds[WORLD_STILL]);
}

// What src/refine.blood writes: this, a Patch for each object with new stone, the new corners, then the new triangles.
typedef struct { UINT magic, old_corners, old_indices, patches, corners, indices, spare[2]; } Fine;     // all but `patches` in bytes
typedef struct { UINT object, first, count, spare; } Patch;     // in corners, counted on from the scene's v->own

static HRESULT refine_with(Version *v, const Fine *f, UINT64 size, Thing *things, Address *tree_for, Mesh *meshes) {
    const LabHeader *h = v->scene.header;
    const UINT *offsets = v->scene.offsets;
    if (size < sizeof(*f) || f->magic != 0x4e464748 || f->old_corners != h->bytes[CORNERS] || f->old_indices != h->bytes[INDICES] ||
        f->corners % 16 || f->indices % 12 || f->patches > h->objects ||
        size != sizeof(*f) + (UINT64)f->patches * sizeof(Patch) + f->corners + f->indices) return E_INVALIDARG;
    if (!f->patches) return S_OK;   // this camera sees no carved stone

    const Patch *patches = (const Patch *)(f + 1);
    const BYTE *corners = (const BYTE *)(patches + f->patches);
    const UINT *indices = (const UINT *)(corners + f->corners);
    UINT64 corner_bytes = (UINT64)f->old_corners + f->corners, index_bytes = (UINT64)f->old_indices + f->indices;
    UINT64 thing_at = corner_bytes + index_bytes;
    for (UINT i = 0; i < f->indices / 4; ++i) if (indices[i] >= corner_bytes / 16) return E_INVALIDARG;
    memcpy(things, v->scene.data + offsets[THINGS], h->bytes[THINGS]);
    for (UINT i = 0; i < f->patches; ++i) {
        const Patch *p = &patches[i];
        if (p->object >= h->objects || !p->count || p->first % 3 || p->count % 3 || (UINT64)p->first + p->count > index_bytes / 4) return E_INVALIDARG;
        things[p->object].first = p->first / 3;
        things[p->object].paper = 0;
    }

    TRY(gpu_buffer(thing_at + h->bytes[THINGS], D3D12_HEAP_TYPE_DEFAULT, D3D12_RESOURCE_STATE_COMMON, D3D12_RESOURCE_FLAG_NONE, &v->fine));
    TRY(begin(v));
    ID3D12GraphicsCommandList4_CopyBufferRegion(v->list, v->fine, 0, v->blocks[CORNERS], 0, f->old_corners);
    ID3D12GraphicsCommandList4_CopyBufferRegion(v->list, v->fine, corner_bytes, v->blocks[INDICES], 0, f->old_indices);
    TRY(submit(v));
    TRY(send(v, v->fine, f->old_corners, corners, f->corners));
    TRY(send(v, v->fine, corner_bytes + f->old_indices, (const BYTE *)indices, f->indices));
    TRY(send(v, v->fine, thing_at, (const BYTE *)things, h->bytes[THINGS]));

    for (UINT i = 0; i < f->patches; ++i)
        meshes[i] = mesh_at(address(v->fine), (UINT)(corner_bytes / 16), address(v->fine) + corner_bytes, patches[i].first, patches[i].count);
    TRY(plant(v, meshes, f->patches, &v->fine_trees));
    memcpy(tree_for, v->tree_of, h->objects * sizeof(*tree_for));
    for (UINT i = 0; i < f->patches; ++i) tree_for[patches[i].object] = address(v->fine_trees) + meshes[i].at;
    TRY(raise(v, WORLD_STILL, tree_for));
    World *w = &v->worlds[WORLD_STILL];
    w->blocks[CORNERS] = address(v->fine);
    w->blocks[INDICES] = address(v->fine) + corner_bytes;
    w->blocks[THINGS] = address(v->fine) + thing_at;
    return S_OK;
}

static HRESULT world_refine(Version *v, const wchar_t *path) {
    const void *file;
    UINT64 size;
    UINT objects = v->scene.header->objects;
    if (v->fine) return E_UNEXPECTED;
    TRY(map_file(path, &file, &size));
    Thing *things = calloc(objects, sizeof(*things));
    Address *tree_for = calloc(objects, sizeof(*tree_for));
    Mesh *meshes = calloc(objects, sizeof(*meshes));
    HRESULT hr = things && tree_for && meshes ? refine_with(v, file, size, things, tree_for, meshes) : E_OUTOFMEMORY;
    free(things);
    free(tree_for);
    free(meshes);
    UnmapViewOfFile(file);
    return hr;
}

HRESULT world_still(Version *v, const wchar_t *path) {
    if (!v->worlds[WORLD_STILL].tree) TRY(make_world(v, WORLD_STILL));
    drop_fine(v);
    TRY(raise(v, WORLD_STILL, v->tree_of));
    if (path && FAILED(world_refine(v, path))) {
        drop_fine(v);
        TRY(raise(v, WORLD_STILL, v->tree_of));
    }
    gpu.worlds[WORLD_STILL] = v->worlds[WORLD_STILL];
    return S_OK;
}

const Scene *world_scene(const Version *v) { return &v->scene; }
const wchar_t *world_path(const Version *v) { return *v->path ? v->path : scene_path; }
void world_keep(Version *v) { ++v->refs; }

void world_use(Version *v) {
    Version *old = gpu.live;
    gpu.live = v;
    gpu.nearby = v->nearby;
    gpu.worlds[WORLD_VIEW] = v->worlds[WORLD_VIEW];
    world_drop(old);
}

HRESULT world_build(Version **out, Scene scene, const wchar_t *path) {
    Version *v = calloc(1, sizeof(*v));
    if (!v) {
        lab_close(&scene);
        return E_OUTOFMEMORY;
    }
    v->refs = 1;
    v->scene = scene;
    wcscpy_s(v->path, MAX_PATH, path);
    HRESULT hr = build(v);
    if (FAILED(hr)) world_drop(v);
    else *out = v;
    return hr;
}

void world_drop(Version *v) {
    if (!v || --v->refs) return;
    RELEASE(v->list);
    RELEASE(v->allocator);
    RELEASE(v->fence);
    RELEASE(v->queue);
    for (UINT i = 0; i < WORLD_COUNT; ++i) {
        RELEASE(v->own[i].tree);
        RELEASE(v->own[i].scratch);
        RELEASE(v->own[i].instances);
        v->worlds[i] = (World){0};
    }
    RELEASE(v->fine);
    RELEASE(v->fine_trees);
    if (v->owners) {
        for (UINT i = 0; i < v->scene.header->objects; ++i) RELEASE(v->owners[i]);
        free(v->owners);
    }
    for (UINT i = 0; i < BLOCK_COUNT; ++i) RELEASE(v->blocks[i]);
    RELEASE(v->reduced);
    RELEASE(v->preview);
    RELEASE(v->atlas);
    RELEASE(v->images);
    free(v->nearby);
    free(v->tree_of);
    lab_close(&v->scene);
    if (*v->path) DeleteFileW(v->path);
    free(v);
}
