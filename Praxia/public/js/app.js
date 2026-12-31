import { apiGet, apiPost } from './api.js';
import { store } from './store.js';
import { esc, icon, initials, closeModal, toast, todayStr, formatDate, openModal, dueLabel, isLate } from './ui.js';
import { renderAuth } from './auth-view.js';
import { openTaskModal } from './components.js';
import { renderDashboard } from './views/dashboard.js';
import { renderTasks, setTaskStatusFilter, getTaskStatusFilter, resetTaskFilters } from './views/tasks.js';
import { renderCalendar, setCalendarDate } from './views/calendar.js';
import { renderProjects, openProjectModal, setProjectFilter, getProjectFilter, resetProjectFilter } from './views/projects.js';
import { renderCategories, openCategoryModal } from './views/categories.js';
import { renderProfile } from './views/profile.js';

const boot = document.getElementById('boot');
const authRoot = document.getElementById('auth-root');
const appRoot = document.getElementById('app-root');

const AUTH_ROUTES = ['/entrar', '/registro', '/recuperar', '/restablecer'];
const NAV = [
  { id: 'hoy', hash: '#/hoy', label: 'Hoy', icon: 'home' },
  { id: 'tasks', hash: '#/tareas', label: 'Tareas', icon: 'tasks' },
  { id: 'calendar', hash: '#/calendario', label: 'Calendario', icon: 'calendar' },
  { id: 'projects', hash: '#/proyectos', label: 'Proyectos', icon: 'folder' },
  { id: 'categories', hash: '#/categorias', label: 'Categorías', icon: 'tag' }
];

const ROUTE_TO_VIEW = {
  '/hoy': 'hoy',
  '/tareas': 'tasks',
  '/calendario': 'calendar',
  '/proyectos': 'projects',
  '/categorias': 'categories',
  '/perfil': 'profile'
};

const ctx = {
  navigate,
  logout,
  refreshShell,
  openProjectModal: (project, cb) => openProjectModal(project, () => { render(); cb?.(); })
};

let menuOpen = false;
let drawerOpen = false;

function parseHash() {
  const raw = (location.hash || '').replace(/^#/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  return { path, query: queryPart };
}

function navigate(view, params = {}) {
  const map = {
    hoy: '/hoy', tasks: '/tareas', calendar: '/calendario',
    projects: '/proyectos', categories: '/categorias', profile: '/perfil'
  };
  const target = map[view] || '/hoy';
  const qs = new URLSearchParams(params).toString();
  const next = `#${target}${qs ? `?${qs}` : ''}`;
  if (location.hash === next) render();
  else location.hash = next;
}

async function logout() {
  try {
    await apiPost('/api/auth/logout', {});
  } catch {
    // La sesión local se cierra de todas formas
  }
  store.clear();
  resetTaskFilters();
  resetProjectFilter();
  closeModal();
  menuOpen = false;
  drawerOpen = false;
  location.hash = '#/entrar';
  render();
  toast('Has cerrado sesión.', 'info');
}

function refreshShell() {
  if (!store.user) return;
  const avatar = appRoot.querySelector('[data-avatar-btn]');
  if (avatar) avatar.textContent = initials(store.user.name);
  const menuName = appRoot.querySelector('[data-menu-name]');
  const menuEmail = appRoot.querySelector('[data-menu-email]');
  if (menuName) menuName.textContent = store.user.name;
  if (menuEmail) menuEmail.textContent = store.user.email;
}

function closeProfileMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  appRoot.querySelector('.dropdown')?.remove();
  appRoot.querySelector('[data-bell]')?.setAttribute('aria-expanded', 'false');
  appRoot.querySelector('[data-avatar-btn]')?.setAttribute('aria-expanded', 'false');
}

