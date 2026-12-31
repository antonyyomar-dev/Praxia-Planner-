import { apiPost } from './api.js';
import { esc, icon, withLoading, showFieldError } from './ui.js';

const brandPanel = (heading, copy) => `
  <aside class="auth-brand">
    <div class="auth-logo">
      <img src="/assets/logo-emblem.png" alt="">
      <div><strong>Praxia</strong><span>Planner</span></div>
    </div>
    <div class="auth-brand-copy">
      <h1>${heading}</h1>
      <p>${copy}</p>
      <div class="auth-features">
        <div class="auth-feature"><span class="feature-dot"></span> Tareas, proyectos y calendario en un solo lugar</div>
        <div class="auth-feature"><span class="feature-dot"></span> Prioridades, categorías y fechas límite claras</div>
        <div class="auth-feature"><span class="feature-dot"></span> Tu espacio privado, sincronizado en cada visita</div>
      </div>
    </div>
    <div class="auth-brand-foot">Praxia · Organiza tu día con calma</div>
  </aside>`;

const mobileBrand = `
  <div class="brand-lockup auth-mobile-brand">
    <img class="brand-logo" src="/assets/logo-emblem.png" alt="">
    <span class="brand-name">Praxia</span>
  </div>`;

function shell({ heading, copy, card }) {
  return `<div class="auth-shell">
    ${brandPanel(heading, copy)}
    <main class="auth-panel">
      <div class="auth-card">
        ${mobileBrand}
        ${card}
      </div>
    </main>
  </div>`;
}

function formField({ name, label, type = 'text', placeholder = '', autocomplete = '', required = true, minlength }) {
  return `<div class="field" data-field="${name}">
    <label class="field-label" for="f-${name}">${esc(label)}</label>
    <input class="input" id="f-${name}" name="${name}" type="${type}" placeholder="${esc(placeholder)}"
      autocomplete="${autocomplete}" ${required ? 'required' : ''} ${minlength ? `minlength="${minlength}"` : ''}>
    <div class="field-error" data-error="${name}"></div>
  </div>`;
}

function clearFieldErrors(form) {
  form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
  form.querySelectorAll('.field').forEach((el) => el.classList.remove('had-error'));
  form.querySelector('.auth-alert')?.remove();
}

function fieldInvalid(form, name, message) {
  const field = form.querySelector(`[data-field="${name}"]`);
  const err = form.querySelector(`[data-error="${name}"]`);
  if (field) field.classList.add('had-error');
  if (err) err.textContent = message;
}

function requestSubmit(form, fn) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    const btn = form.querySelector('button[type="submit"]');
    const restore = withLoading(btn, 'Un momento…');
    try {
      await fn(new FormData(form), form);
    } catch (err) {
      if (err.status === 400 && err.data?.field) {
        fieldInvalid(form, err.data.field, err.message);
      } else {
        showFieldError(form, err.message || 'No se pudo completar la operación.');
      }
      restore();
    }
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function renderAuth(root, route, onAuthenticated) {
  const params = new URLSearchParams(route.query || '');
  const view = route.path;

  if (view === '/registro') return renderRegister(root, onAuthenticated);
  if (view === '/recuperar') return renderRecover(root);
  if (view === '/restablecer') return renderReset(root, params.get('token') || '');
  return renderLogin(root, onAuthenticated);
}

function renderLogin(root, onAuthenticated) {
  root.innerHTML = shell({
    heading: 'Cada día,<br><em>en su lugar.</em>',
    copy: 'Un espacio sereno para planificar tus tareas, seguir tus proyectos y tener el control de tu tiempo sin ruido.',
    card: `
      <div class="eyebrow" style="margin-bottom:8px">Bienvenido de nuevo</div>
      <h2 class="auth-title">Inicia sesión</h2>
      <p class="auth-subtitle">Accede a tu espacio personal de Praxia.</p>
      <form class="auth-form" novalidate>
        ${formField({ name: 'email', label: 'Correo electrónico', type: 'email', placeholder: 'tu@correo.com', autocomplete: 'email' })}
        ${formField({ name: 'password', label: 'Contraseña', type: 'password', placeholder: 'Tu contraseña', autocomplete: 'current-password' })}
        <div class="auth-row-between">
          <label class="check-row"><input type="checkbox" name="remember" checked> Mantener sesión iniciada</label>
          <a class="link-accent" href="#/recuperar">¿Olvidaste tu contraseña?</a>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Entrar a Praxia ${icon('right', 16)}</button>
      </form>
      <div class="auth-switch">¿Aún no tienes cuenta? <a href="#/registro">Crear cuenta</a></div>
    `
  });

  const form = root.querySelector('form');
  requestSubmit(form, async (fd) => {
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    if (!EMAIL_RE.test(email)) return fieldInvalid(form, 'email', 'Introduce un correo electrónico válido.');
    if (!password) return fieldInvalid(form, 'password', 'Introduce tu contraseña.');
    await apiPost('/api/auth/login', { email, password, remember: fd.get('remember') === 'on' });
    onAuthenticated();
  });
}

