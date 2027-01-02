#pragma once

#include <windows.h>
#include <limits.h>
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
#include <wchar.h>

// Keep the flat C layouts in sync with the @repr(C) structures in src/.
typedef struct {
    float seconds, forward, right, climb, drag_x, drag_y, wheel;
    uint32_t fast, reset, save;
} Motion;

typedef struct {
    float x, y, z, focal;
    float right_x, right_y, forward_x, forward_y, forward_z;
} View;

typedef struct { float x, y, z, yaw, pitch, lens; } Camera;

typedef struct { uint32_t draft, full, still, mode, still_mode, edition, look, flight; } Screen;

// DRAFT is the small picture shown in flight, FULL has the window's size and STILL goes to a file.
enum { DRAFT, FULL, STILL, TARGET_COUNT };
enum { STILL_COUNT = 3, STILL_WIDTH = 1280, STILL_HEIGHT = 720, OLD_LINES = 392 };
enum { CORNERS, THINGS, MATERIALS, LAMPS, IMAGES, INDICES, EMITTERS, BLOCK_COUNT };
enum { LAYER_MAX = 8, FULL_WIDTH_MAX = 1920 };

// The same numbers as the modes in src/main.blood and shaders/scene.hlsl. Keys 1 to 6 pick them in this order.
enum { MODE_WIREFRAME, MODE_GREY, MODE_FULLBRIGHT, MODE_TEXTURED, MODE_CLASSIC, MODE_CINEMATIC, MODE_COUNT };

// Bits in Settings.switches. src/scene.blood has the first five too.
enum { SW_CLOUDS, SW_FOG, SW_MIST, SW_HDRI, SW_AO, SW_ACES, SW_BLOOM, SW_GLARE, SW_FOCUS, SW_FAR, SWITCH_COUNT };
enum { SKY_BITS = 5, SKY_COUNT = 1 << SKY_BITS };
#define NO_OBJECT 0xffffffffu

/** Everything the panel can change apart from the light desk. */
typedef struct {
    UINT mode, switches;
    float metres;           // focus distance, or 0 for the camera's own
    float stop, halo, rays; // f-stop, and how strong bloom and glare are
    float rotation;         // the panorama's, in degrees
    UINT old, greys, whole; // 1997 at 392 lines and 256 colours, five greys, and full detail in Wireframe and Grey box
} Settings;

// target/lab.bin, in this order: header, skies, cameras, names, paints, links, ranges, files and their text, then the blocks for the card.
typedef struct {
    UINT magic, version, objects, cameras, lights, image_width, layers, switches;   // `switches` are the ones that start on
    UINT links, files, text, paints;            // `text` is the size of the files and their text, in bytes
    UINT bytes[BLOCK_COUNT], spare;
    char layer[LAYER_MAX][16];
} LabHeader;

typedef struct {
    char name[48], title[40], chapter[32];
    Camera pose;
    UINT left, right, back;                     // where the edges lead, or the camera itself
    float focus;                                // metres to what it looks at
} LabCamera;

typedef struct { char text[64]; float size[3]; UINT material; float low[3], high[3]; } LabName;
typedef struct { char text[64]; UINT material, glows; float values[5], spare; } LabPaint;

/** Clicking `object` from `camera` leads to another camera. */
typedef struct { UINT camera, object, to; } LabLink;

/** A Helio file the scene was made from. Their text follows in the same order. */
typedef struct { char name[56]; UINT size, unused; } LabFile;

// In corners, as Direct3D counts them. `block` is the plain version for Wireframe and Grey box.
typedef struct { UINT first, count, block, block_count; } MeshRange;

// The part of an object's record that the processor needs. The shaders use the rest.
typedef struct {
    float inverse[12], forward[12];
    UINT root, material, first, hidden;
    float power;
    UINT lamp, seed, cutout, paper;
    UINT carved;                // 1 for stone that can be carved again with more detail
    float cell, asked;          // the smallest detail in metres and the one that was wanted, or 0 for exact triangles
} Thing;

typedef struct {
    const LabHeader *header;
    const float (*sky)[32];
    const LabCamera *cameras;
    const LabName *names;       // of each object
    const LabPaint *paints;
    const LabLink *links;
    const MeshRange *ranges;
    const LabFile *files;
    const BYTE *data;
    UINT offsets[BLOCK_COUNT], size;
} Scene;

/** A whole file to read from. UnmapViewOfFile lets it go. */
HRESULT map_file(const wchar_t *path, const void **bytes, UINT64 *size);
HRESULT lab_open(Scene *scene, const wchar_t *path);
void lab_close(Scene *scene);
const float *lab_sky(const Scene *scene, UINT switches);

// The light desk. What it saves goes in lights.txt.
typedef struct { float power, tint[3]; } Level;
bool desk_reserve(UINT cameras);
bool panel_reserve(UINT cameras);
HRESULT desk_open(const Scene *scene, const wchar_t *path);
/** A camera of UINT_MAX stands for free flight, which has no levels of its own. */
Level desk_level(UINT camera, UINT layer);
void desk_set(UINT camera, UINT layer, Level level);
void desk_gains(UINT camera, float gain[LAYER_MAX][4]);
/** The layer shown alone, or -1. */
int desk_solo(void);
void desk_alone(int layer);
bool desk_unsaved(void);
HRESULT desk_save(void);
void desk_undo(void);
void desk_close(void);

