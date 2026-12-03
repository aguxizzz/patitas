// Interactive extras for the home page (templates/index.html, cards rendered by api/page.js): search, type/age filters, the custom age slider and sort
// dropdown, the choice groups in the forms, the saved theme, toast messages and the desktop scrollbar. Modals stay CSS-only (:target);
// this file only opens/closes them by changing the URL hash.

const STORAGE_THEME = 'patitas-tema';
// The group's WhatsApp, where both forms send their message: set in the panel ("Ajustes") and
// written on <body> by api/page.js, already in wa.me form (549 + area code + number)
const WHATSAPP_NUMBER = document.body.dataset.whatsappNumber;
const TOAST_DURATION = 2500;
// How long the age thumb takes to glide to the nearest whole year
const SNAP_DURATION = 180;

const grid = document.getElementById('animals');
// Snapshot of the HTML order, which is the "Más recientes" order
const cards = [...grid.querySelectorAll('.animal-card')];

const searchInput = document.getElementById('search');
const ageInput = document.getElementById('age');
const ageValue = document.getElementById('age-value');
const sortDropdown = document.getElementById('sort');
const noResults = document.getElementById('no-results');
const resultsCount = document.getElementById('results-count');
const clearButton = document.getElementById('clear-filters');
const themeToggle = document.getElementById('theme-toggle');
// The pet dropdown inside the adoption modal
const adoptRoot = document.getElementById('adopcion-mascota').closest('.dropdown');
const toast = document.getElementById('toast');

// ---------- localStorage helpers ----------
// Private mode or blocked cookies can make localStorage throw, and the page should still work.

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
    // Nothing to do: the change just won't survive a reload
  }
}

// ---------- Small helpers ----------

/** Lowercases and strips accents, so "siames" finds "Siamés". */
function normalize(text) {
  // NFD splits "é" into "e" + an accent mark; the range below is those accent marks
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function closeModal() {
  // "#cerrar" matches no element, so :target stops matching and the modal hides
  location.hash = 'cerrar';
}

let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  // Restart the timer so quick consecutive toasts don't hide each other early
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_DURATION);
}

// ---------- Filters and sorting ----------

