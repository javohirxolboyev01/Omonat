import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from './xhr-fetch';

class FakeXhr {
  static last: FakeXhr;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: unknown;
  status = 201;
  responseText = '{"data":{"id":"m1"}}';
  timeout = 0;
  onload?: () => void;
  onerror?: () => void;
  ontimeout?: () => void;
  onabort?: () => void;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  getAllResponseHeaders() {
    return 'content-type: application/json\r\nx-request-id: abc\r\n';
  }
  send(body: unknown) {
    this.body = body;
    queueMicrotask(() => this.onload?.());
  }
  abort() {
    this.onabort?.();
  }
}

afterEach(() => vi.unstubAllGlobals());

describe('apiFetch', () => {
  it('sends FormData through XHR with the file read into memory', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const form = new FormData();
    form.append('file', new File([new Uint8Array([0xff, 0xd8, 0xff])], 'p.jpg', { type: 'image/jpeg' }), 'p.jpg');
    const res = await apiFetch('/api/v1/media/upload', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: form });

    expect(FakeXhr.last.method).toBe('POST');
    expect(FakeXhr.last.headers.authorization ?? FakeXhr.last.headers.Authorization).toBe('Bearer t');
    const sent = (FakeXhr.last.body as FormData).get('file') as File;
    expect(sent.name).toBe('p.jpg');
    expect(sent.size).toBe(3);
    expect(res.status).toBe(201);
    expect(res.headers.get('x-request-id')).toBe('abc');
    expect(await res.json()).toEqual({ data: { id: 'm1' } });
  });

  it('reports a network failure as a TypeError (mapped to NETWORK_ERROR by the client)', async () => {
    class Failing extends FakeXhr {
      override send() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('XMLHttpRequest', Failing);
    await expect(apiFetch('/u', { method: 'POST', body: new FormData() })).rejects.toBeInstanceOf(TypeError);
  });

  it('leaves JSON requests on fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch('/x', { method: 'POST', body: '{}' });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
