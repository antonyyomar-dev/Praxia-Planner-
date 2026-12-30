import { store } from '../store.js';
import { apiPatch, apiPost } from '../api.js';
import { esc, icon, initials, formatDate, withLoading, toast } from '../ui.js';

export function renderProfile(container, ctx) {
  const u = store.user;
  const pending = store.tasks.filter((t) => !t.completed).length;
  const done = store.tasks.filter((t) => t.completed).length;
  const memberSince = u.created_at ? formatDate(String(u.created_at).slice(0, 10), { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  container.innerHTML = `
    <div class="view-head">
      <div>
        <div class="eyebrow" style="margin-bottom:5px">Tu cuenta</div>
        <h1 class="view-title">Perfil y ajustes</h1>
        <p class="view-desc">Tus datos personales y la seguridad de tu espacio.</p>
      </div>
      <div class="view-actions">
        <button type="button" class="btn btn-danger" data-logout>${icon('logout', 15)} Cerrar sesión</button>
      </div>
    </div>

    <div class="profile-grid">
      <section class="card profile-id">
        <div class="profile-avatar">${esc(initials(u.name))}</div>
        <div class="profile-name">${esc(u.name)}</div>
        <div class="profile-email">${esc(u.email)}</div>
        <div class="profile-stats">
          <div class="profile-stat-row"><span>Miembro desde</span><strong>${esc(memberSince)}</strong></div>
          <div class="profile-stat-row"><span>Tareas pendientes</span><strong class="tabular">${pending}</strong></div>
          <div class="profile-stat-row"><span>Tareas completadas</span><strong class="tabular" style="color:var(--salvia)">${done}</strong></div>
          <div class="profile-stat-row"><span>Proyectos</span><strong class="tabular">${store.projects.length}</strong></div>
          <div class="profile-stat-row"><span>Categorías</span><strong class="tabular">${store.categories.length}</strong></div>
        </div>
      </section>

      <div>
        <section class="card panel">
          <div class="eyebrow" style="margin-bottom:8px">Información personal</div>
          <h2 class="panel-title" style="margin-bottom:18px">Editar nombre</h2>
          <form id="profile-form" class="form-grid" novalidate>
            <div class="field" data-field="name">
              <label class="field-label" for="prof-name">Nombre</label>
              <input class="input" id="prof-name" name="name" maxlength="80" required value="${esc(u.name)}">
              <div class="field-error" data-error="name"></div>
            </div>
            <div class="field">
              <label class="field-label" for="prof-email">Correo electrónico</label>
              <input class="input" id="prof-email" value="${esc(u.email)}" disabled>
            </div>
            <div class="span-2"><div data-error-profile></div></div>
            <div class="span-2" style="display:flex;justify-content:flex-end">
              <button type="submit" class="btn btn-primary">${icon('check', 15)} Guardar cambios</button>
            </div>
          </form>
        </section>

        <section class="card panel">
          <div class="eyebrow" style="margin-bottom:8px">Seguridad</div>
          <h2 class="panel-title" style="margin-bottom:18px">Cambiar contraseña</h2>
          <form id="password-form" class="form-grid" novalidate>
            <div class="field span-2" data-field="currentPassword">
              <label class="field-label" for="pwd-current">Contraseña actual</label>
              <input class="input" id="pwd-current" name="currentPassword" type="password" autocomplete="current-password" required>
              <div class="field-error" data-error="currentPassword"></div>
            </div>
            <div class="field" data-field="newPassword">
              <label class="field-label" for="pwd-new">Nueva contraseña</label>
              <input class="input" id="pwd-new" name="newPassword" type="password" autocomplete="new-password" minlength="8" required placeholder="Mínimo 8 caracteres">
              <div class="field-error" data-error="newPassword"></div>
            </div>
            <div class="field" data-field="confirmPassword">
              <label class="field-label" for="pwd-confirm">Repetir nueva contraseña</label>
              <input class="input" id="pwd-confirm" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" required>
              <div class="field-error" data-error="confirmPassword"></div>
            </div>
            <div class="span-2"><div data-error-password></div></div>
            <div class="span-2" style="display:flex;justify-content:flex-end">
              <button type="submit" class="btn btn-primary">${icon('key', 15)} Actualizar contraseña</button>
            </div>
          </form>
        </section>
      </div>
    </div>`;

  container.querySelector('[data-logout]').addEventListener('click', () => ctx.logout());

  const profileForm = container.querySelector('#profile-form');
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = profileForm.querySelector('[name="name"]').value.trim();
    const err = profileForm.querySelector('[data-error-profile]');
    err.innerHTML = '';
    if (name.length < 2) {
      profileForm.querySelector('[data-error="name"]').textContent = 'Escribe un nombre de al menos 2 caracteres.';
      return;
    }
    profileForm.querySelector('[data-error="name"]').textContent = '';
    const btn = profileForm.querySelector('button[type="submit"]');
    const restore = withLoading(btn, 'Guardando…');
    try {
      const data = await apiPatch('/api/auth/profile', { name });
      store.user = data.user;
      toast('Nombre actualizado.');
      ctx.refreshShell();
      renderProfile(container, ctx);
    } catch (error) {
      err.innerHTML = `<div class="auth-alert">${esc(error.message)}</div>`;
      restore();
    }
  });

  const pwdForm = container.querySelector('#password-form');
  pwdForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(pwdForm);
    const currentPassword = String(fd.get('currentPassword') || '');
    const newPassword = String(fd.get('newPassword') || '');
    const confirmPassword = String(fd.get('confirmPassword') || '');
    const err = pwdForm.querySelector('[data-error-password]');
    err.innerHTML = '';
    pwdForm.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
    if (newPassword.length < 8) {
      pwdForm.querySelector('[data-error="newPassword"]').textContent = 'Debe tener al menos 8 caracteres.';
      return;
    }
    if (newPassword !== confirmPassword) {
      pwdForm.querySelector('[data-error="confirmPassword"]').textContent = 'Las contraseñas no coinciden.';
      return;
    }
    const btn = pwdForm.querySelector('button[type="submit"]');
    const restore = withLoading(btn, 'Actualizando…');
    try {
      await apiPost('/api/auth/change-password', { currentPassword, newPassword });
      pwdForm.reset();
      toast('Contraseña actualizada correctamente.');
    } catch (error) {
      err.innerHTML = `<div class="auth-alert">${esc(error.message)}</div>`;
      restore();
    }
  });
}
