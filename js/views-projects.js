/* =========================================================
   NordFlow Tasks — views-projects.js
   Список проектов, страница проекта: доска, список, участники, инфо
   ========================================================= */
'use strict';

/* ---------- Kanban-доска (общая для проекта и «Моих задач») ---------- */

function boardColumnTasks(tasks, statusId) {
  return tasks
    .filter(t => t.status === statusId)
    .sort((a, b) => {
      const oa = isOverdue(a) ? 0 : 1, ob = isOverdue(b) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return PRIORITY_MAP[b.priority].rank - PRIORITY_MAP[a.priority].rank;
    });
}

function renderBoard(tasks, opts) {
  const o = opts || {};
  return '<div class="board' + (o.compact ? ' board-compact' : '') + '">' +
    STATUSES.map(s => {
      const colTasks = boardColumnTasks(tasks, s.id);
      return '<section class="board-col" data-col="' + s.id + '">' +
        '<div class="board-col-head">' +
          '<span class="board-col-title"><span class="col-dot col-' + s.id + '"></span>' + esc(s.label) + '</span>' +
          '<span class="board-count">' + colTasks.length + '</span>' +
        '</div>' +
        '<div class="board-cards" data-status="' + s.id + '">' +
          (colTasks.length
            ? colTasks.map(t => taskCardHTML(t)).join('')
            : '<div class="board-empty">Нет задач</div>') +
        '</div>' +
      '</section>';
    }).join('') +
  '</div>';
}

function bindBoardDnD(root, canMove) {
  let draggedId = null;

  root.querySelectorAll('.task-card').forEach(card => {
    card.addEventListener('dragstart', e => {
      draggedId = card.getAttribute('data-task-id');
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', draggedId); } catch (err) {}
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      root.querySelectorAll('.board-cards').forEach(c => c.classList.remove('drag-over'));
      draggedId = null;
    });
    card.addEventListener('click', e => {
      if (e.target.closest('button, a, select')) return;
      go('#/task/' + card.getAttribute('data-task-id'));
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter') go('#/task/' + card.getAttribute('data-task-id'));
    });
  });

  root.querySelectorAll('.board-cards').forEach(col => {
    col.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', e => {
      e.preventDefault();
      col.classList.remove('drag-over');
      const id = draggedId || e.dataTransfer.getData('text/plain');
      const task = getTask(id);
      const status = col.getAttribute('data-status');
      if (!task || !status || task.status === status) return;
      if (!canMove(task)) { toast('Недостаточно прав для перемещения', 'error'); return; }
      if (!canChangeStatus(task, Session.user)) { toast('Недостаточно прав для смены статуса', 'error'); return; }
      changeStatus(task, status, Session.user);
      toast('«' + task.title + '» → ' + STATUS_MAP[status].label);
      rerender();
      refreshShell();
    });
  });
}

/* ---------- Раздел «Проекты» ---------- */

const projectsState = { search: '', status: '' };

