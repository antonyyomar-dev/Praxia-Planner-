import { store } from '../store.js';
import {
  esc, icon, todayStr, addDays, startOfWeek, formatDate, colorHex,
  emptyState, parseLocalDate
} from '../ui.js';
import { taskItemHtml, bindTaskActions, openTaskModal, quickAddBar, bindQuickAdd } from '../components.js';

const DOW = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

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
