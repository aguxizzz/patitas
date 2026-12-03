// agrega interacción a la página pública de templates/index.html.
// maneja filtros, formularios, menú, tema, copia del alias y barra de desplazamiento.

const STORAGE_THEME = 'patitas-tema';
// api/page.js escribe en <body> el número guardado en «ajustes». ambos formularios lo usan para abrir wa.me.
const WHATSAPP_NUMBER = document.body.dataset.whatsappNumber;
const TOAST_DURATION = 2500;
// duración del movimiento hasta el año entero más cercano.
const SNAP_DURATION = 180;

const grid = document.getElementById('animals');
// guarda el orden original de las tarjetas para poder volver a «más recientes».
const cards = [...grid.querySelectorAll('.animal-card')];

const searchInput = document.getElementById('search');
const ageInput = document.getElementById('age');
const ageValue = document.getElementById('age-value');
const sortDropdown = document.getElementById('sort');
const noResults = document.getElementById('no-results');
const resultsCount = document.getElementById('results-count');
const clearButton = document.getElementById('clear-filters');
const themeToggle = document.getElementById('theme-toggle');
// selector de mascotas dentro de la ventana de adopción.
const adoptRoot = document.getElementById('adopcion-mascota').closest('.dropdown');
const toast = document.getElementById('toast');

// almacenamiento del tema en localStorage
// algunos navegadores bloquean el acceso. el tema puede cambiar aunque no se pueda recordar.

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // si el navegador bloquea el guardado, la preferencia dura hasta recargar.
  }
}

// utilidades para búsquedas, ventanas y avisos

/** pasa a minúsculas y quita tildes para que «siames» también encuentre «siamés». */
function normalize(text) {
  // NFD separa cada vocal de su tilde. el rango de abajo encuentra las marcas para quitarlas.
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function closeModal() {
  // #cerrar no apunta a una ventana, así que esta deja de coincidir con :target y se oculta.
  location.hash = 'cerrar';
}

let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  // cada aviso inicia su propio tiempo en pantalla aunque aparezca enseguida después de otro.
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_DURATION);
}

// filtros y orden de animales

function applyFilters() {
  const query = normalize(searchInput.value);
  const type = document.querySelector('input[name="tipo"]:checked').value;
  // el control se mueve de a centésimas. la comparación solo usa años enteros.
  const maxAge = Math.round(Number(ageInput.value));
  let visibleCount = 0;

  const label = `${maxAge} ${maxAge === 1 ? 'año' : 'años'}`;
  ageValue.textContent = label;
  ageInput.setAttribute('aria-valuetext', `Hasta ${label}`);

  for (const card of cards) {
    const matchesType = type === 'todas' || card.dataset.type === type;
    const matchesAge = Number(card.dataset.age) <= maxAge;
    // se busca en los datos del animal. incluir el texto de los botones haría que «adoptar» coincidiera con todas las tarjetas.
    const matchesQuery = !query || searchText(card).includes(query);

    card.hidden = !(matchesType && matchesAge && matchesQuery);
    if (!card.hidden) visibleCount++;
  }

  noResults.hidden = visibleCount > 0;
  resultsCount.textContent = visibleCount === cards.length
    ? `${cards.length} mascotas`
    : `${visibleCount} de ${cards.length} mascotas`;

  const isFiltered = query !== '' || type !== 'todas' || maxAge < AGE_MAX;
  clearButton.hidden = !isFiltered;

  // al filtrar, el carrusel del celular vuelve al comienzo para mostrar las primeras tarjetas que quedan.
  grid.scrollLeft = 0;
}

/** reúne el texto de la ficha que se compara con la búsqueda. */
function searchText(card) {
  const parts = card.querySelectorAll('h3, .animal-header p, .animal-trait, .animal-desc');
  return normalize([...parts].map((el) => el.textContent).join(' '));
}

/** restablece los filtros y conserva el orden elegido. */
function clearFilters() {
  searchInput.value = '';
  document.querySelector('input[name="tipo"][value="todas"]').checked = true;
  cancelAnimationFrame(snapFrame);
  ageInput.value = AGE_MAX;
  updateAge();
}