Views.projects = {
  title: 'Проекты',

  render() {
    const user = Session.user;
    const s = projectsState;
    let list = visibleProjects(user);

    if (s.search) {
      const q = s.search.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.key.toLowerCase().includes(q));
    }
    if (s.status) list = list.filter(p => p.status === s.status);

    const active = visibleProjects(user).filter(p => p.status === 'active').length;

    let html = pageHead('Проекты', 'Доступные вам проекты · активных: ' + active,
      canCreateProject(user)
        ? '<button class="btn btn-primary" type="button" data-act="new-project">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
          'Создать проект</button>'
        : '');

    html += '<div class="card card-pad toolbar-wrap"><div class="toolbar">' +
      '<div class="search-inline">' +
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
        '<input class="input" type="search" id="pj-search" placeholder="Поиск проекта" value="' + esc(s.search) + '">' +
      '</div>' +
      '<div class="chips" id="pj-status">' +
        '<button class="chip' + (s.status === '' ? ' chip-active' : '') + '" type="button" data-status="">Все</button>' +
        PROJECT_STATUSES.map(p => '<button class="chip' + (s.status === p.id ? ' chip-active' : '') + '" type="button" data-status="' + p.id + '">' + esc(p.label) + '</button>').join('') +
      '</div>' +
    '</div></div>';

    html += list.length
      ? '<div class="grid grid-3">' + list.map(p => projectCardHTML(p)).join('') + '</div>'
      : emptyState('Проекты не найдены', s.search || s.status ? 'Измените фильтры' : 'Вас ещё не добавили в проекты');

    return html;
  },

  mount(route, root) {
    const search = root.querySelector('#pj-search');
    if (search) search.addEventListener('input', debounce(e => {
      projectsState.search = e.target.value;
      rerender();
      const again = document.querySelector('#pj-search');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    }, 300));

    root.querySelectorAll('#pj-status .chip').forEach(chip => {
      chip.addEventListener('click', () => { projectsState.status = chip.getAttribute('data-status'); rerender(); });
    });

    root.querySelectorAll('.project-card').forEach(card => {
      const open = () => go('#/project/' + card.getAttribute('data-project-id'));
      card.addEventListener('click', open);
      card.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });

    const btn = root.querySelector('[data-act="new-project"]');
    if (btn) btn.addEventListener('click', () => openProjectForm());
  }
};

/* ---------- Страница проекта ---------- */

const projectTabState = {};

Views.project = {
  title: 'Проект',

  render(route) {
    const user = Session.user;
    const project = getProject(route.args[0]);
    if (!project || !canSeeProject(project, user)) {
      return pageHead('Проект') + emptyState('Проект не найден или нет доступа', 'Вернитесь к списку проектов');
    }

    const tab = route.query.tab || 'board';
    const stats = projectStats(project);
    const lead = getUser(project.leadId);
    const canManage = canManageProject(project, user);
    const canCreate = canCreateTask(project, user);

    let html = '<div class="proj-head">' +
      '<a class="back-link" href="#/projects">' +
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m14 6-6 6 6 6"/></svg>Проекты</a>' +
      '<div class="proj-head-row">' +
        '<div class="proj-head-titles">' +
          '<div class="proj-head-badges"><span class="project-key">' + esc(project.key) + '</span>' + projectStatusBadge(project.status) + '</div>' +
          '<h1 class="page-title">' + esc(project.name) + '</h1>' +
          '<p class="page-sub">' + (lead ? esc(userName(lead)) + ' · ' : '') + esc(fmtDate(project.startDate)) + ' — ' + esc(project.endDate ? fmtDate(project.endDate) : '—') +
            ' · открытых задач: ' + stats.open + (stats.overdue ? ' · просрочено: <strong class="text-danger">' + stats.overdue + '</strong>' : '') + '</p>' +
        '</div>' +
        '<div class="page-actions">' +
          (canCreate ? '<button class="btn btn-primary" type="button" data-act="new-task">' +
            '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>Создать задачу</button>' : '') +
          (canManage ? '<button class="btn btn-ghost" type="button" data-act="edit-project">Редактировать</button>' : '') +
          (isAdmin(user) && project.status !== 'archived'
            ? '<button class="btn btn-ghost" type="button" data-act="archive">В архив</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="tabs" role="tablist">' +
        [['board', 'Доска'], ['list', 'Список задач'], ['members', 'Участники'], ['info', 'Информация о проекте']]
          .map(t => '<a class="tab' + (tab === t[0] ? ' tab-active' : '') + '" href="#/project/' + esc(project.id) + '?tab=' + t[0] + '">' + esc(t[1]) + '</a>').join('') +
      '</div>' +
    '</div>';

    if (tab === 'list') html += renderProjectList(project);
    else if (tab === 'members') html += renderProjectMembers(project);
    else if (tab === 'info') html += renderProjectInfo(project);
    else {
      const tasks = stats.tasks;
      html += tasks.length
        ? '<div class="board-hint">Перетащите карточку в другую колонку, чтобы изменить статус</div>' + renderBoard(tasks)
        : emptyState('В проекте пока нет задач', canCreate ? 'Нажмите «Создать задачу», чтобы начать' : 'Задачи создаёт руководитель проекта');
    }

    return html;
  },

  mount(route, root) {
    const user = Session.user;
    const project = getProject(route.args[0]);
    if (!project || !canSeeProject(project, user)) {
      const back = root.querySelector('.empty');
      if (back) back.insertAdjacentHTML('beforeend', '<div class="empty-actions"><a class="btn btn-ghost" href="#/projects">К списку проектов</a></div>');
      return;
    }
    const tab = route.query.tab || 'board';

    const newTaskBtn = root.querySelector('[data-act="new-task"]');
    if (newTaskBtn) newTaskBtn.addEventListener('click', () =>
      openTaskForm({ projectId: project.id, onSaved: () => { rerender(); refreshShell(); } }));

    const editBtn = root.querySelector('[data-act="edit-project"]');
    if (editBtn) editBtn.addEventListener('click', () => openProjectForm(project));

    const archiveBtn = root.querySelector('[data-act="archive"]');
    if (archiveBtn) archiveBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Архивировать проект',
        text: 'Проект «' + project.name + '» перейдёт в архив. Он останется доступным для просмотра.',
        confirmText: 'Архивировать',
        danger: true
      });
      if (!ok) return;
      archiveProject(project, user);
      toast('Проект перемещён в архив');
      rerender();
    });

    root.querySelectorAll('.link-btn[data-emp]').forEach(btn => {
      btn.addEventListener('click', () => openEmployeeCard(btn.getAttribute('data-emp')));
    });

    if (tab === 'board') bindBoardDnD(root, () => true);
    if (tab === 'list') bindProjectList(project, root);
    if (tab === 'members') bindProjectMembers(project, root);

    root.querySelectorAll('.task-row').forEach(row => {
      const open = () => go('#/task/' + row.getAttribute('data-task-id'));
      row.addEventListener('click', open);
      row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });
  }
};

