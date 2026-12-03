// convierte los datos de la base en partes de la página pública.
// api/page.js usa estas funciones para armar tarjetas, opciones del formulario y la lista de adoptados.

import { ageLabel, ageYears, whatsappNumber } from './models.js';

/** prepara el texto para que el navegador muestre algo como <b> tal como se escribió. */
export function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// el campo sex elige las terminaciones de «adoptarla», «adoptarlo» o «adoptarlos».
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

/** arma una opción de la lista de mascotas del formulario de adopción. */
export function adoptOption(animal) {
  const name = escape(animal.name);
  return `
              <li id="adopcion-${animal.id}" role="option" data-value="${name}" aria-selected="false">
                ${name} ${CHECK}
              </li>`;
}

/** convierte una fecha en mes y año. se toma el mediodía en utc y se presenta en la zona horaria argentina. */
function monthYear(date) {
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`))
    // se quita el «de» que agrega Intl para que el mes y el año ocupen menos espacio.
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

/** presenta la fecha de una venta con el día de la semana y el mes escritos. */
function saleDay(date) {
  const text = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`))
    // se quita la coma que agrega el formato es-AR.
    .replace(',', '');
  return text[0].toUpperCase() + text.slice(1);
}

/**
 * prepara «cómo pedir» como texto de la página y convierte los teléfonos reconocidos en enlaces de whatsapp.
 * el mensaje sugerido incluye el nombre de la venta.
 */
function howToOrder(text, title) {
  const message = encodeURIComponent(`Hola, vi en la web de Patitas la venta "${title}"`);
  // la preparación del texto conserva los dígitos, espacios y signos que usa el detector de teléfonos.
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
  // se muestran solamente los detalles completados en el panel.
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
