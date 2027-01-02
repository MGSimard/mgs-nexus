#include "gpu.h"
#include <stdio.h>

// Starts Heliograph a second time to carve stone for one picture, so flight stays smooth and a picture that's called off
// stops at once. The job ends it with the app, even after a crash.
static HANDLE job, process;
static HRESULT outcome = E_UNEXPECTED;
static wchar_t refined[MAX_PATH];

HRESULT worker_start(HANDLE *group, HANDLE *child, wchar_t *command, const wchar_t *folder) {
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION limits = {.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE};
    STARTUPINFOW startup = {.cb = sizeof(startup)};
    PROCESS_INFORMATION started;
    *group = CreateJobObjectW(NULL, NULL);
    if (!*group || !SetInformationJobObject(*group, JobObjectExtendedLimitInformation, &limits, sizeof(limits)))
        return HRESULT_FROM_WIN32(GetLastError());
    // It starts suspended, so it can't start anything of its own before it's in the job. The low priority keeps flight smooth.
    if (!CreateProcessW(NULL, command, NULL, NULL, FALSE, CREATE_NO_WINDOW | CREATE_SUSPENDED | BELOW_NORMAL_PRIORITY_CLASS,
                        NULL, folder, &startup, &started)) return HRESULT_FROM_WIN32(GetLastError());
    *child = started.hProcess;
    HRESULT hr = AssignProcessToJobObject(*group, *child) && ResumeThread(started.hThread) != (DWORD)-1 ? S_OK : HRESULT_FROM_WIN32(GetLastError());
    if (FAILED(hr)) TerminateProcess(*child, 1);
    CloseHandle(started.hThread);
    return hr;
}

/** `folder` is the one Heliograph.exe is in. */
HRESULT refine_start(const Shot *shot, const wchar_t *folder) {
    const View *v = &shot->view;
    wchar_t command[2048], program[MAX_PATH];
    refine_stop();
    DWORD length = GetModuleFileNameW(NULL, program, ARRAYSIZE(program));
    if (!length || length == ARRAYSIZE(program)) return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
    if (_snwprintf_s(refined, ARRAYSIZE(refined), _TRUNCATE, L"%ls\\target\\refined-%lu.bin", folder, GetCurrentProcessId()) < 0 ||
        _snwprintf_s(command, ARRAYSIZE(command), _TRUNCATE,
            L"\"%ls\" --refine \"%ls\" \"%ls\" %.9g %.9g %.9g %.9g %.9g %.9g %.9g %.9g %.9g",
            program, refined, world_path(shot->version), v->x, v->y, v->z, v->focal,
            v->right_x, v->right_y, v->forward_x, v->forward_y, v->forward_z) < 0) {
        *refined = 0;
        return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
    }
    HRESULT hr = worker_start(&job, &process, command, folder);
    if (FAILED(hr)) refine_stop();
    return hr;
}

HRESULT refine_poll(wchar_t path[MAX_PATH]) {
    if (process) {
        DWORD code;
        if (WaitForSingleObject(process, 0) == WAIT_TIMEOUT) return S_FALSE;
        // The file only has this name once it's complete.
        outcome = GetExitCodeProcess(process, &code) && !code && GetFileAttributesW(refined) != INVALID_FILE_ATTRIBUTES ? S_OK : E_FAIL;
        CloseHandle(process);
        process = NULL;
    }
    if (outcome == S_OK) wcscpy_s(path, MAX_PATH, refined);
    return outcome;
}

/** NULL once refine_poll has said how it went, so a wait on it can't return at once forever. */
HANDLE refine_handle(void) {
    return process;
}

/** Ends the work if there is any, and deletes what it made. */
void refine_stop(void) {
    if (job) {
        TerminateJobObject(job, 1);
        CloseHandle(job);
        job = NULL;
    }
    if (process) {
        WaitForSingleObject(process, 2000);
        CloseHandle(process);
        process = NULL;
    }
    if (*refined) {
        wchar_t draft[MAX_PATH + 4];
        swprintf_s(draft, ARRAYSIZE(draft), L"%ls.tmp", refined);
        DeleteFileW(draft);
        DeleteFileW(refined);
        *refined = 0;
    }
    outcome = E_UNEXPECTED;
}
