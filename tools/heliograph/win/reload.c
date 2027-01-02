#include "gpu.h"
#include <process.h>
#include <stdio.h>

// Blood packs on a low-priority copy of Heliograph, like F5. Only the upload thread
// touches the candidate until its fence has passed and the thread has exited.
static HANDLE refresh;
static HANDLE watch[2], job, child, upload;
static wchar_t home[MAX_PATH], program[MAX_PATH], path[MAX_PATH];
static Version *candidate;
static HRESULT result;
static ULONGLONG due;
static UINT serial;

void reload_open(const wchar_t *folder) {
    wcscpy_s(home, MAX_PATH, folder);
    GetModuleFileNameW(NULL, program, MAX_PATH);
    refresh = CreateEventW(NULL, FALSE, FALSE, project_event);
    for (UINT i = 0; i < ARRAYSIZE(watch); ++i) {
        wchar_t dir[MAX_PATH];
        if (i) swprintf_s(dir, MAX_PATH, L"%ls\\textures", home);
        else {
            wcscpy_s(dir, MAX_PATH, project);
            wcsrchr(dir, L'\\')[1] = 0;
        }
        bool contains_app = !i && !_wcsnicmp(home, dir, min(wcslen(home), wcslen(dir)));
        watch[i] = FindFirstChangeNotificationW(dir, !contains_app, FILE_NOTIFY_CHANGE_FILE_NAME |
            FILE_NOTIFY_CHANGE_DIR_NAME | FILE_NOTIFY_CHANGE_LAST_WRITE | FILE_NOTIFY_CHANGE_SIZE);
    }
}

static unsigned __stdcall prepare(void *unused) {
    (void)unused;
    Scene scene = {0};
    result = lab_open(&scene, path);
    if (SUCCEEDED(result)) result = world_build(&candidate, scene, path);
    else lab_close(&scene);
    return 0;
}

static void discard(void) {
    if (job) CloseHandle(job);
    if (child) {
        WaitForSingleObject(child, INFINITE);
        CloseHandle(child);
    }
    if (upload) {
        WaitForSingleObject(upload, INFINITE);
        CloseHandle(upload);
    }
    job = child = upload = NULL;
    world_drop(candidate);
    candidate = NULL;
    if (*path) {
        wchar_t draft[MAX_PATH + 4];
        swprintf_s(draft, ARRAYSIZE(draft), L"%ls.tmp", path);
        DeleteFileW(draft);
        DeleteFileW(path);
        *path = 0;
    }
}

static HRESULT start(void) {
    wchar_t command[3 * MAX_PATH + 32];
    if (_snwprintf_s(path, MAX_PATH, _TRUNCATE, L"%ls\\target\\live-%lu-%u.bin", home, GetCurrentProcessId(), ++serial) < 0) {
        *path = 0;
        return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
    }
    swprintf_s(command, ARRAYSIZE(command), L"\"%ls\" --reload \"%ls\" \"%ls\"", program, path, project);
    return worker_start(&job, &child, command, home);
}

static void failure(wchar_t *error) {
    FILE *in;
    if (!_wfopen_s(&in, path, L"rb")) {
        char bytes[1024];
        int n = (int)fread(bytes, 1, sizeof(bytes) - 1, in);
        fclose(in);
        int length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, bytes, n, error, 1023);
        error[length] = 0;
        if (length) return;
    }
    wcscpy_s(error, 1024, L"Scene build failed");
}

Version *reload_poll(wchar_t error[1024], bool *keep_pose) {
    ULONGLONG tick = GetTickCount64();
    static bool requested;
    if (refresh && WaitForSingleObject(refresh, 0) == WAIT_OBJECT_0) {
        requested = true;
        due = tick + 120;
    }
    for (UINT i = 0; i < ARRAYSIZE(watch); ++i) {
        if (watch[i] == INVALID_HANDLE_VALUE) {
            wcscpy_s(error, 1024, L"Cannot watch the scene folders");
            return NULL;
        }
        if (WaitForSingleObject(watch[i], 0) == WAIT_OBJECT_0) {
            due = tick + 120;
            if (!FindNextChangeNotification(watch[i])) {
                FindCloseChangeNotification(watch[i]);
                watch[i] = INVALID_HANDLE_VALUE;
            }
        }
    }

    // Editors often replace a file in several operations. Never publish a build
    // that another save overtook, even if the earlier build succeeded.
    if (child) {
        if (WaitForSingleObject(child, 0) != WAIT_OBJECT_0) return NULL;
        DWORD code;
        bool ok = GetExitCodeProcess(child, &code) && code == 0;
        CloseHandle(child);
        CloseHandle(job);
        child = job = NULL;
        if (!due && ok) {
            upload = (HANDLE)_beginthreadex(NULL, 0, prepare, NULL, 0, NULL);
            if (!upload) wcscpy_s(error, 1024, L"Cannot start the scene upload");
        } else if (!due) failure(error);
        if (!upload) discard();
    }
    if (upload) {
        if (WaitForSingleObject(upload, 0) != WAIT_OBJECT_0) return NULL;
        CloseHandle(upload);
        upload = NULL;
        if (!due && SUCCEEDED(result)) {
            *keep_pose = requested;
            requested = false;
            Version *ready = candidate;
            candidate = NULL;
            *path = *error = 0;
            return ready;
        }
        if (!due) swprintf_s(error, 1024, L"Cannot load the scene (0x%08lX)", (unsigned long)result);
        discard();
    }
    if (due && tick >= due) {
        due = 0;
        if (FAILED(start())) {
            discard();
            wcscpy_s(error, 1024, L"Cannot start the scene build");
        }
    }
    return NULL;
}

void reload_close(void) {
    if (refresh) CloseHandle(refresh);
    discard();
    for (UINT i = 0; i < ARRAYSIZE(watch); ++i)
        if (watch[i] && watch[i] != INVALID_HANDLE_VALUE) FindCloseChangeNotification(watch[i]);
}
