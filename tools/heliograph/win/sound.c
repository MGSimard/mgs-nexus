#include "native.h"
#include <mmreg.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <math.h>
#include <process.h>
#include <stdlib.h>

// Blood makes the sounds on one thread, this file plays them on another and the panel starts them from a third. Everything
// they share is behind `lock`.
enum { RATE = 48000, FADE = RATE / 200, CLIP_MAX = 64, CHANNELS = 3 };

typedef struct {
    char title[48], group[24];
    bool repeats;
    float *data;            // clean left, clean right and 1993 for every frame. NULL until it's made
    UINT frames;
} Clip;
typedef struct { const Clip *clip; UINT at; float gain; } Voice;

static SRWLOCK lock = SRWLOCK_INIT;
static CONDITION_VARIABLE work = CONDITION_VARIABLE_INIT, start = CONDITION_VARIABLE_INIT;
static Clip clips[CLIP_MAX];
static UINT total;
static Voice voice, leaving;    // the sound that plays and the one it took over from, which fades out
static int wanted = -1;         // the sound to play as soon as it's made
static bool every, closing, loop;
static float age, old;          // how much of 1993 is heard, and how much of it should be
static HRESULT failure;
static HANDLE speaker;

static const GUID list_class = {0xbcde0395, 0xe52f, 0x467c, {0x8e, 0x3d, 0xc4, 0x57, 0x92, 0x91, 0x69, 0x2e}};
static const GUID list_id = {0xa95664d2, 0x9614, 0x4f35, {0xa7, 0x46, 0xde, 0x8d, 0xb6, 0x36, 0x17, 0xe6}};
static const GUID client_id = {0x1cb9ad4c, 0xdbfa, 0x4c32, {0xb1, 0x78, 0xc2, 0xf5, 0x68, 0xa7, 0x03, 0xb2}};
static const GUID writer_id = {0xf294acfc, 0x3146, 0x4483, {0xa7, 0xbf, 0xad, 0xdc, 0xa7, 0xc2, 0x60, 0xe2}};

// ---------- playing ----------
static float toward(float from, float to) {
    return from < to ? fminf(to, from + 1.0f / FADE) : fmaxf(to, from - 1.0f / FADE);
}

static void add_frame(Voice *v, float to, float out[2]) {
    if (!v->clip) return;
    const float *s = &v->clip->data[v->at * CHANNELS];
    v->gain = toward(v->gain, to);
    for (int i = 0; i < 2; ++i) out[i] += v->gain * (s[i] + (s[2] - s[i]) * age);
    if (++v->at == v->clip->frames) {
        v->at = 0;
        if (!loop && !v->clip->repeats) v->clip = NULL;
    }
    if (v->gain <= 0) v->clip = NULL;
}

/** Returns false when there was nothing to hear. */
static bool mix(float *out, UINT frames) {
    AcquireSRWLockExclusive(&lock);
    bool heard = voice.clip || leaving.clip;
    for (UINT i = 0; i < frames; ++i, out += 2) {
        out[0] = out[1] = 0;
        age = toward(age, old);
        add_frame(&voice, 1, out);
        add_frame(&leaving, 0, out);
    }
    ReleaseSRWLockExclusive(&lock);
    return heard;
}

/** Plays through the speakers Windows uses now, until it has been quiet for a while. */
static HRESULT stream(HANDLE room_made) {
    WAVEFORMATEX format = {
        .wFormatTag = WAVE_FORMAT_IEEE_FLOAT, .nChannels = 2, .nSamplesPerSec = RATE, .nAvgBytesPerSec = RATE * 8,
        .nBlockAlign = 8, .wBitsPerSample = 32
    };
    IMMDeviceEnumerator *list = NULL;
    IMMDevice *device = NULL;
    IAudioClient *client = NULL;
    IAudioRenderClient *writer = NULL;
    UINT size = 0, quiet = 0;
    bool going = false;
    HRESULT hr = CoCreateInstance(&list_class, NULL, CLSCTX_ALL, &list_id, (void **)&list);
    if (SUCCEEDED(hr)) hr = IMMDeviceEnumerator_GetDefaultAudioEndpoint(list, eRender, eConsole, &device);
    if (SUCCEEDED(hr)) hr = IMMDevice_Activate(device, &client_id, CLSCTX_ALL, NULL, (void **)&client);
    if (SUCCEEDED(hr)) hr = IAudioClient_Initialize(client, AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_EVENTCALLBACK |
        AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, 300000, 0, &format, NULL);
    if (SUCCEEDED(hr)) hr = IAudioClient_SetEventHandle(client, room_made);
    if (SUCCEEDED(hr)) hr = IAudioClient_GetBufferSize(client, &size);
    if (SUCCEEDED(hr)) hr = IAudioClient_GetService(client, &writer_id, (void **)&writer);
    while (SUCCEEDED(hr) && !closing && quiet < 10 * RATE) {
        UINT filled = 0;
        BYTE *out;
        hr = IAudioClient_GetCurrentPadding(client, &filled);
        if (SUCCEEDED(hr) && filled < size) hr = IAudioRenderClient_GetBuffer(writer, size - filled, &out);
        if (FAILED(hr)) break;
        if (filled < size) {
            quiet = mix((float *)out, size - filled) ? 0 : quiet + size - filled;
            hr = IAudioRenderClient_ReleaseBuffer(writer, size - filled, 0);
        }
        if (!going && SUCCEEDED(hr)) hr = IAudioClient_Start(client);
        going = true;
        // A driver that stopped answering counts as unplugged, so the sound moves to whatever Windows uses next.
        if (SUCCEEDED(hr) && WaitForSingleObject(room_made, 2000) != WAIT_OBJECT_0) hr = AUDCLNT_E_DEVICE_INVALIDATED;
    }
    if (going) IAudioClient_Stop(client);
    if (writer) IAudioRenderClient_Release(writer);
    if (client) IAudioClient_Release(client);
    if (device) IMMDevice_Release(device);
    if (list) IMMDeviceEnumerator_Release(list);
    return hr;
}

