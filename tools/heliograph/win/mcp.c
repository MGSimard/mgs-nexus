#include "native.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <wincrypt.h>

// One UTF-8 JSON-RPC message per line. Slices point into the current request.
typedef struct { char *start, *end; } Json;
static char *space(char *p) { return p + strspn(p, " \t\r\n"); }

static char *value(char *p, int depth) {
    if (depth > 48) return NULL;
    if (*p == '"') {
        while (*++p != '"') {
            if ((unsigned char)*p < 32) return NULL;
            if (*p == '\\') {
                if (*++p == 'u') {
                    if (strspn(p + 1, "0123456789abcdefABCDEF") < 4) return NULL;
                    p += 4;
                } else if (!*p || !strchr("\"\\/bfnrt", *p)) return NULL;
            }
        }
        return p + 1;
    }
    if (*p == '{' || *p == '[') {
        char close = *p == '{' ? '}' : ']';
        p = space(p + 1);
        if (*p == close) return p + 1;
        for (;;) {
            if (close == '}') {
                if (*p != '"' || !(p = value(p, depth + 1))) return NULL;
                p = space(p);
                if (*p != ':') return NULL;
                p = space(p + 1);
            }
            if (!(p = value(p, depth + 1))) return NULL;
            p = space(p);
            if (*p == close) return p + 1;
            if (*p != ',') return NULL;
            p = space(p + 1);
        }
    }
    if (!strncmp(p, "true", 4) || !strncmp(p, "null", 4)) return p + 4;
    if (!strncmp(p, "false", 5)) return p + 5;
    if (*p == '-') ++p;
    if (*p < '0' || *p > '9') return NULL;
    p += *p == '0' ? 1 : strspn(p, "0123456789");
    if (*p == '.') {
        size_t n = strspn(++p, "0123456789");
        if (!n) return NULL;
        p += n;
    }
    if (*p == 'e' || *p == 'E') {
        ++p;
        if (*p == '+' || *p == '-') ++p;
        size_t n = strspn(p, "0123456789");
        if (!n) return NULL;
        p += n;
    }
    return p;
}

static bool is(Json j, const char *word) {
    return j.start && *j.start == '"' && j.end - j.start == (ptrdiff_t)strlen(word) + 2 &&
           !memcmp(j.start + 1, word, strlen(word));
}

static Json field(Json j, const char *name) {
    if (j.start && *j.start == '{') {
        char *p = space(j.start + 1);
        while (*p == '"') {
            Json key = {p, value(p, 0)};
            p = space(space(key.end) + 1);
            Json item = {p, value(p, 0)};
            if (is(key, name)) return item;
            p = space(item.end);
            if (*p != ',') break;
            p = space(p + 1);
        }
    }
    return (Json){0};
}

static bool string(Json j, char *out, size_t cap) {
    if (!j.start || *j.start != '"' || (size_t)(j.end - j.start - 2) >= cap) return false;
    char *to = out;
    for (char *p = j.start + 1; p < j.end - 1; ++p) {
        if (*p != '\\') *to++ = *p;
        else if (*++p != 'u') {
            const char *esc = "\"\\/bfnrt";
            *to++ = "\"\\/\b\f\n\r\t"[strchr(esc, *p) - esc];
        } else {
            wchar_t units[2];
            int n = 0;
            do {
                char hex[5] = {0};
                memcpy(hex, p + 1, 4);
                units[n++] = (wchar_t)strtoul(hex, NULL, 16);
                p += 4;
                if (n == 2 || units[0] < 0xd800 || units[0] > 0xdbff || strncmp(p + 1, "\\u", 2)) break;
                p += 2;
            } while (true);
            int bytes = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, units, n, to, 4, NULL, NULL);
            if (!units[0] || !bytes) return false;
            to += bytes;
        }
    }
    *to = 0;
    return true;
}