function toggleProfileMenu(anchor) {
  const wasOpen = anchor.getAttribute('aria-expanded') === 'true';
  closeProfileMenu();
  if (wasOpen) return;
  menuOpen = true;
  anchor.setAttribute('aria-expanded', 'true');
  const wrap = anchor.closest('.profile-menu-wrap');
  wrap.insertAdjacentHTML('beforeend', `<div class="dropdown" role="menu">
    <div class="dropdown-head">
      <strong data-menu-name>${esc(store.user.name)}</strong>
      <span data-menu-email>${esc(store.user.email)}</span>
    </div>
    <button type="button" data-menu="profile">${icon('user', 15)} Mi perfil</button>
    <button type="button" data-menu="logout" class="danger">${icon('logout', 15)} Cerrar sesión</button>
  </div>`);
  wrap.querySelector('[data-menu="profile"]').addEventListener('click', () => {
    closeProfileMenu();
    navigate('profile');
  });
  wrap.querySelector('[data-menu="logout"]').addEventListener('click', () => {
    closeProfileMenu();
    logout();
  });
}

const currentTheme = () => document.documentElement.dataset.theme || 'light';

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('praxia.theme', theme); } catch { /* sin almacenamiento */ }
}

function paintThemeButton(btn) {
  const dark = currentTheme() === 'dark';
  btn.innerHTML = icon(dark ? 'sun' : 'moon', 18);
  btn.title = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  btn.setAttribute('aria-label', btn.title);
}

const dueTasks = () => store.tasks.filter((t) => !t.completed && t.due_date && t.due_date <= todayStr());
const editTask = (id) => {
  const task = store.tasks.find((t) => t.id === Number(id));
  if (task) openTaskModal(task, { onSaved: () => renderApp(parseHash()) });
};
const resultHtml = (t) => `<button type="button" data-open-task="${t.id}"><span>${esc(t.title)}</span><small>${esc(dueLabel(t))}${t.completed ? ' · Completada' : isLate(t) ? ' · Vencida' : ''}</small></button>`;

function toggleNotifications(anchor) {
  const wasOpen = anchor.getAttribute('aria-expanded') === 'true';
  closeProfileMenu();
  if (wasOpen) return;
  menuOpen = true;
  anchor.setAttribute('aria-expanded', 'true');
  const list = dueTasks();
  anchor.parentElement.insertAdjacentHTML('beforeend', `<div class="dropdown dropdown-wide">
    <div class="dropdown-head"><strong>Notificaciones</strong><span>Tareas para hoy y vencidas</span></div>
    <div class="result-list">${list.length ? list.map(resultHtml).join('') : '<p class="result-empty">No tienes nada pendiente para hoy.</p>'}</div>
  </div>`);
  anchor.parentElement.querySelectorAll('[data-open-task]').forEach((b) => b.addEventListener('click', () => {
    closeProfileMenu();
    editTask(b.dataset.openTask);
  }));
}

function openSearch() {
  if (!store.user) return;
  closeProfileMenu();
  openModal({
    title: 'Buscar tareas',
    body: `<input class="input" data-q placeholder="Escribe un título o descripción…" aria-label="Buscar"><div class="result-list" data-results></div>`,
    mount(modal, close) {
      const input = modal.querySelector('[data-q]');
      const box = modal.querySelector('[data-results]');
      const paint = () => {
        const q = input.value.trim().toLowerCase();
        const list = store.tasks.filter((t) => `${t.title} ${t.description || ''}`.toLowerCase().includes(q)).slice(0, 8);
        box.innerHTML = list.length ? list.map(resultHtml).join('') : '<p class="result-empty">Sin resultados.</p>';
      };
      input.addEventListener('input', paint);
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-open-task]');
        if (b) { close(); editTask(b.dataset.openTask); }
      });
      paint();
      input.focus();
    }
  });
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch();
  }
});

