// Builds the HTML pieces of the public page from database rows: adoption cards, the adopted strip,
// the adoption form's pet list and the fundraising sales. The markup mirrors what used to be
// hardcoded in index.html, so css/sections.css and js/main.js keep working unchanged.

import { ageLabel, ageYears } from './models.js';

/** Escapes text before it goes into HTML, so a name like "<b>" shows as typed instead of as markup. */
export function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Spanish endings by sex: "adoptarla / adoptarlo / adoptarlos", "favorita / favorito / favoritos"
const ENDINGS = { hembra: 'a', macho: 'o', varios: 'os' };
const PRONOUNS = { hembra: 'la', macho: 'lo', varios: 'los' };

function speciesLabel(animal) {
  const singular = animal.species === 'gato' ? 'Gato' : 'Perro';
  return animal.sex === 'varios' ? `${singular}s` : singular;
}

const ARROW = '<svg class="icon" aria-hidden="true"><use href="#i-arrow" /></svg>';
const CHECK = '<svg class="icon" aria-hidden="true"><use href="#i-check" /></svg>';

export function animalCard(animal) {
  const name = escape(animal.name);
  const subtitle = [animal.breed, ageLabel(animal.born_on)].filter(Boolean).map(escape).join(' · ');
  const photo = animal.photo_url
    ? `<img src="${escape(animal.photo_url)}" alt="${escape(animal.photo_alt)}" loading="lazy">`
    : '';

  return `
          <article class="animal-card" data-type="${animal.species}" data-age="${ageYears(animal.born_on)}">
            <div class="animal-photo">
              ${photo}
              <span class="animal-species">${speciesLabel(animal)}</span>
              <label class="favorite">
                <input class="visually-hidden" type="checkbox">
                <svg class="icon" aria-hidden="true"><use href="#i-heart" /></svg>
                <span class="visually-hidden">Marcar a ${name} como favorit${ENDINGS[animal.sex]}</span>
              </label>
            </div>
            <div class="animal-body">
              <div class="animal-header">
                <h3>${name}</h3>
                <p>${subtitle}</p>
              </div>
              ${animal.trait ? `<span class="animal-trait">${escape(animal.trait)}</span>` : ''}
              ${animal.description ? `<p class="animal-desc">${escape(animal.description)}</p>` : ''}
              <a class="btn btn-primary animal-cta" href="#adopcion" data-adopt="${name}">
                Quiero adoptar${PRONOUNS[animal.sex]}
                ${ARROW}
              </a>
            </div>
          </article>`;
}

/** One option of the pet dropdown in the adoption form. */
export function adoptOption(animal) {
  const name = escape(animal.name);
  return `
              <li id="adopcion-${animal.id}" role="option" data-value="${name}" aria-selected="false">
                ${name} ${CHECK}
              </li>`;
}

/** "marzo 2026" from '2026-03-14'. Noon UTC so no timezone can push it to another day. */
function monthYear(date) {
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`))
    // Intl writes "marzo de 2026"; without the "de" it fits on one line under the name
    .replace(' de ', ' ');
}

export function adoptedItem(animal) {
  const when = animal.adopted_on ? ` en ${monthYear(animal.adopted_on)}` : '';
  const photo = animal.photo_url
    ? `<img src="${escape(animal.photo_url)}" alt="${escape(animal.photo_alt)}" loading="lazy">`
    : '<span class="adopted-photo-empty" aria-hidden="true"></span>';
  return `
            <li class="adopted-item">
              ${photo}
              <div>
                <strong>${escape(animal.name)}</strong>
                <span>Adoptad${ENDINGS[animal.sex]}${when}</span>
              </div>
            </li>`;
}

/** "Sábado 6 de diciembre" from '2026-12-06'. */
function saleDay(date) {
  const text = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`))
    // es-AR writes "sábado, 6 de diciembre"; without the comma it reads like a date on a poster
    .replace(',', '');
  return text[0].toUpperCase() + text.slice(1);
}

/**
 * wa.me number (549 + area code + number) from a phone as people write it on a flyer:
 * "3755-620215", "+54 9 376 414-0401", "0376 4140401". Returns null when it isn't a
 * 10-digit Argentine number once prefixes are dropped (prices, dates, numbers with "15").
 */
function whatsappNumber(raw) {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('54') && digits.length > 10) digits = digits.slice(2);
  // Mobile prefix "9" (international form) or trunk "0" (local form), never both
  if (digits.length === 11 && /^[09]/.test(digits)) digits = digits.slice(1);
  return digits.length === 10 ? `549${digits}` : null;
}

/**
 * Escapes "Cómo pedir" and turns every phone in it into a WhatsApp link that opens the
 * chat with a message naming the sale, so whoever answers knows what it's about.
 */
function howToOrder(text, title) {
  const message = encodeURIComponent(`Hola, vi en la web de Patitas la venta "${title}"`);
  // Runs on escaped text: escaping never touches digits, spaces, "+", "-" or parentheses
  return escape(text).replace(/\+?\d[\d\s().-]{6,}\d/g, (match) => {
    const number = whatsappNumber(match);
    return number
      ? `<a href="https://wa.me/${number}?text=${message}" target="_blank" rel="noopener">${match}</a>`
      : match;
  });
}

export function saleCard(sale) {
  const photo = sale.photo_url
    ? `<div class="sale-photo"><img src="${escape(sale.photo_url)}" alt="${escape(sale.photo_alt)}" loading="lazy"></div>`
    : '';
  // Only the details they filled in; an empty "Precio" row would look like a missing price
  const details = [
    sale.price && `<div><dt>Precio</dt><dd>${escape(sale.price)}</dd></div>`,
    sale.how_to_order && `<div><dt>Cómo pedir</dt><dd>${howToOrder(sale.how_to_order, sale.title)}</dd></div>`,
  ].filter(Boolean).join('');

  return `
          <article class="sale-card${photo ? '' : ' sale-card-no-photo'}">
            ${photo}
            <div class="sale-body">
              ${sale.sale_date ? `<p class="sale-date">${saleDay(sale.sale_date)}</p>` : ''}
              <h3>${escape(sale.title)}</h3>
              ${sale.description ? `<p class="sale-desc">${escape(sale.description)}</p>` : ''}
              ${details ? `<dl class="sale-details">${details}</dl>` : ''}
            </div>
          </article>`;
}
