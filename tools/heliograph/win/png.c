#include "native.h"
#include <objbase.h>
#include <wincodec.h>
#include <stdio.h>
#include <stdlib.h>

static HRESULT write_new_file(const wchar_t *path, IStream *stream) {
    STATSTG stat;
    HRESULT hr = IStream_Stat(stream, &stat, STATFLAG_NONAME);
    if (FAILED(hr)) return hr;
    if (stat.cbSize.HighPart) return HRESULT_FROM_WIN32(ERROR_FILE_TOO_LARGE);

    HGLOBAL storage;
    hr = GetHGlobalFromStream(stream, &storage);
    if (FAILED(hr)) return hr;
    void *bytes = GlobalLock(storage);
    if (!bytes) return HRESULT_FROM_WIN32(GetLastError());
    size_t capacity = wcslen(path) + 48;
    wchar_t *draft = malloc(capacity * sizeof(*draft));
    if (!draft) {
        GlobalUnlock(storage);
        return E_OUTOFMEMORY;
    }
    swprintf_s(draft, capacity, L"%ls.%lu-%llu.tmp", path, GetCurrentProcessId(), GetTickCount64());
    HANDLE file = CreateFileW(draft, GENERIC_WRITE, 0, NULL, CREATE_NEW, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file == INVALID_HANDLE_VALUE) {
        hr = HRESULT_FROM_WIN32(GetLastError());
    } else {
        DWORD written;
        if (!WriteFile(file, bytes, stat.cbSize.LowPart, &written, NULL)) hr = HRESULT_FROM_WIN32(GetLastError());
        else if (written != stat.cbSize.LowPart) hr = HRESULT_FROM_WIN32(ERROR_WRITE_FAULT);
        if (!CloseHandle(file) && SUCCEEDED(hr)) hr = HRESULT_FROM_WIN32(GetLastError());
        // A short write must never reserve the requested name or replace an earlier render.
        if (SUCCEEDED(hr) && !MoveFileW(draft, path)) hr = HRESULT_FROM_WIN32(GetLastError());
        if (FAILED(hr)) DeleteFileW(draft);
    }
    free(draft);
    GlobalUnlock(storage);
    return hr;
}

HRESULT save_png(const wchar_t *path, UINT width, UINT height, UINT pitch, BYTE *pixels) {
    HRESULT init = CoInitializeEx(NULL, COINIT_MULTITHREADED);
    if (FAILED(init) && init != RPC_E_CHANGED_MODE) return init;

    IWICImagingFactory *factory = NULL;
    IWICBitmapEncoder *encoder = NULL;
    IWICBitmapFrameEncode *frame = NULL;
    IStream *stream = NULL;
    WICPixelFormatGUID format = GUID_WICPixelFormat32bppBGRA;
    HRESULT hr = CoCreateInstance(&CLSID_WICImagingFactory, NULL, CLSCTX_INPROC_SERVER,
                                   &IID_IWICImagingFactory, (void **)&factory);
    if (SUCCEEDED(hr)) hr = IWICImagingFactory_CreateEncoder(factory, &GUID_ContainerFormatPng, NULL, &encoder);
    if (SUCCEEDED(hr)) hr = CreateStreamOnHGlobal(NULL, TRUE, &stream);
    if (SUCCEEDED(hr)) hr = IWICBitmapEncoder_Initialize(encoder, stream, WICBitmapEncoderNoCache);
    if (SUCCEEDED(hr)) hr = IWICBitmapEncoder_CreateNewFrame(encoder, &frame, NULL);
    if (SUCCEEDED(hr)) hr = IWICBitmapFrameEncode_Initialize(frame, NULL);
    if (SUCCEEDED(hr)) hr = IWICBitmapFrameEncode_SetSize(frame, width, height);
    if (SUCCEEDED(hr)) hr = IWICBitmapFrameEncode_SetPixelFormat(frame, &format);
    if (SUCCEEDED(hr) && !IsEqualGUID(&format, &GUID_WICPixelFormat32bppBGRA)) hr = WINCODEC_ERR_UNSUPPORTEDPIXELFORMAT;
    if (SUCCEEDED(hr)) hr = IWICBitmapFrameEncode_WritePixels(frame, height, pitch, pitch * height, pixels);
    if (SUCCEEDED(hr)) hr = IWICBitmapFrameEncode_Commit(frame);
    if (SUCCEEDED(hr)) hr = IWICBitmapEncoder_Commit(encoder);
    if (SUCCEEDED(hr)) hr = write_new_file(path, stream);

    if (frame) IWICBitmapFrameEncode_Release(frame);
    if (encoder) IWICBitmapEncoder_Release(encoder);
    if (stream) IStream_Release(stream);
    if (factory) IWICImagingFactory_Release(factory);
    if (SUCCEEDED(init)) CoUninitialize();
    return hr;
}
