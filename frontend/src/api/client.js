const TOKEN_KEY = 'benchrig_token';

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    /* ignore storage errors */
  }
}

export class ApiError extends Error {
  constructor(message, { status = 0, data = null, isNetworkError = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.isNetworkError = isNetworkError;
  }
}

function extractMessage(data, fallback) {
  if (!data) return fallback;
  if (Array.isArray(data.message)) return data.message.join(', ');
  if (typeof data.message === 'string' && data.message.trim()) return data.message;
  if (typeof data.error === 'string' && data.error.trim()) return data.error;
  return fallback;
}

export async function request(path, options = {}) {
  const url = `${BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const token = getToken();

  const headers = {
    ...(options.body !== undefined && !(options.body instanceof FormData)
      ? { 'Content-Type': 'application/json' }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const fetchOpts = {
    method: options.method || 'GET',
    headers,
    signal: options.signal,
  };

  if (options.body !== undefined) {
    fetchOpts.body =
      options.body instanceof FormData || typeof options.body === 'string'
        ? options.body
        : JSON.stringify(options.body);
  }

  let response;
  try {
    response = await fetch(url, fetchOpts);
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Unable to reach the BenchRig API server.', {
      status: 0,
      isNetworkError: true,
    });
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (response.status !== 204) {
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {
        data = null;
      }
    } else {
      const text = await response.text().catch(() => '');
      data = text ? { message: text } : null;
    }
  }

  if (!response.ok) {
    if (response.status === 401) {
      setToken(null);
      if (unauthorizedHandler) unauthorizedHandler();
      throw new ApiError(extractMessage(data, 'Authentication required. Please sign in again.'), {
        status: 401,
        data,
      });
    }
    if (response.status === 403) {
      throw new ApiError(extractMessage(data, 'You do not have permission to perform this action.'), {
        status: 403,
        data,
      });
    }
    if (response.status === 400) {
      throw new ApiError(extractMessage(data, 'Invalid request data.'), {
        status: 400,
        data,
      });
    }
    throw new ApiError(extractMessage(data, `Request failed with status ${response.status}`), {
      status: response.status,
      data,
    });
  }

  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  delete: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
};

export default api;