static unsigned __stdcall speak(void *unused) {
    (void)unused;
    HANDLE room_made = CreateEventW(NULL, FALSE, FALSE, NULL);
    CoInitializeEx(NULL, COINIT_MULTITHREADED);
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL);
    AcquireSRWLockExclusive(&lock);
    while (!closing) {
        if (!voice.clip) {
            SleepConditionVariableSRW(&start, &lock, INFINITE, 0);
            continue;
        }
        ReleaseSRWLockExclusive(&lock);
        HRESULT hr = room_made ? stream(room_made) : E_OUTOFMEMORY;
        AcquireSRWLockExclusive(&lock);
        if (SUCCEEDED(hr) || hr == AUDCLNT_E_DEVICE_INVALIDATED) continue;
        failure = hr;
        voice = leaving = (Voice){0};
    }
    ReleaseSRWLockExclusive(&lock);
    CoUninitialize();
    if (room_made) CloseHandle(room_made);
    return 0;
}

/** Call it with the lock. */
static void begin(const Clip *clip) {
    if (voice.clip) leaving = voice;
    voice = (Voice){.clip = clip};
    wanted = -1;
    if (!clip) return;
    if (!speaker) speaker = (HANDLE)_beginthreadex(NULL, 0, speak, NULL, 0, NULL);
    if (!speaker) {
        failure = E_OUTOFMEMORY;
        voice = (Voice){0};
    }
    WakeConditionVariable(&start);
}

// ---------- what the panel calls ----------
UINT sound_count(void) {
    return total;
}

Sound sound_at(UINT index) {
    const Clip *clip = &clips[index];
    AcquireSRWLockShared(&lock);
    Sound out = {
        .title = clip->title, .group = clip->group, .seconds = (float)clip->frames / RATE, .wanted = wanted == (int)index,
        .playing = voice.clip == clip, .place = voice.clip == clip ? (float)voice.at / clip->frames : 0
    };
    ReleaseSRWLockShared(&lock);
    return out;
}

SoundState sound_state(void) {
    AcquireSRWLockShared(&lock);
    SoundState out = {.playing = voice.clip || wanted >= 0, .failure = failure};
    for (UINT i = 0; every && i < total; ++i) out.making |= !clips[i].data;
    ReleaseSRWLockShared(&lock);
    return out;
}

void sound_prepare(void) {
    AcquireSRWLockExclusive(&lock);
    every = true;
    ReleaseSRWLockExclusive(&lock);
    WakeConditionVariable(&work);
}

void sound_play(UINT index) {
    AcquireSRWLockExclusive(&lock);
    failure = S_OK;
    if (clips[index].data) begin(&clips[index]);
    else wanted = (int)index;
    ReleaseSRWLockExclusive(&lock);
    WakeConditionVariable(&work);
}

void sound_stop(void) {
    AcquireSRWLockExclusive(&lock);
    begin(NULL);
    ReleaseSRWLockExclusive(&lock);
}

void sound_set(bool aged, bool again) {
    AcquireSRWLockExclusive(&lock);
    old = aged;
    loop = again;
    ReleaseSRWLockExclusive(&lock);
}

// ---------- what Blood calls ----------
static void name(char *out, size_t room, const uint8_t *text, size_t length) {
    length = min(length, room - 1);
    memcpy(out, text, length);
    out[length] = 0;
}

void hg_sound_add(const uint8_t *title, size_t title_length, const uint8_t *group, size_t group_length, uint32_t repeats) {
    if (total == CLIP_MAX) return;
    Clip *clip = &clips[total++];
    name(clip->title, sizeof(clip->title), title, title_length);
    name(clip->group, sizeof(clip->group), group, group_length);
    clip->repeats = repeats;
}

int32_t hg_sound_next(void) {
    int next = -1;
    AcquireSRWLockExclusive(&lock);
    while (!closing) {
        // The one that was clicked goes before the rest.
        if (wanted >= 0) next = wanted;
        for (UINT i = 0; next < 0 && every && i < total; ++i) if (!clips[i].data) next = (int)i;
        if (next >= 0) break;
        SleepConditionVariableSRW(&work, &lock, INFINITE, 0);
    }
    if (closing) next = -1;
    ReleaseSRWLockExclusive(&lock);
    return next;
}

void hg_sound_ready(uint32_t index, const float *samples, size_t count) {
    float *data = malloc(count * sizeof(*data));
    if (data) memcpy(data, samples, count * sizeof(*data));
    AcquireSRWLockExclusive(&lock);
    if (data) {
        clips[index].data = data;
        clips[index].frames = (UINT)(count / CHANNELS);
        if (wanted == (int)index) begin(&clips[index]);
    } else {
        failure = E_OUTOFMEMORY;
        every = false;
        wanted = -1;
    }
    ReleaseSRWLockExclusive(&lock);
}

void hg_sound_stop(void) {
    AcquireSRWLockExclusive(&lock);
    closing = true;
    ReleaseSRWLockExclusive(&lock);
    WakeAllConditionVariable(&work);
    WakeAllConditionVariable(&start);
    if (!speaker) return;
    WaitForSingleObject(speaker, INFINITE);
    CloseHandle(speaker);
}
