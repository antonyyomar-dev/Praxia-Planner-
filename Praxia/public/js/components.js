import { store } from './store.js';
import {
  esc, icon, PRIORITIES, dueLabel, isLate,
  colorHex, openModal, withLoading, toast, confirmAction, todayStr
} from './ui.js';

export function taskItemHtml(task, { showProject = true, showDate = true } = {}) {
  const cat = store.categories.find((c) => c.id === task.category_id);
  const late = isLate(task);
  return `<article class="task-item ${task.completed ? 'done' : ''}" data-task-id="${task.id}">
    <button type="button" class="task-check" data-task-toggle="${task.id}"
      aria-label="${task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}"
      title="${task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}">${icon('check', 13)}</button>
    <div class="task-main">
      <div class="task-title">${esc(task.title)}</div>
      ${task.description ? `<div class="task-desc">${esc(task.description)}</div>` : ''}
      <div class="task-meta">
        <span class="pill priority-${esc(task.priority)}"><span class="dot"></span>${esc(task.priority[0].toUpperCase() + task.priority.slice(1))}</span>
        ${cat ? `<span class="pill color-${esc(cat.color)}" style="color:${colorHex(cat.color)}"><span class="dot"></span>${esc(cat.name)}</span>` : ''}
        ${showProject && task.project_name ? `<span class="meta-item">${icon('folder', 12)} ${esc(task.project_name)}</span>` : ''}
        ${showDate ? `<span class="meta-item ${late ? 'is-late' : ''}">${icon('clock', 12)} ${esc(dueLabel(task))}${late ? ' · Vencida' : ''}</span>` : ''}
        ${task.completed ? `<span class="pill status-done">Completada</span>` : ''}
      </div>
    </div>
    <div class="task-actions">
      <button type="button" class="btn btn-icon btn-ghost" data-task-edit="${task.id}" title="Editar tarea" aria-label="Editar tarea">${icon('edit', 15)}</button>
      <button type="button" class="btn btn-icon btn-ghost" data-task-delete="${task.id}" title="Eliminar tarea" aria-label="Eliminar tarea">${icon('trash', 15)}</button>
    </div>
  </article>`;
}

export function bindTaskActions(container, { onChanged } = {}) {
  // Un solo manejador por contenedor: las vistas se vuelven a pintar sobre el mismo nodo
  container.removeEventListener('click', container.taskHandler);
  container.taskHandler = async (e) => {
    const toggle = e.target.closest('[data-task-toggle]');
    if (toggle) {
      const id = Number(toggle.dataset.taskToggle);
      const task = store.tasks.find((t) => t.id === id);
      if (!task) return;
      toggle.disabled = true;
      try {
        await store.toggleTask(task);
        toast(task.completed ? '¡Tarea completada!' : 'Tarea marcada como pendiente.');
        onChanged?.();
      } catch (err) {
        toast(err.message, 'error');
        toggle.disabled = false;
      }
      return;
    }

    const edit = e.target.closest('[data-task-edit]');
    if (edit) {
      const task = store.tasks.find((t) => t.id === Number(edit.dataset.taskEdit));
      if (task) openTaskModal(task, { onSaved: onChanged });
      return;
    }

    const del = e.target.closest('[data-task-delete]');
    if (del) {
      const task = store.tasks.find((t) => t.id === Number(del.dataset.taskDelete));
      if (!task) return;
      confirmAction({
        title: 'Eliminar tarea',
        message: `¿Eliminar «${task.title}»? Esta acción no se puede deshacer.`,
        onConfirm: async () => {
          await store.deleteTask(task.id);
          toast('Tarea eliminada.');
          onChanged?.();
        }
      });
    }
  };
  container.addEventListener('click', container.taskHandler);
}

