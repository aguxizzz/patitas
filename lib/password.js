// transforma las contraseñas en huellas con scrypt y verifica si coinciden al iniciar sesión.
// el servidor y scripts/create-user.js comparten estas funciones.

import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// scrypt usa trabajo de cálculo para encarecer las pruebas de contraseñas.
// el costo actual se eligió para ajustarse al tiempo de cálculo del worker.
const COST = 2 ** 12;

/** devuelve scrypt:N:salt:hash. el costo N guardado permite seguir verificando claves si cambia el costo de las nuevas. */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64, { N: COST });
  return `scrypt:${COST}:${salt.toString('hex')}:${hash.toString('hex')}`;
}

/** compara con la huella guardada y reconoce el formato anterior salt:hash, que usaba un costo de 2^14. */
export async function checkPassword(password, stored) {
  const parts = stored.split(':');
  const [cost, saltHex, hashHex] = parts.length === 4 ? [Number(parts[1]), parts[2], parts[3]] : [2 ** 14, ...parts];
  const hash = await scryptAsync(password, Buffer.from(saltHex, 'hex'), 64, { N: cost });
  // la comparación tarda lo mismo aunque coincidan más o menos partes de la huella.
  return timingSafeEqual(hash, Buffer.from(hashHex, 'hex'));
}
