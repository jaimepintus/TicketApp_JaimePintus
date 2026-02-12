const apiBase = '';

function getToken() {
  return sessionStorage.getItem('access_token');
}

function setToken(token) {
  if (token) {
    sessionStorage.setItem('access_token', token);
  }
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${apiBase}${path}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (response.status === 401 && path !== '/api/auth/refresh') {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return request(path, options);
    }
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || 'Request failed');
  }

  return payload;
}

async function refreshAccessToken() {
  try {
    const data = await request('/api/auth/refresh', { method: 'POST', headers: {} });
    setToken(data.accessToken);
    return true;
  } catch {
    sessionStorage.removeItem('access_token');
    return false;
  }
}

function safeText(element, value) {
  element.textContent = value ?? '';
}

function requireAuth() {
  if (!getToken()) {
    window.location.href = '/login.html';
  }
}

window.TicketApp = { request, setToken, getToken, safeText, requireAuth };
