#include "gpu.h"
#include <stdlib.h>

// Puts the scene on the card and builds the trees its ray tracing hardware walks: one for each mesh, and one in each world
// over the objects it shows. Buffers need no transitions here, because they go back to COMMON after every submission.

typedef D3D12_GPU_VIRTUAL_ADDRESS Address;
typedef struct {
    D3D12_RAYTRACING_GEOMETRY_DESC shape;
    UINT64 at, size;        // where its tree starts among the others, and how much it takes
} Mesh;

static ID3D12Resource *geometry, *trees;
static Address *tree_of;    // for each object
static struct {
    ID3D12Resource *tree, *scratch, *instances;
    D3D12_RAYTRACING_INSTANCE_DESC *placed;
} own[WORLD_COUNT];
static ID3D12Resource *fine, *fine_trees;   // WORLD_STILL's own stone after world_refine

static UINT64 aligned(UINT64 bytes) {
    return (bytes + D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BYTE_ALIGNMENT - 1) & ~(UINT64)(D3D12_RAYTRACING_ACCELERATION_STRUCTURE_BYTE_ALIGNMENT - 1);
}

static Address address(ID3D12Resource *resource) {
    return ID3D12Resource_GetGPUVirtualAddress(resource);
}

static void barrier(void) {
    D3D12_RESOURCE_BARRIER all = {.Type = D3D12_RESOURCE_BARRIER_TYPE_UAV};
    ID3D12GraphicsCommandList4_ResourceBarrier(gpu.list, 1, &all);
}

static HRESULT room_for(UINT64 bytes, D3D12_RESOURCE_STATES state, ID3D12Resource **out) {
    return gpu_buffer(bytes, D3D12_HEAP_TYPE_DEFAULT, state, D3D12_RESOURCE_FLAG_ALLOW_UNORDERED_ACCESS, out);
}

