export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' }
  };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new ApiError('No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.', 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) throw new ApiError('El servidor devolvió una respuesta inesperada.', res.status);
  }

  if (!res.ok) {
    throw new ApiError(data?.error || 'Ocurrió un error. Inténtalo de nuevo.', res.status, data);
  }
  return data;
}

export const apiGet = (path) => api(path);
export const apiPost = (path, body) => api(path, { method: 'POST', body });
export const apiPatch = (path, body) => api(path, { method: 'PATCH', body });
export const apiDelete = (path) => api(path, { method: 'DELETE' });