static void send_bytes(const char *s, DWORD len) {
    DWORD sent;
    while (len) {
        if (!WriteFile(GetStdHandle(STD_OUTPUT_HANDLE), s, len, &sent, NULL) || !sent) ExitProcess(1);
        s += sent;
        len -= sent;
    }
}
static void send_text(const char *s) { send_bytes(s, (DWORD)strlen(s)); }

static void escaped(const char *s) {
    const char *p = s;
    for (; *p; ++p) if (*p == '"' || *p == '\\' || (unsigned char)*p < 32) {
        send_bytes(s, (DWORD)(p - s));
        char code[7];
        sprintf_s(code, sizeof(code), "\\u%04x", (unsigned char)*p);
        send_text(code);
        s = p + 1;
    }
    send_bytes(s, (DWORD)(p - s));
}

static void result(const char *message, bool failed) {
    send_text(failed ? "\"result\":{\"isError\":true,\"content\":[" : "\"result\":{\"content\":[");
    send_text("{\"type\":\"text\",\"text\":\"");
    escaped(message);
    send_text("\"}]}");
}

static wchar_t program[MAX_PATH], directory[MAX_PATH], binary[MAX_PATH], candidate[MAX_PATH], proposed[MAX_PATH], renders[MAX_PATH];
static char problem[2048];

static bool worker(wchar_t *command) {
    HANDLE job = NULL, child = NULL;
    DWORD code = 1;
    if (SUCCEEDED(worker_start(&job, &child, command, directory)) &&
        WaitForSingleObject(child, INFINITE) == WAIT_OBJECT_0) GetExitCodeProcess(child, &code);
    if (child) CloseHandle(child);
    if (job) CloseHandle(job);
    return !code;
}

static bool build(Scene *scene, bool edit) {
    wchar_t command[5 * MAX_PATH];
    const wchar_t *packed = edit ? candidate : binary;
    DeleteFileW(packed);
    swprintf_s(command, ARRAYSIZE(command), L"\"%ls\" --reload \"%ls\" \"%ls\"%ls%ls%ls",
        program, packed, project, edit ? L" \"" : L"", edit ? proposed : L"", edit ? L"\"" : L"");
    if (worker(command) && SUCCEEDED(lab_open(scene, packed)) && scene->header->files) return true;
    lab_close(scene);
    *scene = (Scene){0};
    FILE *file;
    *problem = 0;
    if (!_wfopen_s(&file, packed, L"rb")) {
        size_t n = fread(problem, 1, sizeof(problem) - 1, file);
        problem[n] = 0;
        fclose(file);
        if (!MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, problem, -1, NULL, 0)) *problem = 0;
    }
    result(*problem ? problem : "Cannot build the project.", true);
    return false;
}

static bool live(bool request) {
    HANDLE event = OpenEventW(EVENT_MODIFY_STATE, FALSE, project_event);
    if (!event) return false;
    bool ok = !request || SetEvent(event);
    CloseHandle(event);
    return ok;
}

static const Thing *thing(const Scene *scene, UINT i) { return (const Thing *)(scene->data + scene->offsets[THINGS]) + i; }
static bool coarse(const Thing *t) { return t->cell > t->asked * 1.01f; }

/** Adds the objects that lost detail, so an agent doesn't take a blurred edge for a finished shape. */
static void warn(const Scene *scene, char *text, size_t size) {
    UINT found = 0;
    for (UINT i = 0; i < scene->header->objects; ++i) {
        const Thing *t = thing(scene, i);
        if (!coarse(t) || ++found > 8) continue;
        size_t n = strlen(text);
        _snprintf_s(text + n, size - n, _TRUNCATE, "%s %s %.3g mm instead of %.3g mm", found == 1 ? "\nDetail was lost:" : ",",
            scene->names[i].text, t->cell * 1000, t->asked * 1000);
    }
    size_t n = strlen(text);
    if (found > 8) _snprintf_s(text + n, size - n, _TRUNCATE, " and %u more", found - 8);
    n = strlen(text);
    if (found) _snprintf_s(text + n, size - n, _TRUNCATE, ". Split the shape into smaller objects or ask for coarser detail.");
}

