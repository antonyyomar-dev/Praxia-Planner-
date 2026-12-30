import { store } from '../store.js';
import { esc, icon, todayStr, emptyState, colorHex } from '../ui.js';
import { taskItemHtml, bindTaskActions, openTaskModal, quickAddBar, bindQuickAdd } from '../components.js';

const filters = {
  status: 'pendientes',
  q: '',
  priority: '',
  categoryId: '',
  projectId: ''
};

function filteredTasks() {
  const q = filters.q.trim().toLowerCase();
  return store.tasks.filter((t) => {
    if (filters.status === 'pendientes' && t.completed) return false;
    if (filters.status === 'completadas' && !t.completed) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.categoryId && String(t.category_id) !== filters.categoryId) return false;
    if (filters.projectId && String(t.project_id) !== filters.projectId) return false;
    if (q && !`${t.title} ${t.description || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function renderTasks(container, ctx) {
  const today = todayStr();

  container.innerHTML = `
    <div class="view-head">
      <div>
        <div class="eyebrow" style="margin-bottom:5px">Organización</div>
        <h1 class="view-title">Todas tus tareas</h1>
        <p class="view-desc">Filtra, prioriza y marca lo que ya está hecho.</p>
      </div>
      <div class="view-actions">
        <button type="button" class="btn btn-primary" data-new-task>${icon('plus', 16)} Nueva tarea</button>
      </div>
    </div>

    <div class="tasks-layout">
      <div>
        ${quickAddBar({})}
        <div class="filters-bar">
          <div class="search-wrap">
            <span class="search-glyph">${icon('search', 15)}</span>
            <input class="input" type="search" data-filter="q" value="${esc(filters.q)}" placeholder="Buscar por título o descripción…" aria-label="Buscar tareas">
          </div>
          <select class="select" data-filter="priority" aria-label="Filtrar por prioridad">
            <option value="">Todas las prioridades</option>
            <option value="alta" ${filters.priority === 'alta' ? 'selected' : ''}>Alta</option>
            <option value="media" ${filters.priority === 'media' ? 'selected' : ''}>Media</option>
            <option value="baja" ${filters.priority === 'baja' ? 'selected' : ''}>Baja</option>
          </select>
          <select class="select" data-filter="categoryId" aria-label="Filtrar por categoría">
            <option value="">Todas las categorías</option>
            ${store.categories.map((c) => `<option value="${c.id}" ${filters.categoryId === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <select class="select" data-filter="projectId" aria-label="Filtrar por proyecto">
            <option value="">Todos los proyectos</option>
            ${store.projects.map((p) => `<option value="${p.id}" ${filters.projectId === String(p.id) ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
        <div class="filter-chips">
          ${[
            ['pendientes', 'Pendientes'],
            ['completadas', 'Finalizadas'],
            ['todas', 'Todas']
          ].map(([id, label]) => `<button type="button" class="chip-btn ${filters.status === id ? 'active' : ''}" data-status="${id}">${label}</button>`).join('')}
          <span data-clear-slot style="margin-left:auto"></span>
        </div>
        <div data-tasks-region></div>
      </div>

      <aside>
        <div class="side-note">
          <div class="eyebrow" style="margin-bottom:10px">Resumen</div>
          <h3>Tu avance</h3>
          <div data-stats></div>
        </div>
        <div class="side-note">
          <div class="eyebrow" style="margin-bottom:10px">Por categoría</div>
          <h3>Pendientes</h3>
          <div data-cat-stats></div>
        </div>
      </aside>
    </div>`;

  const region = container.querySelector('[data-tasks-region]');
  const stats = container.querySelector('[data-stats]');
  const catStats = container.querySelector('[data-cat-stats]');
  const clearSlot = container.querySelector('[data-clear-slot]');

  function update() {
    const list = filteredTasks();
    const hasFilters = Boolean(filters.q || filters.priority || filters.categoryId || filters.projectId);
    clearSlot.innerHTML = hasFilters
      ? `<button type="button" class="chip-btn" data-clear-filters>Limpiar filtros</button>` : '';
    const pending = store.tasks.filter((t) => !t.completed);
    const done = store.tasks.filter((t) => t.completed);
    const late = pending.filter((t) => t.due_date && t.due_date < today);
    const todayCount = pending.filter((t) => t.due_date === today).length;
    const pct = store.tasks.length ? Math.round((done.length / store.tasks.length) * 100) : 0;

    region.innerHTML = list.length
      ? `<div class="task-list" data-task-list>${list.map((t) => taskItemHtml(t)).join('')}</div>
         <div class="muted" style="font-size:12px;margin-top:12px">${list.length} ${list.length === 1 ? 'tarea mostrada' : 'tareas mostradas'} de ${store.tasks.length}</div>`
      : emptyState(
          filters.status === 'pendientes' && !filters.q && !filters.priority && !filters.categoryId && !filters.projectId
            ? 'No tienes tareas pendientes'
            : 'Sin resultados',
          'Prueba con otros filtros o añade una nueva tarea para comenzar.',
          `<button type="button" class="btn btn-primary btn-sm" style="margin-top:10px" data-empty-add>${icon('plus', 14)} Nueva tarea</button>`
        );

    stats.innerHTML = `
      <div class="side-stat"><span>Pendientes</span><strong class="tabular">${pending.length}</strong></div>
      <div class="side-stat"><span>Para hoy</span><strong class="tabular" style="color:var(--bruma)">${todayCount}</strong></div>
      <div class="side-stat"><span>Vencidas</span><strong class="tabular" style="color:${late.length ? 'var(--danger)' : 'inherit'}">${late.length}</strong></div>
      <div class="side-stat"><span>Finalizadas</span><strong class="tabular" style="color:var(--salvia)">${done.length}</strong></div>
      <div class="side-stat"><span>Progreso total</span><strong class="tabular">${pct}%</strong></div>`;

    catStats.innerHTML = store.categories.length
      ? store.categories.map((c) => `<div class="side-stat">
          <span style="display:flex;align-items:center;gap:7px"><span style="width:7px;height:7px;border-radius:50%;background:${colorHex(c.color)}"></span>${esc(c.name)}</span>
          <strong class="tabular">${c.pending_tasks || 0}</strong>
        </div>`).join('')
      : `<p class="muted" style="font-size:12.5px">Sin categorías todavía.</p>`;

    region.querySelector('[data-empty-add]')?.addEventListener('click', () => openTaskModal(null, { onSaved: update }));
  }

  bindTaskActions(container, { onChanged: update });
  bindQuickAdd(container, { onSaved: update });
  container.querySelector('[data-new-task]').addEventListener('click', () => openTaskModal(null, { onSaved: update }));

  container.querySelectorAll('[data-filter]').forEach((input) => {
    const ev = input.tagName === 'SELECT' ? 'change' : 'input';
    input.addEventListener(ev, () => {
      filters[input.dataset.filter] = input.value;
      update();
      syncChips();
    });
  });

  function syncChips() {
    container.querySelectorAll('[data-status]').forEach((b) => b.classList.toggle('active', b.dataset.status === filters.status));
  }

  function clearFilters() {
    filters.q = '';
    filters.priority = '';
    filters.categoryId = '';
    filters.projectId = '';
    container.querySelector('[data-filter="q"]').value = '';
    container.querySelector('[data-filter="priority"]').value = '';
    container.querySelector('[data-filter="categoryId"]').value = '';
    container.querySelector('[data-filter="projectId"]').value = '';
    update();
  }

  container.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    filters.status = b.dataset.status;
    syncChips();
    update();
  }));
  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear-filters]')) clearFilters();
  });

  update();
}

export function setTaskStatusFilter(status) {
  if (['pendientes', 'completadas', 'todas'].includes(status)) filters.status = status;
}

export function getTaskStatusFilter() {
  return filters.status;
}

export function resetTaskFilters() {
  filters.status = 'pendientes';
  filters.q = '';
  filters.priority = '';
  filters.categoryId = '';
  filters.projectId = '';
}