document.querySelectorAll('#clear-filters, [data-clear-filters]').forEach((button) => {
  button.addEventListener('click', clearFilters);
});

// guarda el orden elegido en el menú.
let sortValue = 'recientes';

function applySort() {
  const sorted = [...cards];
  if (sortValue === 'edad-asc') sorted.sort((a, b) => a.dataset.age - b.dataset.age);
  if (sortValue === 'edad-desc') sorted.sort((a, b) => b.dataset.age - a.dataset.age);

  // append() mueve las tarjetas que ya existen. el orden al recorrerlas con tab coincide con el que se ve.
  grid.append(...sorted);
}

searchInput.addEventListener('input', applyFilters);
document.querySelectorAll('input[name="tipo"]').forEach((radio) => {
  radio.addEventListener('change', applyFilters);
});

// control deslizante de edad

const AGE_MIN = Number(ageInput.min);
const AGE_MAX = Number(ageInput.max);
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let snapFrame;

/** actualiza el color de la pista en chrome y safari y vuelve a aplicar los filtros. */
function updateAge() {
  const fill = ((ageInput.value - AGE_MIN) / (AGE_MAX - AGE_MIN)) * 100;
  ageInput.style.setProperty('--fill', `${fill}%`);
  applyFilters();
}

/** mueve el control suavemente hacia target, desacelerando al acercarse. */
function snapAge(target) {
  cancelAnimationFrame(snapFrame);
  const from = Number(ageInput.value);
  if (prefersReducedMotion.matches || from === target) {
    ageInput.value = target;
    updateAge();
    return;
  }

  // usa el tiempo del primer cuadro como punto de partida para empezar el movimiento en cero.
  let start;
  const step = (now) => {
    start ??= now;
    const progress = Math.min((now - start) / SNAP_DURATION, 1);
    const eased = 1 - (1 - progress) ** 3;
    ageInput.value = from + (target - from) * eased;
    updateAge();
    if (progress < 1) snapFrame = requestAnimationFrame(step);
  };
  snapFrame = requestAnimationFrame(step);
}

// el control sigue el puntero mientras se arrastra. change se dispara al soltarlo.
ageInput.addEventListener('input', () => {
  cancelAnimationFrame(snapFrame);
  updateAge();
});
ageInput.addEventListener('change', () => snapAge(Math.round(ageInput.value)));

// las flechas avanzan un año por pulsación en lugar del paso de 0,01 que usa el arrastre.
const AGE_KEYS = { ArrowLeft: -1, ArrowDown: -1, PageDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: 1 };

ageInput.addEventListener('keydown', (event) => {
  const current = Math.round(ageInput.value);
  let target;
  if (event.key in AGE_KEYS) target = current + AGE_KEYS[event.key];
  else if (event.key === 'Home') target = AGE_MIN;
  else if (event.key === 'End') target = AGE_MAX;
  else return;

  event.preventDefault();
  snapAge(Math.min(AGE_MAX, Math.max(AGE_MIN, target)));
});

// menús desplegables de orden y mascota
// al abrirlos, el foco pasa a la lista. aria-activedescendant indica la opción resaltada a los lectores de pantalla.

/**
 * conecta un .dropdown con sus opciones. onChange(value) corre al elegir una de ellas.
 * .dropdown-input lleva el valor al formulario y permite marcarlo como obligatorio.
 * setValue permite elegir una opción desde el código, por ejemplo al pulsar el botón de adopción de una tarjeta.
 */