static void edit_scene(const Scene *scene, Json args) {
    static char statement[65536];
    if (!string(field(args, "helio"), statement, sizeof(statement)) || !*statement) {
        result("Supply a Helio statement under 64 KiB.", true);
        return;
    }
    const char *source = (const char *)(scene->files + scene->header->files);
    size_t before = scene->files[0].size, after = before + strlen(statement) + 2;
    char *text = after <= (16u << 20) ? malloc(after) : NULL;
    if (!text) { result("Scene is too large.", true); return; }
    memcpy(text, source, before);
    text[before] = '\n';
    memcpy(text + before + 1, statement, after - before - 2);
    text[after - 1] = '\n';
    FILE *file;
    bool ready = false;
    if (!_wfopen_s(&file, proposed, L"wb")) {
        ready = fwrite(text, 1, after, file) == after;
        if (fclose(file)) ready = false;
    }
    Scene next = {0};
    if (!ready) result("Cannot stage the edit.", true);
    else if (build(&next, true)) {
        if (!editor_save(NULL, source, before, text, after)) result("File changed or cannot be saved. Inspect it again.", true);
        else {
            char saved[2048];
            strcpy_s(saved, sizeof(saved), live(true) ? "Saved. Reload requested in the open editor." : "Saved.");
            warn(&next, saved, sizeof(saved));
            result(saved, false);
        }
        lab_close(&next);
    }
    DeleteFileW(proposed);
    free(text);
}