function applyFilters() {
  const query = normalize(searchInput.value);
  const type = document.querySelector('input[name="tipo"]:checked').value;
  // The slider moves in hundredths so it feels smooth; the filter only cares about whole years
  const maxAge = Math.round(Number(ageInput.value));
  let visibleCount = 0;

  const label = `${maxAge} ${maxAge === 1 ? 'año' : 'años'}`;
  ageValue.textContent = label;
  ageInput.setAttribute('aria-valuetext', `Hasta ${label}`);

  for (const card of cards) {
    const matchesType = type === 'todas' || card.dataset.type === type;
    const matchesAge = Number(card.dataset.age) <= maxAge;
    // Only the text about the animal (name, breed, age, trait, description): the whole card
    // would also match the button, so "quiero" or "adoptar" returned every card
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

  // On phones the grid is a horizontal carousel; without this a filter could leave it
  // scrolled past the cards that are still visible
  grid.scrollLeft = 0;
}

/** Normalized text of the parts of a card that describe the animal. */
function searchText(card) {
  const parts = card.querySelectorAll('h3, .animal-header p, .animal-trait, .animal-desc');
  return normalize([...parts].map((el) => el.textContent).join(' '));
}

/** Back to every animal: empty search, "Todas" and the full age range. Sorting stays as picked. */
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

// Current order, changed from the sort dropdown below
let sortValue = 'recientes';

function applySort() {
  const sorted = [...cards];
  if (sortValue === 'edad-asc') sorted.sort((a, b) => a.dataset.age - b.dataset.age);
  if (sortValue === 'edad-desc') sorted.sort((a, b) => b.dataset.age - a.dataset.age);

  // append() moves existing nodes, so this reorders the grid without recreating cards
  // (and, unlike the CSS `order` trick, keeps the tab order in sync with what you see)
  grid.append(...sorted);
}

searchInput.addEventListener('input', applyFilters);
document.querySelectorAll('input[name="tipo"]').forEach((radio) => {
  radio.addEventListener('change', applyFilters);
});

// ---------- Age slider ----------

const AGE_MIN = Number(ageInput.min);
const AGE_MAX = Number(ageInput.max);
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let snapFrame;

/** Paints the filled part of the track (Chrome/Safari; Firefox does it alone) and re-filters. */
function updateAge() {
  const fill = ((ageInput.value - AGE_MIN) / (AGE_MAX - AGE_MIN)) * 100;
  ageInput.style.setProperty('--fill', `${fill}%`);
  applyFilters();
}

/** Glides the thumb from where it is to `target` with an ease-out, instead of jumping. */
function snapAge(target) {
  cancelAnimationFrame(snapFrame);
  const from = Number(ageInput.value);
  if (prefersReducedMotion.matches || from === target) {
    ageInput.value = target;
    updateAge();
    return;
  }

  // The clock starts on the first frame: its timestamp can be slightly older than
  // performance.now(), which would make the progress negative and throw the thumb past the target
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

// While dragging the thumb follows the pointer freely; 'change' fires on release
ageInput.addEventListener('input', () => {
  cancelAnimationFrame(snapFrame);
  updateAge();
});
ageInput.addEventListener('change', () => snapAge(Math.round(ageInput.value)));

// With step="0.01" the arrow keys would move a hundredth per press, so the keyboard
// is taken over to move a whole year at a time (with the same glide)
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

// ---------- Custom dropdowns ----------
// Used for the sort order and for the pet in the adoption form. Follows the ARIA "listbox"
// pattern: while open, focus sits on the list and aria-activedescendant tells screen readers
// which option is highlighted.

/**
 * Wires up one .dropdown. `onChange(value)` runs after each pick.
 * If the dropdown has a .dropdown-input, its value goes into the form and its `required`
 * is validated like any field. Returns { setValue } to pick an option from code.
 */
function setupDropdown(root, onChange) {
  const toggle = root.querySelector('.dropdown-toggle');
  const menu = root.querySelector('.dropdown-menu');
  const options = [...menu.querySelectorAll('[role="option"]')];
  const current = root.querySelector('.dropdown-current');
  const input = root.querySelector('.dropdown-input');
  const error = root.parentElement.querySelector('.field-error');
  // Shown while nothing is picked (only the form dropdown starts empty)
  const placeholder = current.textContent.trim();
  let activeIndex = 0;

  const isOpen = () => root.classList.contains('is-open');
  const selectedIndex = () => options.findIndex((option) => option.getAttribute('aria-selected') === 'true');

  function showError(show) {
    root.classList.toggle('is-invalid', show);
    if (error) error.hidden = !show;
  }

  /** Highlights an option; out-of-range indexes wrap around (down from the last goes to the first). */
  function setActive(index) {
    activeIndex = (index + options.length) % options.length;
    options.forEach((option, i) => option.classList.toggle('is-active', i === activeIndex));
    menu.setAttribute('aria-activedescendant', options[activeIndex].id);
  }

  function open() {
    root.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    // Start on the picked option, or the first one if there's none yet
    setActive(Math.max(selectedIndex(), 0));
    menu.focus();
  }

  /** Closes the menu; focus goes back to the button unless the user is already moving elsewhere. */
  function close(returnFocus = true) {
    root.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }

  /** Picks the option with that value; an unknown value ('' included) goes back to the placeholder. */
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

  // Arrow keys on the closed button open the menu, like a native select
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
      // Inside a modal, Escape should close only the menu, not the modal too
      event.stopPropagation();
      close();
    } else if (event.key === 'Tab') return close(false);
    else return;
    // Stops the page from scrolling with the arrows / space
    event.preventDefault();
  });

  menu.addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) choose(option);
  });

  // The mouse and the keyboard share one highlight, so they never point at two options
  menu.addEventListener('mousemove', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) setActive(options.indexOf(option));
  });

  // Clicking anywhere outside closes it without stealing focus from what was clicked
  document.addEventListener('click', (event) => {
    if (isOpen() && !root.contains(event.target)) close(false);
  });

  if (input) {
    // The input is invisible, so the browser's own "fill this field" bubble would point at
    // nothing: cancel it and mark the dropdown with the message under it instead
    input.addEventListener('invalid', (event) => {
      event.preventDefault();
      showError(true);
    });
    // form.reset() empties the input but not the button's text, so sync it back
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

// ---------- Adoption form ----------

// "Quiero adoptarla" buttons leave the pet already chosen in the form
document.querySelectorAll('[data-adopt]').forEach((link) => {
  link.addEventListener('click', () => {
    adoptDropdown.setValue(link.dataset.adopt);
  });
});

// ---------- Forms ----------
// There's no backend for requests: each form becomes a WhatsApp message to the group, written
// for the visitor, who only has to tap send. The submit event only fires once the native
// validation (required, minlength...) passed.

/** Text of the picked chip in a choice group ("Casa con patio"), lowercased to fit mid-sentence. */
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

    // No number saved in the panel yet: point to Instagram instead of opening a broken chat
    if (!WHATSAPP_NUMBER) {
      showToast('Por ahora escribinos por Instagram a @patitasadelvalle');
      return;
    }

    const text = WHATSAPP_MESSAGES[form.dataset.whatsapp](form, new FormData(form));
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;

    // New tab so the page stays open behind it; on phones wa.me hands off to the app.
    // If a popup blocker eats the tab, go there in this one instead of failing silently
    const tab = window.open(url, '_blank');
    if (tab) tab.opener = null;
    else location.href = url;

    // No reset: if they close WhatsApp without sending, the answers are still here to retry
    if (form.closest('.modal')) closeModal();
    showToast('Se abrió WhatsApp con tu mensaje. Solo falta tocar enviar.');
  });
});

// Choice groups (radios styled as chips): the radios are invisible, so the browser's "pick one"
// bubble would point at nothing. Cancel it and show the message under the group instead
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