function setupDropdown(root, onChange) {
  const toggle = root.querySelector('.dropdown-toggle');
  const menu = root.querySelector('.dropdown-menu');
  const options = [...menu.querySelectorAll('[role="option"]')];
  const current = root.querySelector('.dropdown-current');
  const input = root.querySelector('.dropdown-input');
  const error = root.parentElement.querySelector('.field-error');
  // texto inicial cuando todavía no se eligió una mascota.
  const placeholder = current.textContent.trim();
  let activeIndex = 0;

  const isOpen = () => root.classList.contains('is-open');
  const selectedIndex = () => options.findIndex((option) => option.getAttribute('aria-selected') === 'true');

  function showError(show) {
    root.classList.toggle('is-invalid', show);
    if (error) error.hidden = !show;
  }

  /** resalta una opción. al bajar desde la última vuelve a la primera, y al subir desde la primera vuelve a la última. */
  function setActive(index) {
    activeIndex = (index + options.length) % options.length;
    options.forEach((option, i) => option.classList.toggle('is-active', i === activeIndex));
    menu.setAttribute('aria-activedescendant', options[activeIndex].id);
  }

  function open() {
    root.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    // abre en la opción elegida o en la primera si todavía no hay ninguna.
    setActive(Math.max(selectedIndex(), 0));
    menu.focus();
  }

  /** cierra la lista. puede devolver el foco al botón, según cómo se haya cerrado. */
  function close(returnFocus = true) {
    root.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }

  /** elige por valor. si el valor está vacío o no figura en la lista, restaura el texto inicial. */
  function setValue(value) {
    const picked = options.find((option) => option.dataset.value === value);
    options.forEach((option) => option.setAttribute('aria-selected', option === picked));
    current.textContent = picked ? picked.textContent.trim() : placeholder;
    current.classList.toggle('is-placeholder', !picked);
    if (input) input.value = picked ? value : '';
    if (picked) showError(false);
  }

  function choose(option) {
    setValue(option.dataset.value);
    close();
    if (onChange) onChange(option.dataset.value);
  }

  toggle.addEventListener('click', () => (isOpen() ? close() : open()));

  // las flechas abren la lista desde el botón cerrado.
  toggle.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });

  menu.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') setActive(activeIndex + 1);
    else if (event.key === 'ArrowUp') setActive(activeIndex - 1);
    else if (event.key === 'Home') setActive(0);
    else if (event.key === 'End') setActive(options.length - 1);
    else if (event.key === 'Enter' || event.key === ' ') choose(options[activeIndex]);
    else if (event.key === 'Escape') {
      // dentro de la ventana de adopción, escape cierra primero la lista.
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') return close(false);
    else return;
    // evita que las flechas y el espacio desplacen la página mientras se recorre el menú.
    event.preventDefault();
  });

  menu.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) choose(option);
  });

  // el mouse y el teclado actualizan la misma opción resaltada.
  menu.addEventListener('mousemove', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) setActive(options.indexOf(option));
  });

  // un clic afuera cierra el menú y deja el foco donde hizo clic la persona.
  document.addEventListener('click', (event) => {
    if (isOpen() && !root.contains(event.target)) close(false);
  });

  if (input) {
    // como el campo real está oculto, el error se muestra al pie del menú, junto al control que la persona usa.
    input.addEventListener('invalid', (event) => {
      event.preventDefault();
      showError(true);
    });
    // form.reset() vacía el valor. se restaura también el texto del botón para que coincida.
    input.form.addEventListener('reset', () => {
      setValue('');
      showError(false);
    });
  }

  setValue(options[selectedIndex()]?.dataset.value ?? '');
  return { setValue };
}

setupDropdown(sortDropdown, (value) => {
  sortValue = value;
  applySort();
});

const adoptDropdown = setupDropdown(adoptRoot);

// selección de mascota para la adopción

// los botones de las tarjetas abren el formulario con esa mascota seleccionada.
document.querySelectorAll('[data-adopt]').forEach((link) => {
  link.addEventListener('click', () => {
    adoptDropdown.setValue(link.dataset.adopt);
  });
});

// envío de los formularios de adopción y contacto
// después de validar los campos, se arma un mensaje para que la persona lo envíe desde whatsapp.

/** devuelve en minúsculas el texto de la opción marcada para incluirlo en el mensaje. */
function choiceText(form, name) {
  return form.querySelector(`input[name="${name}"]:checked`).parentElement.textContent.trim().toLowerCase();
}

