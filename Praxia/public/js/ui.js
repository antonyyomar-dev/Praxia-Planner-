export const PALETTE = [
  { id: 'taupe', label: 'Terracota', color: '#C98B6B' },
  { id: 'arcilla', label: 'Arcilla', color: '#D19A90' },
  { id: 'salvia', label: 'Oliva', color: '#98A274' },
  { id: 'bruma', label: 'Bruma', color: '#86AFC0' },
  { id: 'arena', label: 'Arena', color: '#C6A058' },
  { id: 'ciruela', label: 'Ciruela', color: '#A794B4' }
];

export const PRIORITIES = [
  { id: 'alta', label: 'Alta' },
  { id: 'media', label: 'Media' },
  { id: 'baja', label: 'Baja' }
];

export const STATUSES = [
  { id: 'activo', label: 'Activo' },
  { id: 'pausado', label: 'Pausado' },
  { id: 'finalizado', label: 'Finalizado' }
];

export const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.500 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 10v6M14 10v6"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2 2M14 9l2 2"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  tasks: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flag: '<path d="M5 21V4M5 5h13l-2.5 4L18 13H5"/>',
  spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>'
};

export function icon(name, size = 16) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

export function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((s) => s[0]?.toUpperCase() || '').join('');
}

export function colorClass(color) {
  return PALETTE.some((p) => p.id === color) ? `color-${color}` : 'color-taupe';
}

export function colorHex(color) {
  return PALETTE.find((p) => p.id === color)?.color || '#C7B6A3';
}

export function todayStr() {
  return localDate(new Date());
}

export function localDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDate(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(str, n) {
  const d = parseLocalDate(str) || new Date();
  d.setDate(d.getDate() + n);
  return localDate(d);
}

export function startOfWeek(str) {
  const d = parseLocalDate(str) || new Date();
  const day = (d.getDay() + 6) % 7; // lunes = 0
  d.setDate(d.getDate() - day);
  return localDate(d);
}

export function formatDate(str, opts = { day: 'numeric', month: 'short' }) {
  const d = parseLocalDate(str);
  return d ? new Intl.DateTimeFormat('es-ES', opts).format(d) : '';
}

export function formatLongDate(str) {
  return formatDate(str, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function isLate(task) {
  if (task.completed || !task.due_date) return false;
  return task.due_date < todayStr();
}

export function dueLabel(task) {
  if (!task.due_date) return 'Sin fecha';
  const today = todayStr();
  let label;
  if (task.due_date === today) label = 'Hoy';
  else if (task.due_date === addDays(today, 1)) label = 'Mañana';
  else label = formatDate(task.due_date, { day: 'numeric', month: 'short' });
  if (task.due_time) label += ` · ${task.due_time}`;
  return label;
}

export function swatchPicker(name, selected, idPrefix = 'sw') {
  return `<div class="swatch-picker" role="radiogroup" aria-label="Color">
    ${PALETTE.map((p) => `
      <button type="button" class="swatch-option color-${p.id} ${p.id === selected ? 'selected' : ''}"
        data-swatch-input="${name}" data-swatch-value="${p.id}"
        title="${p.label}" aria-label="${p.label}" aria-checked="${p.id === selected}" role="radio"></button>
    `).join('')}
  </div>`;
}

export function bindSwatchPicker(container, onChange) {
  container.querySelectorAll('[data-swatch-input]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = container.querySelector(`input[name="${btn.dataset.swatchInput}"]`);
      container.querySelectorAll(`[data-swatch-input="${btn.dataset.swatchInput}"]`).forEach((b) => {
        b.classList.toggle('selected', b === btn);
        b.setAttribute('aria-checked', b === btn ? 'true' : 'false');
      });
      if (input) input.value = btn.dataset.swatchValue;
      onChange?.(btn.dataset.swatchValue);
    });
  });
}

export function toast(message, type = 'ok') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = document.createElement('div');
  node.className = `toast ${type}`;
  node.textContent = message;
  root.appendChild(node);
  setTimeout(() => {
    node.classList.add('leaving');
    setTimeout(() => node.remove(), 220);
  }, 3400);
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
  document.removeEventListener('keydown', onModalKey);
}

function onModalKey(e) {
  if (e.key === 'Escape') closeModal();
}

/**
 * Abre un modal con contenido HTML mount(container, close).
 */
export function openModal({ title, subtitle = '', body, mount, footer = '', maxWidth }) {
  const root = document.getElementById('modal-root');
  if (!root) return null;
  root.innerHTML = `
    <div class="modal-overlay" data-modal-overlay>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" ${maxWidth ? `style="max-width:${maxWidth}px"` : ''}>
        <div class="modal-head">
          <div>
            <div class="modal-title">${esc(title)}</div>
            ${subtitle ? `<div class="modal-sub">${esc(subtitle)}</div>` : ''}
          </div>
          <button type="button" class="btn btn-icon btn-ghost" data-modal-close aria-label="Cerrar">${icon('close', 18)}</button>
        </div>
        <div class="modal-body">${body || ''}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>
    </div>`;

  const modal = root.querySelector('.modal');
  root.querySelector('[data-modal-close]').addEventListener('click', closeModal);
  root.querySelector('[data-modal-overlay]').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.addEventListener('keydown', onModalKey);
  mount?.(modal, closeModal);
  return modal;
}

export function confirmAction({ title, message, confirmText = 'Eliminar', onConfirm }) {
  openModal({
    title,
    body: `<p style="color:var(--text-soft);font-size:13.5px;line-height:1.65">${esc(message)}</p>`,
    footer: `<button type="button" class="btn" data-cancel>Cancelar</button>
             <button type="button" class="btn btn-danger" data-confirm>${esc(confirmText)}</button>`,
    mount(modal, close) {
      modal.querySelector('[data-cancel]').addEventListener('click', close);
      modal.querySelector('[data-confirm]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner"></span>';
        try {
          await onConfirm();
          close();
        } catch (err) {
          toast(err.message || 'No se pudo completar la acción.', 'error');
          btn.disabled = false;
          btn.textContent = confirmText;
        }
      });
    }
  });
}

export function emptyState(title, text, actionHtml = '') {
  return `<div class="empty-state">
    <div class="empty-mark"></div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${actionHtml}
  </div>`;
}

export function withLoading(btn, label = 'Guardando…') {
  const prev = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> ${esc(label)}`;
  return () => {
    btn.disabled = false;
    btn.innerHTML = prev;
  };
}

export function showFieldError(form, message) {
  let alert = form.querySelector('.auth-alert');
  if (!alert) {
    alert = document.createElement('div');
    alert.className = 'auth-alert';
    alert.style.marginBottom = '16px';
    form.prepend(alert);
  }
  alert.textContent = message;
  alert.classList.remove('ok');
}