/* --- Вкладка «Список задач» --- */

function renderProjectList(project) {
  const state = projectTabState[project.id] || (projectTabState[project.id] = {
    search: '', status: '', priority: '', assignee: '', overdueOnly: false
  });
  const s = state;
  let list = db().tasks.filter(t => t.projectId === project.id);

  if (s.search) {
    const q = s.search.toLowerCase();
    list = list.filter(t => t.title.toLowerCase().includes(q) || t.code.toLowerCase().includes(q));
  }
  if (s.status) list = list.filter(t => t.status === s.status);
  if (s.priority) list = list.filter(t => t.priority === s.priority);
  if (s.assignee) list = list.filter(t => t.assigneeId === s.assignee);
  if (s.overdueOnly) list = list.filter(isOverdue);

  list.sort((a, b) => {
    const oa = isOverdue(a) ? 0 : 1, ob = isOverdue(b) ? 0 : 1;
    if (oa !== ob) return oa - ob;
    return PRIORITY_MAP[b.priority].rank - PRIORITY_MAP[a.priority].rank;
  });

  const memberIds = Array.from(new Set([project.leadId].concat(project.memberIds)));
  const activeFilters = !!(s.search || s.status || s.priority || s.assignee || s.overdueOnly);

  return '<div class="card card-pad toolbar-wrap"><div class="toolbar">' +
      '<div class="search-inline">' +
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>' +
        '<input class="input" type="search" id="pl-search" placeholder="Поиск задачи" value="' + esc(s.search) + '">' +
      '</div>' +
      '<select class="select" id="pl-status"><option value="">Все статусы</option>' +
        STATUSES.map(x => '<option value="' + x.id + '"' + (s.status === x.id ? ' selected' : '') + '>' + esc(x.label) + '</option>').join('') + '</select>' +
      '<select class="select" id="pl-priority"><option value="">Любой приоритет</option>' +
        PRIORITIES.map(p => '<option value="' + p.id + '"' + (s.priority === p.id ? ' selected' : '') + '>' + esc(p.label) + '</option>').join('') + '</select>' +
      '<select class="select" id="pl-assignee"><option value="">Все исполнители</option>' +
        memberIds.map(id => { const u = getUser(id); return u ? '<option value="' + esc(u.id) + '"' + (s.assignee === u.id ? ' selected' : '') + '>' + esc(userName(u)) + '</option>' : ''; }).join('') + '</select>' +
      '<label class="checkbox-row chip-toggle"><input type="checkbox" id="pl-overdue"' + (s.overdueOnly ? ' checked' : '') + '><span>Только просроченные</span></label>' +
      (activeFilters ? '<button class="btn btn-ghost btn-sm" type="button" id="pl-reset">Сбросить</button>' : '') +
    '</div>' +
    '<p class="hint">Найдено задач: <strong>' + list.length + '</strong></p></div>' +
    (list.length
      ? '<div class="card list-card"><div class="list">' + list.map(t => taskRowHTML(t, { showReporter: true })).join('') + '</div></div>'
      : emptyState('Задачи не найдены', activeFilters ? 'Измените или сбросьте фильтры' : 'В проекте ещё нет задач'));
}

