import { store } from '../store.js';
import {
  esc, icon, todayStr, localDate, parseLocalDate, addDays, colorHex,
  emptyState
} from '../ui.js';
import { taskItemHtml, bindTaskActions, openTaskModal, quickAddBar, bindQuickAdd } from '../components.js';

const DOW = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

let selectedDate = todayStr();
let cursor = parseLocalDate(selectedDate);

export function setCalendarDate(date) {
  selectedDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayStr();
  cursor = parseLocalDate(selectedDate);
}

export function renderCalendar(container) {
  const today = todayStr();
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const gridStart = addDays(localDate(first), -((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const monthLabel = `${MONTHS[month]} ${year}`;
  const dayTasks = store.tasks.filter((t) => t.due_date === selectedDate);

  container.innerHTML = `
    <div class="view-head">
      <div>
        <div class="eyebrow" style="margin-bottom:5px">Agenda</div>
        <h1 class="view-title">Calendario de actividades</h1>
        <p class="view-desc">Visualiza tus fechas límite y planifica cada día.</p>
      </div>
      <div class="view-actions">
        <button type="button" class="btn" data-today>Ir a hoy</button>
        <button type="button" class="btn btn-primary" data-new-task>${icon('plus', 16)} Nueva tarea</button>
      </div>
    </div>

    <div class="calendar-layout">
      <section class="card panel">
        <div class="cal-head">
          <div class="cal-month">${esc(monthLabel)}</div>
          <div class="cal-nav">
            <button type="button" class="btn btn-icon" data-cal-prev aria-label="Mes anterior">${icon('left', 16)}</button>
            <button type="button" class="btn btn-sm" data-cal-today>Hoy</button>
            <button type="button" class="btn btn-icon" data-cal-next aria-label="Mes siguiente">${icon('right', 16)}</button>
          </div>
        </div>
        <div class="cal-grid">
          ${DOW.map((d) => `<div class="cal-dow">${d}</div>`).join('')}
          ${days.map((day) => {
            const list = store.tasks.filter((t) => t.due_date === day);
            const d = parseLocalDate(day);
            return `<button type="button" class="cal-cell ${d.getMonth() !== month ? 'outside' : ''} ${day === today ? 'is-today' : ''} ${day === selectedDate ? 'selected' : ''}" data-cal-day="${day}">
              <span class="cal-num tabular">${d.getDate()}</span>
              ${list.slice(0, 2).map((t) => `<span class="cal-chip ${t.completed ? 'done' : ''}" style="--swatch:${colorHex(t.category_color || t.project_color || 'taupe')};" title="${esc(t.title)}">${esc(t.title)}</span>`).join('')}
              ${list.length > 2 ? `<span class="cal-more">+${list.length - 2} más</span>` : ''}
            </button>`;
          }).join('')}
        </div>
      </section>

      <aside>
        <section class="card panel" data-day-panel>
          <div class="panel-head">
            <div>
              <div class="eyebrow">Actividades del día</div>
              <h2 class="panel-title" style="margin-top:3px;text-transform:capitalize">${esc(new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseLocalDate(selectedDate)))}</h2>
            </div>
          </div>
          ${quickAddBar({ defaultDate: selectedDate })}
          <div data-day-tasks></div>
        </section>
      </aside>
    </div>`;

  const dayRegion = container.querySelector('[data-day-tasks]');
  function renderDay() {
    dayRegion.innerHTML = dayTasks.length
      ? `<div class="task-list" data-task-list>${dayTasks.map((t) => taskItemHtml(t, { showDate: false })).join('')}</div>
         <div class="muted" style="font-size:12px;margin-top:12px">${dayTasks.filter((t) => t.completed).length} de ${dayTasks.length} completadas</div>`
      : emptyState('Día libre', 'No hay actividades programadas para esta fecha.',
          `<button type="button" class="btn btn-primary btn-sm" style="margin-top:10px" data-add-for-day>${icon('plus', 14)} Añadir actividad</button>`);
    dayRegion.querySelector('[data-add-for-day]')?.addEventListener('click', () => {
      openTaskModal(null, { defaultDate: selectedDate, onSaved: () => renderCalendar(container) });
    });
  }
  renderDay();

  bindTaskActions(container, { onChanged: () => renderCalendar(container) });
  bindQuickAdd(container, { defaultDate: selectedDate, onSaved: () => renderCalendar(container) });

  container.querySelector('[data-new-task]').addEventListener('click', () => {
    openTaskModal(null, { defaultDate: selectedDate, onSaved: () => renderCalendar(container) });
  });
  container.querySelector('[data-cal-prev]').addEventListener('click', () => {
    cursor = new Date(year, month - 1, 1);
    renderCalendar(container);
  });
  container.querySelector('[data-cal-next]').addEventListener('click', () => {
    cursor = new Date(year, month + 1, 1);
    renderCalendar(container);
  });
  const jumpToday = () => { setCalendarDate(today); renderCalendar(container); };
  container.querySelector('[data-cal-today]').addEventListener('click', jumpToday);
  container.querySelector('[data-today]').addEventListener('click', jumpToday);

  container.querySelectorAll('[data-cal-day]').forEach((cell) => {
    cell.addEventListener('click', () => {
      selectedDate = cell.dataset.calDay;
      cursor = parseLocalDate(selectedDate);
      renderCalendar(container);
    });
  });
}
