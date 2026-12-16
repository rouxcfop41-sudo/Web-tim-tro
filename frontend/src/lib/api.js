export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    try {
      let visitorId = localStorage.getItem('roomFinderVisitorId');
      if (!visitorId) {
        visitorId = typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem('roomFinderVisitorId', visitorId);
      }
      headers.set('X-Visitor-Id', visitorId);
    } catch { /* private browsing may disable local storage */ }
  }
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${API_URL}${path}`, { ...options, headers });
}

export function assetUrl(path) {
  if (!path || /^https?:\/\//i.test(path)) return path || '';
  return `${API_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function responseError(response, fallback = 'Đã xảy ra lỗi.') {
  try {
    const data = await response.json();
    return data.error || data.message || fallback;
  } catch {
    return fallback;
  }
}
