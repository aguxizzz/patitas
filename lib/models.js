// What an animal, a sale and the settings look like: validation of what the panel sends, and the
// age and phone helpers the public page uses. Anything the panel posts goes through here before reaching the database.

const SPECIES = ['perro', 'gato'];
const SEXES = ['hembra', 'macho', 'varios'];
const STATUSES = ['disponible', 'adoptado'];

/** Trimmed string capped at `max` characters ('' for anything that isn't a string). */
function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/** Photos can only point to our own storage (served at /fotos/, see lib/storage.js), never to any URL someone types. */
function photoUrl(value) {
  const url = text(value, 500);
  if (!url) return '';
  // Only the characters our own keys use, so the URL can't climb out of /fotos/ or carry markup
  return /^\/fotos\/[\w-]+(\/[\w-]+)?\.(webp|jpg)$/.test(url) ? url : null;
}

/** 'YYYY-MM-DD' for today in Argentina, so a save at 22:00 doesn't land on tomorrow (UTC). */
export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
}

/** Birth date that makes the animal `amount` months or years old today. */
function bornOn(amount, unit) {
  const [y, m, d] = today().split('-').map(Number);
  const months = unit === 'años' ? amount * 12 : amount;
  // Date.UTC rolls month overflow/underflow over, so "-14 months" lands on the right year
  const date = new Date(Date.UTC(y, m - 1 - months, d));
  return date.toISOString().slice(0, 10);
}

/** Whole months between a birth date and today. */
export function ageInMonths(born) {
  const [by, bm, bd] = born.split('-').map(Number);
  const [ty, tm, td] = today().split('-').map(Number);
  let months = (ty - by) * 12 + (tm - bm);
  if (td < bd) months--;
  return Math.max(0, months);
}

/** "4 meses", "1 año", "3 años". Under a month still reads "1 mes". */
export function ageLabel(born) {
  const months = ageInMonths(born);
  if (months < 12) return months <= 1 ? '1 mes' : `${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? '1 año' : `${years} años`;
}

/** Whole years for the age filter on the page; puppies count as 1 so the slider can start at 1. */
export function ageYears(born) {
  return Math.max(1, Math.round(ageInMonths(born) / 12));
}

/**
 * Checks an animal sent by the panel. Returns { data } ready for the database
 * or { error } with a message the panel can show as is.
 */
export function validateAnimal(body) {
  if (!body || typeof body !== 'object') return { error: 'Datos inválidos' };

  const name = text(body.name, 60);
  if (!name) return { error: 'Falta el nombre' };
  if (!SPECIES.includes(body.species)) return { error: 'Elegí si es perro o gato' };
  if (!SEXES.includes(body.sex)) return { error: 'Elegí hembra, macho o varios' };

  // When editing without touching the age, the panel sends keep_age and the stored birth date stays.
  // Recomputing it from the rounded age shown in the form would shift it a little on every save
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
      // null = keep the current one (only valid on an update; see api/animals.js)
      born_on: born,
      trait: text(body.trait, 40),
      description: text(body.description, 400),
      photo_url: photo,
      // Falls back to the name, so the image is never announced as just "image"
      photo_alt: text(body.photo_alt, 200) || name,
      status,
    },
  };
}

/** Same as validateAnimal, for a fundraising sale. */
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
 * wa.me number (549 + area code + number) from a phone as people write it on a flyer:
 * "3755-620215", "+54 9 376 414-0401", "0376 4140401". Returns null when it isn't a
 * 10-digit Argentine number once prefixes are dropped (prices, dates, numbers with "15").
 */
export function whatsappNumber(raw) {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('54') && digits.length > 10) digits = digits.slice(2);
  // Mobile prefix "9" (international form) or trunk "0" (local form), never both
  if (digits.length === 11 && /^[09]/.test(digits)) digits = digits.slice(1);
  return digits.length === 10 ? `549${digits}` : null;
}

/**
 * Mercado Pago alias as the owners paste it, or null when it isn't one. Mercado Pago allows
 * 6 to 20 letters, numbers, dots and hyphens; a 22-digit CVU is accepted too, in case they
 * only have that. Spaces are dropped since people copy it with a trailing one.
 */
export function mercadoPagoAlias(raw) {
  const value = raw.replace(/\s/g, '');
  if (/^\d{22}$/.test(value)) return value;
  return /^[A-Za-z0-9.-]{6,20}$/.test(value) ? value : null;
}

/**
 * Same as validateSale, for the "Ajustes" tab. The number is stored as wa.me wants it (549...).
 * Every key is always sent by the panel, so an empty field means "erase it".
 */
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
