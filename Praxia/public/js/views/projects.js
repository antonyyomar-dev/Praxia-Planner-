import { store } from '../store.js';
import {
  esc, icon, todayStr, formatDate, colorHex, swatchPicker, bindSwatchPicker,
  emptyState, openModal, withLoading, toast, confirmAction, STATUSES
} from '../ui.js';
import { taskItemHtml, bindTaskActions, openTaskModal } from '../components.js';

export function openProjectModal(project = null, onSaved) {
  const isEdit = Boolean(project);
  const v = project || { color: 'taupe', status: 'activo' };
  openModal({
    title: isEdit ? 'Editar proyecto' : 'Nuevo proyecto',
    subtitle: isEdit ? 'Actualiza la información de tu proyecto.' : 'Agrupa tareas alrededor de un objetivo.',
    body: `
      <form id="project-form" novalidate>
        <div class="field" data-field="name" style="margin-bottom:14px">
          <label class="field-label" for="prj-name">Nombre</label>
          <input class="input" id="prj-name" name="name" maxlength="100" required
            placeholder="Ej. Rediseño de mi portafolio" value="${esc(v.name || '')}">
          <div class="field-error" data-error="name"></div>
        </div>
        <div class="field" style="margin-bottom:14px">
          <label class="field-label" for="prj-desc">Descripción (opcional)</label>
          <textarea class="textarea" id="prj-desc" name="description" maxlength="1000"
            placeholder="¿Qué quieres conseguir con este proyecto?">${esc(v.description || '')}</textarea>
        </div>
        <div class="form-grid" style="margin-bottom:14px">
          <div class="field">
            <label class="field-label" for="prj-deadline">Fecha límite (opcional)</label>
            <input class="input" id="prj-deadline" name="deadline" type="date" value="${esc(v.deadline || '')}">
          </div>
          <div class="field">
            <label class="field-label" for="prj-status">Estado</label>
            <select class="select" id="prj-status" name="status">
              ${STATUSES.map((s) => `<option value="${s.id}" ${(v.status || 'activo') === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Color</label>
          <input type="hidden" name="color" value="${esc(v.color || 'taupe')}">
          ${swatchPicker('color', v.color || 'taupe')}
        </div>
        <div data-error-global></div>
        <div class="modal-foot">
          <button type="button" class="btn" data-cancel>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Crear proyecto'} ${icon('check', 15)}</button>
        </div>
      </form>`,
    mount(modal, close) {
      const form = modal.querySelector('#project-form');
      bindSwatchPicker(modal, () => {});
      modal.querySelector('[data-cancel]').addEventListener('click', close);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        const errBox = form.querySelector('[data-error-global]');
        errBox.innerHTML = '';
        form.querySelector('[data-error="name"]').textContent = '';
        form.querySelector('[data-field="name"]').classList.remove('had-error');
        if (!name) {
          form.querySelector('[data-error="name"]').textContent = 'El nombre es obligatorio.';
          form.querySelector('[data-field="name"]').classList.add('had-error');
          return;
        }
        const payload = {
          name,
          description: String(fd.get('description') || ''),
          deadline: String(fd.get('deadline') || '') || null,
          status: String(fd.get('status') || 'activo'),
          color: String(fd.get('color') || 'taupe')
        };
        const btn = form.querySelector('button[type="submit"]');
        const restore = withLoading(btn, 'Guardando…');
        try {
          if (isEdit) await store.updateProject(project.id, payload);
          else await store.createProject(payload);
          toast(isEdit ? 'Proyecto actualizado.' : 'Proyecto creado.');
          close();
          onSaved?.();
        } catch (err) {
          errBox.innerHTML = `<div class="auth-alert" style="margin-top:12px">${esc(err.message)}</div>`;
          restore();
        }
      });
    }
  });
}

function openProjectDetail(project, onChanged) {
  const modal = openModal({
    title: project.name,
    subtitle: project.description || 'Tareas de este proyecto',
    body: `<div data-prj-meta></div>
           <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:6px 0 4px">
             <div class="eyebrow">Tareas del proyecto</div>
             <button type="button" class="btn btn-primary btn-sm" data-add-task>${icon('plus', 14)} Añadir tarea</button>
           </div>
           <div data-prj-tasks></div>`,
    footer: `<button type="button" class="btn" data-close>Cerrar</button>`,
    mount(m, close) {
      m.querySelector('[data-close]').addEventListener('click', close);
      const meta = m.querySelector('[data-prj-meta]');
      const list = m.querySelector('[data-prj-tasks]');

      function renderBody() {
        const fresh = store.projects.find((p) => p.id === project.id) || project;
        const pct = fresh.total_tasks ? Math.round((fresh.done_tasks / fresh.total_tasks) * 100) : 0;
        const tasks = store.tasks.filter((t) => t.project_id === fresh.id);
        meta.innerHTML = `
          <div class="task-meta" style="margin-bottom:16px">
            <span class="pill status-active">${esc(fresh.status)}</span>
            ${fresh.deadline ? `<span class="pill color-bruma" style="color:var(--bruma)">${icon('calendar', 12)} ${esc(formatDate(fresh.deadline, { day: 'numeric', month: 'short', year: 'numeric' }))}</span>` : ''}
            <span class="pill">${fresh.done_tasks}/${fresh.total_tasks} completadas · ${pct}%</span>
          </div>
          <div class="progress-track" style="margin-bottom:14px;background:rgba(16,14,12,.45)">
            <div class="progress-fill" style="width:${pct}%;background:${colorHex(fresh.color)}"></div>
          </div>`;
        list.innerHTML = tasks.length
          ? `<div class="task-list" data-task-list>${tasks.map((t) => taskItemHtml(t, { showProject: false })).join('')}</div>`
          : emptyState('Sin tareas todavía', 'Añade la primera tarea a este proyecto.');
      }
      renderBody();
      bindTaskActions(m, { onChanged: () => { renderBody(); onChanged?.(); } });
      m.querySelector('[data-add-task]').addEventListener('click', () => {
        openTaskModal(null, { defaultProjectId: project.id, onSaved: () => { renderBody(); onChanged?.(); } });
      });
    }
  });
  return modal;
}

let projectFilter = 'todos';

export function resetProjectFilter() {
  projectFilter = 'todos';
}

export function setProjectFilter(value) {
  if (['todos', 'activos'].includes(value)) projectFilter = value;
}

export function getProjectFilter() {
  return projectFilter;
}

export function renderProjects(container) {
  const today = todayStr();

  container.innerHTML = `
    <div class="view-head">
      <div>
        <div class="eyebrow" style="margin-bottom:5px">Objetivos</div>
        <h1 class="view-title">Proyectos</h1>
        <p class="view-desc">Agrupa tus tareas por iniciativa y sigue su avance.</p>
      </div>
      <div class="view-actions">
        <button type="button" class="btn btn-primary" data-new-project>${icon('plus', 16)} Nuevo proyecto</button>
      </div>
    </div>
    <div class="projects-grid" data-projects></div>`;

  const grid = container.querySelector('[data-projects]');

  function update() {
    const visible = projectFilter === 'activos'
      ? store.projects.filter((p) => p.status !== 'finalizado')
      : store.projects;
    grid.innerHTML = visible.map((p) => {
      const pct = p.total_tasks ? Math.round((p.done_tasks / p.total_tasks) * 100) : 0;
      const late = p.deadline && p.deadline < today && p.status !== 'finalizado';
      return `<article class="project-card color-${esc(p.color)}">
        <div class="project-head">
          <div>
            <div class="eyebrow" style="margin-bottom:5px">${esc(p.status)}</div>
            <h2 class="project-title">${esc(p.name)}</h2>
          </div>
          <div class="task-actions">
            <button type="button" class="btn btn-icon btn-ghost" data-prj-edit="${p.id}" title="Editar proyecto" aria-label="Editar proyecto">${icon('edit', 15)}</button>
            <button type="button" class="btn btn-icon btn-ghost" data-prj-delete="${p.id}" title="Eliminar proyecto" aria-label="Eliminar proyecto">${icon('trash', 15)}</button>
          </div>
        </div>
        <p class="project-desc">${esc(p.description || 'Sin descripción. Abre el proyecto para añadir tareas y detalles.')}</p>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="project-meta">${p.done_tasks} de ${p.total_tasks} tareas · ${pct}%</div>
        <div class="project-foot">
          <span class="pill ${late ? 'status-late' : ''}">${p.deadline ? `${icon('calendar', 12)} ${esc(formatDate(p.deadline, { day: 'numeric', month: 'short' }))}${late ? ' · Vencido' : ''}` : 'Sin fecha límite'}</span>
          <button type="button" class="btn btn-sm" data-prj-open="${p.id}">Abrir →</button>
        </div>
      </article>`;
    }).join('') + `
      <button type="button" class="add-tile" data-new-project-tile>
        <span class="plus">+</span>
        <span>Crear un proyecto</span>
      </button>`;
  }
  update();

  const refresh = () => { update(); bind(); };
  function bind() {
    container.querySelector('[data-new-project]').addEventListener('click', () => openProjectModal(null, refresh));
    container.querySelector('[data-new-project-tile]').addEventListener('click', () => openProjectModal(null, refresh));
    container.querySelectorAll('[data-prj-open]').forEach((b) => b.addEventListener('click', () => {
      const p = store.projects.find((x) => x.id === Number(b.dataset.prjOpen));
      if (p) openProjectDetail(p, refresh);
    }));
    container.querySelectorAll('[data-prj-edit]').forEach((b) => b.addEventListener('click', () => {
      const p = store.projects.find((x) => x.id === Number(b.dataset.prjEdit));
      if (p) openProjectModal(p, refresh);
    }));
    container.querySelectorAll('[data-prj-delete]').forEach((b) => b.addEventListener('click', () => {
      const p = store.projects.find((x) => x.id === Number(b.dataset.prjDelete));
      if (!p) return;
      confirmAction({
        title: 'Eliminar proyecto',
        message: `¿Eliminar «${p.name}»? Sus tareas se conservarán sin proyecto asignado.`,
        onConfirm: async () => {
          await store.deleteProject(p.id);
          toast('Proyecto eliminado.');
          refresh();
        }
      });
    }));
  }
  bind();
}
