// controla el panel que se abre en /admin/. maneja el ingreso, las listas, los formularios y las fotos.
// usa /api/ para leer y guardar datos en el servidor.

const $ = (selector, root = document) => root.querySelector(selector);

const loginView = $('#login-view');
const panelView = $('#panel-view');
const toast = $('#toast');

let animals = [];
let sales = [];

// comunicación con el servidor

/**
 * envía una solicitud y devuelve la respuesta como datos de javascript.
 * si el servidor devuelve 401, vuelve a mostrar el formulario de ingreso.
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

// utilidades para mensajes, textos y fechas

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2800);
}

/** prepara texto para colocarlo en innerHTML, incluso dentro de un atributo, sin que se interprete como etiquetas. */
function escape(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** meses completos desde la fecha de nacimiento, con la misma regla que lib/models.js. */
function ageInMonths(born) {
  const [by, bm, bd] = born.slice(0, 10).split('-').map(Number);
  const now = new Date();
  let months = (now.getFullYear() - by) * 12 + (now.getMonth() + 1 - bm);
  if (now.getDate() < bd) months--;
  return Math.max(0, months);
}

/** el formulario usa meses antes del primer año y años completos a partir de entonces. */
function ageParts(born) {
  const months = ageInMonths(born);
  return months < 12 ? { amount: months, unit: 'meses' } : { amount: Math.floor(months / 12), unit: 'años' };
}

function ageText(born) {
  const { amount, unit } = ageParts(born);
  if (unit === 'meses') return amount <= 1 ? '1 mes' : `${amount} meses`;
  return amount === 1 ? '1 año' : `${amount} años`;
}

/** convierte la fecha de una venta en un texto corto, como «6 dic». */
function shortDate(date) {
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(`${date.slice(0, 10)}T12:00:00Z`));
}

function todayIso() {
  // en-CA produce el formato YYYY-MM-DD, igual al que llega desde la base.
  return new Intl.DateTimeFormat('en-CA').format(new Date());
}

const SPECIES = { perro: 'Perro', gato: 'Gato' };

// pantallas y pestañas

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

// la opción marcada decide qué sección y qué botón «agregar» se muestran.
document.querySelectorAll('input[name="tab"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    $('#animals-tab').hidden = $('#new-animal').hidden = radio.value !== 'animals';
    $('#sales-tab').hidden = $('#new-sale').hidden = radio.value !== 'sales';
    // en «ajustes» se editan los valores en el mismo lugar. los botones «agregar» quedan ocultos.
    $('#settings-tab').hidden = radio.value !== 'settings';
  });
});

// inicio y cierre de sesión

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

// listas de animales y ventas

/** arma una ficha de la lista con foto, nombre, detalle, interruptor y botón para editar. */
function row({ id, kind, photo, title, detail, switchLabel, switchOn, off }) {
  const li = document.createElement('li');
  li.className = `item${off ? ' is-off' : ''}`;
  // el <li> permite medir el ancho disponible. la cuadrícula de admin.css vive en el <div> interior.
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
      // el sitio oculta las ventas pasadas por fecha, aunque su interruptor siga activo.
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

// ajustes del sitio

const settingsForm = $('#settings-form');

/** quita el prefijo 549 para mostrar el número con característica en el formulario. */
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
    // se envían los dos campos. para el servidor, dejar uno vacío equivale a borrarlo.
    const body = { whatsapp: settingsForm.whatsapp.value, mercadopago: settingsForm.mercadopago.value };
    const { settings } = await api('/api/settings', { method: 'PATCH', body });
    fillSettings(settings);
    // se avisa que los formularios públicos indican contactar por instagram si el número queda vacío.
    showToast(settings.whatsapp ? 'Ajustes guardados' : 'Guardado. Sin número, los formularios mandan a Instagram');
  } catch (cause) {
    message.textContent = cause.message;
    message.hidden = false;
  } finally {
    button.disabled = false;
  }
});

// los interruptores guardan un cambio sin abrir el formulario.
// al refrescar la lista, un animal puede pasar de «en adopción» a «adoptados», o al revés.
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
    // si falla el guardado, el interruptor vuelve a su estado anterior.
    toggle.checked = !toggle.checked;
    toggle.disabled = false;
    showToast(cause.message);
  }
});

// formularios de alta y edición

const forms = {
  animal: { dialog: $('#animal-dialog'), form: $('#animal-form'), endpoint: '/api/animals' },
  sale: { dialog: $('#sale-dialog'), form: $('#sale-form'), endpoint: '/api/sales' },
};

// guarda qué ficha está abierta (null significa nueva) y con qué edad se abrió para calcular keep_age.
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
    // si el texto alternativo se completó automáticamente con el nombre, se deja el campo vacío para poder describir la foto.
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

/** reúne los campos del formulario con los nombres que espera api/animals.js. */
function animalBody(form) {
  const age = `${form.age_amount.value} ${form.age_unit.value}`;
  return {
    name: form.name.value,
    species: form.species.value,
    sex: form.sex.value,
    age_amount: Number(form.age_amount.value),
    age_unit: form.age_unit.value,
    // si la edad quedó igual, se conserva la fecha de nacimiento que ya estaba guardada.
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
 * devuelve el mensaje y el campo del primer dato obligatorio faltante, o null si están completos.
 * para un grupo de opciones, el foco va al primer botón de opción.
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
      // lleva el foco al campo que falta completar. el mensaje se muestra al pie del formulario.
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

  // el primer toque pide confirmación. el segundo borra.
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

  // un clic en otro lugar del formulario cancela la confirmación pendiente.
  form.addEventListener('click', (event) => {
    if (!event.target.closest('[data-delete]')) resetDelete(form);
  });
}

// preparación y subida de fotos

// reducir el lado más largo a 1600 píxeles mantiene la nitidez de las tarjetas y ahorra datos al subir la foto.
const MAX_SIDE = 1600;

/** reduce el tamaño y convierte a webp. usa jpeg si el navegador no puede producir webp. */
async function shrink(file) {
  // createImageBitmap respeta la orientación escrita por la cámara en los datos exif de la foto.
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.82));
  const webp = await encode('image/webp');
  // algunas versiones de safari devuelven png al pedir webp. se comprueba el formato y se usa jpeg si hace falta.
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
    // se bloquea el guardado de la ficha hasta que llegue la ruta de la foto nueva.
    save.disabled = true;
    showFormMessage(form, null);

    try {
      // se comprueba si el navegador puede abrir el archivo antes de intentar subirlo.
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
      // vaciar el selector permite volver a elegir el mismo archivo después de un error.
      input.value = '';
    }
  });
});

// al abrir el panel, consulta si ya hay una sesión

api('/api/session')
  .then(({ user }) => showPanel(user))
  .catch(showLogin);
