/* =========================================================
   NordFlow Tasks — views-main.js
   Авторизация, главная страница, раздел «Мои задачи»
   ========================================================= */
'use strict';

/* ---------- Авторизация ---------- */

const DEMO_ACCOUNTS = [
  { email: 'anna@nordflow.ru',  role: 'Администратор', name: 'Анна Волкова' },
  { email: 'maxim@nordflow.ru', role: 'Руководитель',   name: 'Максим Орлов' },
  { email: 'maria@nordflow.ru', role: 'Руководитель',   name: 'Мария Белова' },
  { email: 'ilya@nordflow.ru',  role: 'Сотрудник',      name: 'Илья Морозов' },
  { email: 'elena@nordflow.ru', role: 'Сотрудник',      name: 'Елена Соколова' }
];

function renderAuthScreen(root) {
  root.innerHTML =
  '<div class="auth-wrap">' +
    '<div class="auth-visual" style="background-image:url(assets/cover.png)">' +
      '<div class="auth-visual-inner">' +
        '<img class="auth-logo" src="assets/logo.png" alt="NordFlow">' +
        '<h1 class="auth-visual-title">NordFlow Tasks</h1>' +
        '<p class="auth-visual-sub">Внутренний трекер проектов и задач: статусы, сроки, комментарии и загрузка команды — в одном месте.</p>' +
        '<ul class="auth-features">' +
          '<li>Kanban-доски и списки задач</li>' +
          '<li>Уведомления о сроках и комментариях</li>' +
          '<li>Работает на компьютере и смартфоне</li>' +
        '</ul>' +
      '</div>' +
    '</div>' +

    '<div class="auth-panel">' +
      '<form class="auth-card" id="login-form" novalidate>' +
        '<div class="auth-mobile-brand"><img src="assets/logo.png" alt=""><strong>NordFlow Tasks</strong></div>' +
        '<h2 class="auth-title">Вход в систему</h2>' +
        '<p class="auth-sub">Введите корпоративную почту и пароль</p>' +

        '<div class="field field-required">' +
          '<label class="label" for="login-email">Электронная почта</label>' +
          '<input class="input" id="login-email" name="email" type="email" autocomplete="username" placeholder="name@nordflow.ru">' +
        '</div>' +

        '<div class="field field-required">' +
          '<label class="label" for="login-password">Пароль</label>' +
          '<div class="password-wrap">' +
            '<input class="input" id="login-password" name="password" type="password" autocomplete="current-password" placeholder="••••••••">' +
            '<button class="password-toggle icon-btn" type="button" id="password-toggle" aria-label="Показать пароль">' +
              '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12"/><circle cx="12" cy="12" r="3"/></svg>' +
            '</button>' +
          '</div>' +
        '</div>' +

        '<p class="auth-error" id="login-error" hidden>Неверная почта или пароль. Попробуйте ещё раз.</p>' +

        '<button class="btn btn-primary btn-block btn-lg" type="submit" id="login-submit">Войти</button>' +

        '<div class="auth-demo">' +
          '<p class="auth-demo-title">Демо-доступы (пароль <code>nordflow</code>):</p>' +
          '<div class="auth-demo-list">' +
            DEMO_ACCOUNTS.map(a =>
              '<button class="auth-demo-item" type="button" data-email="' + esc(a.email) + '">' +
                '<span class="auth-demo-name">' + esc(a.name) + '</span>' +
                '<span class="auth-demo-role">' + esc(a.role) + '</span>' +
              '</button>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</form>' +
    '</div>' +
  '</div>';

  const form = root.querySelector('#login-form');
  const emailInput = root.querySelector('#login-email');
  const passInput = root.querySelector('#login-password');
  const errorBox = root.querySelector('#login-error');

  root.querySelector('#password-toggle').addEventListener('click', () => {
    const show = passInput.type === 'password';
    passInput.type = show ? 'text' : 'password';
    root.querySelector('#password-toggle').classList.toggle('is-on', show);
  });

  root.querySelectorAll('.auth-demo-item').forEach(btn => {
    btn.addEventListener('click', () => {
      emailInput.value = btn.getAttribute('data-email');
      passInput.value = 'nordflow';
      errorBox.hidden = true;
      passInput.focus();
    });
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const user = Session.login(emailInput.value, passInput.value);
    if (!user) {
      errorBox.hidden = false;
      passInput.value = '';
      passInput.focus();
      return;
    }
    errorBox.hidden = true;
    checkDeadlines(user);
    location.hash = '#/';
    renderApp();
    toast('Добро пожаловать, ' + user.firstName + '!');
  });
}

/* ---------- Главная страница ---------- */

Views.home = {
  title: 'Главная',

  render() {
    const user = Session.user;
    const tasks = myTasks(user);
    const stats = taskStats(tasks);
    const projects = visibleProjects(user);
    const manager = isManager(user);

    const hour = new Date().getHours();
    const greeting = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';

    const deadlines = tasks
      .filter(isOpen)
      .sort((a, b) => (daysDiff(a.deadline) === null ? 9999 : daysDiff(a.deadline)) - (daysDiff(b.deadline) === null ? 9999 : daysDiff(b.deadline)))
      .slice(0, 5);

    const updates = latestUpdates(7, user);
    const myProjects = projects.slice(0, 6);

    let html = pageHead(greeting + ', ' + user.firstName, fmtDate(todayISO()) + ' · ' + user.position,
      '<button class="btn btn-primary" type="button" data-act="new-task">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
        'Новая задача</button>');

    html += '<div class="stat-row stat-row-3">' +
      statCard('Активных задач', stats.active, '', ICONS.tasks) +
      statCard('Просрочено', stats.overdue, stats.overdue ? 'danger' : '', ICONS.overdue) +
      statCard('Завершить на этой неделе', stats.dueWeek, '', ICONS.week) +
    '</div>';

    html += '<div class="home-cols">';

    /* Ближайшие дедлайны */
    html += '<section class="card card-pad">' +
      '<div class="spread"><h2 class="section-title">Ближайшие дедлайны</h2>' +
      '<a class="link" href="#/my-tasks">Все задачи</a></div>' +
      (deadlines.length
        ? '<div class="list">' + deadlines.map(t => taskRowHTML(t, { hideProject: false })).join('') + '</div>'
        : emptyState('Срочных задач нет', 'Все задачи вовремя или свободны')) +
    '</section>';

    /* Последние обновления */
    html += '<section class="card card-pad">' +
      '<h2 class="section-title">Последние обновления</h2>' +
      (updates.length
        ? '<div class="updates">' + updates.map(u => {
            const author = getUser(u.entry.userId);
            const project = getProject(u.task.projectId);
            return '<a class="update-item" href="#/task/' + esc(u.task.id) + '">' +
              '<span class="update-avatar">' + (author ? avatarHTML(author, 'avatar-xs') : '') + '</span>' +
              '<span class="update-text"><strong>' + esc(author ? userName(author) : 'Система') + '</strong> ' +
              esc(u.entry.text) + ' <span class="update-task">«' + esc(u.task.title) + '»</span></span>' +
              '<span class="update-time">' + esc(relTime(u.entry.createdAt)) + '</span>' +
            '</a>';
          }).join('') + '</div>'
        : emptyState('Пока нет обновлений', 'История появится после первой активности')) +
    '</section>';

    html += '</div>';

    /* Мои проекты */
    html += '<section class="section">' +
      '<div class="spread"><h2 class="section-title">Мои проекты</h2>' +
      '<a class="link" href="#/projects">Все проекты</a></div>' +
      (myProjects.length
        ? '<div class="grid grid-3">' + myProjects.map(p => projectCardHTML(p)).join('') + '</div>'
        : emptyState('Нет проектов', 'Попросите руководителя добавить вас в проект')) +
    '</section>';

    /* Сводка для руководителя */
    if (manager) {
      const teamTasksList = teamTasks(user);
      const st = taskStats(teamTasksList);
      const byStatus = STATUSES.map(s => ({
        label: s.label,
        count: teamTasksList.filter(t => t.status === s.id).length
      }));
      const maxCount = Math.max(1, ...byStatus.map(s => s.count));
      const memberIds = new Set();
      visibleProjects(user).forEach(p => {
        if (p.leadId === user.id) p.memberIds.forEach(m => memberIds.add(m));
      });
      const loads = Array.from(memberIds)
        .map(id => ({ user: getUser(id), stats: userStats(id) }))
        .filter(x => x.user)
        .sort((a, b) => b.stats.load - a.stats.load);

      html += '<section class="section">' +
        '<h2 class="section-title">Сводка по задачам команды</h2>' +
        '<div class="home-cols">' +
          '<div class="card card-pad">' +
            '<div class="mini-stats">' +
              '<span><strong>' + st.active + '</strong> активных</span>' +
              '<span><strong>' + st.overdue + '</strong> просрочено</span>' +
              '<span><strong>' + st.done + '</strong> выполнено</span>' +
            '</div>' +
            '<div class="bars">' +
              byStatus.map(s =>
                '<div class="bar-row"><span class="bar-label">' + esc(s.label) + '</span>' +
                '<span class="bar-track"><span class="bar-fill" style="width:' + Math.round(s.count / maxCount * 100) + '%"></span></span>' +
                '<span class="bar-value">' + s.count + '</span></div>'
              ).join('') +
            '</div>' +
          '</div>' +
          '<div class="card card-pad">' +
            '<h3 class="section-title">Загрузка участников</h3>' +
            (loads.length
              ? '<div class="loads">' + loads.map(x =>
                  '<div class="load-row" data-emp="' + esc(x.user.id) + '" role="button" tabindex="0">' +
                    avatarHTML(x.user, 'avatar-sm') +
                    '<span class="load-info"><span class="load-name">' + esc(userName(x.user)) + '</span>' +
                    '<span class="load-sub">' + x.stats.active + ' задач · ' + x.stats.overdue + ' просрочено</span></span>' +
                    workloadHTML(x.stats.load) +
                  '</div>'
                ).join('') + '</div>'
              : emptyState('Скоро здесь появятся участники')) +
          '</div>' +
        '</div>' +
      '</section>';
    }

    return html;
  },

  mount(route, root) {
    const newTaskBtn = root.querySelector('[data-act="new-task"]');
    if (newTaskBtn) {
      newTaskBtn.addEventListener('click', () => {
        if (!canCreateTask(visibleProjects(Session.user)[0], Session.user) && !isAdmin(Session.user)) {
          toast('Создание задач доступно руководителю проекта', 'error');
          return;
        }
        openTaskForm({ onSaved: () => { rerender(); refreshShell(); } });
      });
    }
    root.querySelectorAll('.task-row').forEach(row => {
      row.addEventListener('click', () => go('#/task/' + row.getAttribute('data-task-id')));
      row.addEventListener('keydown', e => {
        if (e.key === 'Enter') go('#/task/' + row.getAttribute('data-task-id'));
      });
    });
    root.querySelectorAll('.project-card').forEach(card => {
      const open = () => go('#/project/' + card.getAttribute('data-project-id'));
      card.addEventListener('click', open);
      card.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });
    root.querySelectorAll('.load-row').forEach(row => {
      const open = () => openEmployeeCard(row.getAttribute('data-emp'));
      row.addEventListener('click', open);
      row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });
  }
};

/* ---------- Мои задачи ---------- */

const myTasksState = {
  search: '',
  status: '',
  project: '',
  priority: '',
  due: '',
  overdueOnly: false,
  view: 'list'
};

Views.myTasks = {
  title: 'Мои задачи',

  render() {
    const user = Session.user;
    const all = myTasks(user);
    const s = myTasksState;

    let list = all.slice();
    if (s.search) {
      const q = s.search.toLowerCase();
      list = list.filter(t => t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q));
    }
    if (s.status) list = list.filter(t => t.status === s.status);
    if (s.project) list = list.filter(t => t.projectId === s.project);
    if (s.priority) list = list.filter(t => t.priority === s.priority);
    if (s.overdueOnly) list = list.filter(isOverdue);
    if (s.due === 'today') list = list.filter(t => daysDiff(t.deadline) === 0);
    if (s.due === 'week') list = list.filter(t => { const d = daysDiff(t.deadline); return d !== null && d >= 0 && d <= 7; });
    if (s.due === 'late') list = list.filter(t => { const d = daysDiff(t.deadline); return d !== null && d < 0; });

    list.sort((a, b) => {
      const oa = isOverdue(a) ? 0 : 1, ob = isOverdue(b) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      const da = daysDiff(a.deadline) === null ? 9999 : daysDiff(a.deadline);
      const dbb = daysDiff(b.deadline) === null ? 9999 : daysDiff(b.deadline);
      if (da !== dbb) return da - dbb;
      return PRIORITY_MAP[b.priority].rank - PRIORITY_MAP[a.priority].rank;
    });

    const stats = taskStats(all);
    const activeFilters = !!(s.search || s.status || s.project || s.priority || s.due || s.overdueOnly);

    let html = pageHead('Мои задачи', 'Задачи, где вы назначены исполнителем',
      '<button class="btn btn-primary" type="button" data-act="new-task">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
        'Новая задача</button>');

    html += '<div class="stat-row stat-row-3">' +
      statCard('Всего', stats.total, '', ICONS.tasks) +
      statCard('Активных', stats.active, '', ICONS.week) +
      statCard('Просрочено', stats.overdue, stats.overdue ? 'danger' : '', ICONS.overdue) +
    '</div>';

    html += '<div class="card card-pad toolbar-wrap">' +
      '<div class="toolbar">' +
        '<div class="search-inline">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
          '<input class="input" type="search" id="mt-search" placeholder="Поиск по названию или коду" value="' + esc(s.search) + '">' +
        '</div>' +
        '<select class="select" id="mt-status">' +
          '<option value="">Все статусы</option>' +
          STATUSES.map(x => '<option value="' + x.id + '"' + (s.status === x.id ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') +
        '</select>' +
        '<select class="select" id="mt-project">' +
          '<option value="">Все проекты</option>' +
          visibleProjects(user).map(p => '<option value="' + esc(p.id) + '"' + (s.project === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') +
        '</select>' +
        '<select class="select" id="mt-priority">' +
          '<option value="">Любой приоритет</option>' +
          PRIORITIES.map(p => '<option value="' + p.id + '"' + (s.priority === p.id ? ' selected' : '') + '>' + esc(p.label) + '</option>').join('') +
        '</select>' +
        '<select class="select" id="mt-due">' +
          '<option value="">Любой срок</option>' +
          '<option value="today"' + (s.due === 'today' ? ' selected' : '') + '>Сегодня</option>' +
          '<option value="week"' + (s.due === 'week' ? ' selected' : '') + '>Эта неделя</option>' +
          '<option value="late"' + (s.due === 'late' ? ' selected' : '') + '>Срок прошёл</option>' +
        '</select>' +
        '<label class="checkbox-row chip-toggle"><input type="checkbox" id="mt-overdue"' + (s.overdueOnly ? ' checked' : '') + '><span>Только просроченные</span></label>' +
        '<div class="view-toggle" role="group" aria-label="Вид отображения">' +
          '<button class="view-btn' + (s.view === 'list' ? ' is-active' : '') + '" type="button" data-view="list" title="Список">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg></button>' +
          '<button class="view-btn' + (s.view === 'board' ? ' is-active' : '') + '" type="button" data-view="board" title="Доска">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="14" rx="1"/></svg></button>' +
        '</div>' +
        (activeFilters ? '<button class="btn btn-ghost btn-sm" type="button" id="mt-reset">Сбросить</button>' : '') +
      '</div>' +
      '<p class="hint">Найдено задач: <strong>' + list.length + '</strong></p>' +
    '</div>';

    if (!list.length) {
      html += emptyState('Задачи не найдены', activeFilters ? 'Измените или сбросьте фильтры' : 'Вам ещё не назначили задач');
    } else if (s.view === 'board') {
      html += renderBoard(list, { compact: true });
    } else {
      html += '<div class="card list-card"><div class="list">' +
        list.map(t => taskRowHTML(t, { showReporter: true })).join('') +
      '</div></div>';
    }

    return html;
  },

  mount(route, root) {
    const s = myTasksState;
    const bind = (id, key, ev) => {
      const node = root.querySelector(id);
      if (node) node.addEventListener(ev || 'change', e => {
        s[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        rerender();
      });
    };
    const search = root.querySelector('#mt-search');
    if (search) search.addEventListener('input', debounce(e => {
      s.search = e.target.value;
      rerender();
      const again = document.querySelector('#mt-search');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    }, 300));

    bind('#mt-status', 'status');
    bind('#mt-project', 'project');
    bind('#mt-priority', 'priority');
    bind('#mt-due', 'due');
    bind('#mt-overdue', 'overdueOnly');

    const reset = root.querySelector('#mt-reset');
    if (reset) reset.addEventListener('click', () => {
      Object.assign(myTasksState, { search: '', status: '', project: '', priority: '', due: '', overdueOnly: false });
      rerender();
    });

    root.querySelectorAll('.view-btn').forEach(btn => {
      btn.addEventListener('click', () => { s.view = btn.getAttribute('data-view'); rerender(); });
    });

    const newTaskBtn = root.querySelector('[data-act="new-task"]');
    if (newTaskBtn) newTaskBtn.addEventListener('click', () => {
      openTaskForm({ onSaved: () => { rerender(); refreshShell(); } });
    });

    root.querySelectorAll('.task-row').forEach(row => {
      const open = () => go('#/task/' + row.getAttribute('data-task-id'));
      row.addEventListener('click', open);
      row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });

    bindBoardDnD(root, () => true);
  }
};
