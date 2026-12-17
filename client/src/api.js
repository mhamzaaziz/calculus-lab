export async function api(path, { body, ...options } = {}) {
  const response = await fetch((import.meta.env.VITE_API_BASE || '') + '/api' + path, {
    ...options,
    credentials: 'include',
    method: options.method || (body ? 'POST' : 'GET'),
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).catch((error) => {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not connect. Check your connection and try again.');
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    let fallback = 'The API returned an unexpected response. Reload the page and try again.';
    if (response.status === 504) {
      fallback = 'The solver timed out. Try a simpler expression or try again shortly.';
    } else if (import.meta.env.DEV && !result) {
      fallback =
        'Cannot reach the API. Run npm start in the project root and open http://localhost:8080/ or check API_PROXY for a native server.';
    } else if (response.status >= 500) {
      fallback = 'Calculus Lab could not process the request. Please retry in a moment.';
    }
    throw Object.assign(new Error(result?.error || fallback), {
      status: response.status,
    });
  }
  return result;
}