// The side panel. It changes Settings and the desk itself, then posts WM_PANEL to its parent so the picture follows.
#define WM_PANEL (WM_APP + 1)
enum { PANEL_CHANGED, PANEL_CAMERA, PANEL_RENDER, PANEL_PIN, PANEL_LEAVE, PANEL_PLAY, PANEL_EDIT, PANEL_BENCH };     // wParam. lParam is the camera for PANEL_CAMERA
typedef struct {
    UINT camera;            // the last one visited
    bool flying, pinned, playing, undo;
    const wchar_t *status;  // one line, such as "Cinematic, 64 samples"
    const char *chosen;     // the object last clicked, or NULL
} PanelState;
enum { EDIT_OBJECT, ADD_BOX, ADD_LIGHT, COPY_OBJECT, DELETE_OBJECT, UNDO_EDIT };
bool editor_save(HWND owner, const char *expected, size_t length, const char *text, size_t bytes);
bool editor_undoable(void);
bool editor_apply(HWND owner, const Scene *scene, UINT object, View view, int action, char select[64]);
void editor_close(void);
HWND panel_open(HWND parent, const Scene *scene, Settings *settings);
/** Its width in pixels at this scale. */
int panel_width(UINT dpi);
/** Call it whenever the state or Settings changed elsewhere. It only redraws what differs. */
void panel_sync(const PanelState *state);

/** Everything that decides what a picture shows. A finished one keeps its own, so later changes in the window don't reach it. */
typedef struct {
    struct Version *version;
    View view;
    Settings settings;
    float gain[LAYER_MAX][4];
    float focus;
    const char *name;
    UINT number;
} Shot;

// Carves the stone again for one finished picture, with detail where its camera can see it. A second Heliograph does it in the background.
HRESULT worker_start(HANDLE *job, HANDLE *process, wchar_t *command, const wchar_t *folder);
HRESULT refine_start(const Shot *shot, const wchar_t *folder);
/** S_FALSE while it works. S_OK when `path` holds the new shapes. Anything else means the usual stone has to do. */
HRESULT refine_poll(wchar_t path[MAX_PATH]);
HANDLE refine_handle(void);
void refine_stop(void);

HRESULT gpu_open(HWND window, const Scene *scene, const wchar_t *shaders);
/** S_FALSE when nothing changed. `old` gives the picture 392 lines. */
HRESULT gpu_resize(UINT width, UINT height, bool old);
HRESULT gpu_begin(void);
/** Call it before the first strip of a finished picture. */
void gpu_plan(const Shot *shot);
HRESULT gpu_trace(UINT target, const Shot *shot, UINT sample, UINT row, UINT rows);
void gpu_clean(UINT target, UINT samples, UINT pass, UINT row, UINT rows);
// Returns true when a still is ready to save.
bool gpu_show(UINT target, const Shot *shot, UINT samples, UINT slot);
HRESULT gpu_submit(float *milliseconds);
HRESULT gpu_save(UINT slot, const wchar_t *output);
void gpu_free_still(void);
UINT gpu_rows(UINT target);
/** What the window shows at this spot, from 0 to 1 across and down. NO_OBJECT for the sky. Call it between frames. */
HRESULT gpu_pick(const Shot *shot, float x, float y, UINT *object);
/** Keeps the next picture the window shows, to lay over later ones up to `gpu_split`. */
void gpu_pin(bool on);
void gpu_split(float split);
void gpu_choose(UINT object);
void gpu_close(void);

/** The 256 colours that suit a picture best, the way games of the 1990s picked them. Pixels are half floats, four each. */
void pick_palette(const uint16_t *pixels, UINT count, float palette[256][4]);

// Shaders compile on their own thread, so flight goes on while an edit builds.
ULONGLONG shaders_stamp(const wchar_t *folder);
HRESULT shaders_start(const wchar_t *folder);   // S_FALSE while an earlier set is still compiling
HRESULT shaders_poll(void);                     // S_OK when a new set took over, S_FALSE when nothing changed
HANDLE shaders_thread(void);
bool shaders_ready(void);

/** `writes` is false without a window, where the caller saves the picture itself. */
HRESULT stills_open(const wchar_t *folder, bool writes);
bool stills_room(void);
UINT stills_active(void);
HRESULT stills_result(void);
void stills_queue(const Shot *shot);
/** Gets the next shot's stone and objects ready. Call it between frames. */
HRESULT stills_prepare(void);
/** The shot to trace now, or NULL while there's none or its stone is still being carved. */
const Shot *stills_next(void);
bool stills_carving(void);
UINT stills_slot(void);
HRESULT stills_traced(void);
void stills_close(void);

HRESULT save_png(const wchar_t *path, UINT width, UINT height, UINT pitch, BYTE *pixels);

extern wchar_t project[MAX_PATH], scene_path[MAX_PATH], project_event[80];
bool project_open(const wchar_t *file);
int mcp_serve(const wchar_t *folder);