function subbarHtml(view, route) {
  const today = todayStr();
  const pending = store.tasks.filter((t) => !t.completed).length;
  const done = store.tasks.filter((t) => t.completed).length;
  let chips = '';
  const right = `<span class="subbar-date">${esc(formatDate(today, { weekday: 'short', day: 'numeric', month: 'long' }))}</span>`;

  if (view === 'hoy') {
    chips = `<div class="nav-sub">
      <button type="button" class="tab active" data-sub="hoy">Resumen</button>
      <button type="button" class="tab" data-sub="tasks-pending">Pendientes</button>
      <button type="button" class="tab" data-sub="calendar">Agenda</button>
    </div>`;
  } else if (view === 'tasks') {
    const status = getTaskStatusFilter();
    chips = `<div class="nav-sub">
      <button type="button" class="tab ${status === 'pendientes' ? 'active' : ''}" data-sub="status-pendientes">Pendientes</button>
      <button type="button" class="tab ${status === 'completadas' ? 'active' : ''}" data-sub="status-completadas">Finalizadas</button>
      <button type="button" class="tab ${status === 'todas' ? 'active' : ''}" data-sub="status-todas">Todas</button>
    </div>`;
  } else if (view === 'calendar') {
    chips = `<div class="nav-sub">
      <button type="button" class="tab" data-sub="cal-today">Hoy</button>
      <button type="button" class="tab" data-sub="cal-add">+ Actividad</button>
    </div>`;
  } else if (view === 'projects') {
    const pf = getProjectFilter();
    chips = `<div class="nav-sub">
      <button type="button" class="tab ${pf === 'todos' ? 'active' : ''}" data-sub="prj-todos">Todos</button>
      <button type="button" class="tab ${pf === 'activos' ? 'active' : ''}" data-sub="prj-activos">Activos</button>
      <button type="button" class="tab" data-sub="prj-add">+ Proyecto</button>
    </div>`;
  } else if (view === 'categories') {
    chips = `<div class="nav-sub">
      <button type="button" class="tab active" data-sub="cat-all">Todas</button>
      <button type="button" class="tab" data-sub="cat-add">+ Categoría</button>
    </div>`;
  } else {
    chips = `<div class="nav-sub">
      <button type="button" class="tab" data-sub="profile-name">Datos personales</button>
      <button type="button" class="tab" data-sub="profile-pwd">Seguridad</button>
    </div>`;
  }

  return `<div class="subbar"><div class="subbar-left">${chips}</div><div class="subbar-right">${right}</div></div>`;
}

