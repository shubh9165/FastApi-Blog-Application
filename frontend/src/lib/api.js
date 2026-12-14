const API = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
export const token = () => localStorage.getItem('blog_token');
export const saveToken = value => localStorage.setItem('blog_token', value);
export const clearToken = () => localStorage.removeItem('blog_token');
export async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (token()) headers.set('Authorization', `Bearer ${token()}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API}${path}`, { ...options, headers });
  if (response.status === 401) { clearToken(); }
  if (!response.ok) {
    let data = {}; try { data = await response.json(); } catch {}
    const detail = data.detail;
    throw new Error(Array.isArray(detail) ? detail.map(x => x.msg).join(', ') : (detail || `Request failed (${response.status})`));
  }
  if (response.status === 204) return null;
  return response.json();
}
export const imageUrl = path => path?.startsWith('http') ? path : `${API}${path || '/static/profile_pics/default.jpg'}`;
export const dateLabel = value => new Date(value).toLocaleDateString(undefined, { month: 'long', day: '2-digit', year: 'numeric' });
