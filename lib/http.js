// utilidades compartidas por api/ para enviar respuestas y leer json, el formato de datos que usa el panel.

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
 * lee el cuerpo de una solicitud como json y devuelve null si el tipo o el contenido son inválidos.
 * exigir application/json para los cambios ayuda a impedir envíos desde formularios de otros sitios.
 */
export async function readJson(request) {
  if (!request.headers.get('content-type')?.includes('application/json')) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}