static void inspect(const Scene *scene, Json args) {
    char filter[128] = "";
    if (field(args, "filter").start && !string(field(args, "filter"), filter, sizeof(filter))) {
        result("Invalid filter.", true);
        return;
    }
    send_text("\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"Cameras");
    for (UINT i = 0; i < scene->header->cameras; ++i) {
        send_text(" ");
        escaped(scene->cameras[i].name);
    }
    send_text("\\nMaterials");
    for (UINT i = 0; i < scene->header->paints; ++i) {
        if (scene->paints[i].glows == 2) continue;
        send_text(" ");
        escaped(scene->paints[i].text);
    }
    send_text("\\nMark shapes: rectangle round");
    for (UINT i = 0; i < scene->header->paints; ++i) {
        if (scene->paints[i].glows != 2) continue;
        send_text(" ");
        escaped(scene->paints[i].text);
    }
    send_text("\\nMarks from back to front in metres");
    for (UINT i = 0; i < scene->header->marks; ++i) {
        const LabMark *m = &scene->marks[i];
        if (!strstr(m->text, filter)) continue;
        char line[512];
        send_text("\\n");
        escaped(m->text);
        sprintf_s(line, sizeof(line), " at [%.6g %.6g %.6g] from [%.5g %.5g %.5g] up [%.5g %.5g %.5g] size [%.6g %.6g] depth %.6g%s%s%s | %u objects | ",
            m->at[0], m->at[1], m->at[2], m->out[0], m->out[1], m->out[2], m->up[0], m->up[1], m->up[2],
            m->size[0], m->size[1], m->depth, m->through ? " through" : "", (m->flags & MARK_SHOWN) ? "" : " hidden",
            (m->flags & MARK_PHYSICAL) ? m->carve ? " cut" : " punch" : "", m->touched);
        send_text(line);
        escaped(scene->files[m->file].name);
        sprintf_s(line, sizeof(line), ":%u", m->line);
        send_text(line);
    }
    send_text("\\nObjects and world bounds in metres");
    for (UINT i = 0; i < scene->header->objects; ++i) {
        const LabName *obj = scene->names + i;
        if (!strstr(obj->text, filter)) continue;
        char line[256];
        const float *a = obj->low, *b = obj->high;
        send_text("\\n");
        escaped(obj->text);
        sprintf_s(line, sizeof(line), " [%.5g %.5g %.5g] [%.5g %.5g %.5g]", a[0], a[1], a[2], b[0], b[1], b[2]);
        send_text(line);
        const Thing *t = thing(scene, i);
        if (t->cell > 0) {
            sprintf_s(line, sizeof(line), coarse(t) ? " detail %.3g mm instead of %.3g mm" : " detail %.3g mm", t->cell * 1000, t->asked * 1000);
            send_text(line);
        }
    }
    send_text("\"}]}");
}

static void picture(const wchar_t *path) {
    const void *bytes = NULL;
    UINT64 size;
    DWORD flags = CRYPT_STRING_BASE64 | CRYPT_STRING_NOCRLF, length = 0;
    if (FAILED(map_file(path, &bytes, &size))) { result("Cannot read the PNG.", true); return; }
    char *image = size < 16u << 20 && CryptBinaryToStringA(bytes, (DWORD)size, flags, NULL, &length) ? malloc(length) : NULL;
    if (image && CryptBinaryToStringA(bytes, (DWORD)size, flags, image, &length)) {
        char file[4 * MAX_PATH];
        WideCharToMultiByte(CP_UTF8, 0, path, -1, file, sizeof(file), NULL, NULL);
        send_text("\"result\":{\"content\":[{\"type\":\"text\",\"text\":\"");
        escaped(file);
        send_text("\"},{\"type\":\"image\",\"mimeType\":\"image/png\",\"data\":\"");
        send_text(image);
        send_text("\"}]}");
    } else result("Cannot encode the PNG.", true);
    free(image);
    UnmapViewOfFile(bytes);
}

static void render(const Scene *scene, Json args) {
    static const char *modes[] = {"Wireframe","Grey box","Fullbright","Textured","1997","Cinematic"};
    static const char *sides[] = {"front","right","back","left","top","bottom"};
    Json mode = field(args, "mode"), camera = field(args, "camera"), object = field(args, "object"), side = field(args, "side");
    UINT m = MODE_TEXTURED;
    if (mode.start) for (m = 0; m < ARRAYSIZE(modes) && !is(mode, modes[m]); ++m) {}
    if (m == ARRAYSIZE(modes) || (camera.start && object.start) || (side.start && !object.start)) {
        result("Choose one camera or an object and side, and a valid mode.", true);
        return;
    }
    wchar_t view[256] = L"";
    if (object.start) {
        UINT i = 0, k = 0;
        while (i < scene->header->objects && !is(object, scene->names[i].text)) ++i;
        if (side.start) while (k < ARRAYSIZE(sides) && !is(side, sides[k])) ++k;
        if (i == scene->header->objects || k == ARRAYSIZE(sides)) { result("Unknown object or side.", true); return; }
        const LabName *box = scene->names + i;
        double centre[3], radius = 0;
        for (int j = 0; j < 3; ++j) {
            centre[j] = (box->low[j] + box->high[j]) * .5;
            radius = hypot(radius, (box->high[j] - box->low[j]) * .5);
        }
        double distance = max(.1, radius * 4.2), yaw = k < 4 ? k * 1.570796326795 : 0;
        double pitch = k == 4 ? -1.570796326795 : k == 5 ? 1.570796326795 : 0;
        swprintf_s(view, ARRAYSIZE(view), L" --pose %.9g,%.9g,%.9g,%.9g,%.9g,35",
            centre[0] + distance * sin(yaw) * cos(pitch), centre[1] - distance * cos(yaw) * cos(pitch),
            centre[2] - distance * sin(pitch), yaw, pitch);
    } else if (camera.start) {
        UINT i = 0;
        while (i < scene->header->cameras && !is(camera, scene->cameras[i].name)) ++i;
        if (i == scene->header->cameras || strpbrk(scene->cameras[i].name, "\"\\")) { result("Unknown camera.", true); return; }
        swprintf_s(view, ARRAYSIZE(view), L" --camera \"%hs\"", scene->cameras[i].name);
    }
    wchar_t output[MAX_PATH], command[5 * MAX_PATH];
    CreateDirectoryW(renders, NULL);
    if (_snwprintf_s(output, MAX_PATH, _TRUNCATE, L"%ls\\agent-%lu-%llu.png", renders, GetCurrentProcessId(), GetTickCount64()) < 0) {
        result("Render path is too long.", true);
        return;
    }
    swprintf_s(command, ARRAYSIZE(command), L"\"%ls\" --packed \"%ls\" --render \"%ls\" --mode \"%hs\"%ls",
        program, binary, output, modes[m], view);
    if (worker(command)) picture(output);
    else result("Render failed.", true);
}

static void call(Json params) {
    Json tool = field(params, "name"), args = field(params, "arguments");
    if (is(tool, "open_project")) {
        *project = 0;
        char path[4 * MAX_PATH];
        wchar_t file[MAX_PATH];
        if (!string(field(args, "path"), path, sizeof(path)) ||
            !MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, path, -1, file, MAX_PATH) || !project_open(file)) {
            result("Supply a path to an existing .helio file.", true);
            return;
        }
    } else if (!is(tool, "inspect_scene") && !is(tool, "edit_scene") && !is(tool, "render_view") && !is(tool, "build_scene")) {
        send_text("\"error\":{\"code\":-32602,\"message\":\"Unknown tool\"}");
        return;
    }
    if (!*project) { result("Open a project first.", true); return; }
    Scene scene = {0};
    if (build(&scene, false)) {
        if (is(tool, "inspect_scene")) inspect(&scene, args);
        else if (is(tool, "edit_scene")) edit_scene(&scene, args);
        else if (is(tool, "render_view")) render(&scene, args);
        else {
            char summary[3072], file[4 * MAX_PATH];
            WideCharToMultiByte(CP_UTF8, 0, project, -1, file, sizeof(file), NULL, NULL);
            bool refresh = is(tool, "build_scene");
            sprintf_s(summary, sizeof(summary), "%s | %u objects | %u marks | %u cameras | %s", file, scene.header->objects, scene.header->marks,
                scene.header->cameras, live(refresh) ? (refresh ? "Editor reload requested" : "Editor connected") : "Headless");
            warn(&scene, summary, sizeof(summary));
            result(summary, false);
        }
        lab_close(&scene);
    } else if (is(tool, "open_project")) *project = 0;
    DeleteFileW(binary);
    DeleteFileW(candidate);
}

