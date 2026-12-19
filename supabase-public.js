export const SUPABASE_URL = 'https://tulspmhqitxaabtpifpx.supabase.co';
// Use the active legacy anon JWT in the standard PostgREST headers for broad gateway compatibility.
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR1bHNwbWhxaXR4YWFidHBpZnB4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MDY3NDYsImV4cCI6MjExMjQ4Mjc0Nn0.dE1uQ5H8HQAUaweCjML2W2Yy9qqt_bPhpThXGcXE2aU';
export const DEFAULT_REQUEST_TIMEOUT_MS = 15000;

export function createNetworkError(message, kind = 'network', status = 0) {
  const err = new Error(message);
  err.kind = kind;
  if (status) err.status = status;
  return err;
}

export function fetchWithTimeout(input, init = {}, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.reject(createNetworkError('لا يوجد اتصال بالإنترنت حالياً.', 'offline'));
  }

  const controller = new AbortController();
  const externalSignal = init && init.signal;
  let didTimeout = false;
  let onExternalAbort = null;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      onExternalAbort = () => controller.abort();
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  const nextInit = { ...init, signal: controller.signal };

  return fetch(input, nextInit)
    .catch((err) => {
      if (didTimeout) {
        throw createNetworkError('انتهت مهلة الاتصال بخادم البيانات.', 'timeout');
      }
      if (err && err.name === 'AbortError') {
        throw createNetworkError('تم إلغاء الطلب قبل اكتماله.', 'abort');
      }
      throw createNetworkError('تعذر الاتصال بخادم البيانات. تحقق من الشبكة.', 'network');
    })
    .finally(() => {
      clearTimeout(timer);
      if (externalSignal && onExternalAbort) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    });
}

function buildRestUrl(pathAndQuery) {
  const cleanPath = String(pathAndQuery || '').replace(/^\\/+/, '');
  return `${SUPABASE_URL}/rest/v1/${cleanPath}`;
}

async function runSinglePublicGet(url, timeoutMs, signal) {
  const res = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      },
      signal
    },
    timeoutMs
  );

  if (!res.ok) {
    let serverMsg = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody && (errBody.message || errBody.error)) {
        serverMsg = errBody.message || errBody.error;
      }
    } catch {
      // ignore non-JSON body
    }
    throw createNetworkError(serverMsg, res.status >= 500 ? 'server' : 'http', res.status);
  }

  return res.json();
}

export async function fetchPublicRest(
  pathAndQuery,
  { timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal, retries = 1 } = {}
) {
  const url = buildRestUrl(pathAndQuery);
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await runSinglePublicGet(url, timeoutMs, signal);
    } catch (err) {
      lastError = err;
      const isRetryable =
        err &&
        (err.kind === 'timeout' || err.kind === 'network' || err.kind === 'server') &&
        !(signal && signal.aborted) &&
        !(typeof navigator !== 'undefined' && navigator.onLine === false);

      if (!isRetryable || attempt >= retries) {
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, 350));
    }
  }

  throw lastError;
}
