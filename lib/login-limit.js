// limita los intentos de ingreso por dirección ip.
// se guardan en login_attempts para que todas las instancias del servidor consulten el mismo contador.

import { sql } from './db.js';

// intentos permitidos en cada ventana de 15 minutos.
export const MAX_ATTEMPTS = 5;
const WINDOW_SECONDS = 15 * 60;

/**
 * usa la dirección que cloudflare indica en cf-connecting-ip.
 * en la copia local se usa «local» cuando ese dato falta.
 */
export function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || 'local';
}

/**
 * devuelve los minutos de espera, o 0 si los intentos de la ventana aún caben en allowed.
 * el bloqueo termina cuando el intento que excede ese límite queda fuera de la ventana.
 */
export async function minutesLocked(ip, allowed = MAX_ATTEMPTS - 1) {
  // unixepoch() convierte la fecha de la base a segundos para calcular el tiempo que queda.
  const [row] = await sql`
    select unixepoch(created_at) as at
    from login_attempts
    where ip = ${ip} and created_at > datetime('now', ${`-${WINDOW_SECONDS} seconds`})
    order by created_at desc, id desc
    limit 1 offset ${allowed}
  `;
  if (!row) return 0;
  const secondsLeft = row.at + WINDOW_SECONDS - Date.now() / 1000;
  return Math.max(1, Math.ceil(secondsLeft / 60));
}

/** registra un intento antes de comprobar la contraseña. */
export async function recordAttempt(ip) {
  await sql`insert into login_attempts (ip) values (${ip})`;
  // cada nuevo intento limpia los registros de más de un día.
  await sql`delete from login_attempts where created_at < datetime('now', '-1 day')`;
}

/** un inicio de sesión correcto borra los intentos de esa dirección. */
export async function clearAttempts(ip) {
  await sql`delete from login_attempts where ip = ${ip}`;
}
