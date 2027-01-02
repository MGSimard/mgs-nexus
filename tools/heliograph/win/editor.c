#include "native.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

// Each save adds one Helio statement. Undo removes exactly those bytes, and
// refuses if another editor changed the file in the meantime.
typedef struct Change {
    struct Change *previous;
    size_t before, after;
    char selected[64], text[];
} Change;

static Change *history;
bool editor_undoable(void) { return history != NULL; }

void editor_close(void) {
    while (history) {
        Change *old = history;
        history = old->previous;
        free(old);
    }
}

static bool replace_scene(HWND owner, const char *expected, size_t length, const char *text, size_t bytes) {
    const wchar_t *path = project;
    wchar_t draft[MAX_PATH + 32];
    swprintf_s(draft, ARRAYSIZE(draft), L"%ls.%lu.tmp", path, GetCurrentProcessId());
    HANDLE in = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    if (in == INVALID_HANDLE_VALUE) goto failed;
    LARGE_INTEGER size;
    bool same = GetFileSizeEx(in, &size) && size.QuadPart == (LONGLONG)length;
    char block[8192];
    for (size_t at = 0; same && at < length; at += sizeof(block)) {
        DWORD part = (DWORD)min(sizeof(block), length - at), got;
        same = ReadFile(in, block, part, &got, NULL) && got == part && !memcmp(block, expected + at, part);
    }
    if (!same) {
        CloseHandle(in);
        if (owner) MessageBoxW(owner, L"The scene file changed. Wait for the scene to reload before editing again.", L"Heliograph", MB_ICONINFORMATION);
        return false;
    }
    HANDLE out = CreateFileW(draft, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    DWORD written;
    bool ok = out != INVALID_HANDLE_VALUE && WriteFile(out, text, (DWORD)bytes, &written, NULL) && written == bytes;
    if (out != INVALID_HANDLE_VALUE && !CloseHandle(out)) ok = false;
    // Windows can refuse to replace a destination with a read handle still open.
    CloseHandle(in);
    if (ok) ok = MoveFileExW(draft, path, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH);
    if (ok) return true;
    DeleteFileW(draft);
failed:
    if (owner) MessageBoxW(owner, L"Could not save the scene. Check that it is writable.", L"Heliograph", MB_ICONERROR);
    return false;
}

// Serialize the compare and replace across the window and MCP sessions.
bool editor_save(HWND owner, const char *expected, size_t length, const char *text, size_t bytes) {
    wchar_t name[96];
    swprintf_s(name, ARRAYSIZE(name), L"%ls-save", project_event);
    HANDLE lock = CreateMutexW(NULL, FALSE, name);
    if (!lock) return false;
    DWORD wait = WaitForSingleObject(lock, 5000);
    bool held = wait == WAIT_OBJECT_0 || wait == WAIT_ABANDONED;
    bool saved = held && replace_scene(owner, expected, length, text, bytes);
    if (held) ReleaseMutex(lock);
    CloseHandle(lock);
    return saved;
}

enum { X, Y, Z, RX, RY, RZ, WIDTH, DEPTH, HEIGHT, RED, GREEN, BLUE, ROUGH, METALNESS, POWER, ANGLE, CARVE, FIELDS };
enum { FIRST = 100, MATERIAL = 200, NOTICE, SHAPE, THROUGH, SHOWN };
typedef struct {
    const Scene *scene;
    bool box, light, adding, mark, through, original_through, pictured, cut, punch, shown, original_shown;
    double initial[FIELDS], value[FIELDS], custom[5];
    int paint, original, shape;
    const wchar_t *title;
} Form;

static HWND control(HWND dialog, const wchar_t *type, const wchar_t *label, int id, DWORD style, int x, int y, int w, int h) {
    RECT r = {x, y, x + w, y + h};
    MapDialogRect(dialog, &r);
    HWND child = CreateWindowExW(!wcscmp(type, L"EDIT") ? WS_EX_CLIENTEDGE : 0, type, label,
        WS_CHILD | WS_VISIBLE | style, r.left, r.top, r.right - r.left, r.bottom - r.top,
        dialog, (HMENU)(INT_PTR)id, GetModuleHandleW(NULL), NULL);
    SendMessageW(child, WM_SETFONT, SendMessageW(dialog, WM_GETFONT, 0, 0), TRUE);
    return child;
}

static void row(HWND dialog, Form *f, const wchar_t *label, int first, int count, int y) {
    control(dialog, L"STATIC", label, -1, 0, 10, y + 3, 96, 12);
    for (int i = 0; i < count; ++i) {
        wchar_t number[48];
        swprintf_s(number, ARRAYSIZE(number), L"%.8g", f->initial[first + i]);
        HWND field = control(dialog, L"EDIT", number, FIRST + first + i, WS_TABSTOP | ES_AUTOHSCROLL,
                             108 + i * 52, y, 49, 15);
        SendMessageW(field, EM_SETLIMITTEXT, 32, 0);
    }
}

static void material_fields(HWND dialog, Form *f, int y);

static void fields(HWND dialog, Form *f) {
    memcpy(f->custom, &f->initial[RED], sizeof(f->custom));
    SetWindowTextW(dialog, f->title);
    row(dialog, f, L"Position (m)   X  Y  Z", X, 3, 10);
    row(dialog, f, L"Rotation (deg)   X  Y  Z", RX, 3, 30);
    int y = 50;
    if (f->mark) {
        row(dialog, f, L"Width, depth, height (m)", WIDTH, 3, y);
        y += 20;
        if (!f->cut) {
            row(dialog, f, L"Fade out at (deg)", ANGLE, 1, y);
            HWND check = control(dialog, L"BUTTON", L"Through", THROUGH, BS_AUTOCHECKBOX | WS_TABSTOP, 162, y, 99, 15);
            SendMessageW(check, BM_SETCHECK, f->through, 0);
            y += 20;
        }
        if (!f->cut || f->initial[CARVE] > 0) {
            row(dialog, f, f->cut ? L"Cut depth (mm)" : L"Carve (mm)", CARVE, 1, y);
            y += 20;
        }
        control(dialog, L"STATIC", L"Shape", -1, 0, 10, y + 3, 90, 12);
        HWND shapes = control(dialog, L"COMBOBOX", L"", SHAPE, CBS_DROPDOWNLIST | WS_VSCROLL | WS_TABSTOP, 108, y, 153, 130);
        if (!f->adding) {
            SendMessageW(shapes, CB_ADDSTRING, 0, (LPARAM)L"Keep current");
            SendMessageW(shapes, CB_SETITEMDATA, 0, -1);
        }
        for (int i = 0; i < 2; ++i) {
            int k = (int)SendMessageW(shapes, CB_ADDSTRING, 0, (LPARAM)(i ? L"Round" : L"Rectangle"));
            SendMessageW(shapes, CB_SETITEMDATA, k, -2 - i);
        }
        for (UINT i = 0; i < f->scene->header->paints; ++i) {
            const LabPaint *p = &f->scene->paints[i];
            if (p->glows != 2 || (f->cut && p->picture)) continue;
            wchar_t name[64];
            swprintf_s(name, ARRAYSIZE(name), L"%hs", p->text);
            int k = (int)SendMessageW(shapes, CB_ADDSTRING, 0, (LPARAM)name);
            SendMessageW(shapes, CB_SETITEMDATA, k, i);
        }
        SendMessageW(shapes, CB_SETCURSEL, 0, 0);
        y += 21;
        HWND shown = control(dialog, L"BUTTON", L"Show mark", SHOWN, BS_AUTOCHECKBOX | WS_TABSTOP, 10, y, 90, 15);
        SendMessageW(shown, BM_SETCHECK, f->shown, 0);
        y += 19;
    } else if (f->box) {
        row(dialog, f, L"Size (m)   X  Y  Z", WIDTH, 3, y);
        y += 20;
    }
    if (!f->punch) material_fields(dialog, f, y);
    int bottom = f->punch ? 136 : f->mark ? 257 : 175;
    control(dialog, L"STATIC", L"", NOTICE, 0, 10, bottom - 24, 250, 20);
    control(dialog, L"BUTTON", L"Save", IDOK, WS_TABSTOP | BS_DEFPUSHBUTTON, 147, bottom, 55, 16);
    control(dialog, L"BUTTON", L"Cancel", IDCANCEL, WS_TABSTOP, 206, bottom, 55, 16);
}

static void material_fields(HWND dialog, Form *f, int y) {
    control(dialog, L"STATIC", L"Material", -1, 0, 10, y + 3, 90, 12);
    HWND list = control(dialog, L"COMBOBOX", L"", MATERIAL, CBS_DROPDOWNLIST | WS_VSCROLL | WS_TABSTOP, 108, y, 153, 130);
    SendMessageW(list, CB_ADDSTRING, 0, (LPARAM)(f->adding ? L"Custom" : L"Keep current"));
    SendMessageW(list, CB_SETITEMDATA, 0, -1);
    int selected = 0;
    for (UINT i = 0; i < f->scene->header->paints; ++i) {
        const LabPaint *p = &f->scene->paints[i];
        if (p->glows != f->light) continue;
        wchar_t name[64];
        swprintf_s(name, ARRAYSIZE(name), L"%hs", p->text);
        int index = (int)SendMessageW(list, CB_ADDSTRING, 0, (LPARAM)name);
        SendMessageW(list, CB_SETITEMDATA, index, i);
        if ((int)p->material == f->original) selected = index;
    }
    SendMessageW(list, CB_SETCURSEL, selected, 0);
    y += 21;
    row(dialog, f, f->light ? L"Glow   R  G  B" : L"Colour   R  G  B", RED, 3, y);
    if (f->light && !f->mark) row(dialog, f, L"Power", POWER, 1, y + 20);
    else if (!f->light) {
        row(dialog, f, L"Roughness", ROUGH, 1, y + 20);
        row(dialog, f, L"Metal", METALNESS, 1, y + 40);
    }
}

static bool invalid(HWND dialog, int i, const wchar_t *message) {
    SetDlgItemTextW(dialog, NOTICE, message);
    HWND field = GetDlgItem(dialog, FIRST + i);
    SetFocus(field);
    SendMessageW(field, EM_SETSEL, 0, -1);
    return false;
}

static int selected_paint(HWND dialog) {
    HWND list = GetDlgItem(dialog, MATERIAL);
    int index = (int)SendMessageW(list, CB_GETCURSEL, 0, 0);
    return (int)SendMessageW(list, CB_GETITEMDATA, index, 0);
}

static void preset(HWND dialog, Form *f) {
    int paint = selected_paint(dialog);
    for (int i = 0; i < (f->light ? 3 : 5); ++i) {
        double value = paint < 0 ? f->custom[i] : f->scene->paints[paint].values[i];
        f->initial[RED + i] = value;
        wchar_t number[48];
        swprintf_s(number, ARRAYSIZE(number), L"%.8g", value);
        SetDlgItemTextW(dialog, FIRST + RED + i, number);
    }
}

static bool collect(HWND dialog, Form *f) {
    for (int i = 0; i < FIELDS; ++i) {
        if (!GetDlgItem(dialog, FIRST + i)) continue;
        wchar_t text[48], *end;
        GetDlgItemTextW(dialog, FIRST + i, text, ARRAYSIZE(text));
        double v = wcstod(text, &end);
        bool empty = end == text;
        while (*end == ' ') ++end;
        if (empty || *end || !isfinite(v) || fabs(v) > 100000)
            return invalid(dialog, i, L"Enter a number between -100000 and 100000.");
        if (i >= WIDTH && i <= HEIGHT && v < .001) return invalid(dialog, i, L"Size must be at least 0.001 m.");
        if (i == ANGLE && (v <= 0 || v > 180))
            return invalid(dialog, i, L"Use an angle above 0 and up to 180 degrees.");
        if (i >= RED && i <= POWER && (v < 0 || (!f->light && v > 1)))
            return invalid(dialog, i, f->light ? L"Enter zero or more." : L"Enter a value from 0 to 1.");
        f->value[i] = v;
    }
    if (f->light && max(f->value[RED], max(f->value[GREEN], f->value[BLUE])) < .000001)
        return invalid(dialog, RED, L"At least one glow value must be positive.");
    f->paint = f->punch ? -1 : selected_paint(dialog);
    if (f->mark) {
        HWND list = GetDlgItem(dialog, SHAPE);
        f->shape = (int)SendMessageW(list, CB_GETITEMDATA, SendMessageW(list, CB_GETCURSEL, 0, 0), 0);
        f->through = IsDlgButtonChecked(dialog, THROUGH) == BST_CHECKED;
        f->shown = IsDlgButtonChecked(dialog, SHOWN) == BST_CHECKED;
        if (f->shape != -1) f->pictured = f->shape >= 0 && f->scene->paints[f->shape].picture;
        if (f->pictured && f->value[CARVE]) return invalid(dialog, CARVE, L"Choose an outline to carve, or set Carve to 0.");
        if (f->cut && f->initial[CARVE] && f->value[CARVE] <= 0) return invalid(dialog, CARVE, L"Use a positive cut depth.");
    }
    return true;
}

static INT_PTR CALLBACK dialog_events(HWND dialog, UINT message, WPARAM key, LPARAM data) {
    Form *f = (Form *)GetWindowLongPtrW(dialog, DWLP_USER);
    if (message == WM_INITDIALOG) {
        SetWindowLongPtrW(dialog, DWLP_USER, data);
        fields(dialog, (Form *)data);
        SetFocus(GetDlgItem(dialog, FIRST));
        return FALSE;
    }
    if (message == WM_COMMAND && f) {
        if (LOWORD(key) == IDCANCEL) EndDialog(dialog, 0);
        else if (LOWORD(key) == IDOK) {
            if (collect(dialog, f)) EndDialog(dialog, 1);
        } else if (LOWORD(key) == MATERIAL && HIWORD(key) == CBN_SELCHANGE) preset(dialog, f);
        else if (HIWORD(key) == EN_CHANGE) SetDlgItemTextW(dialog, NOTICE, L"");
        else return FALSE;
        return TRUE;
    }
    return FALSE;
}

static bool ask(HWND owner, Form *f) {
    struct {
        DLGTEMPLATE dialog;
        WORD menu, type, title, points;
        wchar_t font[16];
    } form = {
        .dialog = {.style = WS_POPUP | WS_CAPTION | WS_SYSMENU | DS_MODALFRAME | DS_SETFONT | DS_CENTER,
                   .cx = 271, .cy = 201}, .points = 9, .font = L"Segoe UI"
    };
    if (f->mark) form.dialog.cy = f->punch ? 162 : 283;
    return DialogBoxIndirectParamW(GetModuleHandleW(NULL), &form.dialog, owner, dialog_events, (LPARAM)f) == 1;
}

static void fill(Form *f, UINT index, View view, int action, const Pick *hit) {
    double *a = f->initial;
    f->original = -1;
    f->adding = action == ADD_BOX || action == ADD_LIGHT || action == ADD_MARK;
    f->mark = action == ADD_MARK || (!f->adding && is_mark(index));
    double deg = 180 / acos(-1.0);
    if (f->mark) {
        f->title = f->adding ? L"Add mark" : action == COPY_OBJECT ? L"Copy mark" : L"Edit mark";
        if (f->adding) {
            f->shown = f->original_shown = true;
            const float *n = hit->normal;
            for (int i = 0; i < 3; ++i) a[X+i] = hit->at[i];
            a[RX] = atan2(hypot(n[0], n[1]), n[2])*deg;
            a[RZ] = hypot(n[0], n[1]) > .0001 ? atan2(n[0], -n[1])*deg : 0;
            a[WIDTH] = a[HEIGHT] = .4;
            a[DEPTH] = .15;
            a[ANGLE] = 60;
            a[RED] = a[GREEN] = a[BLUE] = 1;
            a[ROUGH] = .55;
            return;
        }
        const LabMark *m = &f->scene->marks[index & ~MARK_BIT];
        f->light = (m->sets & SETS_GLOW) != 0;
        f->pictured = (m->flags & MARK_PICTURE) != 0;
        f->cut = (m->flags & MARK_PHYSICAL) != 0;
        f->punch = f->cut && !m->carve;
        f->shown = f->original_shown = (m->flags & MARK_SHOWN) != 0;
        f->through = f->original_through = m->through;
        for (int i = 0; i < 3; ++i) {
            a[X+i] = m->at[i] + (action == COPY_OBJECT ? m->right[i]*m->size[0] : 0);
            a[RED+i] = f->punch ? 0 : f->light ? m->glow[i] : (m->sets & SETS_COLOR) ? m->color[i] : 1;
        }
        double horizontal = hypot(m->right[0], m->right[1]);
        a[RX] = horizontal > 1e-6 ? atan2(m->up[2], m->out[2])*deg : 0;
        a[RY] = atan2(-m->right[2], horizontal)*deg;
        a[RZ] = (horizontal > 1e-6 ? atan2(m->right[1], m->right[0]) : atan2(-m->up[0], m->up[1]))*deg;
        a[WIDTH] = m->size[0];
        a[HEIGHT] = m->size[1];
        a[DEPTH] = m->depth;
        a[CARVE] = m->carve*1000.;
        a[ANGLE] = m->angle;
        a[ROUGH] = f->punch ? 0 : m->rough;
        a[METALNESS] = m->metal;
        return;
    }
    if (f->adding) {
        f->light = action == ADD_LIGHT;
        f->box = true;
        f->title = f->light ? L"Add light" : L"Add box";
        a[X] = view.x + 2 * view.forward_x;
        a[Y] = view.y + 2 * view.forward_y;
        a[Z] = view.z + 2 * view.forward_z;
        a[WIDTH] = a[DEPTH] = a[HEIGHT] = f->light ? .15 : 1;
        a[RED] = a[GREEN] = a[BLUE] = f->light ? 12 : .5;
        a[ROUGH] = .7;
        a[POWER] = 1;
        return;
    }
    const Scene *scene = f->scene;
    const LabName *name = &scene->names[index];
    const Thing *t = (const Thing *)(scene->data + scene->offsets[THINGS]) + index;
    const float *m = (const float *)(scene->data + scene->offsets[MATERIALS]) + MATERIAL_FLOATS * t->material;
    f->light = t->lamp != 0;
    f->box = name->size[0] > 0;
    f->title = action == COPY_OBJECT ? L"Copy object" : f->light ? L"Edit light" : L"Edit object";
    f->original = name->material;
    const float *r = t->forward;
    for (int i = 0; i < 3; ++i) {
        a[X + i] = r[i * 4 + 3];
        a[WIDTH + i] = name->size[i];
        a[RED + i] = m[(f->light ? 16 : 0) + i];
    }
    if (action == COPY_OBJECT) a[X] += f->box ? a[WIDTH] : .5;
    double horizontal = hypot(r[0], r[4]);
    a[RX] = horizontal > 1e-6 ? atan2(r[9], r[10]) * deg : 0;
    a[RY] = atan2(-r[8], horizontal) * deg;
    a[RZ] = (horizontal > 1e-6 ? atan2(r[4], r[0]) : atan2(-r[1], r[5])) * deg;
    a[ROUGH] = m[7];
    a[METALNESS] = m[8];
    a[POWER] = t->power;
}

static bool changed(const Form *f, int start, int count) {
    for (int i = start; i < start + count; ++i)
        if (fabs(f->initial[i] - f->value[i]) > 0.00000005 * max(1., fabs(f->initial[i]))) return true;
    return false;
}

static bool describe(char *text, size_t room, const Scene *scene, UINT index, int action, Form *f, char name[64]) {
    const char *target = selection_name(scene, index);
    size_t used = 0;
#define ADD(...) do { int n = _snprintf_s(text + used, room - used, _TRUNCATE, __VA_ARGS__); if (n < 0) return false; used += n; } while (0)
    if (action == DELETE_OBJECT) {
        ADD("\nedit { target \"%s\"; delete }\n", target);
        return true;
    }
    if (f->adding || action == COPY_OBJECT) {
        FILETIME now;
        GetSystemTimeAsFileTime(&now);
        sprintf_s(name, 64, "%s_%lx%08lx", f->mark ? "mark" : f->light ? "lamp" : "object", now.dwHighDateTime, now.dwLowDateTime);
    } else strcpy_s(name, 64, target);
    double *v = f->value;
    if (action == RAISE_MARK || action == LOWER_MARK) {
        ADD("\nedit { target \"%s\"; %s }\n", target, action == RAISE_MARK ? "above" : "below");
        return true;
    }
    if (action == MOVE_MARK) {
        ADD("\nedit { target \"%s\"; at %.8fm %.8fm %.8fm }\n", target, v[X], v[Y], v[Z]);
        return true;
    }
    const LabPaint *paint = f->paint < 0 ? NULL : &scene->paints[f->paint];
    if (f->adding && f->mark) {
        ADD("\nmark %s {\n", name);
    } else if (f->adding) {
        ADD("\n%s %s {\n    shape box(%.8fm, %.8fm, %.8fm)\n", f->light ? "light" : "object", name, v[WIDTH], v[DEPTH], v[HEIGHT]);
        if (f->light) ADD("    group %s\n", scene->header->layers > 1 ? scene->header->layer[1] : "key");
    } else {
        ADD("\nedit {\n    target \"%s\"\n", target);
        if (action == COPY_OBJECT) ADD("    copy %s\n", name);
        if (f->box && changed(f, WIDTH, 3)) ADD("    size %.8fm %.8fm %.8fm\n", v[WIDTH], v[DEPTH], v[HEIGHT]);
    }
    if (f->adding || action == COPY_OBJECT || changed(f, X, 3)) ADD("    at %.8fm %.8fm %.8fm\n", v[X], v[Y], v[Z]);
    if ((f->mark && f->adding) || changed(f, RX, 3)) ADD("    turn %.8fdeg %.8fdeg %.8fdeg\n", v[RX], v[RY], v[RZ]);
    if (f->mark) {
        if (f->shape != -1) ADD("    shape %s\n", f->shape == -2 ? "rectangle" : f->shape == -3 ? "round" : scene->paints[f->shape].text);
        if (f->adding || changed(f, WIDTH, 1) || changed(f, HEIGHT, 1)) ADD("    size %.8fm %.8fm\n", v[WIDTH], v[HEIGHT]);
        if (f->adding || changed(f, DEPTH, 1)) ADD("    depth %.8fm\n", v[DEPTH]);
        if (!f->cut && (f->adding || changed(f, ANGLE, 1))) ADD("    angle %.8fdeg\n", v[ANGLE]);
        if (!f->cut && f->through != f->original_through) ADD("    through %s\n", f->through ? "yes" : "no");
        if (f->shown != f->original_shown) ADD("    shown %s\n", f->shown ? "yes" : "no");
        if (changed(f, CARVE, 1)) ADD("    %s %.8fmm\n", f->cut ? "cut" : "carve", v[CARVE]);
    }
    if (f->light && !f->mark && (f->adding || changed(f, POWER, 1))) ADD("    power %.8f\n", v[POWER]);
    if (f->adding) {
        if (paint) ADD("    material like %s {\n", paint->text);
        else ADD("    material {\n");
    } else if (paint && (int)paint->material != f->original) ADD("    material \"%s\"\n", paint->text);
    const char *indent = f->adding ? "        " : "    ";
    bool custom = f->adding && !paint;
    if (custom || changed(f, RED, 3)) ADD("%s%s %.8f %.8f %.8f\n", indent, f->light ? "glow" : "color", v[RED], v[GREEN], v[BLUE]);
    if (!f->light && (custom || changed(f, ROUGH, 1))) ADD("%sroughness %.8f\n", indent, v[ROUGH]);
    if (!f->light && (custom || changed(f, METALNESS, 1))) ADD("%smetal %.8f\n", indent, v[METALNESS]);
    if (f->adding) ADD("    }\n");
    ADD("}\n");
#undef ADD
    return true;
}

bool editor_apply(HWND owner, const Scene *scene, UINT object, View view, int action, const Pick *hit, char select[64]) {
    if (action == UNDO_EDIT) {
        Change *old = history;
        if (!old || !editor_save(owner, old->text, old->after, old->text, old->before)) return false;
        strcpy_s(select, 64, old->selected);
        history = old->previous;
        free(old);
        return true;
    }
    if (object == NO_OBJECT && action != ADD_LIGHT && action != ADD_BOX && action != ADD_MARK) return false;
    if (action == ADD_MARK && hit->object == NO_OBJECT) {
        MessageBoxW(owner, L"Click the surface where the mark should start.", L"Heliograph", MB_ICONINFORMATION);
        return false;
    }
    Form f = {.scene = scene};
    if (action == RAISE_MARK || action == LOWER_MARK || action == MOVE_MARK) {
        if (!is_mark(object)) return false;
        if (action == MOVE_MARK) for (int k = 0; k < 3; ++k) f.value[X+k] = hit->at[k];
    } else if (action != DELETE_OBJECT) {
        fill(&f, object, view, action, hit);
        if (!ask(owner, &f)) return false;
        if (action == EDIT_OBJECT && !changed(&f, X, 6) && !((f.box || f.mark) && changed(&f, WIDTH, 3)) &&
            !(f.mark && (f.shape != -1 || f.shown != f.original_shown || f.through != f.original_through || (!f.cut && changed(&f, ANGLE, 1)) || changed(&f, CARVE, 1))) &&
            !changed(&f, RED, f.light ? 3 : 5) && !(f.light && changed(&f, POWER, 1)) &&
            (f.paint < 0 || (int)scene->paints[f.paint].material == f.original)) return false;
    } else if (!is_mark(object) && scene->header->objects == 1) {
        MessageBoxW(owner, L"The scene needs at least one object.", L"Heliograph", MB_ICONINFORMATION);
        return false;
    }
    char statement[2048], name[64] = "";
    if (!describe(statement, sizeof(statement), scene, object, action, &f, name)) return false;
    const char *root = (const char *)(scene->files + scene->header->files);
    size_t before = scene->files[0].size, after = before + strlen(statement);
    if (after > (16u << 20)) {
        MessageBoxW(owner, L"The scene file would exceed 16 MiB.", L"Heliograph", MB_ICONERROR);
        return false;
    }
    Change *change = malloc(sizeof(*change) + after);
    if (!change) return false;
    memcpy(change->text, root, before);
    memcpy(change->text + before, statement, after - before);
    if (!editor_save(owner, root, before, change->text, after)) {
        free(change);
        return false;
    }
    if (history && (history->after != before || memcmp(history->text, root, before))) editor_close();
    change->before = before;
    change->after = after;
    strcpy_s(change->selected, 64, object == NO_OBJECT ? "" : selection_name(scene, object));
    change->previous = history;
    history = change;
    strcpy_s(select, 64, name);
    return true;
}