export function openTaskModal(task = null, { defaultDate = '', defaultProjectId = '', defaultCategoryId = '', onSaved } = {}) {
  const isEdit = Boolean(task);
  const v = task || {};
  const body = `
    <form id="task-form" novalidate>
      <div class="field" data-field="title" style="margin-bottom:14px">
        <label class="field-label" for="task-title">Título</label>
        <input class="input" id="task-title" name="title" required maxlength="160"
          placeholder="¿Qué necesitas hacer?" value="${esc(v.title || '')}">
        <div class="field-error" data-error="title"></div>
      </div>
      <div class="field" style="margin-bottom:14px">
        <label class="field-label" for="task-desc">Descripción (opcional)</label>
        <textarea class="textarea" id="task-desc" name="description" maxlength="2000"
          placeholder="Añade detalles o notas…">${esc(v.description || '')}</textarea>
      </div>
      <div class="form-grid" style="margin-bottom:14px">
        <div class="field">
          <label class="field-label" for="task-date">Fecha límite</label>
          <input class="input" id="task-date" name="due_date" type="date" value="${esc(v.due_date ?? defaultDate)}">
        </div>
        <div class="field">
          <label class="field-label" for="task-time">Hora (opcional)</label>
          <input class="input" id="task-time" name="due_time" type="time" value="${esc(v.due_time || '')}">
        </div>
        <div class="field">
          <label class="field-label" for="task-priority">Prioridad</label>
          <select class="select" id="task-priority" name="priority">
            ${PRIORITIES.map((p) => `<option value="${p.id}" ${(v.priority || 'media') === p.id ? 'selected' : ''}>${p.label}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="task-category">Categoría</label>
          <select class="select" id="task-category" name="category_id">
            <option value="">Sin categoría</option>
            ${store.categories.map((c) => `<option value="${c.id}" ${Number(v.category_id ?? defaultCategoryId) === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field span-2">
          <label class="field-label" for="task-project">Proyecto</label>
          <select class="select" id="task-project" name="project_id">
            <option value="">Sin proyecto</option>
            ${store.projects.map((p) => `<option value="${p.id}" ${Number(v.project_id ?? defaultProjectId) === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div data-error-global></div>
      <div class="modal-foot" style="margin-top:8px">
        <button type="button" class="btn" data-cancel>Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Crear tarea'} ${icon('check', 15)}</button>
      </div>
    </form>`;

  openModal({
    title: isEdit ? 'Editar tarea' : 'Nueva tarea',
    subtitle: isEdit ? 'Actualiza los detalles de tu actividad.' : 'Añade una actividad a tu plan.',
    body,
    mount(modal, close) {
      const form = modal.querySelector('#task-form');
      modal.querySelector('[data-cancel]').addEventListener('click', close);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const errBox = form.querySelector('[data-error-global]');
        errBox.innerHTML = '';
        form.querySelector('[data-error="title"]').textContent = '';
        form.querySelector('[data-field="title"]').classList.remove('had-error');
        if (!title) {
          form.querySelector('[data-error="title"]').textContent = 'El título es obligatorio.';
          form.querySelector('[data-field="title"]').classList.add('had-error');
          return;
        }
        const payload = {
          title,
          description: String(fd.get('description') || ''),
          due_date: String(fd.get('due_date') || '') || null,
          due_time: String(fd.get('due_time') || '') || null,
          priority: String(fd.get('priority') || 'media'),
          category_id: String(fd.get('category_id') || '') || null,
          project_id: String(fd.get('project_id') || '') || null
        };
        const btn = form.querySelector('button[type="submit"]');
        const restore = withLoading(btn, 'Guardando…');
        try {
          if (isEdit) await store.updateTask(task.id, payload);
          else await store.createTask(payload);
          toast(isEdit ? 'Tarea actualizada.' : 'Tarea creada.');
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

export function quickAddBar({ defaultDate = '', onSaved } = {}) {
  return `<form class="quick-add card" data-quick-add style="display:flex;gap:9px;padding:10px 12px;margin-bottom:16px;align-items:center">
    <button type="button" class="btn btn-primary btn-sm" data-quick-modal title="Añadir con todos los detalles">${icon('plus', 15)}</button>
    <input class="input" name="title" placeholder="Añadir una tarea rápida…" maxlength="160" style="border:none;background:transparent;box-shadow:none;min-height:36px">
    <input type="hidden" name="due_date" value="${esc(defaultDate || todayStr())}">
    <button type="submit" class="btn btn-sm">Añadir</button>
  </form>`;
}

export function bindQuickAdd(container, { defaultDate = '', onSaved } = {}) {
  const form = container.querySelector('[data-quick-add]');
  if (!form) return;
  form.querySelector('[data-quick-modal]').addEventListener('click', () => {
    openTaskModal(null, { defaultDate, onSaved });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = form.querySelector('input[name="title"]');
    const title = input.value.trim();
    if (!title) return;
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      await store.createTask({
        title,
        due_date: form.querySelector('input[name="due_date"]').value || null
      });
      input.value = '';
      toast('Tarea añadida.');
      onSaved?.();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  });
}
