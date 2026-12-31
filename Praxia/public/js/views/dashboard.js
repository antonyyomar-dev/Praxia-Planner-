import { store } from '../store.js';
import {
  esc, icon, todayStr, addDays, startOfWeek, formatDate, colorHex,
  emptyState, parseLocalDate
} from '../ui.js';
import { taskItemHtml, bindTaskActions, openTaskModal, quickAddBar, bindQuickAdd } from '../components.js';

const DOW = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const PEBBLE_HUES = ['#C98B6B', '#98A274', '#86AFC0', '#A794B4', '#D19A90', '#C6A058'];

function jarHtml(tasks, label) {
  const shown = tasks.slice(0, 12);
  const doneCount = shown.filter((t) => t.completed).length;
  const catColor = new Map(store.categories.map((c) => [c.id, c.color]));
  // Posiciones de abajo hacia arriba, dentro del frasco
  const slots = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      slots.push({ x: 64 + col * 31 + (row % 2 ? 7 : 0), y: 140 - row * 27 });
    }
  }
  const pebbles = shown.map((t, i) => {
    const { x, y } = slots[i];
    const color = colorHex(catColor.get(t.category_id)) || PEBBLE_HUES[i % PEBBLE_HUES.length];
    const tilt = (i % 3 - 1) * 14;
    return `<g class="jar-pebble" transform="translate(${x} ${y}) rotate(${tilt})">
      <ellipse rx="14" ry="10.5" fill="${t.completed ? color : '#E8DCC8'}"
        stroke="${t.completed ? 'rgba(51,48,43,.12)' : 'rgba(51,48,43,.18)'}"
        stroke-width="1" ${t.completed ? '' : 'stroke-dasharray="3 2"'} />
      ${t.completed ? '<ellipse cx="-4" cy="-3.5" rx="4.5" ry="2.4" fill="rgba(255,255,255,.42)"/>' : ''}
    </g>`;
  }).join('');

  return `<section class="card panel jar-card">
    <div class="panel-head">
      <h2 class="panel-title">Frasco del día</h2>
      <span class="eyebrow">${esc(label)}</span>
    </div>
    <div class="jar-wrap">
      <svg class="jar-svg" viewBox="0 0 220 176" role="img" aria-label="${doneCount} de ${shown.length} guijarros completados">
        <defs>
          <clipPath id="praxia-jar-clip">
            <path d="M42 54 Q42 46 50 46 H170 Q178 46 178 54 V140 Q178 160 158 160 H62 Q42 160 42 140 Z"/>
          </clipPath>
        </defs>
        <path d="M42 54 Q42 46 50 46 H170 Q178 46 178 54 V140 Q178 160 158 160 H62 Q42 160 42 140 Z"
          fill="rgba(255,255,255,.58)"/>
        <g clip-path="url(#praxia-jar-clip)">${pebbles}</g>
        <path d="M42 54 Q42 46 50 46 H170 Q178 46 178 54 V140 Q178 160 158 160 H62 Q42 160 42 140 Z"
          fill="none" stroke="rgba(51,48,43,.20)" stroke-width="1.5"/>
        <path d="M54 62 V132" stroke="rgba(255,255,255,.75)" stroke-width="3" stroke-linecap="round"/>
        <rect x="36" y="36" width="148" height="13" rx="6.5" fill="#E8DCC8" stroke="rgba(51,48,43,.14)" stroke-width="1"/>
        <rect x="64" y="26" width="92" height="11" rx="5.5" fill="${doneCount && doneCount === shown.length ? '#98A274' : '#C98B6B'}"/>
      </svg>
    </div>
    <div class="jar-caption">
      <strong>${doneCount}/${shown.length}</strong>
      <span>${shown.length ? (doneCount === shown.length ? 'Todas las piedras en su sitio' : 'Cada tarea añade su guijarro') : 'Añade una tarea para empezar'}</span>
    </div>
  </section>`;
}

