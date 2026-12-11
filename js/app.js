/* =========================================================
   NordFlow Tasks — app.js
   Роутер, оболочка (боковое меню, шапка, поиск), запуск
   ========================================================= */
'use strict';

const ROUTES = [
  { name: 'home',          parts: [] },
  { name: 'myTasks',       parts: ['my-tasks'] },
  { name: 'projects',      parts: ['projects'] },
  { name: 'project',       parts: ['project', ':id'] },
  { name: 'task',          parts: ['task', ':id'] },
  { name: 'team',          parts: ['team'] },
  { name: 'notifications', parts: ['notifications'] },
  { name: 'profile',       parts: ['profile'] },
  { name: 'adminUsers',    parts: ['admin', 'users'] }
];

const NAV_ITEMS = [
  { hash: '#/',            label: 'Главная',           icon: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>' },
  { hash: '#/my-tasks',    label: 'Мои задачи',        icon: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>', badge: 'my' },
  { hash: '#/projects',    label: 'Проекты',           icon: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' },
  { hash: '#/team',        label: 'Команда',           icon: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.5a3.5 3.5 0 0 1 0 7M17.5 20a6.6 6.6 0 0 0-2-4.7"/>' },
  { hash: '#/notifications', label: 'Уведомления',     icon: '<path d="M18 8A6 6 0 1 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>', badge: 'unread' },
  { hash: '#/profile',     label: 'Настройки профиля', icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>' }
];

/* ---------- Разбор маршрута ---------- */

function parseRoute() {
  let hash = location.hash || '#/';
  if (hash.startsWith('#')) hash = hash.slice(1);
  const qIndex = hash.indexOf('?');
  const pathPart = qIndex >= 0 ? hash.slice(0, qIndex) : hash;
  const queryPart = qIndex >= 0 ? hash.slice(qIndex + 1) : '';
  const query = {};
  queryPart.split('&').filter(Boolean).forEach(pair => {
    const [k, v] = pair.split('=');
    query[decodeURIComponent(k)] = decodeURIComponent(v || '');
  });

  const normalized = pathPart.replace(/^\/+/, '');
  const segments = normalized.split('/').filter(Boolean);
  for (const route of ROUTES) {
    if (route.parts.length !== segments.length) continue;
    const args = [];
    let matched = true;
    for (let i = 0; i < route.parts.length; i++) {
      const part = route.parts[i];
      if (part.startsWith(':')) args.push(decodeURIComponent(segments[i]));
      else if (part !== segments[i]) { matched = false; break; }
    }
    if (matched) return { name: route.name, args, query, path: normalized };
  }
  return { name: 'home', args: [], query, path: '' };
}

function go(hash) {
  if (location.hash === hash) renderMain();
  else location.hash = hash;
}

/* ---------- Отрисовка ---------- */

function rerender() {
  renderMain();
}

function renderMain() {
  if (!Session.user) { renderApp(); return; }
  const route = parseRoute();
  const view = Views[route.name] || Views.home;
  const main = document.getElementById('main');
  if (!main) return;

  try {
    main.innerHTML = view.render(route);
    if (view.mount) view.mount(route, main);
  } catch (err) {
    console.error(err);
    main.innerHTML = emptyState('Ошибка отображения', 'Обновите страницу и попробуйте снова');
  }

  document.title = (view.title ? view.title + ' · ' : '') + 'NordFlow Tasks';
  updateNavActive(route);
  closeSidebar();
  hideSearchResults();
  window.scrollTo(0, 0);
}

function updateNavActive(route) {
  const activeHash = '#/' + (route.path || '');
  qsa('#sidebar-nav .nav-link').forEach(link => {
    const href = link.getAttribute('href');
    const isActive = href === activeHash ||
      (href !== '#/' && activeHash.startsWith(href)) ||
      (href === '#/projects' && route.name === 'project') ||
      (href === '#/my-tasks' && route.name === 'task');
    link.classList.toggle('active', isActive);
  });
}

/* ---------- Оболочка ---------- */

function navBadgeValue(kind) {
  const user = Session.user;
  if (!user) return 0;
  if (kind === 'unread') return unreadCount(user.id);
  if (kind === 'my') return myTasks(user).filter(isOpen).length;
  return 0;
}

function renderNav() {
  const nav = document.getElementById('sidebar-nav');
  const user = Session.user;
  if (!nav || !user) return;

  let html = NAV_ITEMS.map(item => {
    const value = item.badge ? navBadgeValue(item.badge) : 0;
    return '<a class="nav-link" href="' + item.hash + '">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + item.icon + '</svg>' +
      '<span class="nav-label">' + esc(item.label) + '</span>' +
      (value ? '<span class="nav-badge">' + value + '</span>' : '') +
    '</a>';
  }).join('');

  if (isAdmin(user)) {
    html += '<a class="nav-link" href="#/admin/users">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg>' +
      '<span class="nav-label">Пользователи</span></a>';
  }

  nav.innerHTML = html;

  const foot = document.getElementById('sidebar-foot');
  if (foot) {
    foot.innerHTML =
      '<div class="side-user">' +
        avatarHTML(user, 'avatar-sm') +
        '<span class="side-user-info"><strong>' + esc(userName(user)) + '</strong><small>' + esc(ROLE_MAP[user.role].label) + '</small></span>' +
      '</div>' +
      '<button class="btn btn-ghost btn-sm btn-block" type="button" id="side-logout">Выйти</button>';
    const btn = document.getElementById('side-logout');
    if (btn) btn.addEventListener('click', doLogout);
  }
}

function renderTopbar() {
  const user = Session.user;
  if (!user) return;
  const avatarBox = document.getElementById('topbar-avatar');
  const userBox = document.getElementById('topbar-user');
  if (avatarBox) avatarBox.innerHTML = avatarHTML(user, 'avatar-sm');
  if (userBox) userBox.textContent = userName(user);
  updateBell();
}

function updateBell() {
  const user = Session.user;
  const countBox = document.getElementById('bell-count');
  if (!countBox || !user) return;
  const n = unreadCount(user.id);
  countBox.hidden = n === 0;
  countBox.textContent = n > 99 ? '99+' : String(n);
}

function refreshShell() {
  renderNav();
  renderTopbar();
}

function renderUserMenu() {
  const menu = document.getElementById('user-menu');
  const user = Session.user;
  if (!menu || !user) return;
  const theme = getTheme();
  menu.innerHTML =
    '<div class="dropdown-head">' +
      '<strong>' + esc(userName(user)) + '</strong>' +
      '<small>' + esc(user.email) + '</small>' +
      '<span class="badge badge-role role-' + esc(user.role) + '">' + esc(ROLE_MAP[user.role].label) + '</span>' +
    '</div>' +
    '<a class="dropdown-item" href="#/profile">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>Профиль</a>' +
    '<button class="dropdown-item" type="button" id="menu-theme">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8"/></svg>' +
      (theme === 'dark' ? 'Светлая тема' : 'Тёмная тема') + '</button>' +
    '<div class="dropdown-divider"></div>' +
    '<button class="dropdown-item dropdown-danger" type="button" id="menu-logout">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>Выйти</button>';

  menu.querySelector('#menu-theme').addEventListener('click', () => {
    setTheme(getTheme() === 'dark' ? 'light' : 'dark');
    renderUserMenu();
    toast('Тема переключена');
  });
  menu.querySelector('#menu-logout').addEventListener('click', doLogout);
}

function doLogout() {
  Session.logout();
  hideUserMenu();
  location.hash = '#/';
  renderApp();
  toast('Вы вышли из аккаунта');
}

function hideUserMenu() {
  const menu = document.getElementById('user-menu');
  const btn = document.getElementById('user-btn');
  if (menu) menu.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleUserMenu() {
  const menu = document.getElementById('user-menu');
  if (!menu) return;
  if (menu.hidden) { renderUserMenu(); menu.hidden = false; }
  else menu.hidden = true;
}

/* ---------- Боковое меню (мобильное) ---------- */

function openSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.add('open');
  if (backdrop) backdrop.hidden = false;
  document.body.classList.add('no-scroll');
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (sidebar) sidebar.classList.remove('open');
  if (backdrop) backdrop.hidden = true;
  if (!modalStack.length) document.body.classList.remove('no-scroll');
}

/* ---------- Глобальный поиск ---------- */

function searchAll(query) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;
  const user = Session.user;

  const projects = visibleProjects(user)
    .filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.key.toLowerCase().includes(q))
    .slice(0, 5);

  const visibleIds = new Set(visibleProjects(user).map(p => p.id));
  const tasks = db().tasks
    .filter(t => visibleIds.has(t.projectId) && (t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)))
    .slice(0, 6);

  const people = db().users
    .filter(u => isAdmin(user) || isManager(user) || visibleProjects(user).some(p => p.memberIds.includes(u.id)))
    .filter(u => userName(u).toLowerCase().includes(q) || (u.position || '').toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
    .slice(0, 5);

  return { projects, tasks, people };
}

function renderSearchResults(results) {
  const box = document.getElementById('search-results');
  if (!box) return;
  if (!results) { box.hidden = true; box.innerHTML = ''; return; }

  const { projects, tasks, people } = results;
  if (!projects.length && !tasks.length && !people.length) {
    box.innerHTML = '<div class="search-empty">Ничего не найдено</div>';
    box.hidden = false;
    return;
  }

  let html = '';
  if (tasks.length) {
    html += '<div class="search-group"><span class="search-group-title">Задачи</span>' +
      tasks.map(t =>
        '<a class="search-item" href="#/task/' + esc(t.id) + '">' +
          '<span class="search-item-main"><strong>' + esc(t.title) + '</strong><small>' + esc(t.code) + ' · ' + esc((getProject(t.projectId) || {}).name || '') + '</small></span>' +
          statusBadge(t.status) +
        '</a>').join('') + '</div>';
  }
  if (projects.length) {
    html += '<div class="search-group"><span class="search-group-title">Проекты</span>' +
      projects.map(p =>
        '<a class="search-item" href="#/project/' + esc(p.id) + '">' +
          '<span class="search-item-main"><strong>' + esc(p.name) + '</strong><small>' + esc(p.key) + ' · ' + esc(PROJECT_STATUS_MAP[p.status].label) + '</small></span>' +
        '</a>').join('') + '</div>';
  }
  if (people.length) {
    html += '<div class="search-group"><span class="search-group-title">Сотрудники</span>' +
      people.map(u =>
        '<button class="search-item search-item-btn" type="button" data-emp="' + esc(u.id) + '">' +
          avatarHTML(u, 'avatar-xs') +
          '<span class="search-item-main"><strong>' + esc(userName(u)) + '</strong><small>' + esc(u.position) + '</small></span>' +
        '</button>').join('') + '</div>';
  }

  box.innerHTML = html;
  box.hidden = false;

  box.querySelectorAll('[data-emp]').forEach(btn => {
    btn.addEventListener('click', () => {
      hideSearchResults();
      document.getElementById('global-search').value = '';
      openEmployeeCard(btn.getAttribute('data-emp'));
    });
  });
  box.querySelectorAll('a.search-item').forEach(a => {
    a.addEventListener('click', () => {
      hideSearchResults();
      document.getElementById('global-search').value = '';
    });
  });
}

function hideSearchResults() {
  const box = document.getElementById('search-results');
  if (box) { box.hidden = true; box.innerHTML = ''; }
}

/* ---------- Каркас приложения ---------- */

function renderApp() {
  const authRoot = document.getElementById('auth-root');
  const app = document.getElementById('app');
  const user = Session.user;

  if (!user) {
    closeAllModals();
    app.hidden = true;
    authRoot.hidden = false;
    renderAuthScreen(authRoot);
    document.title = 'Вход · NordFlow Tasks';
    return;
  }

  authRoot.hidden = true;
  authRoot.innerHTML = '';
  app.hidden = false;

  refreshShell();
  renderMain();
}

/* ---------- Запуск ---------- */

function boot() {
  setTheme(getTheme());
  Store.load();

  const user = Session.user;
  if (user) checkDeadlines(user);

  // Навигация
  window.addEventListener('hashchange', () => {
    renderApp();
  });

  // Бургер и подложка
  const burger = document.getElementById('burger');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (burger) burger.addEventListener('click', openSidebar);
  if (backdrop) backdrop.addEventListener('click', closeSidebar);

  // Колокольчик
  const bell = document.getElementById('bell-btn');
  if (bell) bell.addEventListener('click', () => go('#/notifications'));

  // Меню пользователя
  const userBtn = document.getElementById('user-btn');
  if (userBtn) userBtn.addEventListener('click', e => { e.stopPropagation(); toggleUserMenu(); });
  document.addEventListener('click', e => {
    const menu = document.getElementById('user-dropdown');
    if (menu && !menu.contains(e.target)) hideUserMenu();
    const searchBox = document.getElementById('search-box');
    if (searchBox && !searchBox.contains(e.target)) hideSearchResults();
  });

  // Глобальный поиск
  const searchInput = document.getElementById('global-search');
  if (searchInput) {
    searchInput.addEventListener('input', debounce(e => {
      renderSearchResults(searchAll(e.target.value));
    }, 220));
    searchInput.addEventListener('focus', e => {
      if (e.target.value.trim().length >= 2) renderSearchResults(searchAll(e.target.value));
    });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') { hideSearchResults(); searchInput.blur(); }
      if (e.key === 'Enter') {
        const first = document.querySelector('#search-results .search-item');
        if (first) { e.preventDefault(); first.click(); }
      }
    });
  }

  // Закрытие по Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      hideSearchResults();
      hideUserMenu();
      closeSidebar();
      if (modalStack.length) closeModal();
    }
  });

  // Смена темы системы (если пользователь не выбрал явно) — просто применяем сохранённую
  renderApp();

  // Клик по ссылкам навигации закрывает мобильное меню (делегирование)
  document.addEventListener('click', e => {
    const link = e.target.closest('a.nav-link');
    if (link) closeSidebar();
  });
}

document.addEventListener('DOMContentLoaded', boot);
