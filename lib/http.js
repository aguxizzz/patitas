// Small helpers shared by the api/ handlers: JSON responses and reading a JSON body safely.

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export function error(message, status = 400) {
  return json({ error: message }, status);
}

/**
 * Parses a JSON body, or returns null. Mutating endpoints only accept JSON: a form on another
 * site can't send that content type without the browser asking first (CORS preflight), which
 * together with the SameSite cookie keeps other sites from acting as a logged-in owner.
 */
export async function readJson(request) {
  if (!request.headers.get('content-type')?.includes('application/json')) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}