const WHATSAPP_MESSAGES = {
  adopcion: (form, data) => [
    `¡Hola! Soy ${data.get('nombre').trim()} y quiero adoptar a ${data.get('mascota')}.`,
    `Viviría en: ${choiceText(form, 'vivienda')}.`,
    `Otros animales: ${choiceText(form, 'otros')}.`,
  ].join('\n'),
  contacto: (form, data) => `¡Hola! Soy ${data.get('nombre').trim()}.\n${data.get('mensaje').trim()}`,
};

document.querySelectorAll('form[data-whatsapp]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();

    // si el número está vacío, el aviso indica contactar por instagram.
    if (!WHATSAPP_NUMBER) {
      showToast('Por ahora escribinos por Instagram a @patitasadelvalle');
      return;
    }

    const text = WHATSAPP_MESSAGES[form.dataset.whatsapp](form, new FormData(form));
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

    // se abre el chat en otra pestaña o en la aplicación. si se bloquea la pestaña, se abre en la actual.
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null;
    else location.href = url;

    // las respuestas quedan escritas por si la persona vuelve sin enviar el mensaje.
    if (form.closest('.modal')) closeModal();
    showToast('Se abrió WhatsApp con tu mensaje. Solo falta tocar enviar.');
  });
});

// los botones de opción se ven como etiquetas. el mensaje de error se coloca debajo del grupo visible.
document.querySelectorAll('.choice-group').forEach((group) => {
  const error = group.querySelector('.field-error');
  const radios = group.querySelectorAll('input[type="radio"]');
  radios.forEach((radio) => {
    radio.addEventListener('invalid', (event) => {
      event.preventDefault();
      error.hidden = false;
    });
    radio.addEventListener('change', () => {
      error.hidden = true;
    });
  });
  radios[0].form.addEventListener('reset', () => {
    error.hidden = true;
  });
});

// escape cierra la ventana que esté abierta.
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.querySelector('.modal:target')) closeModal();
});

// menú para pantallas angostas
// la clase de .navbar controla si el panel de enlaces está abierto.

const navbar = document.querySelector('.navbar');
const menuToggle = navbar.querySelector('.menu-toggle');

function setMenu(open) {
  navbar.classList.toggle('is-menu-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.querySelector('.visually-hidden').textContent = open ? 'Cerrar menú' : 'Abrir menú';
}

menuToggle.addEventListener('click', () => setMenu(!navbar.classList.contains('is-menu-open')));

// al elegir una sección, se cierra el menú para dejarla a la vista.
navbar.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
});