function bindProjectList(project, root) {
  const s = projectTabState[project.id];
  const search = root.querySelector('#pl-search');
  if (search) search.addEventListener('input', debounce(e => {
    s.search = e.target.value;
    rerender();
    const again = document.querySelector('#pl-search');
    if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
  }, 300));

  const bindSel = (id, key) => {
    const node = root.querySelector(id);
    if (node) node.addEventListener('change', e => { s[key] = e.target.value; rerender(); });
  };
  bindSel('#pl-status', 'status');
  bindSel('#pl-priority', 'priority');
  bindSel('#pl-assignee', 'assignee');

  const overdue = root.querySelector('#pl-overdue');
  if (overdue) overdue.addEventListener('change', e => { s.overdueOnly = e.target.checked; rerender(); });

  const reset = root.querySelector('#pl-reset');
  if (reset) reset.addEventListener('click', () => {
    Object.assign(s, { search: '', status: '', priority: '', assignee: '', overdueOnly: false });
    rerender();
  });
}

/* --- Вкладка «Участники» --- */

function renderProjectMembers(project) {
  const user = Session.user;
  const canManage = canManageProject(project, user);
  const ids = Array.from(new Set([project.leadId].concat(project.memberIds)));
  const others = db().users.filter(u => !ids.includes(u.id));

  let html = '';

  if (canManage && others.length) {
    html += '<div class="card card-pad"><div class="toolbar">' +
      '<select class="select" id="pm-add-select">' +
        others.map(u => '<option value="' + esc(u.id) + '">' + esc(userName(u)) + ' — ' + esc(u.position) + '</option>').join('') +
      '</select>' +
      '<button class="btn btn-primary btn-sm" type="button" id="pm-add">Добавить участника</button>' +
    '</div></div>';
  }

  html += '<div class="grid grid-3">' + ids.map(id => {
    const u = getUser(id);
    if (!u) return '';
    const st = userStats(u.id);
    const isLead = u.id === project.leadId;
    return '<div class="member-card member-card-click" data-emp="' + esc(u.id) + '" tabindex="0" role="button">' +
      '<div class="member-head">' + avatarHTML(u, 'avatar-lg') +
        '<div class="member-info"><span class="member-name">' + esc(userName(u)) + (isLead ? ' <span class="badge badge-role role-lead">Руководитель</span>' : '') + '</span>' +
        '<span class="member-role">' + esc(u.position) + '</span></div>' +
        (canManage && !isLead ? '<button class="icon-btn member-remove" type="button" data-remove="' + esc(u.id) + '" title="Исключить из проекта">' +
          '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' : '') +
      '</div>' +
      '<div class="member-stats">' +
        '<span><strong>' + st.active + '</strong> активных</span>' +
        '<span><strong class="' + (st.overdue ? 'text-danger' : '') + '">' + st.overdue + '</strong> просрочено</span>' +
      '</div>' +
      workloadHTML(st.load) +
    '</div>';
  }).join('') + '</div>';

  return html;
}

