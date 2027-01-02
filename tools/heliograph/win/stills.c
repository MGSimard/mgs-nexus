#include "gpu.h"
#include <process.h>
#include <stdio.h>

// Shots wait here to be traced, then again to be written. Both happen in the order they were asked for.
static Shot shots[STILL_COUNT];
static char names[STILL_COUNT][48];
static UINT asked, traced;
static bool carving, prepared;
static wchar_t home[MAX_PATH];
static volatile LONG active, result;
static HANDLE ready, stop, writer;
static wchar_t directory[MAX_PATH];
static SYSTEMTIME start;

static HRESULT write_shot(UINT slot) {
    const Shot *shot = &shots[slot];
    if (!CreateDirectoryW(directory, NULL)) {
        DWORD err = GetLastError();
        if (err != ERROR_ALREADY_EXISTS) return HRESULT_FROM_WIN32(err);
    }
    wchar_t path[MAX_PATH];
    int length = _snwprintf_s(path, ARRAYSIZE(path), _TRUNCATE,
        L"%ls\\%04u%02u%02u-%02u%02u%02u-%lu-%04u-%hs.png",
        directory, start.wYear, start.wMonth, start.wDay, start.wHour, start.wMinute,
        start.wSecond, GetCurrentProcessId(), shot->number, shot->name);
    if (length < 0) return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
    return gpu_save(slot, path);
}

static unsigned __stdcall write_stills(void *context) {
    (void)context;
    // WaitForMultipleObjects favours the first signalled handle. Drain traced
    // shots on close before the window thread releases the device.
    HANDLE events[] = {ready, stop};
    UINT slot = 0;
    while (WaitForMultipleObjects(ARRAYSIZE(events), events, FALSE, INFINITE) == WAIT_OBJECT_0) {
        HRESULT hr = write_shot(slot);
        if (FAILED(hr)) InterlockedCompareExchange(&result, hr, S_OK);
        slot = (slot + 1) % STILL_COUNT;
        InterlockedDecrement(&active);
    }
    return 0;
}

HRESULT stills_open(const wchar_t *folder, bool writes) {
    wcscpy_s(home, ARRAYSIZE(home), folder);
    if (!writes) return S_OK;
    if (_snwprintf_s(directory, ARRAYSIZE(directory), _TRUNCATE, L"%ls\\renders", folder) < 0)
        return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
    GetLocalTime(&start);
    ready = CreateSemaphoreW(NULL, 0, STILL_COUNT, NULL);
    if (!ready) return HRESULT_FROM_WIN32(GetLastError());
    stop = CreateEventW(NULL, TRUE, FALSE, NULL);
    if (!stop) return HRESULT_FROM_WIN32(GetLastError());
    writer = (HANDLE)_beginthreadex(NULL, 0, write_stills, NULL, 0, NULL);
    return writer ? S_OK : E_FAIL;
}

UINT stills_active(void) {
    return (UINT)InterlockedCompareExchange(&active, 0, 0);
}

HRESULT stills_result(void) {
    return InterlockedCompareExchange(&result, S_OK, S_OK);
}

bool stills_room(void) {
    UINT busy = stills_active();
    if (busy == STILL_COUNT) return false;
    if (!busy) InterlockedExchange(&result, S_OK);
    return true;
}

// Ask stills_room first. A full queue would overwrite a shot that is still being written.
void stills_queue(const Shot *shot) {
    Shot *s = &shots[asked % STILL_COUNT];
    *s = *shot;
    world_keep(s->version);
    s->name = names[asked % STILL_COUNT];
    strcpy_s(names[asked % STILL_COUNT], sizeof(names[0]), shot->name);
    s->number = ++asked;
    InterlockedIncrement(&active);
}

UINT stills_slot(void) {
    return traced % STILL_COUNT;
}

HRESULT stills_prepare(void) {
    if (traced == asked || prepared) return S_OK;
    const Shot *shot = &shots[stills_slot()];
    wchar_t path[MAX_PATH];
    HRESULT finer = E_NOTIMPL;
    if (!carving && shot->settings.mode == MODE_CINEMATIC) carving = SUCCEEDED(refine_start(shot, home));
    if (carving) {
        finer = refine_poll(path);
        if (finer == S_FALSE) return S_OK;
        carving = false;
    }
    TRY(world_still(shot->version, finer == S_OK ? path : NULL));
    if (finer == S_OK) DeleteFileW(path);
    gpu_plan(shot);
    prepared = true;
    return S_OK;
}

bool stills_carving(void) { return carving; }

const Shot *stills_next(void) {
    return prepared ? &shots[stills_slot()] : NULL;
}

/** Hands the finished picture to the writer. Without one, the caller saves it. */
HRESULT stills_traced(void) {
    world_drop(shots[stills_slot()].version);
    ++traced;
    prepared = false;
    return !ready || ReleaseSemaphore(ready, 1, NULL) ? S_OK : HRESULT_FROM_WIN32(GetLastError());
}

void stills_close(void) {
    refine_stop();
    while (traced != asked) world_drop(shots[traced++ % STILL_COUNT].version);
    if (writer) {
        SetEvent(stop);
        WaitForSingleObject(writer, INFINITE);
        CloseHandle(writer);
    }
    if (ready) CloseHandle(ready);
    if (stop) CloseHandle(stop);
}
