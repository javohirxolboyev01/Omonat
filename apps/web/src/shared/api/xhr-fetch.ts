/** An upload still running after this long is given up (generous: mobile uplinks can be slow). */
const UPLOAD_TIMEOUT_MS = 120_000;

/**
 * fetch() for multipart uploads, sent with XMLHttpRequest instead. In the iOS Telegram WebView,
 * fetch() with a FormData body stalls after a few KB and the request ends as "Load failed" (seen in
 * the edge logs: 1–17 KB received, then the client closes), while XHR uploads reliably. The file
 * parts are read into memory first so WebKit does not stream them from the picker's temporary file.
 */
export async function xhrFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const body = init.body instanceof FormData ? await inMemoryForm(init.body) : init.body;
  return new Promise<Response>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(init.method ?? 'GET', url);
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    new Headers(init.headers).forEach((value, key) => xhr.setRequestHeader(key, value));
    xhr.onload = () => {
      const headers = new Headers();
      for (const line of xhr.getAllResponseHeaders().trim().split(/[\r\n]+/)) {
        const i = line.indexOf(':');
        if (i > 0) headers.append(line.slice(0, i).trim(), line.slice(i + 1).trim());
      }
      // Response forbids a body on 204.
      resolve(new Response(xhr.status === 204 ? null : xhr.responseText, { status: xhr.status, headers }));
    };
    xhr.onerror = () => reject(new TypeError('Network request failed'));
    xhr.ontimeout = () => reject(new TypeError('Network request timed out'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
    init.signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(body as XMLHttpRequestBodyInit | null | undefined);
  });
}

async function inMemoryForm(form: FormData): Promise<FormData> {
  const copy = new FormData();
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') copy.append(key, value);
    else copy.append(key, new Blob([await readBytes(value)], { type: value.type }), value.name);
  }
  return copy;
}

/** FileReader rather than Blob.arrayBuffer(): the latter is missing on older iOS WebViews. */
export function readBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsArrayBuffer(blob);
  });
}

/** Uploads go through XHR; every other request uses the normal fetch. */
export const apiFetch: typeof fetch = (input, init) =>
  init?.body instanceof FormData && typeof XMLHttpRequest !== 'undefined'
    ? xhrFetch(String(input), init)
    : fetch(input, init);