function renderApp(route) {
  const view = ROUTE_TO_VIEW[route.path] || 'hoy';
  const params = new URLSearchParams(route.query);

  if (view === 'calendar' && params.has('date')) setCalendarDate(params.get('date'));

  appRoot.innerHTML = `<div class="app-shell"><div class="app-frame">
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="btn btn-icon btn-ghost mobile-menu-btn" data-drawer-toggle aria-label="Abrir menú">${icon('menu', 20)}</button>
        <a href="#/hoy" class="brand-lockup">
          <img class="brand-logo" src="/assets/logo-emblem.png" alt="Praxia">
          <span class="brand-name">Praxia</span>
        </a>
      </div>
      <nav class="nav-primary nav-pill" aria-label="Navegación principal">
        ${NAV.map((n) => `<button type="button" class="tab ${view === n.id ? 'active' : ''}" data-nav="${n.id}">${icon(n.icon, 15)} ${n.label}</button>`).join('')}
      </nav>
      <div class="topbar-right">
        <button type="button" class="icon-btn" data-search aria-label="Buscar tareas" title="Buscar (Ctrl+K)">${icon('search', 18)}</button>
        <button type="button" class="icon-btn" data-quick-new aria-label="Nueva tarea" title="Nueva tarea">${icon('plus', 19)}</button>
        <div class="profile-menu-wrap">
          <button type="button" class="icon-btn" data-bell aria-label="Notificaciones" title="Notificaciones" aria-expanded="false">${icon('bell', 18)}${dueTasks().length ? '<span class="bell-dot"></span>' : ''}</button>
        </div>
        <button type="button" class="icon-btn" data-theme-toggle></button>
        <div class="profile-menu-wrap">
          <button type="button" class="avatar-btn" data-avatar-btn aria-label="Menú de perfil" aria-expanded="false">${esc(initials(store.user.name))}</button>
        </div>
      </div>
    </header>

    <div class="mobile-drawer ${drawerOpen ? 'open' : ''}" data-drawer>
      <nav class="nav-primary" aria-label="Navegación móvil">
        ${NAV.map((n) => `<button type="button" class="tab ${view === n.id ? 'active' : ''}" data-nav="${n.id}">${icon(n.icon, 15)} ${n.label}</button>`).join('')}
        <button type="button" class="tab ${view === 'profile' ? 'active' : ''}" data-nav="profile">${icon('user', 15)} Perfil</button>
      </nav>
    </div>

    ${subbarHtml(view, route)}
    <main class="content" id="view-content"></main>
  </div></div>`;

  const content = appRoot.querySelector('#view-content');

  if (view === 'hoy') renderDashboard(content, ctx);
  else if (view === 'tasks') renderTasks(content, ctx);
  else if (view === 'calendar') renderCalendar(content);
  else if (view === 'projects') renderProjects(content);
  else if (view === 'categories') renderCategories(content);
  else renderProfile(content, ctx);

  appRoot.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => {
    drawerOpen = false;
    closeProfileMenu();
    navigate(b.dataset.nav);
  }));

  appRoot.querySelector('[data-drawer-toggle]').addEventListener('click', () => {
    drawerOpen = !drawerOpen;
    appRoot.querySelector('[data-drawer]').classList.toggle('open', drawerOpen);
  });

  appRoot.querySelector('[data-avatar-btn]').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleProfileMenu(e.currentTarget);
  });

  appRoot.querySelector('[data-search]').addEventListener('click', openSearch);
  appRoot.querySelector('[data-bell]').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleNotifications(e.currentTarget);
  });
  const themeBtn = appRoot.querySelector('[data-theme-toggle]');
  paintThemeButton(themeBtn);
  themeBtn.addEventListener('click', () => {
    setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    paintThemeButton(themeBtn);
  });

  appRoot.querySelector('[data-quick-new]').addEventListener('click', () => {
    openTaskModal(null, { onSaved: () => renderApp(parseHash()) });
  });

  appRoot.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
    const action = b.dataset.sub;
    if (action === 'hoy') navigate('hoy');
    else if (action === 'tasks-pending') { setTaskStatusFilter('pendientes'); navigate('tasks'); }
    else if (action === 'calendar') navigate('calendar');
    else if (action.startsWith('status-')) {
      setTaskStatusFilter(action.slice(7));
      renderApp(route);
    } else if (action === 'cal-today') {
      setCalendarDate(todayStr());
      navigate('calendar');
    } else if (action === 'cal-add') {
      openTaskModal(null, { defaultDate: todayStr(), onSaved: () => renderApp(parseHash()) });
    } else if (action.startsWith('prj-')) {
      const v = action.slice(4);
      if (v === 'add') openProjectModal(null, () => renderApp(parseHash()));
      else { setProjectFilter(v); renderApp(route); }
    } else if (action === 'cat-add') {
      openCategoryModal(null, () => renderApp(parseHash()));
    } else if (action === 'profile-name') {
      content.querySelector('#prof-name')?.focus();
      content.querySelector('#profile-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (action === 'profile-pwd') {
      content.querySelector('#pwd-current')?.focus();
      content.querySelector('#password-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }));
}

function render() {
  closeProfileMenu();
  const route = parseHash();
  if (AUTH_ROUTES.includes(route.path)) {
    authRoot.hidden = false;
    appRoot.hidden = true;
    document.body.classList.remove('app-mode');
    renderAuth(authRoot, route, async () => {
      await store.bootstrap();
      location.hash = '#/hoy';
      render();
      toast(`¡Hola, ${store.user.name.split(' ')[0]}!`);
    });
    return;
  }

  if (!store.user) {
    location.replace(`${location.pathname}${location.search}#/entrar`);
    return;
  }

  authRoot.hidden = true;
  appRoot.hidden = false;
  renderApp(route);
}

document.addEventListener('click', (e) => {
  if (menuOpen && !e.target.closest('.profile-menu-wrap')) closeProfileMenu();
});

window.addEventListener('hashchange', render);

async function start() {
  try {
    const session = await apiGet('/api/session');
    if (session.authenticated) await store.bootstrap();
  } catch (err) {
    boot.innerHTML = `<div class="auth-alert" style="max-width:420px;text-align:center">${esc(err.message)}<br><button type="button" class="btn btn-sm" style="margin-top:14px" onclick="location.reload()">Reintentar</button></div>`;
    return;
  }
  boot.hidden = true;
  const route = parseHash();
  if (store.user && (route.path === '/' || !AUTH_ROUTES.includes(route.path))) {
    if (route.path === '/') location.replace('#/hoy');
    render();
  } else {
    if (!AUTH_ROUTES.includes(route.path)) location.replace('#/entrar');
    render();
  }
}

start();
