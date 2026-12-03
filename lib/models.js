// revisa y organiza los datos de animales, ventas y ajustes antes de guardarlos.
// también calcula edades y convierte números de teléfono al formato que usa wa.me.

const SPECIES = ['perro', 'gato'];
const SEXES = ['hembra', 'macho', 'varios'];
const STATUSES = ['disponible', 'adoptado'];

/** quita espacios de los extremos y limita el largo. si el valor no es texto, devuelve ''. */
function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** acepta rutas de fotos del proyecto con los formatos que sirve lib/storage.js. */
function photoUrl(value) {
  const url = text(value, 500);
  if (!url) return '';
  // limita la ruta a los caracteres y niveles de carpeta usados por las fotos.
  return /^\/fotos\/[\w-]+(\/[\w-]+)?\.(webp|jpg)$/.test(url) ? url : null;
}

/** devuelve la fecha de hoy en argentina en formato YYYY-MM-DD. */
export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
}

/** convierte la edad aproximada ingresada en una fecha de nacimiento. */
function bornOn(amount, unit) {
  const [y, m, d] = today().split('-').map(Number);
  const months = unit === 'años' ? amount * 12 : amount;
  // Date.UTC ajusta el año si la resta de meses cruza enero.
  const date = new Date(Date.UTC(y, m - 1 - months, d));
  return date.toISOString().slice(0, 10);
}

/** calcula los meses completos desde el nacimiento hasta hoy. */
export function ageInMonths(born) {
  const [by, bm, bd] = born.split('-').map(Number);
  const [ty, tm, td] = today().split('-').map(Number);
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months--;
  return Math.max(0, months);
}

/** antes del primer año muestra meses. el mínimo que muestra la tarjeta es «1 mes». */
export function ageLabel(born) {
  const months = ageInMonths(born);
  if (months < 12) return months <= 1 ? '1 mes' : `${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? '1 año' : `${years} años`;
}

/** calcula el valor redondeado para el filtro. el mínimo es 1, también para cachorros. */
export function ageYears(born) {
  return Math.max(1, Math.round(ageInMonths(born) / 12));
}

/** revisa una ficha de animal. devuelve { data } para guardar o { error } para mostrar en el panel. */
export function validateAnimal(body) {
  if (!body || typeof body !== 'object') return { error: 'Datos inválidos' };

  const name = text(body.name, 60);
  if (!name) return { error: 'Falta el nombre' };
  if (!SPECIES.includes(body.species)) return { error: 'Elegí si es perro o gato' };
  if (!SEXES.includes(body.sex)) return { error: 'Elegí hembra, macho o varios' };

  // keep_age conserva la fecha original al editar otros campos. volver a calcularla desde la edad redondeada la movería.
  let born = null;
  if (!body.keep_age) {
    const amount = Number(body.age_amount);
    if (!Number.isInteger(amount) || amount < 0 || amount > 30) return { error: 'La edad tiene que ser un número entre 0 y 30' };
    if (!['meses', 'años'].includes(body.age_unit)) return { error: 'Elegí meses o años' };
    born = bornOn(amount, body.age_unit);
  }

  const status = STATUSES.includes(body.status) ? body.status : 'disponible';
  const photo = photoUrl(body.photo_url);
  if (photo === null) return { error: 'La foto no es válida, vuelve a subirla' };

  return {
    data: {
      name,
      species: body.species,
      sex: body.sex,
      breed: text(body.breed, 60),
      // null indica que api/animals.js debe conservar la fecha en una edición.
      born_on: born,
      trait: text(body.trait, 40),
      description: text(body.description, 400),
      photo_url: photo,
      // si falta la descripción de la foto, se usa el nombre como texto alternativo.
      photo_alt: text(body.photo_alt, 200) || name,
      status,
    },
  };
}

/** revisa una venta y devuelve { data } con los campos preparados o { error } con el motivo. */
export function validateSale(body) {
  if (!body || typeof body !== 'object') return { error: 'Datos inválidos' };

  const title = text(body.title, 80);
  if (!title) return { error: 'Falta el título' };

  const date = text(body.sale_date, 10);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'La fecha no es válida' };

  const photo = photoUrl(body.photo_url);
  if (photo === null) return { error: 'La foto no es válida, vuelve a subirla' };

  return {
    data: {
      title,
      description: text(body.description, 400),
      price: text(body.price, 60),
      sale_date: date || null,
      how_to_order: text(body.how_to_order, 160),
      photo_url: photo,
      photo_alt: text(body.photo_alt, 200) || title,
      visible: body.visible !== false,
    },
  };
}

/**
 * convierte un teléfono argentino al formato de wa.me, 549 seguido de diez dígitos.
 * devuelve null si el número no queda con diez dígitos después de quitar los prefijos reconocidos.
 */
export function whatsappNumber(raw) {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('54') && digits.length > 10) digits = digits.slice(2);
  // quita el 9 del formato internacional o el 0 de la característica, según cómo se escribió el número.
  if (digits.length === 11 && /^[09]/.test(digits)) digits = digits.slice(1);
  return digits.length === 10 ? `549${digits}` : null;
}

/**
 * el panel acepta un alias de 6 a 20 letras, números, puntos o guiones, o un cvu de 22 dígitos.
 * quita los espacios que puedan venir al copiar y pegar.
 */
export function mercadoPagoAlias(raw) {
  const value = raw.replace(/\s/g, '');
  if (/^\d{22}$/.test(value)) return value;
  return /^[A-Za-z0-9.-]{6,20}$/.test(value) ? value : null;
}

/** valida los datos de «ajustes». un campo vacío borra el valor que estaba guardado. */
export function validateSettings(body) {
  if (!body || typeof body !== 'object') return { error: 'Datos inválidos' };

  const raw = text(body.whatsapp, 30);
  const whatsapp = raw ? whatsappNumber(raw) : '';
  if (whatsapp === null) return { error: 'Escribí el número con característica y sin el 15, por ejemplo 3755 620215' };

  const rawAlias = text(body.mercadopago, 40);
  const mercadopago = rawAlias ? mercadoPagoAlias(rawAlias) : '';
  if (mercadopago === null) return { error: 'El alias de Mercado Pago tiene de 6 a 20 letras, números, puntos o guiones' };

  return { data: { whatsapp, mercadopago } };
}
