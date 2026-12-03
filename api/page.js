// arma la página que ve quien entra a /. toma la estructura de templates/index.html.
// rellena sus marcas con los datos de animales, ventas y ajustes que lee de la base.

import template from '../templates/index.html';
import { sql } from '../lib/db.js';
import { today, ageYears } from '../lib/models.js';
import { animalCard, adoptOption, adoptedItem, saleCard, escape } from '../lib/render.js';

// cantidad máxima de fichas en «ya encontraron casa», de la adopción más reciente hacia atrás.
const ADOPTED_SHOWN = 12;

export default {
  async fetch() {
    const [available, adopted, sales, settingRows] = await Promise.all([
      sql`select * from animals where status = 'disponible' order by created_at desc`,
      sql`select * from animals where status = 'adoptado'
          order by adopted_on desc nulls last, updated_at desc limit ${ADOPTED_SHOWN}`,
      // se muestran ventas visibles de hoy en adelante. las que no tienen fecha siguen visibles hasta que se oculten.
      sql`select * from sales where visible and (sale_date is null or sale_date >= ${today()})
          order by sale_date asc nulls last, created_at desc`,
      sql`select key, value from settings`,
    ]);
    const settings = Object.fromEntries(settingRows.map((row) => [row.key, row.value]));

    // con un alias guardado, el botón lleva el valor en data-alias para que main.js lo copie.
    // si el campo está vacío, se invita a pedir el alias por mensaje.
    const alias = settings.mercadopago
      ? `<span class="donate-alias-row">Alias: <strong class="donate-alias">${escape(settings.mercadopago)}</strong>
          <button type="button" class="copy-alias" data-alias="${escape(settings.mercadopago)}">
            <svg class="icon" aria-hidden="true"><use href="#i-copy" /></svg>
            <span>Copiar</span>
          </button></span>`
      : 'Escribinos y te pasamos el alias.';

    // el filtro empieza con un máximo de al menos 5 años, ampliado si hay un animal de más edad.
    const ageMax = Math.max(5, ...available.map((animal) => ageYears(animal.born_on)));
    const count = `${available.length} ${available.length === 1 ? 'mascota' : 'mascotas'}`;

    const html = template
      .replace('<!-- @animals -->', available.map(animalCard).join(''))
      .replace('<!-- @adopt-options -->', available.map(adoptOption).join(''))
      .replace('<!-- @adopted -->', adopted.map(adoptedItem).join(''))
      .replace('<!-- @sales -->', sales.map(saleCard).join(''))
      .replaceAll('{{age-max}}', ageMax)
      // validateSettings guarda solo dígitos en whatsapp, que aquí se colocan en un atributo de <body>.
      .replace('{{whatsapp}}', settings.whatsapp ?? '')
      .replace('{{mercadopago}}', alias)
      .replace('{{animals-count}}', count)
      // hidden oculta los bloques vacíos. si faltan ventas, se muestra su mensaje alternativo.
      .replace('{{adopted-hidden}}', adopted.length ? '' : 'hidden')
      .replace('{{sales-hidden}}', sales.length ? '' : 'hidden')
      .replace('{{sales-empty-hidden}}', sales.length ? 'hidden' : '');

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        // la página se arma con los datos actuales. así se ven los cambios del panel al recargar.
        'Cache-Control': 'no-cache',
      },
    });
  },
};
