// The public home page. worker.js sends "/" here: it fills the <!-- @... --> markers of
// templates/index.html with the animals and sales from the database (plus the "Ajustes" values).

import template from '../templates/index.html';
import { sql } from '../lib/db.js';
import { today, ageYears } from '../lib/models.js';
import { animalCard, adoptOption, adoptedItem, saleCard, escape } from '../lib/render.js';

// How many adopted animals the "Ya encontraron casa" strip shows, newest first
const ADOPTED_SHOWN = 12;

export default {
  async fetch() {
    const [available, adopted, sales, settingRows] = await Promise.all([
      sql`select * from animals where status = 'disponible' order by created_at desc`,
      sql`select * from animals where status = 'adoptado'
          order by adopted_on desc nulls last, updated_at desc limit ${ADOPTED_SHOWN}`,
      // Past sales hide themselves; ones without a date stay until they're hidden from the panel
      sql`select * from sales where visible and (sale_date is null or sale_date >= ${today()})
          order by sale_date asc nulls last, created_at desc`,
      sql`select key, value from settings`,
    ]);
    const settings = Object.fromEntries(settingRows.map((row) => [row.key, row.value]));

    // Until the owners save an alias in "Ajustes", the card asks people to write for it
    // The copy button carries the alias in data-alias, main.js puts it on the clipboard
    const alias = settings.mercadopago
      ? `<span class="donate-alias-row">Alias: <strong class="donate-alias">${escape(settings.mercadopago)}</strong>
          <button type="button" class="copy-alias" data-alias="${escape(settings.mercadopago)}">
            <svg class="icon" aria-hidden="true"><use href="#i-copy" /></svg>
            <span>Copiar</span>
          </button></span>`
      : 'Escribinos y te pasamos el alias.';

    // The age slider has to reach the oldest animal, or it would be filtered out by default
    const ageMax = Math.max(5, ...available.map((animal) => ageYears(animal.born_on)));
    const count = `${available.length} ${available.length === 1 ? 'mascota' : 'mascotas'}`;

    const html = template
      .replace('<!-- @animals -->', available.map(animalCard).join(''))
      .replace('<!-- @adopt-options -->', available.map(adoptOption).join(''))
      .replace('<!-- @adopted -->', adopted.map(adoptedItem).join(''))
      .replace('<!-- @sales -->', sales.map(saleCard).join(''))
      .replaceAll('{{age-max}}', ageMax)
      // Already digits only (validateSettings), so it's safe inside the attribute as is
      .replace('{{whatsapp}}', settings.whatsapp ?? '')
      .replace('{{mercadopago}}', alias)
      .replace('{{animals-count}}', count)
      // Empty blocks get the hidden attribute instead of leaving a title over nothing
      .replace('{{adopted-hidden}}', adopted.length ? '' : 'hidden')
      .replace('{{sales-hidden}}', sales.length ? '' : 'hidden')
      .replace('{{sales-empty-hidden}}', sales.length ? 'hidden' : '');

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        // Built on every visit: D1 answers in a few ms and never goes to sleep,
        // so changes from the panel show up on the next reload without any cache to wait on
        'Cache-Control': 'no-cache',
      },
    });
  },
};