static const char tools[] =
    "\"result\":{\"tools\":["
    "{\"name\":\"open_project\",\"description\":\"Select an existing Helio root for this session and report whether its editor is open.\",\"inputSchema\":{\"type\":\"object\",\"properties\":{\"path\":{\"type\":\"string\",\"description\":\"Absolute .helio path or a path relative to the server working directory.\"}},\"required\":[\"path\"],\"additionalProperties\":false}},"
    "{\"name\":\"build_scene\",\"description\":\"Compile the current project and request a background reload in its open editor. Names any shape that came out coarser than asked.\",\"inputSchema\":{\"type\":\"object\",\"properties\":{},\"required\":[],\"additionalProperties\":false}},"
    "{\"name\":\"inspect_scene\",\"description\":\"List cameras, materials, mark shapes, marks in layer order with placement and object counts, and objects with world bounds in metres. Sampled shapes also give the size of their smallest detail.\",\"inputSchema\":{\"type\":\"object\",\"properties\":{\"filter\":{\"type\":\"string\",\"description\":\"Case-sensitive substring of the object or mark ID.\"}},\"required\":[],\"additionalProperties\":false}},"
    "{\"name\":\"edit_scene\",\"description\":\"Append Helio to the root after compiling the proposed scene. Names any shape that came out coarser than asked. Example: object sample_box { shape box(1m, 1m, 1m); at 0m 0m 1m; material { color 0.8 0.2 0.1 } }. Move it with edit { target \\\"sample_box\\\"; at 2m 0m 1m }.\",\"inputSchema\":{\"type\":\"object\",\"properties\":{\"helio\":{\"type\":\"string\",\"description\":\"One or more Helio statements. Saved to disk on success.\"}},\"required\":[\"helio\"],\"additionalProperties\":false}},"
    "{\"name\":\"render_view\",\"description\":\"Return a 1280 by 720 PNG and its path. Choose a saved camera or frame an object in the scene from one side. Default is the first camera in Textured. Other objects can occlude it.\",\"inputSchema\":{\"type\":\"object\",\"properties\":{\"object\":{\"type\":\"string\",\"description\":\"Exact object ID\"},\"side\":{\"type\":\"string\",\"enum\":[\"front\",\"right\",\"back\",\"left\",\"top\",\"bottom\"]},\"camera\":{\"type\":\"string\",\"description\":\"Saved camera name\"},\"mode\":{\"type\":\"string\",\"enum\":[\"Wireframe\",\"Grey box\",\"Fullbright\",\"Textured\",\"1997\",\"Cinematic\"]}},\"required\":[],\"additionalProperties\":false}}"
    "]}";