/** Goes through a small buffer, so the scene isn't in memory a second time. */
static HRESULT send(ID3D12Resource *to, UINT64 at, const BYTE *bytes, UINT64 size) {
    enum { STEP = 64 << 20 };
    ID3D12Resource *upload = NULL;
    BYTE *mapped;
    D3D12_RANGE none = {0};
    TRY(gpu_buffer(size < STEP ? size : STEP, D3D12_HEAP_TYPE_UPLOAD, D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &upload));
    HRESULT hr = ID3D12Resource_Map(upload, 0, &none, (void **)&mapped);
    for (UINT64 done = 0; done < size && SUCCEEDED(hr); done += STEP) {
        UINT64 part = size - done < STEP ? size - done : STEP;
        memcpy(mapped, bytes + done, part);
        hr = gpu_begin();
        if (FAILED(hr)) break;
        ID3D12GraphicsCommandList4_CopyBufferRegion(gpu.list, to, at + done, upload, 0, part);
        hr = gpu_submit(NULL);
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

static HRESULT plant_on(Bench *b, Mesh *meshes, UINT count, ID3D12Resource **out) {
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

    TRY(gpu_begin());
    UINT64 used = 0;
    for (UINT i = 0; i < count; ++i) {
        // Builds run side by side until the scratch space is full. The next ones wait for it.
        if (used + meshes[i].size > bench) {
            barrier();
            used = 0;
        }
        D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_DESC desc = {
            address(b->loose) + meshes[i].at, inputs_for(&meshes[i]), 0, address(b->scratch) + used
        };
        D3D12_RAYTRACING_ACCELERATION_STRUCTURE_POSTBUILD_INFO_DESC size = {
            address(b->sizes) + i * 8, D3D12_RAYTRACING_ACCELERATION_STRUCTURE_POSTBUILD_INFO_COMPACTED_SIZE
        };
        ID3D12GraphicsCommandList4_BuildRaytracingAccelerationStructure(gpu.list, &desc, 1, &size);
        used += meshes[i].size;
    }
    barrier();
    gpu_transition(b->sizes, D3D12_RESOURCE_STATE_UNORDERED_ACCESS, D3D12_RESOURCE_STATE_COPY_SOURCE);
    ID3D12GraphicsCommandList4_CopyResource(gpu.list, b->read, b->sizes);
    TRY(gpu_submit(NULL));
    RELEASE(b->scratch);

    const UINT64 *sizes;
    D3D12_RANGE none = {0};
    TRY(ID3D12Resource_Map(b->read, 0, NULL, (void **)&sizes));
    UINT64 tight = 0;
    for (UINT i = 0; i < count; ++i) tight += meshes[i].size = aligned(sizes[i]);
    ID3D12Resource_Unmap(b->read, 0, &none);
    TRY(room_for(tight, D3D12_RESOURCE_STATE_RAYTRACING_ACCELERATION_STRUCTURE, out));
    TRY(gpu_begin());
    tight = 0;
    for (UINT i = 0; i < count; ++i) {
        ID3D12GraphicsCommandList4_CopyRaytracingAccelerationStructure(gpu.list, address(*out) + tight,
            address(b->loose) + meshes[i].at, D3D12_RAYTRACING_ACCELERATION_STRUCTURE_COPY_MODE_COMPACT);
        meshes[i].at = tight;
        tight += meshes[i].size;
    }
    return gpu_submit(NULL);
}

/** Builds a tree for each mesh. They are first built with room to spare, then packed together. */
static HRESULT plant(Mesh *meshes, UINT count, ID3D12Resource **out) {
    Bench b = {0};
    HRESULT hr = plant_on(&b, meshes, count, out);
    gpu_settle();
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
static HRESULT raise(UINT world, const Address *tree_for) {
    const World *w = &gpu.worlds[world];
    const Thing *things = (const Thing *)(gpu.scene->data + gpu.scene->offsets[THINGS]);
    for (UINT i = 0; i < w->count; ++i) {
        const Thing *t = &things[w->objects[i]];
        // Cutouts go back to the shader, which checks their image. The card settles everything else alone.
        D3D12_RAYTRACING_INSTANCE_DESC placed = {
            .InstanceID = w->objects[i],
            // Shadow rays in 1997 look for mask 1, because its lamps sit inside the objects that glow. With 0xff here those would shut them in.
            .InstanceMask = t->hidden == 1 ? 0xfe : 0xff,
            .Flags = t->cutout ? D3D12_RAYTRACING_INSTANCE_FLAG_FORCE_NON_OPAQUE : D3D12_RAYTRACING_INSTANCE_FLAG_NONE,
            .AccelerationStructure = tree_for[w->objects[i]]
        };
        memcpy(placed.Transform, t->forward, sizeof(placed.Transform));
        own[world].placed[i] = placed;
    }
    TRY(gpu_begin());
    D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_DESC desc = {
        w->tree, top_of(w->count, address(own[world].instances)), 0, address(own[world].scratch)
    };
    ID3D12GraphicsCommandList4_BuildRaytracingAccelerationStructure(gpu.list, &desc, 0, NULL);
    barrier();
    return gpu_submit(NULL);
}

static void usual_blocks(World *w) {
    for (UINT i = 0; i < BLOCK_COUNT; ++i) w->blocks[i] = address(geometry) + gpu.scene->offsets[i];
}

/** Each slot shows one object at most, so this is room enough for any switches. */
static HRESULT make_world(UINT world) {
    World *w = &gpu.worlds[world];
    UINT most = gpu.scene->header->slots;
    D3D12_BUILD_RAYTRACING_ACCELERATION_STRUCTURE_INPUTS inputs = top_of(most, 0);
    D3D12_RAYTRACING_ACCELERATION_STRUCTURE_PREBUILD_INFO info;
    D3D12_RANGE none = {0};
    ID3D12Device5_GetRaytracingAccelerationStructurePrebuildInfo(gpu.device, &inputs, &info);
    TRY(room_for(info.ResultDataMaxSizeInBytes, D3D12_RESOURCE_STATE_RAYTRACING_ACCELERATION_STRUCTURE, &own[world].tree));
    TRY(room_for(info.ScratchDataSizeInBytes, D3D12_RESOURCE_STATE_COMMON, &own[world].scratch));
    TRY(gpu_buffer((UINT64)most * sizeof(D3D12_RAYTRACING_INSTANCE_DESC), D3D12_HEAP_TYPE_UPLOAD,
        D3D12_RESOURCE_STATE_GENERIC_READ, D3D12_RESOURCE_FLAG_NONE, &own[world].instances));
    TRY(ID3D12Resource_Map(own[world].instances, 0, &none, (void **)&own[world].placed));
    w->objects = calloc(most, sizeof(*w->objects));
    if (!w->objects) return E_OUTOFMEMORY;
    w->tree = address(own[world].tree);
    usual_blocks(w);
    return S_OK;
}

static HRESULT plant_all(const Scene *scene, Mesh *meshes, UINT *mesh_of) {
    const LabHeader *h = scene->header;
    Address corners = address(geometry) + scene->offsets[CORNERS], indices = address(geometry) + scene->offsets[INDICES];
    UINT count = 0;
    for (UINT i = 0; i < h->objects; ++i) {
        const MeshRange *range = &scene->ranges[i];
        UINT m = 0;
        while (m < count && meshes[m].shape.Triangles.IndexBuffer != indices + (UINT64)range->first * 4) ++m;
        if (m == count) meshes[count++] = mesh_at(corners, h->bytes[CORNERS] / 16, indices, range->first, range->count);
        mesh_of[i] = m;
    }
    TRY(plant(meshes, count, &trees));
    for (UINT i = 0; i < h->objects; ++i) tree_of[i] = address(trees) + meshes[mesh_of[i]].at;
    return S_OK;
}

HRESULT world_open(const Scene *scene) {
    UINT objects = scene->header->objects;
    TRY(gpu_buffer(scene->size, D3D12_HEAP_TYPE_DEFAULT, D3D12_RESOURCE_STATE_COMMON, D3D12_RESOURCE_FLAG_NONE, &geometry));
    TRY(send(geometry, 0, scene->data, scene->size));
    tree_of = calloc(objects, sizeof(*tree_of));
    Mesh *meshes = calloc(objects, sizeof(*meshes));
    UINT *mesh_of = calloc(objects, sizeof(*mesh_of));
    HRESULT hr = tree_of && meshes && mesh_of ? plant_all(scene, meshes, mesh_of) : E_OUTOFMEMORY;
    free(meshes);
    free(mesh_of);
    for (UINT i = 0; i < WORLD_COUNT && SUCCEEDED(hr); ++i) hr = make_world(i);
    return hr;
}

static void drop_fine(void) {
    RELEASE(fine);
    RELEASE(fine_trees);
    usual_blocks(&gpu.worlds[WORLD_STILL]);
}

HRESULT world_show(UINT world, UINT switches, UINT study) {
    World *w = &gpu.worlds[world];
    if (world == WORLD_STILL) drop_fine();
    w->count = 0;
    for (UINT slot = 0; slot < gpu.scene->header->slots; ++slot) {
        UINT object = lab_object(gpu.scene, slot, switches, study);
        if (object != NO_OBJECT) w->objects[w->count++] = object;
    }
    return raise(world, tree_of);
}

// What src/refine.blood writes: this, a Patch for each object with new stone, the new corners, then the new triangles.
typedef struct { UINT magic, old_corners, old_indices, patches, corners, indices, spare[2]; } Fine;     // all but `patches` in bytes
typedef struct { UINT object, first, count, spare; } Patch;     // in corners, counted on from the scene's own

static HRESULT refine_with(const Fine *f, UINT64 size, Thing *things, Address *tree_for, Mesh *meshes) {
    const LabHeader *h = gpu.scene->header;
    const UINT *offsets = gpu.scene->offsets;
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
    memcpy(things, gpu.scene->data + offsets[THINGS], h->bytes[THINGS]);
    for (UINT i = 0; i < f->patches; ++i) {
        const Patch *p = &patches[i];
        if (p->object >= h->objects || !p->count || p->first % 3 || p->count % 3 || (UINT64)p->first + p->count > index_bytes / 4) return E_INVALIDARG;
        things[p->object].first = p->first / 3;
        things[p->object].paper = 0;
    }

    TRY(gpu_buffer(thing_at + h->bytes[THINGS], D3D12_HEAP_TYPE_DEFAULT, D3D12_RESOURCE_STATE_COMMON, D3D12_RESOURCE_FLAG_NONE, &fine));
    TRY(gpu_begin());
    ID3D12GraphicsCommandList4_CopyBufferRegion(gpu.list, fine, 0, geometry, offsets[CORNERS], f->old_corners);
    ID3D12GraphicsCommandList4_CopyBufferRegion(gpu.list, fine, corner_bytes, geometry, offsets[INDICES], f->old_indices);
    TRY(gpu_submit(NULL));
    TRY(send(fine, f->old_corners, corners, f->corners));
    TRY(send(fine, corner_bytes + f->old_indices, (const BYTE *)indices, f->indices));
    TRY(send(fine, thing_at, (const BYTE *)things, h->bytes[THINGS]));

    for (UINT i = 0; i < f->patches; ++i)
        meshes[i] = mesh_at(address(fine), (UINT)(corner_bytes / 16), address(fine) + corner_bytes, patches[i].first, patches[i].count);
    TRY(plant(meshes, f->patches, &fine_trees));
    memcpy(tree_for, tree_of, h->objects * sizeof(*tree_for));
    for (UINT i = 0; i < f->patches; ++i) tree_for[patches[i].object] = address(fine_trees) + meshes[i].at;
    TRY(raise(WORLD_STILL, tree_for));
    World *w = &gpu.worlds[WORLD_STILL];
    w->blocks[CORNERS] = address(fine);
    w->blocks[INDICES] = address(fine) + corner_bytes;
    w->blocks[THINGS] = address(fine) + thing_at;
    return S_OK;
}

HRESULT world_refine(const wchar_t *path) {
    const void *file;
    UINT64 size;
    UINT objects = gpu.scene->header->objects;
    if (fine) return E_UNEXPECTED;
    TRY(map_file(path, &file, &size));
    Thing *things = calloc(objects, sizeof(*things));
    Address *tree_for = calloc(objects, sizeof(*tree_for));
    Mesh *meshes = calloc(objects, sizeof(*meshes));
    HRESULT hr = things && tree_for && meshes ? refine_with(file, size, things, tree_for, meshes) : E_OUTOFMEMORY;
    free(things);
    free(tree_for);
    free(meshes);
    UnmapViewOfFile(file);
    // The usual stone is still in the tree from world_show, so the picture can go on without the finer one.
    if (FAILED(hr)) drop_fine();
    return hr;
}

void world_close(void) {
    for (UINT i = 0; i < WORLD_COUNT; ++i) {
        RELEASE(own[i].tree);
        RELEASE(own[i].scratch);
        RELEASE(own[i].instances);
        free(gpu.worlds[i].objects);
        gpu.worlds[i] = (World){0};
    }
    RELEASE(fine);
    RELEASE(fine_trees);
    RELEASE(trees);
    RELEASE(geometry);
    free(tree_of);
    tree_of = NULL;
}
