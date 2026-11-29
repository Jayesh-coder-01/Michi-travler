const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export async function apiFetch(path, options = {}) {
  const { body, headers = {}, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const res = await fetch(apiUrl(path), {
    credentials: 'include',
    ...rest,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body:
      body === undefined || isFormData || typeof body === 'string'
        ? body
        : JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export async function uploadImage(file) {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch('/api/uploads', {
    method: 'POST',
    body: formData,
  });
}

export async function uploadImagesBatch(fileList) {
  const formData = new FormData();
  for (const file of Array.from(fileList)) {
    formData.append('files', file);
  }
  return apiFetch('/api/uploads/batch', {
    method: 'POST',
    body: formData,
  });
}
