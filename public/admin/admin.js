// Panel logic: login, the animal and sale lists, their add/edit forms, quick switches
// (adopted / visible), photo uploads and the settings tab. All data goes through the /api/* functions.

const $ = (selector, root = document) => root.querySelector(selector);

const loginView = $('#login-view');
const panelView = $('#panel-view');
const toast = $('#toast');

let animals = [];
let sales = [];

// ---------- API ----------

/**
 * Calls one of our endpoints and returns the parsed JSON. Throws an Error with the server's
 * message on failure; a 401 (session expired) also sends the user back to the login screen.
 */
async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && path !== '/api/session') showLogin();
  if (!response.ok) throw new Error(data.error ?? 'Algo salió mal, probá de nuevo');
  return data;
}

// ---------- Small helpers ----------

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2800);
}

/** Text safe for innerHTML, attributes included. Everything shown from the database goes through this. */
function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Whole months from a 'YYYY-MM-DD' birth date to today (same rule as lib/models.js). */
function ageInMonths(born) {
  const [by, bm, bd] = born.slice(0, 10).split('-').map(Number);
  const now = new Date();
  let months = (now.getFullYear() - by) * 12 + (now.getMonth() + 1 - bm);
  if (now.getDate() < bd) months--;
  return Math.max(0, months);
}

/** The age as the form shows it: months under a year, whole years after that. */
function ageParts(born) {
  const months = ageInMonths(born);
  return months < 12 ? { amount: months, unit: 'meses' } : { amount: Math.floor(months / 12), unit: 'años' };
}

function ageText(born) {
  const { amount, unit } = ageParts(born);
  if (unit === 'meses') return amount <= 1 ? '1 mes' : `${amount} meses`;
  return amount === 1 ? '1 año' : `${amount} años`;
}