export function renderDashboard(container, ctx) {
  const today = todayStr();
  const weekStart = startOfWeek(today);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const pending = store.tasks.filter((t) => !t.completed);
  const done = store.tasks.filter((t) => t.completed);
  const todayTasks = store.tasks.filter((t) => t.due_date === today);
  const todayDone = todayTasks.filter((t) => t.completed).length;
  const late = pending.filter((t) => t.due_date && t.due_date < today);
  const weekEnd = addDays(weekStart, 6);
  const weekTasks = store.tasks.filter((t) => t.due_date && t.due_date >= weekStart && t.due_date <= weekEnd);
  const weekDone = weekTasks.filter((t) => t.completed).length;
  const weekPct = weekTasks.length ? Math.round((weekDone / weekTasks.length) * 100) : 0;

  // Tareas prioritarias: vencidas + hoy pendientes + sin fecha urgentes
  const focus = pending
    .filter((t) => !t.due_date || t.due_date <= today)
    .sort((a, b) => {
      const da = a.due_date || '9999-12-31';
      const db = b.due_date || '9999-12-31';
      if (da !== db) return da.localeCompare(db);
      return ({ alta: 0, media: 1, baja: 2 })[a.priority] - ({ alta: 0, media: 1, baja: 2 })[b.priority];
    })
    .slice(0, 8);

  const upcoming = pending
    .filter((t) => t.due_date && t.due_date > today)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 5);

  const activeProjects = store.projects.filter((p) => p.status !== 'finalizado').slice(0, 5);

  const weekCounts = weekDays.map((day) => {
    const list = store.tasks.filter((t) => t.due_date === day);
    return { day, total: list.length, done: list.filter((t) => t.completed).length };
  });
  const maxBar = Math.max(1, ...weekCounts.map((d) => d.total));

  container.innerHTML = `
    <div class="view-head">
      <div>
        <div class="eyebrow" style="margin-bottom:5px">${esc(formatDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</div>
        <h1 class="view-title">Hola, ${esc(store.user.name.split(' ')[0])}</h1>
        <p class="view-desc">${pending.length ? `Tienes ${pending.length} ${pending.length === 1 ? 'tarea pendiente' : 'tareas pendientes'}. Un paso a la vez.` : 'Todo al día. Disfruta del espacio que has creado.'}</p>
      </div>
      <div class="view-actions">
        <button type="button" class="btn" data-new-project>${icon('folder', 15)} Nuevo proyecto</button>
        <button type="button" class="btn btn-primary" data-new-task>${icon('plus', 16)} Nueva tarea</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi color-bruma">
        <div class="kpi-top"><span class="eyebrow">Pendientes</span><span class="kpi-dot"></span></div>
        <div class="kpi-value tabular">${pending.length}</div>
        <div class="kpi-label">En todo tu espacio</div>
      </div>
      <div class="kpi color-salvia">
        <div class="kpi-top"><span class="eyebrow">Completadas hoy</span><span class="kpi-dot"></span></div>
        <div class="kpi-value tabular">${todayDone}<span style="font-size:16px;color:var(--text-faint)">/${todayTasks.length}</span></div>
        <div class="kpi-label">De las programadas hoy</div>
      </div>
      <div class="kpi color-arcilla">
        <div class="kpi-top"><span class="eyebrow">Vencidas</span><span class="kpi-dot"></span></div>
        <div class="kpi-value tabular">${late.length}</div>
        <div class="kpi-label">${late.length ? 'Necesitan atención' : 'Ninguna pendiente'}</div>
      </div>
      <div class="kpi color-arena">
        <div class="kpi-top"><span class="eyebrow">Ritmo semanal</span><span class="kpi-dot"></span></div>
        <div class="kpi-value tabular">${weekPct}%</div>
        <div class="kpi-label">${weekDone} de ${weekTasks.length} tareas de esta semana</div>
      </div>
    </div>

    <div class="mini-week" aria-label="-semana">
      ${weekDays.map((day, i) => {
        const count = store.tasks.filter((t) => t.due_date === day && !t.completed).length;
        return `<button type="button" class="mini-day ${day === today ? 'active is-today' : ''}" data-jump-day="${day}">
          <span class="dow">${DOW[i]}</span>
          <span class="dom tabular">${parseLocalDate(day).getDate()}</span>
          <span class="day-count">${count ? `${count} pend.` : ''}</span>
        </button>`;
      }).join('')}
    </div>

    <div class="dash-grid">
      <section class="card panel">
        <div class="panel-head">
          <div>
            <div class="eyebrow">Enfoque</div>
            <h2 class="panel-title" style="margin-top:2px">Para hoy y lo que urge</h2>
          </div>
          <button type="button" class="panel-link" data-go="tasks">Ver todas →</button>
        </div>
        ${quickAddBar({ defaultDate: today })}
        ${focus.length ? `<div class="task-list" data-task-list>${focus.map((t) => taskItemHtml(t)).join('')}</div>`
          : emptyState('Todo bajo control', 'No tienes tareas pendientes para hoy. Añade una arriba o explora tu calendario.')}
      </section>

      <div>
        ${jarHtml(todayTasks.length ? todayTasks : focus, todayTasks.length ? 'Programadas hoy' : 'Enfoque actual')}

        <section class="card panel">
          <div class="panel-head">
            <h2 class="panel-title">Progreso de proyectos</h2>
            <button type="button" class="panel-link" data-go="projects">Ver →</button>
          </div>
          ${activeProjects.length ? activeProjects.map((p) => {
            const pct = p.total_tasks ? Math.round((p.done_tasks / p.total_tasks) * 100) : 0;
            return `<div class="progress-row color-${esc(p.color)}">
              <div class="progress-meta"><span>${esc(p.name)}</span><span class="tabular">${p.done_tasks}/${p.total_tasks}</span></div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${colorHex(p.color)}"></div></div>
            </div>`;
          }).join('') : `<p class="muted" style="font-size:13px">Aún no tienes proyectos activos.</p>`}
        </section>

        <section class="card panel">
          <div class="panel-head">
            <h2 class="panel-title">Actividad de la semana</h2>
            <span class="eyebrow">${esc(formatDate(weekStart, { day: 'numeric', month: 'short' }))} – ${esc(formatDate(weekEnd, { day: 'numeric', month: 'short' }))}</span>
          </div>
          <div class="week-bars">
            ${weekCounts.map((d, i) => `<div class="week-bar-col ${d.day === today ? 'is-today' : ''}" title="${d.done} completadas de ${d.total}">
              <div class="week-bar" style="height:${Math.max(5, Math.round((d.total / maxBar) * 76))}px;${d.total && d.done === d.total ? 'background:var(--salvia)' : ''}"></div>
              <span>${DOW[i]}</span>
            </div>`).join('')}
          </div>
        </section>

        <section class="card panel">
          <div class="panel-head">
            <h2 class="panel-title">Próximas fechas</h2>
            <button type="button" class="panel-link" data-go="calendar">Calendario →</button>
          </div>
          ${upcoming.length ? `<div style="display:flex;flex-direction:column;gap:8px">
            ${upcoming.map((t) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px">
              <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.title)}</span>
              <span class="pill color-bruma" style="color:var(--bruma)">${esc(formatDate(t.due_date, { day: 'numeric', month: 'short' }))}</span>
            </div>`).join('')}
          </div>` : `<p class="muted" style="font-size:13px">No hay tareas con fecha futura programadas.</p>`}
        </section>
      </div>
    </div>`;

  bindTaskActions(container, { onChanged: () => renderDashboard(container, ctx) });
  bindQuickAdd(container, { defaultDate: today, onSaved: () => renderDashboard(container, ctx) });
  container.querySelector('[data-new-task]').addEventListener('click', () => openTaskModal(null, { onSaved: () => renderDashboard(container, ctx) }));
  container.querySelector('[data-new-project]').addEventListener('click', () => ctx.openProjectModal(null, () => renderDashboard(container, ctx)));
  container.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => ctx.navigate(b.dataset.go)));
  container.querySelectorAll('[data-jump-day]').forEach((b) => b.addEventListener('click', () => ctx.navigate('calendar', { date: b.dataset.jumpDay })));
}
