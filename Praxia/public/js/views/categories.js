import { store } from '../store.js';
import {
  esc, icon, swatchPicker, bindSwatchPicker, openModal, withLoading,
  toast, confirmAction, colorHex
} from '../ui.js';

export function openCategoryModal(category = null, onSaved) {
  const isEdit = Boolean(category);
  const v = category || { color: 'taupe' };
  openModal({
    title: isEdit ? 'Editar categoría' : 'Nueva categoría',
    subtitle: 'Clasifica tus tareas con un color propio.',
    body: `
      <form id="category-form" novalidate>
        <div class="field" data-field="name" style="margin-bottom:18px">
          <label class="field-label" for="cat-name">Nombre</label>
          <input class="input" id="cat-name" name="name" maxlength="48" required
            placeholder="Ej. Trabajo, Personal, Salud…" value="${esc(v.name || '')}">
          <div class="field-error" data-error="name"></div>
        </div>
        <div class="field">
          <label class="field-label">Color</label>
          <input type="hidden" name="color" value="${esc(v.color || 'taupe')}">
          ${swatchPicker('color', v.color || 'taupe')}
        </div>
        <div data-error-global></div>
        <div class="modal-foot">
          <button type="button" class="btn" data-cancel>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Crear categoría'} ${icon('check', 15)}</button>
        </div>
      </form>`,
    mount(modal, close) {
      const form = modal.querySelector('#category-form');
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
        const payload = { name, color: String(fd.get('color') || 'taupe') };
        const btn = form.querySelector('button[type="submit"]');
        const restore = withLoading(btn, 'Guardando…');
        try {
          if (isEdit) await store.updateCategory(category.id, payload);
          else await store.createCategory(payload);
          toast(isEdit ? 'Categoría actualizada.' : 'Categoría creada.');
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

export function renderCategories(container) {
  container.innerHTML = `
    <div class="view-head">
      <div>
        <div class="eyebrow" style="margin-bottom:5px">Clasificación</div>
        <h1 class="view-title">Categorías</h1>
        <p class="view-desc">Dale un color y un lugar a cada área de tu vida.</p>
      </div>
      <div class="view-actions">
        <button type="button" class="btn btn-primary" data-new-category>${icon('plus', 16)} Nueva categoría</button>
      </div>
    </div>
    <div class="categories-grid" data-categories></div>`;

  const grid = container.querySelector('[data-categories]');
  const refresh = () => { update(); bind(); };

  function update() {
    grid.innerHTML = store.categories.map((c) => `<article class="cat-card color-${esc(c.color)}">
      <div class="cat-top">
        <div style="display:flex;align-items:center;gap:12px;min-width:0">
          <span class="cat-swatch" style="--swatch:${colorHex(c.color)}"></span>
          <div style="min-width:0">
            <div class="cat-name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</div>
            <div class="cat-count">${c.total_tasks} ${c.total_tasks === 1 ? 'tarea' : 'tareas'} · ${c.pending_tasks} pendientes</div>
          </div>
        </div>
        <div class="task-actions">
          <button type="button" class="btn btn-icon btn-ghost" data-cat-edit="${c.id}" title="Editar categoría" aria-label="Editar categoría">${icon('edit', 15)}</button>
          <button type="button" class="btn btn-icon btn-ghost" data-cat-delete="${c.id}" title="Eliminar categoría" aria-label="Eliminar categoría">${icon('trash', 15)}</button>
        </div>
      </div>
    </article>`).join('') + `
      <button type="button" class="add-tile" style="min-height:160px" data-new-category-tile>
        <span class="plus">+</span><span>Crear categoría</span>
      </button>`;
  }
  update();

  function bind() {
    container.querySelector('[data-new-category]').addEventListener('click', () => openCategoryModal(null, refresh));
    container.querySelector('[data-new-category-tile]').addEventListener('click', () => openCategoryModal(null, refresh));
    container.querySelectorAll('[data-cat-edit]').forEach((b) => b.addEventListener('click', () => {
      const c = store.categories.find((x) => x.id === Number(b.dataset.catEdit));
      if (c) openCategoryModal(c, refresh);
    }));
    container.querySelectorAll('[data-cat-delete]').forEach((b) => b.addEventListener('click', () => {
      const c = store.categories.find((x) => x.id === Number(b.dataset.catDelete));
      if (!c) return;
      confirmAction({
        title: 'Eliminar categoría',
        message: `¿Eliminar «${c.name}»? Las tareas asociadas se conservarán sin categoría.`,
        onConfirm: async () => {
          await store.deleteCategory(c.id);
          toast('Categoría eliminada.');
          refresh();
        }
      });
    }));
  }
  bind();
}