/** "6 dic" from '2026-12-06', for the sale rows. */
function shortDate(date) {
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${date.slice(0, 10)}T12:00:00Z`));
}

function todayIso() {
  // en-CA formats as YYYY-MM-DD, the same shape the dates come in
  return new Intl.DateTimeFormat('en-CA').format(new Date());
}

const SPECIES = { perro: 'Perro', gato: 'Gato' };

// ---------- Views ----------

function showLogin() {
  panelView.hidden = true;
  loginView.hidden = false;
  $('#login-username').focus();
}

async function showPanel(user) {
  loginView.hidden = true;
  panelView.hidden = false;
  $('#greeting').textContent = `Hola, ${user.name}`;
  await Promise.all([loadAnimals(), loadSales(), loadSettings()]);
}

// Tabs: the checked radio decides which section and which "Agregar" button are visible
document.querySelectorAll('input[name="tab"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    $('#animals-tab').hidden = $('#new-animal').hidden = radio.value !== 'animals';
    $('#sales-tab').hidden = $('#new-sale').hidden = radio.value !== 'sales';
    // Settings has nothing to add, so neither "Agregar" button shows there
    $('#settings-tab').hidden = radio.value !== 'settings';
  });
});

// ---------- Login ----------

$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = $('#login-error');
  const button = form.querySelector('[type="submit"]');
  error.hidden = true;
  button.disabled = true;

  try {
    const { user } = await api('/api/session', {
      method: 'POST',
      body: { username: form.username.value, password: form.password.value },
    });
    form.reset();
    await showPanel(user);
  } catch (cause) {
    error.textContent = cause.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});

$('#logout').addEventListener('click', async () => {
  await api('/api/session', { method: 'DELETE' }).catch(() => {});
  showLogin();
});

// ---------- Lists ----------

/** One row: photo, name, a detail line, an on/off switch and the edit button. */
function row({ id, kind, photo, title, detail, switchLabel, switchOn, off }) {
  const li = document.createElement('li');
  li.className = `item${off ? ' is-off' : ''}`;
  // The grid lives on an inner div because the li is the container its own width is measured on (admin.css)
  li.innerHTML = `<div class="item-body">
    ${photo ? `<img class="item-photo" src="${escape(photo)}" alt="">` : '<span class="item-photo"></span>'}
    <div class="item-text">
      <strong>${escape(title)}</strong>
      <span>${escape(detail)}</span>
    </div>
    <div class="item-actions">
      <label class="switch">
        <input type="checkbox" data-toggle="${kind}" data-id="${id}" ${switchOn ? 'checked' : ''}>
        ${escape(switchLabel)}
      </label>
      <button class="btn btn-secondary item-edit" type="button" data-edit="${kind}" data-id="${id}">Editar</button>
    </div>
  </div>`;
  return li;
}

function renderAnimals() {
  const available = animals.filter((animal) => animal.status === 'disponible');
  const adopted = animals.filter((animal) => animal.status === 'adoptado');

  const toRow = (animal) => row({
    id: animal.id,
    kind: 'animal',
    photo: animal.photo_url,
    title: animal.name,
    detail: [SPECIES[animal.species], ageText(animal.born_on)].join(' · '),
    switchLabel: 'Adoptado',
    switchOn: animal.status === 'adoptado',
  });

  $('#available-list').replaceChildren(...available.map(toRow));
  $('#adopted-list').replaceChildren(...adopted.map(toRow));
  $('#available-count').textContent = `(${available.length})`;
  $('#adopted-count').textContent = `(${adopted.length})`;
  $('#available-empty').hidden = available.length > 0;
  $('#adopted-empty').hidden = adopted.length > 0;
}

function renderSales() {
  const today = todayIso();
  $('#sales-list').replaceChildren(...sales.map((sale) => {
    const past = sale.sale_date && sale.sale_date.slice(0, 10) < today;
    const when = sale.sale_date ? shortDate(sale.sale_date) : 'Sin fecha';
    return row({
      id: sale.id,
      kind: 'sale',
      photo: sale.photo_url,
      title: sale.title,
      // Past sales are already off the site, whatever the switch says
      detail: past ? `${when} · ya pasó` : [when, sale.price].filter(Boolean).join(' · '),
      switchLabel: 'Visible',
      switchOn: sale.visible,
      off: past || !sale.visible,
    });
  }));
  $('#sales-empty').hidden = sales.length > 0;
}

async function loadAnimals() {
  ({ animals } = await api('/api/animals'));
  renderAnimals();
}

async function loadSales() {
  ({ sales } = await api('/api/sales'));
  renderSales();
}

// ---------- Settings ----------

const settingsForm = $('#settings-form');

/** '5493755620215' back to '3755 620215', the way they'd write it on a flyer. */
function localPhone(number) {
  const digits = number.replace(/^549/, '');
  return digits ? `${digits.slice(0, 4)} ${digits.slice(4)}` : '';
}

async function loadSettings() {
  const { settings } = await api('/api/settings');
  fillSettings(settings);
}

function fillSettings(settings) {
  settingsForm.whatsapp.value = localPhone(settings.whatsapp);
  settingsForm.mercadopago.value = settings.mercadopago;
}

settingsForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = $('[data-message]', settingsForm);
  const button = settingsForm.querySelector('[type="submit"]');
  message.hidden = true;
  button.disabled = true;

  try {
    // Both fields go every time: the API treats a missing or empty one as erased
    const body = { whatsapp: settingsForm.whatsapp.value, mercadopago: settingsForm.mercadopago.value };
    const { settings } = await api('/api/settings', { method: 'PATCH', body });
    fillSettings(settings);
    // The one case worth spelling out: with no number, the site's forms fall back to Instagram
    showToast(settings.whatsapp ? 'Ajustes guardados' : 'Guardado. Sin número, los formularios mandan a Instagram');
  } catch (cause) {
    message.textContent = cause.message;
    message.hidden = false;
  } finally {
    button.disabled = false;
  }
});

// Quick switches in the rows. The list re-renders after saving, which moves an animal
// between "En adopción" and "Adoptados"
document.addEventListener('change', async (event) => {
  const toggle = event.target.closest('[data-toggle]');
  if (!toggle) return;
  const id = Number(toggle.dataset.id);
  toggle.disabled = true;

  try {
    if (toggle.dataset.toggle === 'animal') {
      const status = toggle.checked ? 'adoptado' : 'disponible';
      const { animal } = await api(`/api/animals?id=${id}`, { method: 'PATCH', body: { status } });
      animals = animals.map((item) => (item.id === id ? animal : item));
      renderAnimals();
      showToast(status === 'adoptado' ? `${animal.name} pasó a adoptados` : `${animal.name} volvió a adopción`);
    } else {
      const { sale } = await api(`/api/sales?id=${id}`, { method: 'PATCH', body: { visible: toggle.checked } });
      sales = sales.map((item) => (item.id === id ? sale : item));
      renderSales();
      showToast(sale.visible ? 'La venta se muestra en el sitio' : 'La venta quedó oculta');
    }
  } catch (cause) {
    // Put the switch back where it was, since the change didn't save
    toggle.checked = !toggle.checked;
    toggle.disabled = false;
    showToast(cause.message);
  }
});

// ---------- Forms ----------

const forms = {
  animal: { dialog: $('#animal-dialog'), form: $('#animal-form'), endpoint: '/api/animals' },
  sale: { dialog: $('#sale-dialog'), form: $('#sale-form'), endpoint: '/api/sales' },
};

// Which item each form is editing (null = new), and the age it opened with (see keep_age)
let editing = { animal: null, sale: null };
let openedAge = null;

function setPreview(form, url) {
  const preview = $('[data-preview]', form);
  preview.innerHTML = url ? `<img src="${escape(url)}" alt="">` : '<span>Sin foto</span>';
  form.photo_url.value = url ?? '';
  $('[data-pick-label]', form).textContent = url ? 'Cambiar foto' : 'Elegir foto';
}

function showFormMessage(form, message) {
  const box = $('[data-message]', form);
  box.textContent = message ?? '';
  box.hidden = !message;
  if (message) box.scrollIntoView({ block: 'nearest' });
}

function resetDelete(form) {
  const button = $('[data-delete]', form);
  button.classList.remove('is-confirming');
  button.textContent = 'Eliminar';
}

function openAnimalForm(animal) {
  const { dialog, form } = forms.animal;
  editing.animal = animal;
  form.reset();
  showFormMessage(form, null);
  resetDelete(form);
  $('#animal-title').textContent = animal ? `Editar a ${animal.name}` : 'Agregar animal';
  $('[data-delete]', form).hidden = !animal;
  setPreview(form, animal?.photo_url);
  openedAge = null;

  if (animal) {
    form.name.value = animal.name;
    form.species.value = animal.species;
    form.sex.value = animal.sex;
    const { amount, unit } = ageParts(animal.born_on);
    form.age_amount.value = amount;
    form.age_unit.value = unit;
    openedAge = `${amount} ${unit}`;
    form.breed.value = animal.breed;
    form.trait.value = animal.trait;
    form.description.value = animal.description;
    form.status.value = animal.status;
    // Don't prefill the automatic alt (the name), so the field stays an invitation to describe the photo
    form.photo_alt.value = animal.photo_alt === animal.name ? '' : animal.photo_alt;
  } else {
    form.age_unit.value = 'meses';
  }
  dialog.showModal();
}

function openSaleForm(sale) {
  const { dialog, form } = forms.sale;
  editing.sale = sale;
  form.reset();
  showFormMessage(form, null);
  resetDelete(form);
  $('#sale-title').textContent = sale ? 'Editar venta' : 'Agregar venta';
  $('[data-delete]', form).hidden = !sale;
  setPreview(form, sale?.photo_url);

  if (sale) {
    form.title.value = sale.title;
    form.sale_date.value = sale.sale_date?.slice(0, 10) ?? '';
    form.price.value = sale.price;
    form.how_to_order.value = sale.how_to_order;
    form.description.value = sale.description;
    form.visible.checked = sale.visible;
    form.photo_alt.value = sale.photo_alt === sale.title ? '' : sale.photo_alt;
  }
  dialog.showModal();
}

document.addEventListener('click', (event) => {
  const newButton = event.target.closest('[data-new]');
  if (newButton) return newButton.dataset.new === 'animal' ? openAnimalForm(null) : openSaleForm(null);

  const edit = event.target.closest('[data-edit]');
  if (edit) {
    const id = Number(edit.dataset.id);
    if (edit.dataset.edit === 'animal') openAnimalForm(animals.find((item) => item.id === id));
    else openSaleForm(sales.find((item) => item.id === id));
    return;
  }

  const close = event.target.closest('[data-close]');
  if (close) close.closest('dialog').close();
});

/** The animal form's fields as the API expects them. */
function animalBody(form) {
  const age = `${form.age_amount.value} ${form.age_unit.value}`;
  return {
    name: form.name.value,
    species: form.species.value,
    sex: form.sex.value,
    age_amount: Number(form.age_amount.value),
    age_unit: form.age_unit.value,
    // Untouched age: keep the stored birth date instead of recomputing it from the rounded number
    keep_age: openedAge !== null && age === openedAge,
    breed: form.breed.value,
    trait: form.trait.value,
    description: form.description.value,
    status: form.status.value,
    photo_url: form.photo_url.value,
    photo_alt: form.photo_alt.value,
  };
}

function saleBody(form) {
  return {
    title: form.title.value,
    sale_date: form.sale_date.value,
    price: form.price.value,
    how_to_order: form.how_to_order.value,
    description: form.description.value,
    visible: form.visible.checked,
    photo_url: form.photo_url.value,
    photo_alt: form.photo_alt.value,
  };
}

/**
 * Checks the required fields before sending. Returns [message, field to focus] for the first
 * one missing, or null. Radio groups come back as a RadioNodeList, so its first radio gets focus.
 */
function missingField(kind, form) {
  if (kind === 'animal') {
    if (!form.name.value.trim()) return ['Falta el nombre', form.name];
    if (!form.species.value) return ['Elegí si es perro o gato', form.species[0]];
    if (!form.sex.value) return ['Elegí hembra, macho o varios juntos', form.sex[0]];
    if (form.age_amount.value === '') return ['Falta la edad', form.age_amount];
    return null;
  }
  return form.title.value.trim() ? null : ['Falta qué se vende', form.title];
}

for (const [kind, { dialog, form, endpoint }] of Object.entries(forms)) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const missing = missingField(kind, form);
    if (missing) {
      const [message, field] = missing;
      showFormMessage(form, message);
      // The message sits at the bottom; jump to the field so they see what to fill in
      field.focus();
      field.closest('.form-group').scrollIntoView({ block: 'center' });
      return;
    }

    const item = editing[kind];
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    showFormMessage(form, null);

    try {
      await api(item ? `${endpoint}?id=${item.id}` : endpoint, {
        method: item ? 'PATCH' : 'POST',
        body: kind === 'animal' ? animalBody(form) : saleBody(form),
      });
      dialog.close();
      await (kind === 'animal' ? loadAnimals() : loadSales());
      showToast(item ? 'Cambios guardados' : 'Listo, ya está en el sitio');
    } catch (cause) {
      showFormMessage(form, cause.message);
    } finally {
      button.disabled = false;
    }
  });

  // Delete in two taps: the first arms the button, the second deletes
  $('[data-delete]', form).addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!button.classList.contains('is-confirming')) {
      button.classList.add('is-confirming');
      button.textContent = 'Tocá otra vez para eliminar';
      return;
    }
    button.disabled = true;
    try {
      await api(`${endpoint}?id=${editing[kind].id}`, { method: 'DELETE' });
      dialog.close();
      await (kind === 'animal' ? loadAnimals() : loadSales());
      showToast('Eliminado');
    } catch (cause) {
      showFormMessage(form, cause.message);
    } finally {
      button.disabled = false;
    }
  });

  // Any other click in the form disarms a pending delete
  form.addEventListener('click', (event) => {
    if (!event.target.closest('[data-delete]')) resetDelete(form);
  });
}

// ---------- Photos ----------

// Phone photos are 3-12 MB; the cards show them at most ~450px wide. 1600px on the long side
// keeps them sharp on retina screens at a few hundred KB
const MAX_SIDE = 1600;

/** Shrinks the picked image and re-encodes it as WebP (JPEG where the browser can't make WebP). */
async function shrink(file) {
  // createImageBitmap applies the EXIF rotation, so phone portraits don't come out sideways
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.82));
  const webp = await encode('image/webp');
  // Older Safari silently returns a PNG when asked for WebP; check and fall back
  return webp?.type === 'image/webp' ? webp : encode('image/jpeg');
}

document.querySelectorAll('[data-photo-input]').forEach((input) => {
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const form = input.form;
    const picker = input.closest('.photo-pick');
    const label = $('[data-pick-label]', form);
    const save = form.querySelector('[type="submit"]');

    picker.classList.add('is-busy');
    label.textContent = 'Subiendo...';
    // No saving while the photo is on its way, or the animal would be saved with the old one
    save.disabled = true;
    showFormMessage(form, null);

    try {
      // A file the browser can't decode (HEIC on some Androids, a PDF picked by mistake) fails here
      const blob = await shrink(file).catch(() => {
        throw new Error('No se pudo leer esa foto, probá con otra');
      });
      const response = await fetch(`/api/upload?folder=${input.dataset.photoInput}`, {
        method: 'POST',
        headers: { 'Content-Type': blob.type },
        body: blob,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'No se pudo subir la foto');
      setPreview(form, data.url);
    } catch (cause) {
      showFormMessage(form, cause.message);
      label.textContent = form.photo_url.value ? 'Cambiar foto' : 'Elegir foto';
    } finally {
      picker.classList.remove('is-busy');
      save.disabled = false;
      // Lets them pick the same file again after an error
      input.value = '';
    }
  });
});

// ---------- Start ----------

api('/api/session')
  .then(({ user }) => showPanel(user))
  .catch(showLogin);