// Escape closes whichever modal is open
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.querySelector('.modal:target')) closeModal();
});

// ---------- Mobile menu ----------
// On phones the nav links live in a panel under the navbar; the class on .navbar shows it.

const navbar = document.querySelector('.navbar');
const menuToggle = navbar.querySelector('.menu-toggle');

function setMenu(open) {
  navbar.classList.toggle('is-menu-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.querySelector('.visually-hidden').textContent = open ? 'Cerrar menú' : 'Abrir menú';
}

menuToggle.addEventListener('click', () => setMenu(!navbar.classList.contains('is-menu-open')));

// Picking a link scrolls to its section, so the panel shouldn't stay open on top of it
navbar.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => setMenu(false));
});

// A tap anywhere outside the navbar closes it too
document.addEventListener('click', (event) => {
  if (!navbar.contains(event.target)) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

// ---------- Theme ----------

themeToggle.checked = readStorage(STORAGE_THEME, 'light') === 'dark';
themeToggle.addEventListener('change', () => {
  writeStorage(STORAGE_THEME, themeToggle.checked ? 'dark' : 'light');
});

// ---------- Mercado Pago alias ----------

// How long the button says "Copiado" before going back to "Copiar"
const COPIED_DURATION = 1800;

// Only rendered once the owners saved an alias in the panel
const copyAlias = document.querySelector('.copy-alias');
let copiedTimer;

// Swaps the button's icon and label in place; the pop itself is the .is-copied animation in sections.css
function setCopied(copied) {
  copyAlias.classList.toggle('is-copied', copied);
  copyAlias.querySelector('use').setAttribute('href', copied ? '#i-check' : '#i-copy');
  copyAlias.querySelector('span').textContent = copied ? 'Copiado' : 'Copiar';
}

copyAlias?.addEventListener('click', async () => {
  const alias = copyAlias.dataset.alias;
  try {
    await navigator.clipboard.writeText(alias);
    // Off and on again so a second tap mid-animation replays it instead of doing nothing
    setCopied(false);
    void copyAlias.offsetWidth;
    setCopied(true);
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => setCopied(false), COPIED_DURATION);
  } catch {
    // The clipboard API needs https and permission; if it fails, select the alias so a long-press copies it
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.donate-alias'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    showToast('Mantené apretado el alias para copiarlo');
  }
});

// ---------- Page scrollbar (desktop only) ----------
// The native scrollbar is hidden in base.css. With a mouse on a wide screen this draws a thin
// one instead (.page-scrollbar in components.css). It's aria-hidden: keyboard and wheel scrolling still work.

const desktopPointer = matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)');
// Below this the thumb gets hard to grab on very long pages
const THUMB_MIN = 40;
// How long the thumb stays after the last scroll before fading out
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

// How far the page can scroll; 0 or less means it all fits in the window
function scrollRange() {
  return document.documentElement.scrollHeight - innerHeight;
}

/** Sizes the thumb to the visible share of the page and places it at the current scroll. */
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

// Scroll fires many times per frame on some mice; one repaint per frame is enough
function queueScrollbar() {
  if (!scrollbarFrame) scrollbarFrame = requestAnimationFrame(updateScrollbar);
}

// Thumb position (px from the top of the window) to page scroll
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
  // Where inside the thumb it was grabbed, so it doesn't jump to put its top under the pointer
  dragOffset = event.clientY - thumb.getBoundingClientRect().top;
  thumb.setPointerCapture(event.pointerId);
  scrollbar.classList.add('is-dragging');
});

thumb.addEventListener('pointermove', (event) => {
  if (dragOffset === null) return;
  // 'instant' because html has scroll-behavior: smooth, which would make the page lag behind the pointer
  scrollToThumb(event.clientY - dragOffset, 'instant');
});

function endDrag() {
  dragOffset = null;
  scrollbar.classList.remove('is-dragging');
  showScrollbar();
}
thumb.addEventListener('pointerup', endDrag);
thumb.addEventListener('pointercancel', endDrag);

// A click on the empty track jumps there, centering the thumb on the click
scrollbar.addEventListener('pointerdown', (event) => {
  if (event.target !== scrollbar || event.button !== 0) return;
  scrollToThumb(event.clientY - thumbHeight / 2, prefersReducedMotion.matches ? 'instant' : 'smooth');
});

addEventListener('scroll', () => {
  queueScrollbar();
  showScrollbar();
}, { passive: true });
addEventListener('resize', queueScrollbar);
// Filtering the grid or opening the FAQ changes the page height without a scroll or resize
new ResizeObserver(queueScrollbar).observe(document.body);

/** Adds or removes the strip when the window crosses the desktop breakpoint or the mouse changes. */
function toggleScrollbar() {
  if (desktopPointer.matches) {
    document.body.append(scrollbar);
    updateScrollbar();
  } else {
    scrollbar.remove();
  }
}
desktopPointer.addEventListener('change', toggleScrollbar);

// ---------- Initial render ----------

updateAge();
toggleScrollbar();