// tocar fuera de la barra de navegación también cierra el menú.
document.addEventListener('click', (event) => {
  if (!navbar.contains(event.target)) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

// tema claro y oscuro

themeToggle.checked = readStorage(STORAGE_THEME, 'light') === 'dark';
themeToggle.addEventListener('change', () => {
  writeStorage(STORAGE_THEME, themeToggle.checked ? 'dark' : 'light');
});

// copia del alias de mercado pago

// tiempo que el botón muestra «copiado» antes de volver a «copiar».
const COPIED_DURATION = 1800;

// el botón existe solo si hay un alias guardado en el panel.
const copyAlias = document.querySelector('.copy-alias');
let copiedTimer;

// cambia el texto y el icono. .is-copied activa la animación de sections.css.
function setCopied(copied) {
  copyAlias.classList.toggle('is-copied', copied);
  copyAlias.querySelector('use').setAttribute('href', copied ? '#i-check' : '#i-copy');
  copyAlias.querySelector('span').textContent = copied ? 'Copiado' : 'Copiar';
}

copyAlias?.addEventListener('click', async () => {
  const alias = copyAlias.dataset.alias;
  try {
    await navigator.clipboard.writeText(alias);
    // se vuelve a aplicar la clase para que otro toque reinicie la animación.
    setCopied(false);
    void copyAlias.offsetWidth;
    setCopied(true);
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => setCopied(false), COPIED_DURATION);
  } catch {
    // si el navegador impide copiar al portapapeles, se selecciona el texto para poder copiarlo manualmente.
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.donate-alias'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    showToast('Mantené apretado el alias para copiarlo');
  }
});

// barra de desplazamiento para escritorio
// base.css oculta la barra original. con pantalla ancha y puntero se dibuja .page-scrollbar.
// el teclado, la rueda y los gestos siguen desplazando la página.

const desktopPointer = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
// tamaño mínimo de la parte que se arrastra para poder agarrarla en páginas largas.
const THUMB_MIN = 40;
// tiempo que queda visible después del último desplazamiento.
const SCROLLBAR_IDLE = 1200;

const scrollbar = document.createElement('div');
scrollbar.className = 'page-scrollbar';
scrollbar.setAttribute('aria-hidden', 'true');
const thumb = document.createElement('div');
thumb.className = 'page-scrollbar-thumb';
scrollbar.append(thumb);

let thumbHeight = 0;
let dragOffset = null;
let idleTimer;
let scrollbarFrame;

// cantidad de página que queda fuera de la ventana, medida en píxeles.
function scrollRange() {
  return document.documentElement.scrollHeight - innerHeight;
}

/** ajusta el tamaño de la parte móvil a la proporción visible de la página y la ubica según la posición actual. */
function updateScrollbar() {
  scrollbarFrame = null;
  const range = scrollRange();
  scrollbar.hidden = range <= 0;
  if (range <= 0) return;
  thumbHeight = Math.max(THUMB_MIN, (innerHeight / document.documentElement.scrollHeight) * innerHeight);
  const top = (scrollY / range) * (innerHeight - thumbHeight);
  thumb.style.height = `${thumbHeight}px`;
  thumb.style.transform = `translateY(${top}px)`;
}

// varios eventos de desplazamiento pueden llegar juntos. se actualiza la barra una vez por cuadro.
function queueScrollbar() {
  if (!scrollbarFrame) scrollbarFrame = requestAnimationFrame(updateScrollbar);
}

// convierte la posición de la parte móvil en una posición dentro de la página.
function scrollToThumb(top, behavior) {
  const ratio = top / (innerHeight - thumbHeight);
  scrollTo({ top: Math.min(Math.max(ratio, 0), 1) * scrollRange(), behavior });
}

function showScrollbar() {
  scrollbar.classList.add('is-visible');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => scrollbar.classList.remove('is-visible'), SCROLLBAR_IDLE);
}

thumb.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  // guarda el punto donde se agarró la barra, para que no salte al empezar a arrastrar.
  dragOffset = event.clientY - thumb.getBoundingClientRect().top;
  thumb.setPointerCapture(event.pointerId);
  scrollbar.classList.add('is-dragging');
});

thumb.addEventListener('pointermove', (event) => {
  if (dragOffset === null) return;
  // instant mueve la página junto al puntero aunque html tenga desplazamiento suave.
  scrollToThumb(event.clientY - dragOffset, 'instant');
});

function endDrag() {
  dragOffset = null;
  scrollbar.classList.remove('is-dragging');
  showScrollbar();
}
thumb.addEventListener('pointerup', endDrag);
thumb.addEventListener('pointercancel', endDrag);

// al hacer clic en la pista vacía, la parte móvil se centra donde se hizo clic.
scrollbar.addEventListener('pointerdown', (event) => {
  if (event.target !== scrollbar || event.button !== 0) return;
  scrollToThumb(event.clientY - thumbHeight / 2, prefersReducedMotion.matches ? 'instant' : 'smooth');
});

addEventListener('scroll', () => {
  queueScrollbar();
  showScrollbar();
}, { passive: true });
addEventListener('resize', queueScrollbar);
// filtrar animales o abrir una pregunta cambia la altura total y requiere volver a medir la barra.
new ResizeObserver(queueScrollbar).observe(document.body);

/** muestra u oculta la barra cuando cambian el ancho disponible o el tipo de puntero. */
function toggleScrollbar() {
  if (desktopPointer.matches) {
    document.body.append(scrollbar);
    updateScrollbar();
  } else {
    scrollbar.remove();
  }
}
desktopPointer.addEventListener('change', toggleScrollbar);

// aplicación inicial de filtros al cargar la página

updateAge();
toggleScrollbar();