function renderRegister(root, onAuthenticated) {
  root.innerHTML = shell({
    heading: 'Empieza con<br><em>una página en blanco.</em>',
    copy: 'Crea tu cuenta y convierte tus ideas en tareas concretas, organizadas a tu ritmo.',
    card: `
      <div class="eyebrow" style="margin-bottom:8px">Nuevo en Praxia</div>
      <h2 class="auth-title">Crear cuenta</h2>
      <p class="auth-subtitle">Solo necesitas tres datos para comenzar.</p>
      <form class="auth-form" novalidate>
        ${formField({ name: 'name', label: 'Nombre', placeholder: 'Cómo quieres que te llamemos', autocomplete: 'name' })}
        ${formField({ name: 'email', label: 'Correo electrónico', type: 'email', placeholder: 'tu@correo.com', autocomplete: 'email' })}
        ${formField({ name: 'password', label: 'Contraseña', type: 'password', placeholder: 'Mínimo 8 caracteres', autocomplete: 'new-password', minlength: 8 })}
        ${formField({ name: 'confirm', label: 'Repetir contraseña', type: 'password', placeholder: 'Vuelve a escribirla', autocomplete: 'new-password', minlength: 8 })}
        <button type="submit" class="btn btn-primary btn-block">Crear mi cuenta ${icon('right', 16)}</button>
      </form>
      <div class="auth-switch">¿Ya tienes cuenta? <a href="#/entrar">Iniciar sesión</a></div>
    `
  });

  const form = root.querySelector('form');
  requestSubmit(form, async (fd) => {
    const name = String(fd.get('name') || '').trim();
    const email = String(fd.get('email') || '').trim();
    const password = String(fd.get('password') || '');
    const confirm = String(fd.get('confirm') || '');
    if (name.length < 2) return fieldInvalid(form, 'name', 'Escribe un nombre de al menos 2 caracteres.');
    if (!EMAIL_RE.test(email)) return fieldInvalid(form, 'email', 'Introduce un correo electrónico válido.');
    if (password.length < 8) return fieldInvalid(form, 'password', 'La contraseña debe tener al menos 8 caracteres.');
    if (password !== confirm) return fieldInvalid(form, 'confirm', 'Las contraseñas no coinciden.');
    await apiPost('/api/auth/register', { name, email, password });
    onAuthenticated();
  });
}

function renderRecover(root) {
  root.innerHTML = shell({
    heading: 'Sin presión,<br><em>todo vuelve a su sitio.</em>',
    copy: 'Recupera el acceso a tu espacio personal en unos segundos.',
    card: `
      <div class="eyebrow" style="margin-bottom:8px">Recuperación</div>
      <h2 class="auth-title">Restablecer contraseña</h2>
      <p class="auth-subtitle">Introduce el correo de tu cuenta y te generaremos un enlace de recuperación.</p>
      <form class="auth-form" novalidate>
        ${formField({ name: 'email', label: 'Correo electrónico', type: 'email', placeholder: 'tu@correo.com', autocomplete: 'email' })}
        <button type="submit" class="btn btn-primary btn-block">Enviar enlace ${icon('right', 16)}</button>
      </form>
      <div id="recovery-result"></div>
      <div class="auth-switch"><a href="#/entrar">← Volver a iniciar sesión</a></div>
    `
  });

  const form = root.querySelector('form');
  requestSubmit(form, async (fd) => {
    const email = String(fd.get('email') || '').trim();
    if (!EMAIL_RE.test(email)) return fieldInvalid(form, 'email', 'Introduce un correo electrónico válido.');
    const data = await apiPost('/api/auth/recover', { email });
    const box = root.querySelector('#recovery-result');
    let html = `<div class="auth-alert ok" style="margin-top:18px">${esc(data.message)}</div>`;
    if (data.localToken) {
      const url = `${location.origin}${location.pathname}#/restablecer?token=${encodeURIComponent(data.localToken)}`;
      html += `<div class="recovery-box">
        <span class="eyebrow">Enlace de acceso local</span>
        Como este entorno no tiene servidor de correo, puedes continuar directamente con el enlace generado (válido 1 hora):
        <a href="${esc(url)}">Restablecer mi contraseña →</a>
      </div>`;
    }
    box.innerHTML = html;
  });
}

function renderReset(root, token) {
  root.innerHTML = shell({
    heading: 'Un nuevo<br><em>comienzo.</em>',
    copy: 'Elige una contraseña nueva y vuelve a organizar tu día.',
    card: `
      <div class="eyebrow" style="margin-bottom:8px">Nueva contraseña</div>
      <h2 class="auth-title">Restablecer acceso</h2>
      <p class="auth-subtitle">${token ? 'Introduce y confirma tu nueva contraseña.' : 'Falta el token de recuperación. Solicita un enlace nuevo.'}</p>
      <form class="auth-form" novalidate>
        <input type="hidden" name="token" value="${esc(token)}">
        ${formField({ name: 'password', label: 'Nueva contraseña', type: 'password', placeholder: 'Mínimo 8 caracteres', autocomplete: 'new-password', minlength: 8 })}
        ${formField({ name: 'confirm', label: 'Repetir contraseña', type: 'password', placeholder: 'Vuelve a escribirla', autocomplete: 'new-password', minlength: 8 })}
        <button type="submit" class="btn btn-primary btn-block" ${token ? '' : 'disabled'}>Guardar contraseña ${icon('check', 16)}</button>
      </form>
      <div class="auth-switch"><a href="#/entrar">← Volver a iniciar sesión</a> · <a href="#/recuperar">Solicitar enlace nuevo</a></div>
    `
  });

  const form = root.querySelector('form');
  requestSubmit(form, async (fd) => {
    const password = String(fd.get('password') || '');
    const confirm = String(fd.get('confirm') || '');
    if (password.length < 8) return fieldInvalid(form, 'password', 'La contraseña debe tener al menos 8 caracteres.');
    if (password !== confirm) return fieldInvalid(form, 'confirm', 'Las contraseñas no coinciden.');
    await apiPost('/api/auth/reset', { token: String(fd.get('token') || ''), password });
    const alert = document.createElement('div');
    alert.className = 'auth-alert ok';
    alert.style.marginTop = '18px';
    alert.textContent = 'Tu contraseña se ha actualizado. Ya puedes iniciar sesión.';
    form.after(alert);
    setTimeout(() => { location.hash = '#/entrar'; }, 1400);
  });
}
