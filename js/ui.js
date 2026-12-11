/* =========================================================
   NordFlow Tasks — ui.js
   Модальные окна, уведомления-тосты, бейджи, карточки, формы
   ========================================================= */
'use strict';

/* ---------- Реестр представлений ---------- */

const Views = {};

/* ---------- Базовые хелперы ---------- */

function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html).trim();
  return tpl.content.firstElementChild;
}

function qs(sel, root) { return (root || document).querySelector(sel); }
function qsa(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }

/* ---------- Тосты ---------- */

function toast(text, type) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const node = el('<div class="toast toast-' + (type || 'info') + '"></div>');
  node.innerHTML =
    '<span class="toast-icon">' + (type === 'error'
      ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 13 4 4L19 7"/></svg>') + '</span>' +
    '<span class="toast-text">' + esc(text) + '</span>';
  root.appendChild(node);
  setTimeout(() => {
    node.classList.add('toast-out');
    setTimeout(() => node.remove(), 300);
  }, 3200);
}

/* ---------- Модальные окна ---------- */

let modalStack = [];

function openModal(opts) {
  const options = opts || {};
  const root = document.getElementById('modal-root');
  const overlay = el('<div class="modal-overlay"></div>');
  const size = options.size ? ' modal-' + options.size : '';
  const modal = el(
    '<div class="modal' + size + '" role="dialog" aria-modal="true">' +
      '<div class="modal-head">' +
        '<div class="modal-titles">' +
          '<h3 class="modal-title"></h3>' +
          (options.subtitle ? '<p class="modal-sub"></p>' : '') +
        '</div>' +
        '<button class="icon-btn modal-close" type="button" aria-label="Закрыть">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        '</button>' +
      '</div>' +
      '<div class="modal-body"></div>' +
      (options.footer ? '<div class="modal-foot"></div>' : '') +
    '</div>'
  );
  qs('.modal-title', modal).textContent = options.title || '';
  if (options.subtitle) qs('.modal-sub', modal).textContent = options.subtitle;
  if (typeof options.body === 'string') qs('.modal-body', modal).innerHTML = options.body;
  else if (options.body) qs('.modal-body', modal).appendChild(options.body);
  if (options.footer) {
    const foot = qs('.modal-foot', modal);
    if (typeof options.footer === 'string') foot.innerHTML = options.footer;
    else foot.appendChild(options.footer);
  }

  overlay.appendChild(modal);
  root.appendChild(overlay);
  document.body.classList.add('no-scroll');

  const handle = {
    el: modal,
    overlay,
    body: qs('.modal-body', modal),
    foot: qs('.modal-foot', modal),
    close() {
      const idx = modalStack.indexOf(handle);
      if (idx >= 0) modalStack.splice(idx, 1);
      overlay.classList.add('closing');
      setTimeout(() => overlay.remove(), 180);
      if (!modalStack.length) document.body.classList.remove('no-scroll');
      if (options.onClose) options.onClose();
    }
  };

  qs('.modal-close', modal).addEventListener('click', handle.close);
  overlay.addEventListener('mousedown', e => {
    if (e.target === overlay && !options.sticky) handle.close();
  });

  modalStack.push(handle);
  setTimeout(() => {
    const focusable = qs('input, select, textarea, button.modal-primary', modal);
    if (focusable) focusable.focus();
  }, 60);
  return handle;
}

function closeModal() {
  const top = modalStack[modalStack.length - 1];
  if (top) top.close();
}

function closeAllModals() {
  while (modalStack.length) modalStack[modalStack.length - 1].close();
}