function bindProjectMembers(project, root) {
  const user = Session.user;
  const canManage = canManageProject(project, user);

  root.querySelectorAll('.member-card').forEach(card => {
    const open = () => openEmployeeCard(card.getAttribute('data-emp'));
    card.addEventListener('click', e => {
      if (e.target.closest('[data-remove]')) return;
      open();
    });
    card.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  });

  root.querySelectorAll('[data-remove]').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const id = btn.getAttribute('data-remove');
      const u = getUser(id);
      const ok = await confirmDialog({
        title: 'Исключить участника',
        text: 'Убрать ' + userName(u) + ' из проекта «' + project.name + '»?',
        confirmText: 'Исключить',
        danger: true
      });
      if (!ok) return;
      project.memberIds = project.memberIds.filter(m => m !== id);
      Store.save();
      toast('Участник исключён');
      rerender();
    });
  });

  const addBtn = root.querySelector('#pm-add');
  if (addBtn) addBtn.addEventListener('click', () => {
    const select = root.querySelector('#pm-add-select');
    if (!select || !select.value) return;
    if (!project.memberIds.includes(select.value)) project.memberIds.push(select.value);
    Store.save();
    notify(select.value, 'member', 'Вы добавлены в проект «' + project.name + '»', null, project.id);
    Store.save();
    toast('Участник добавлен');
    rerender();
    refreshShell();
  });
}

/* --- Вкладка «Информация о проекте» --- */

function renderProjectInfo(project) {
  const stats = projectStats(project);
  const lead = getUser(project.leadId);
  const progress = stats.tasks.length ? Math.round(stats.done / stats.tasks.length * 100) : 0;

  return '<div class="home-cols">' +
    '<div class="card card-pad">' +
      '<h2 class="section-title">О проекте</h2>' +
      '<p class="proj-desc">' + esc(project.description || 'Описание не заполнено') + '</p>' +
      '<dl class="def-list">' +
        '<div><dt>Статус</dt><dd>' + projectStatusBadge(project.status) + '</dd></div>' +
        '<div><dt>Руководитель</dt><dd>' + (lead
          ? '<button class="link-btn" type="button" data-emp="' + esc(lead.id) + '">' + esc(userName(lead)) + '</button>'
          : '—') + '</dd></div>' +
        '<div><dt>Начало</dt><dd>' + esc(fmtDate(project.startDate)) + '</dd></div>' +
        '<div><dt>Завершение</dt><dd>' + esc(project.endDate ? fmtDate(project.endDate) : '—') + '</dd></div>' +
        '<div><dt>Код</dt><dd>' + esc(project.key) + '</dd></div>' +
        '<div><dt>Создание задач сотрудниками</dt><dd>' + (project.allowEmployeeCreate ? 'Разрешено' : 'Только руководитель') + '</dd></div>' +
      '</dl>' +
    '</div>' +
    '<div class="card card-pad">' +
      '<h2 class="section-title">Прогресс</h2>' +
      '<div class="progress progress-lg"><span style="width:' + progress + '%"></span></div>' +
      '<p class="hint">Выполнено ' + progress + '% задач (' + stats.done + ' из ' + stats.tasks.length + ')</p>' +
      '<div class="stat-row stat-row-3">' +
        '<div class="stat"><span class="stat-value">' + stats.open + '</span><span class="stat-label">Открытых</span></div>' +
        '<div class="stat"><span class="stat-value' + (stats.overdue ? ' stat-danger' : '') + '">' + stats.overdue + '</span><span class="stat-label">Просрочено</span></div>' +
        '<div class="stat"><span class="stat-value">' + stats.members + '</span><span class="stat-label">Участников</span></div>' +
      '</div>' +
      '<h2 class="section-title">Задачи по статусам</h2>' +
      '<div class="bars">' +
        STATUSES.map(s => {
          const n = stats.tasks.filter(t => t.status === s.id).length;
          const pct = stats.tasks.length ? Math.round(n / stats.tasks.length * 100) : 0;
          return '<div class="bar-row"><span class="bar-label">' + esc(s.label) + '</span>' +
            '<span class="bar-track"><span class="bar-fill col-bg-' + s.id + '" style="width:' + pct + '%"></span></span>' +
            '<span class="bar-value">' + n + '</span></div>';
        }).join('') +
      '</div>' +
    '</div>' +
  '</div>';
}