static void request(char *line) {
    char *p = space(line);
    if (!*p) return;
    Json root = {p, value(p, 0)};
    if (!root.end || *space(root.end) || !MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, line, -1, NULL, 0)) {
        send_text("{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Parse error\"}}\n");
        return;
    }
    Json id = field(root, "id"), method = field(root, "method"), params = field(root, "params");
    if (!is(field(root, "jsonrpc"), "2.0") || !method.start || *method.start != '"' ||
        (id.start && !strchr("\"0123456789-", *id.start))) {
        send_text("{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32600,\"message\":\"Invalid request\"}}\n");
        return;
    }
    if (!id.start) return;
    send_text("{\"jsonrpc\":\"2.0\",\"id\":");
    send_bytes(id.start, (DWORD)(id.end - id.start));
    send_text(",");
    if (is(method, "initialize")) {
        Json version = field(params, "protocolVersion");
        send_text("\"result\":{\"protocolVersion\":");
        if (is(version, "2024-11-05") || is(version, "2025-03-26") || is(version, "2025-06-18"))
            send_bytes(version.start, (DWORD)(version.end - version.start));
        else send_text("\"2025-11-25\"");
        send_text(",\"capabilities\":{\"tools\":{}},\"serverInfo\":{\"name\":\"Heliograph\",\"version\":\"1.0\"}}");
    } else if (is(method, "ping")) send_text("\"result\":{}");
    else if (is(method, "tools/list")) send_text(tools);
    else if (is(method, "tools/call")) call(params);
    else send_text("\"error\":{\"code\":-32601,\"message\":\"Method not found\"}");
    send_text("}\n");
}

int mcp_serve(const wchar_t *folder) {
    static char line[1 << 20];
    char buffer[8192];
    DWORD got, used = 0;
    wcscpy_s(directory, MAX_PATH, folder);
    DWORD pid = GetCurrentProcessId();
    if (wcslen(folder) + 64 >= MAX_PATH || !GetModuleFileNameW(NULL, program, MAX_PATH)) return 1;
    swprintf_s(binary, MAX_PATH, L"%ls\\target\\mcp-%lu.bin", folder, pid);
    swprintf_s(candidate, MAX_PATH, L"%ls\\target\\mcp-%lu-edit.bin", folder, pid);
    swprintf_s(proposed, MAX_PATH, L"%ls\\target\\mcp-%lu.helio", folder, pid);
    swprintf_s(renders, MAX_PATH, L"%ls\\renders", folder);
    while (ReadFile(GetStdHandle(STD_INPUT_HANDLE), buffer, sizeof(buffer), &got, NULL) && got) {
        for (DWORD i = 0; i < got; ++i) {
            if (buffer[i] == '\n') {
                if (used < sizeof(line)) {
                    line[used] = 0;
                    request(line);
                } else send_text("{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Invalid or oversized line\"}}\n");
                used = 0;
            } else if (!buffer[i]) used = sizeof(line);
            else if (used < sizeof(line)) line[used++] = buffer[i];
        }
    }
    return 0;
}