function confirmDialog(opts) {
  const o = opts || {};
  return new Promise(resolve => {
    const handle = openModal({
      title: o.title || 'Подтверждение',
      body: '<p class="confirm-text">' + esc(o.text || '') + '</p>',
      footer:
        '<div class="modal-actions">' +
          '<button class="btn btn-ghost" data-act="cancel" type="button">' + esc(o.cancelText || 'Отмена') + '</button>' +
          '<button class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-act="ok" type="button">' + esc(o.confirmText || 'Продолжить') + '</button>' +
        '</div>',
      onClose: () => resolve(false)
    });
    qs('[data-act="cancel"]', handle.el).addEventListener('click', () => { handle.close(); });
    qs('[data-act="ok"]', handle.el).addEventListener('click', () => {
      handle.close();
      resolve(true);
    });
  });
}

/* ---------- Аватары и бейджи ---------- */

const AVATAR_COLORS = ['#0d3b52', '#12666b', '#1b7f8c', '#204e7a', '#3a2f6b', '#7a3f5c', '#2f6b45', '#8a5a1f'];

function avatarColor(id) {
  let hash = 0;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function initialsOf(user) {
  if (!user) return '?';
  return ((user.firstName || ' ')[0] + (user.lastName ? user.lastName[0] : '')).toUpperCase();
}

function avatarHTML(user, sizeClass) {
  const cls = 'avatar' + (sizeClass ? ' ' + sizeClass : '');
  if (!user) return '<span class="' + cls + '" style="background:#889">?</span>';
  if (user.photo) {
    return '<span class="' + cls + '"><img src="' + esc(user.photo) + '" alt="' + esc(userName(user)) + '"></span>';
  }
  return '<span class="' + cls + '" style="background:' + avatarColor(user.id) + '">' + esc(initialsOf(user)) + '</span>';
}

function statusBadge(status) {
  const s = STATUS_MAP[status] || { label: status };
  return '<span class="badge badge-status badge-' + esc(status) + '">' + esc(s.label) + '</span>';
}

function priorityBadge(priority) {
  const p = PRIORITY_MAP[priority] || { label: priority };
  return '<span class="badge badge-prio prio-' + esc(priority) + '">' +
    '<span class="prio-dot"></span>' + esc(p.label) + '</span>';
}

function projectStatusBadge(status) {
  const s = PROJECT_STATUS_MAP[status] || { label: status };
  return '<span class="badge badge-proj pstat-' + esc(status) + '">' + esc(s.label) + '</span>';
}

function roleBadge(role) {
  const r = ROLE_MAP[role] || { label: role };
  return '<span class="badge badge-role role-' + esc(role) + '">' + esc(r.label) + '</span>';
}

function workloadHTML(load) {
  const value = clamp(load, 0, 100);
  const tone = value > 85 ? 'danger' : value > 60 ? 'warn' : 'ok';
  return '<div class="workload" title="Загрузка: ' + value + '%">' +
    '<div class="workload-bar"><span class="workload-fill workload-' + tone + '" style="width:' + value + '%"></span></div>' +
    '<span class="workload-num workload-' + tone + '">' + value + '%</span></div>';
}

function emptyState(title, hint) {
  return '<div class="empty">' +
    '<svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h8M8 13h5"/></svg>' +
    '<p class="empty-title">' + esc(title) + '</p>' +
    (hint ? '<p class="empty-hint">' + esc(hint) + '</p>' : '') +
    '</div>';
}

function overdueMark(task) {
  return isOverdue(task) ? '<span class="overdue-mark" title="Просрочено">Просрочено</span>' : '';
}

/* ---------- Карточка задачи (Kanban) ---------- */

function taskCardHTML(task, opts) {
  const o = opts || {};
  const assignee = getUser(task.assigneeId);
  const overdue = isOverdue(task);
  const tags = (task.tags || []).slice(0, 3).map(t => '<span class="tag">' + esc(t) + '</span>').join('');
  return '' +
  '<article class="task-card' + (overdue ? ' overdue' : '') + '" data-task-id="' + esc(task.id) + '"' +
    (o.draggable !== false ? ' draggable="true"' : '') + ' tabindex="0">' +
    '<div class="task-card-top">' +
      '<span class="task-code">' + esc(task.code) + '</span>' +
      priorityBadge(task.priority) +
    '</div>' +
    '<h4 class="task-card-title">' + esc(task.title) + '</h4>' +
    (tags ? '<div class="tags">' + tags + '</div>' : '') +
    '<div class="task-card-meta">' +
      '<span class="task-deadline' + (overdue ? ' is-overdue' : '') + '">' +
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>' +
        esc(fmtDeadline(task.deadline)) +
      '</span>' +
      '<span class="task-counters">' +
        (task.attachments.length ? '<span class="counter" title="Вложения"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.5 12.5 21a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7.5-7.5"/></svg>' + task.attachments.length + '</span>' : '') +
        (task.comments.length ? '<span class="counter" title="Комментарии"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' + task.comments.length + '</span>' : '') +
      '</span>' +
    '</div>' +
    '<div class="task-card-foot">' +
      (assignee ? avatarHTML(assignee, 'avatar-xs') : '<span class="avatar avatar-xs avatar-none">—</span>') +
      '<span class="task-assignee">' + esc(assignee ? userName(assignee) : 'Не назначен') + '</span>' +
      overdueMark(task) +
    '</div>' +
  '</article>';
}

/* ---------- Строка задачи (список) ---------- */

function taskRowHTML(task, opts) {
  const o = opts || {};
  const assignee = getUser(task.assigneeId);
  const reporter = getUser(task.reporterId);
  const project = getProject(task.projectId);
  const overdue = isOverdue(task);
  return '' +
  '<div class="task-row' + (overdue ? ' overdue' : '') + '" data-task-id="' + esc(task.id) + '" tabindex="0" role="button">' +
    '<div class="task-row-main">' +
      '<span class="task-code">' + esc(task.code) + '</span>' +
      '<span class="task-row-title">' + esc(task.title) + '</span>' +
      overdueMark(task) +
    '</div>' +
    (o.hideProject ? '' : '<span class="task-row-project">' + esc(project ? project.name : '—') + '</span>') +
    statusBadge(task.status) +
    priorityBadge(task.priority) +
    '<span class="task-row-deadline' + (overdue ? ' is-overdue' : '') + '">' + esc(fmtDeadline(task.deadline)) + '</span>' +
    '<span class="task-row-assignee">' + (assignee ? avatarHTML(assignee, 'avatar-xs') + '<span>' + esc(userName(assignee)) + '</span>' : '—') + '</span>' +
    (o.showReporter ? '<span class="task-row-reporter">' + esc(reporter ? userName(reporter) : '—') + '</span>' : '') +
  '</div>';
}

/* ---------- Карточка проекта ---------- */

function projectCardHTML(project) {
  const lead = getUser(project.leadId);
  const stats = projectStats(project);
  const diff = daysDiff(project.endDate);
  return '' +
  '<article class="project-card" data-project-id="' + esc(project.id) + '" tabindex="0" role="button">' +
    '<div class="project-card-head">' +
      '<span class="project-key">' + esc(project.key) + '</span>' +
      projectStatusBadge(project.status) +
    '</div>' +
    '<h3 class="project-card-title">' + esc(project.name) + '</h3>' +
    '<p class="project-card-desc">' + esc(project.description || 'Без описания') + '</p>' +
    '<div class="project-card-stats">' +
      '<span class="pstat" title="Открытых задач"><strong>' + stats.open + '</strong> открытых</span>' +
      '<span class="pstat" title="Участников"><strong>' + stats.members + '</strong> уч.</span>' +
      (stats.overdue ? '<span class="pstat pstat-overdue"><strong>' + stats.overdue + '</strong> просрочено</span>' : '') +
    '</div>' +
    '<div class="project-card-foot">' +
      '<span class="project-lead">' + (lead ? avatarHTML(lead, 'avatar-xs') + '<span>' + esc(userName(lead)) + '</span>' : '—') + '</span>' +
      '<span class="project-date' + (diff !== null && diff < 0 && project.status !== 'done' && project.status !== 'archived' ? ' is-overdue' : '') + '">' +
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>' +
        esc(project.endDate ? fmtDate(project.endDate) : '—') +
      '</span>' +
    '</div>' +
    '<div class="progress"><span style="width:' + (stats.tasks.length ? Math.round(stats.done / stats.tasks.length * 100) : 0) + '%"></span></div>' +
  '</article>';
}

/* ---------- Форма задачи ---------- */

function memberOptions(project, selectedId, withEmpty) {
  if (!project) return '<option value="">— выберите проект —</option>';
  const ids = Array.from(new Set([project.leadId].concat(project.memberIds)));
  let html = withEmpty ? '<option value="">— не назначен —</option>' : '';
  ids.forEach(id => {
    const u = getUser(id);
    if (!u) return;
    html += '<option value="' + esc(u.id) + '"' + (u.id === selectedId ? ' selected' : '') + '>' + esc(userName(u)) + ' — ' + esc(u.position) + '</option>';
  });
  return html;
}

function projectOptions(selectedId, user, withEmpty) {
  const list = visibleProjects(user).filter(p => p.status !== 'archived' || p.id === selectedId);
  let html = withEmpty ? '<option value="">— выберите проект —</option>' : '';
  list.forEach(p => {
    html += '<option value="' + esc(p.id) + '"' + (p.id === selectedId ? ' selected' : '') + '>' + esc(p.name) + '</option>';
  });
  return html;
}

function openTaskForm(opts) {
  const o = opts || {};
  const actor = Session.user;
  const existing = o.task || null;
  const defaultProjectId = o.projectId || (existing && existing.projectId) || (visibleProjects(actor)[0] || {}).id;
  let currentProjectId = defaultProjectId;

  const attachments = existing ? existing.attachments.map(a => Object.assign({}, a)) : [];

  const body =
    '<form class="form" id="task-form" novalidate>' +
      '<div class="field field-required">' +
        '<label class="label" for="tf-title">Название задачи</label>' +
        '<input class="input" id="tf-title" name="title" type="text" maxlength="140" placeholder="Например: Сверстать страницу тарифов" value="' + esc(existing ? existing.title : '') + '">' +
        '<p class="error-text" data-err="title" hidden>Укажите название задачи</p>' +
      '</div>' +

      '<div class="field">' +
        '<label class="label" for="tf-desc">Подробное описание</label>' +
        '<textarea class="textarea" id="tf-desc" name="description" rows="4" placeholder="Цель, критерии готовности, ссылки…">' + esc(existing ? existing.description : '') + '</textarea>' +
      '</div>' +

      '<div class="form-grid">' +
        '<div class="field field-required">' +
          '<label class="label" for="tf-project">Проект</label>' +
          '<select class="select" id="tf-project" name="projectId">' + projectOptions(currentProjectId, actor, !existing) + '</select>' +
          '<p class="error-text" data-err="projectId" hidden>Выберите проект</p>' +
        '</div>' +
        '<div class="field field-required">' +
          '<label class="label" for="tf-status">Статус</label>' +
          '<select class="select" id="tf-status" name="status">' +
            STATUSES.map(s => '<option value="' + s.id + '"' + ((existing ? existing.status : (o.status || 'backlog')) === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('') +
          '</select>' +
        '</div>' +
      '</div>' +

      '<div class="form-grid">' +
        '<div class="field field-required">' +
          '<label class="label" for="tf-assignee">Исполнитель</label>' +
          '<select class="select" id="tf-assignee" name="assigneeId">' + memberOptions(getProject(currentProjectId), existing ? existing.assigneeId : '', true) + '</select>' +
          '<p class="error-text" data-err="assigneeId" hidden>Назначьте исполнителя</p>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label" for="tf-reporter">Постановщик</label>' +
          '<select class="select" id="tf-reporter" name="reporterId"' + (isAdmin(actor) || isManager(actor) ? '' : ' disabled') + '>' +
            memberOptions(getProject(currentProjectId), existing ? existing.reporterId : actor.id) +
          '</select>' +
        '</div>' +
      '</div>' +

      '<div class="form-grid">' +
        '<div class="field field-required">' +
          '<label class="label" for="tf-priority">Приоритет</label>' +
          '<select class="select" id="tf-priority" name="priority">' +
            PRIORITIES.map(p => '<option value="' + p.id + '"' + ((existing ? existing.priority : 'medium') === p.id ? ' selected' : '') + '>' + esc(p.label) + '</option>').join('') +
          '</select>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label" for="tf-deadline">Дедлайн</label>' +
          '<input class="input" id="tf-deadline" name="deadline" type="date" value="' + esc(existing ? existing.deadline : '') + '">' +
        '</div>' +
      '</div>' +

      '<div class="form-grid">' +
        '<div class="field">' +
          '<label class="label">Дата создания</label>' +
          '<input class="input" type="text" value="' + esc(existing ? fmtDateTime(existing.createdAt) : fmtDateTime(new Date().toISOString())) + '" disabled>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label" for="tf-tags">Теги</label>' +
          '<input class="input" id="tf-tags" name="tags" type="text" placeholder="frontend, срочно" value="' + esc(existing ? (existing.tags || []).join(', ') : '') + '">' +
        '</div>' +
      '</div>' +

      '<div class="field">' +
        '<label class="label">Вложения: ссылки и файлы</label>' +
        '<div class="attach-list" id="tf-attachments"></div>' +
        '<div class="attach-add">' +
          '<input class="input" id="tf-att-name" type="text" placeholder="Название">' +
          '<input class="input" id="tf-att-url" type="url" placeholder="https://…">' +
          '<button class="btn btn-ghost btn-sm" type="button" id="tf-att-add">Добавить ссылку</button>' +
        '</div>' +
        '<div class="attach-add">' +
          '<label class="btn btn-ghost btn-sm file-label">Прикрепить файл<input type="file" id="tf-file" hidden></label>' +
          '<span class="hint">До 200 КБ — хранится локально в браузере</span>' +
        '</div>' +
      '</div>' +
    '</form>';

  const handle = openModal({
    title: existing ? 'Редактирование задачи' : 'Новая задача',
    subtitle: existing ? existing.code : '',
    body,
    size: 'lg',
    footer:
      '<div class="modal-actions">' +
        '<button class="btn btn-ghost" type="button" data-act="cancel">Отмена</button>' +
        '<button class="btn btn-primary" type="button" data-act="save">' + (existing ? 'Сохранить' : 'Создать задачу') + '</button>' +
      '</div>'
  });

  const form = qs('#task-form', handle.el);
  const attachBox = qs('#tf-attachments', handle.el);

  function renderAttachments() {
    if (!attachments.length) {
      attachBox.innerHTML = '<span class="hint">Вложений пока нет</span>';
      return;
    }
    attachBox.innerHTML = attachments.map(a =>
      '<span class="file-chip" data-att="' + esc(a.id) + '">' +
        '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>' +
        esc(a.name) +
        '<button type="button" class="file-chip-x" aria-label="Удалить вложение">×</button>' +
      '</span>'
    ).join('');
  }
  renderAttachments();

  attachBox.addEventListener('click', e => {
    const btn = e.target.closest('.file-chip-x');
    if (!btn) return;
    const id = btn.closest('[data-att]').getAttribute('data-att');
    const idx = attachments.findIndex(a => a.id === id);
    if (idx >= 0) attachments.splice(idx, 1);
    renderAttachments();
  });

  qs('#tf-att-add', handle.el).addEventListener('click', () => {
    const name = qs('#tf-att-name', handle.el).value.trim();
    const url = qs('#tf-att-url', handle.el).value.trim();
    if (!name || !url) { toast('Укажите название и ссылку', 'error'); return; }
    attachments.push({ id: uid('a'), name, url, kind: 'link' });
    qs('#tf-att-name', handle.el).value = '';
    qs('#tf-att-url', handle.el).value = '';
    renderAttachments();
  });

  qs('#tf-file', handle.el).addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 200 * 1024) { toast('Файл больше 200 КБ — используйте ссылку', 'error'); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      attachments.push({ id: uid('a'), name: file.name, url: reader.result, kind: 'file' });
      renderAttachments();
      toast('Файл прикреплён');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  // При смене проекта обновляем списки участников
  qs('#tf-project', handle.el).addEventListener('change', e => {
    currentProjectId = e.target.value;
    const p = getProject(currentProjectId);
    qs('#tf-assignee', handle.el).innerHTML = memberOptions(p, '', true);
    qs('#tf-reporter', handle.el).innerHTML = memberOptions(p, Session.user.id);
  });

  function setError(name, on) {
    const msg = qs('[data-err="' + name + '"]', handle.el);
    if (msg) msg.hidden = !on;
    const field = qs('[name="' + name + '"]', handle.el);
    if (field) field.classList.toggle('invalid', !!on);
  }

  qs('[data-act="cancel"]', handle.el).addEventListener('click', handle.close);
  qs('[data-act="save"]', handle.el).addEventListener('click', () => {
    const titleInput = qs('#tf-title', handle.el);
    const title = titleInput ? titleInput.value.trim() : '';
    const projectId = form.projectId.value;
    const assigneeId = form.assigneeId.value;
    const status = form.status.value;
    const priority = form.priority.value;

    setError('title', !title);
    setError('projectId', !projectId);
    setError('assigneeId', !assigneeId);
    if (!title || !projectId || !assigneeId) {
      toast('Заполните обязательные поля', 'error');
      return;
    }

    const tags = form.tags.value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8);
    const payload = {
      title, projectId, assigneeId, status, priority, tags,
      description: form.description.value.trim(),
      deadline: form.deadline.value,
      reporterId: form.reporterId.disabled ? (existing ? existing.reporterId : Session.user.id) : (form.reporterId.value || Session.user.id),
      attachments
    };

    if (existing) {
      const patch = Object.assign({}, payload);
      delete patch.attachments;
      const before = {};
      Object.keys(patch).forEach(k => { before[k] = existing[k]; });
      updateTask(existing, patch, Session.user);
      // вложения отдельно
      const added = attachments.filter(a => !existing.attachments.some(x => x.id === a.id));
      const removed = existing.attachments.filter(a => !attachments.some(x => x.id === a.id));
      if (added.length || removed.length) {
        existing.attachments = attachments;
        if (added.length) pushHistory(existing, Session.user, 'прикрепил(а) вложение «' + added[0].name + '»' + (added.length > 1 ? ' (+' + (added.length - 1) + ')' : ''));
        removed.forEach(a => pushHistory(existing, Session.user, 'удалил(а) вложение «' + a.name + '»'));
        Store.save();
      }
      toast('Задача обновлена');
    } else {
      const task = createTask(payload, Session.user);
      toast('Задача ' + task.code + ' создана');
    }
    handle.close();
    if (o.onSaved) o.onSaved();
    else rerender();
  });

  return handle;
}

/* ---------- Форма проекта ---------- */

function openProjectForm(project) {
  const actor = Session.user;
  const existing = project || null;
  const members = existing ? existing.memberIds.slice() : [];
  const users = db().users;

  const body =
    '<form class="form" id="project-form" novalidate>' +
      '<div class="field field-required">' +
        '<label class="label" for="pf-name">Название проекта</label>' +
        '<input class="input" id="pf-name" name="name" type="text" maxlength="120" placeholder="Например: Редизайн личного кабинета" value="' + esc(existing ? existing.name : '') + '">' +
        '<p class="error-text" data-err="name" hidden>Укажите название проекта</p>' +
      '</div>' +
      '<div class="field">' +
        '<label class="label" for="pf-desc">Описание</label>' +
        '<textarea class="textarea" id="pf-desc" name="description" rows="3" placeholder="Цель проекта и ожидаемый результат">' + esc(existing ? existing.description : '') + '</textarea>' +
      '</div>' +
      '<div class="form-grid">' +
        '<div class="field field-required">' +
          '<label class="label" for="pf-lead">Руководитель проекта</label>' +
          '<select class="select" id="pf-lead" name="leadId">' +
            users.filter(u => u.role !== 'employee' || u.id === (existing && existing.leadId))
              .map(u => '<option value="' + esc(u.id) + '"' + ((existing ? existing.leadId : '') === u.id ? ' selected' : '') + '>' + esc(userName(u)) + ' — ' + esc(u.position) + '</option>').join('') +
          '</select>' +
        '</div>' +
        '<div class="field">' +
          '<label class="label" for="pf-status">Статус</label>' +
          '<select class="select" id="pf-status" name="status">' +
            PROJECT_STATUSES.map(s => '<option value="' + s.id + '"' + ((existing ? existing.status : 'planned') === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>').join('') +
          '</select>' +
        '</div>' +
      '</div>' +
      '<div class="form-grid">' +
        '<div class="field field-required">' +
          '<label class="label" for="pf-start">Дата начала</label>' +
          '<input class="input" id="pf-start" name="startDate" type="date" value="' + esc(existing ? existing.startDate : todayISO()) + '">' +
        '</div>' +
        '<div class="field field-required">' +
          '<label class="label" for="pf-end">Плановая дата завершения</label>' +
          '<input class="input" id="pf-end" name="endDate" type="date" value="' + esc(existing ? existing.endDate : '') + '">' +
          '<p class="error-text" data-err="endDate" hidden>Укажите дату завершения</p>' +
        '</div>' +
      '</div>' +
      '<div class="field">' +
        '<label class="label">Участники</label>' +
        '<div class="check-grid" id="pf-members">' +
          users.map(u =>
            '<label class="check-item">' +
              '<input type="checkbox" value="' + esc(u.id) + '"' + (members.includes(u.id) ? ' checked' : '') + '>' +
              '<span class="check-info">' +
                '<span class="check-name">' + esc(userName(u)) + '</span>' +
                '<span class="check-sub">' + esc(u.position) + '</span>' +
              '</span>' +
            '</label>'
          ).join('') +
        '</div>' +
      '</div>' +
      '<label class="checkbox-row">' +
        '<input type="checkbox" id="pf-allow" name="allowEmployeeCreate"' + (existing && existing.allowEmployeeCreate ? ' checked' : '') + '>' +
        '<span>Сотрудники могут создавать задачи в этом проекте</span>' +
      '</label>' +
    '</form>';

  const handle = openModal({
    title: existing ? 'Редактирование проекта' : 'Создание проекта',
    body,
    size: 'lg',
    footer:
      '<div class="modal-actions">' +
        '<button class="btn btn-ghost" type="button" data-act="cancel">Отмена</button>' +
        '<button class="btn btn-primary" type="button" data-act="save">' + (existing ? 'Сохранить' : 'Создать проект') + '</button>' +
      '</div>'
  });

  const form = qs('#project-form', handle.el);

  function setError(name, on) {
    const msg = qs('[data-err="' + name + '"]', handle.el);
    if (msg) msg.hidden = !on;
    const field = qs('[name="' + name + '"]', handle.el);
    if (field) field.classList.toggle('invalid', !!on);
  }

  qs('[data-act="cancel"]', handle.el).addEventListener('click', handle.close);
  qs('[data-act="save"]', handle.el).addEventListener('click', () => {
    const nameInput = qs('#pf-name', handle.el);
    const name = nameInput ? nameInput.value.trim() : '';
    const endDate = form.endDate.value;
    setError('name', !name);
    setError('endDate', !endDate);
    if (!name || !endDate) { toast('Заполните обязательные поля', 'error'); return; }

    const leadId = form.leadId.value;
    const memberIds = qsa('#pf-members input:checked', handle.el).map(i => i.value);
    if (!memberIds.includes(leadId)) memberIds.push(leadId);

    const payload = {
      name, endDate,
      description: form.description.value.trim(),
      leadId, memberIds,
      startDate: form.startDate.value || todayISO(),
      status: form.status.value,
      allowEmployeeCreate: form.allowEmployeeCreate.checked
    };

    if (existing) {
      updateProject(existing, payload, Session.user);
      toast('Проект обновлён');
    } else {
      createProject(payload, Session.user);
      toast('Проект создан');
    }
    handle.close();
    rerender();
  });

  return handle;
}

/* ---------- Карточка сотрудника ---------- */

function openEmployeeCard(userId) {
  const user = getUser(userId);
  if (!user) return;
  const stats = userStats(user.id);
  const tasks = db().tasks
    .filter(t => t.assigneeId === user.id && isOpen(t) && canSeeProject(getProject(t.projectId), Session.user))
    .sort((a, b) => PRIORITY_MAP[b.priority].rank - PRIORITY_MAP[a.priority].rank);

  const body =
    '<div class="emp-head">' +
      avatarHTML(user, 'avatar-xl') +
      '<div class="emp-head-info">' +
        '<h4>' + esc(userName(user)) + '</h4>' +
        '<p class="muted">' + esc(user.position) + '</p>' +
        '<div class="emp-badges">' + roleBadge(user.role) + '<span class="badge badge-plain">' + esc(user.email) + '</span></div>' +
      '</div>' +
    '</div>' +
    '<div class="stat-row stat-row-3">' +
      '<div class="stat"><span class="stat-value">' + stats.active + '</span><span class="stat-label">Активных задач</span></div>' +
      '<div class="stat"><span class="stat-value' + (stats.overdue ? ' stat-danger' : '') + '">' + stats.overdue + '</span><span class="stat-label">Просрочено</span></div>' +
      '<div class="stat"><span class="stat-value">' + stats.load + '%</span><span class="stat-label">Загрузка</span></div>' +
    '</div>' +
    '<h5 class="section-title">Активные задачи</h5>' +
    (tasks.length
      ? '<div class="list">' + tasks.slice(0, 12).map(t => taskRowHTML(t)).join('') + '</div>'
      : emptyState('Активных задач нет', 'У сотрудника свободная загрузка'));

  const handle = openModal({ title: 'Сотрудник', body, size: 'lg' });
  handle.body.addEventListener('click', e => {
    const row = e.target.closest('.task-row');
    if (row) { handle.close(); location.hash = '#/task/' + row.getAttribute('data-task-id'); }
  });
}

/* ---------- Общие фрагменты разметки ---------- */

function pageHead(title, sub, actionsHtml) {
  return '<div class="page-head">' +
    '<div class="page-titles"><h1 class="page-title">' + esc(title) + '</h1>' +
    (sub ? '<p class="page-sub">' + esc(sub) + '</p>' : '') + '</div>' +
    (actionsHtml ? '<div class="page-actions">' + actionsHtml + '</div>' : '') +
  '</div>';
}

function statCard(label, value, tone, iconSvg) {
  return '<div class="stat-card ' + (tone || '') + '">' +
    '<span class="stat-card-icon">' + iconSvg + '</span>' +
    '<span class="stat-card-body"><strong>' + value + '</strong><small>' + esc(label) + '</small></span>' +
  '</div>';
}

const ICONS = {
  tasks: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>',
  overdue: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.01"/></svg>',
  week: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  projects: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
};
