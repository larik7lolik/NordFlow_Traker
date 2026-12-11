/* =========================================================
   NordFlow Tasks — views-task.js
   Страница задачи: #/task/:id
   ========================================================= */
'use strict';

/* ---------- Иконки счётчиков ---------- */

const taskPageIconComment =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
const taskPageIconClip =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.5 12.5 21a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7.5-7.5"/></svg>';

/* ---------- Вспомогательные функции (префикс taskPage*) ---------- */

function taskPageStatusSelect(task) {
  return '<select class="select" data-tact="status" aria-label="Быстрая смена статуса">' +
    STATUSES.map(s =>
      '<option value="' + esc(s.id) + '"' + (task.status === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'
    ).join('') +
    '</select>';
}

function taskPageHeader(task, opts) {
  return '' +
  '<div class="page-head">' +
    '<div class="page-titles">' +
      '<div class="row">' +
        '<span class="task-code">' + esc(task.code) + '</span>' +
        overdueMark(task) +
      '</div>' +
      '<h1 class="page-title">' + esc(task.title) + '</h1>' +
      '<div class="row">' +
        statusBadge(task.status) +
        priorityBadge(task.priority) +
        '<span class="counter" title="Комментарии">' + taskPageIconComment + task.comments.length + '</span>' +
        '<span class="counter" title="Вложения">' + taskPageIconClip + task.attachments.length + '</span>' +
      '</div>' +
    '</div>' +
    '<div class="page-actions">' +
      (opts.canChange ? taskPageStatusSelect(task) : '') +
      (opts.canEdit ? '<button class="btn btn-primary" type="button" data-tact="edit">Редактировать</button>' : '') +
      '<button class="btn btn-ghost" type="button" data-tact="back">Назад к проекту</button>' +
    '</div>' +
  '</div>';
}

function taskPageDescription(task) {
  const body = task.description
    ? '<div>' + esc(task.description).replace(/\n/g, '<br>') + '</div>'
    : '<p class="muted">Описание не заполнено</p>';
  return '' +
  '<section class="section card card-pad">' +
    '<h2 class="section-title">Описание</h2>' +
    body +
  '</section>';
}

function taskPageAttHTML(att, canEdit) {
  return '' +
  '<span class="file-chip" data-att="' + esc(att.id) + '">' +
    taskPageIconClip +
    '<a href="' + esc(att.url) + '" target="_blank" rel="noopener noreferrer">' + esc(att.name) + '</a>' +
    (canEdit
      ? '<button type="button" class="file-chip-x" data-tact="del-att" aria-label="Удалить вложение">×</button>'
      : '') +
  '</span>';
}

function taskPageAttachments(task, canEdit) {
  const list = task.attachments || [];
  let body = list.length
    ? '<div class="attach-list">' + list.map(a => taskPageAttHTML(a, canEdit)).join('') + '</div>'
    : '<p class="muted">Вложений пока нет</p>';

  if (canEdit) {
    body += '' +
      '<div class="attach-add">' +
        '<input class="input" type="text" data-field="att-name" placeholder="Название ссылки">' +
        '<input class="input" type="url" data-field="att-url" placeholder="https://…">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-tact="add-link">Добавить ссылку</button>' +
      '</div>' +
      '<div class="attach-add">' +
        '<label class="btn btn-ghost btn-sm file-label">Прикрепить файл<input type="file" data-field="file" hidden></label>' +
        '<span class="hint">До 200 КБ — файл хранится локально в браузере</span>' +
      '</div>';
  }

  return '' +
  '<section class="section card card-pad">' +
    '<h2 class="section-title">Вложения <span class="counter">' + list.length + '</span></h2>' +
    body +
  '</section>';
}

function taskPageSide(task, user) {
  const project = getProject(task.projectId);
  const assignee = getUser(task.assigneeId);
  const reporter = getUser(task.reporterId);
  const canEdit = canEditTask(task, user);
  const tags = task.tags || [];
  const overdue = isOverdue(task);

  const rows = [];

  rows.push(['Проект',
    project
      ? '<a href="#/project/' + esc(project.id) + '">' + esc(project.name) + '</a>'
      : '<span class="muted">—</span>']);

  rows.push(['Статус', statusBadge(task.status)]);
  rows.push(['Приоритет', priorityBadge(task.priority)]);

  rows.push(['Исполнитель',
    canEdit
      ? '<select class="select" data-tact="assignee" aria-label="Исполнитель">' +
          memberOptions(project, task.assigneeId, true) +
        '</select>'
      : (assignee ? esc(userName(assignee)) : '<span class="muted">Не назначен</span>')]);

  rows.push(['Постановщик',
    reporter ? esc(userName(reporter)) : '<span class="muted">—</span>']);

  rows.push(['Дата создания', esc(fmtDateTime(task.createdAt))]);

  rows.push(['Дедлайн',
    '<span class="' + (overdue ? 'is-overdue' : '') + '">' + esc(fmtDeadline(task.deadline)) + '</span>']);

  rows.push(['Теги',
    tags.length
      ? '<div class="tags">' + tags.map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</div>'
      : '<span class="muted">нет</span>']);

  return '' +
  '<aside class="section card card-pad">' +
    '<h2 class="section-title">Детали задачи</h2>' +
    rows.map(r =>
      '<div class="row spread">' +
        '<span class="label muted">' + esc(r[0]) + '</span>' +
        '<span>' + r[1] + '</span>' +
      '</div>'
    ).join('<div class="divider"></div>') +
  '</aside>';
}

function taskPageHistory(task) {
  const entries = (task.history || []).slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  if (!entries.length) return emptyState('История изменений пуста');

  return '' +
  '<div class="history">' +
    entries.map(entry => {
      const u = getUser(entry.userId);
      return '' +
      '<div class="history-item">' +
        '<span class="history-avatar">' + avatarHTML(u, 'avatar-xs') + '</span>' +
        '<span class="history-text">' +
          '<strong>' + esc(userName(u)) + '</strong> ' + esc(entry.text) +
          ' <span class="muted small">' + esc(relTime(entry.createdAt)) + '</span>' +
        '</span>' +
      '</div>';
    }).join('') +
  '</div>';
}

function taskPageCommentHTML(comment, user) {
  const u = getUser(comment.userId);
  const canAct = canDeleteComment(comment, user);
  return '' +
  '<div class="comment" data-comment="' + esc(comment.id) + '">' +
    '<div class="comment-head">' +
      avatarHTML(u, 'avatar-xs') +
      '<strong>' + esc(userName(u)) + '</strong>' +
      '<span class="muted small">' + esc(relTime(comment.createdAt)) + '</span>' +
      (comment.editedAt ? '<span class="edited">изменён</span>' : '') +
    '</div>' +
    '<div class="comment-body">' +
      '<p class="comment-text">' + esc(comment.text) + '</p>' +
    '</div>' +
    (canAct
      ? '<div class="comment-actions">' +
          '<button class="btn btn-ghost btn-sm" type="button" data-tact="comment-edit">Редактировать</button>' +
          '<button class="btn btn-ghost btn-sm danger" type="button" data-tact="comment-delete">Удалить</button>' +
        '</div>'
      : '') +
  '</div>';
}

function taskPageComments(task, user) {
  const comments = task.comments || [];
  const body = comments.length
    ? '<div class="comments">' + comments.map(c => taskPageCommentHTML(c, user)).join('') + '</div>'
    : emptyState('Комментариев пока нет');

  return '' +
  '<section class="section card card-pad">' +
    '<h2 class="section-title">Комментарии <span class="counter">' + comments.length + '</span></h2>' +
    '<form class="comment-form">' +
      '<textarea class="textarea" rows="3" data-field="comment-input" placeholder="Напишите комментарий…"></textarea>' +
      '<div class="spread">' +
        '<span class="hint">Ctrl + Enter — отправить</span>' +
        '<button class="btn btn-primary" type="button" data-tact="comment-send">Отправить</button>' +
      '</div>' +
    '</form>' +
    body +
  '</section>';
}

function taskPageStub(title, hint) {
  return '' +
  '<div class="page task-page">' +
    emptyState(title, hint) +
    '<div class="page-actions">' +
      '<button class="btn btn-primary" type="button" data-tact="to-list">К списку задач</button>' +
    '</div>' +
  '</div>';
}

function taskPageHTML(route) {
  const user = Session.user;
  const args = (route && route.args) || [];
  const task = getTask(args[0]);

  if (!task) return taskPageStub('Задача не найдена', 'Возможно, задача была удалена');

  const project = getProject(task.projectId);
  if (!canSeeProject(project, user)) return taskPageStub('Нет доступа к задаче', 'Обратитесь к руководителю проекта');

  const canEdit = canEditTask(task, user);
  const canChange = canChangeStatus(task, user);

  return '' +
  '<div class="page task-page">' +
    taskPageHeader(task, { canEdit: canEdit, canChange: canChange }) +
    '<div class="grid grid-2">' +
      '<div>' +
        taskPageDescription(task) +
        taskPageAttachments(task, canEdit) +
        '<section class="section card card-pad">' +
          '<h2 class="section-title">История изменений</h2>' +
          taskPageHistory(task) +
        '</section>' +
        taskPageComments(task, user) +
      '</div>' +
      taskPageSide(task, user) +
    '</div>' +
  '</div>';
}

/* ---------- Регистрация представления ---------- */

Views.task = {
  title: 'Задача',

  render(route) {
    return taskPageHTML(route);
  },

  mount(route, root) {
    // Слушатели вешаются на обёртку конкретного рендера: она уничтожается
    // при каждой перерисовке, поэтому обработчики не накапливаются
    // и не срабатывают в других разделах.
    const scope = root.querySelector('.task-page');
    if (!scope) return;

    const currentTask = () => getTask((route.args || [])[0]);

    /* --- Клики --- */
    scope.addEventListener('click', e => {
      const btn = e.target.closest('[data-tact]');
      if (!btn || !scope.contains(btn)) return;

      const act = btn.getAttribute('data-tact');
      const task = currentTask();
      const user = Session.user;

      if (act === 'to-list') { go('#/my-tasks'); return; }

      if (act === 'back') {
        if (task) go('#/project/' + task.projectId);
        else go('#/my-tasks');
        return;
      }

      if (act === 'edit') {
        if (!task || !canEditTask(task, user)) return;
        openTaskForm({ task: task, onSaved: () => { rerender(); refreshShell(); } });
        return;
      }

      if (act === 'add-link') {
        if (!task || !canEditTask(task, user)) return;
        const nameEl = qs('[data-field="att-name"]', scope);
        const urlEl = qs('[data-field="att-url"]', scope);
        const name = nameEl ? nameEl.value.trim() : '';
        const url = urlEl ? urlEl.value.trim() : '';
        if (!name || !url) { toast('Укажите название и ссылку', 'error'); return; }
        addAttachment(task, { name: name, url: url, kind: 'link' }, user);
        toast('Ссылка добавлена');
        rerender();
        return;
      }

      if (act === 'del-att') {
        if (!task || !canEditTask(task, user)) return;
        const chip = btn.closest('[data-att]');
        const attId = chip ? chip.getAttribute('data-att') : null;
        if (!attId) return;
        const att = task.attachments.find(a => a.id === attId);
        confirmDialog({
          title: 'Удалить вложение?',
          text: '«' + (att ? att.name : '') + '» будет удалено без возможности восстановления.',
          confirmText: 'Удалить',
          danger: true
        }).then(ok => {
          if (!ok) return;
          removeAttachment(task, attId, user);
          toast('Вложение удалено');
          rerender();
        });
        return;
      }

      if (act === 'comment-send') {
        if (!task) return;
        const input = qs('[data-field="comment-input"]', scope);
        const text = input ? input.value.trim() : '';
        if (!text) { toast('Комментарий не может быть пустым', 'error'); return; }
        addComment(task, text, user);
        if (input) input.value = '';
        toast('Комментарий добавлен');
        rerender();
        refreshShell();
        return;
      }

      if (act === 'comment-edit') {
        const item = btn.closest('.comment');
        if (!task || !item) return;
        const id = item.getAttribute('data-comment');
        const comment = task.comments.find(c => c.id === id);
        if (!comment || !canDeleteComment(comment, user)) return;
        const body = qs('.comment-body', item);
        if (!body) return;
        body.innerHTML =
          '<textarea class="textarea" rows="3" data-field="edit-input"></textarea>' +
          '<div class="comment-actions">' +
            '<button class="btn btn-primary btn-sm" type="button" data-tact="comment-save">Сохранить</button>' +
            '<button class="btn btn-ghost btn-sm" type="button" data-tact="comment-cancel">Отмена</button>' +
          '</div>';
        const area = qs('[data-field="edit-input"]', body);
        if (area) { area.value = comment.text; area.focus(); }
        return;
      }

      if (act === 'comment-save') {
        const item = btn.closest('.comment');
        if (!task || !item) return;
        const id = item.getAttribute('data-comment');
        const area = qs('[data-field="edit-input"]', item);
        const text = area ? area.value.trim() : '';
        if (!text) { toast('Текст не может быть пустым', 'error'); return; }
        if (!editComment(task, id, text, user)) { toast('Не удалось изменить комментарий', 'error'); return; }
        toast('Комментарий обновлён');
        rerender();
        return;
      }

      if (act === 'comment-cancel') { rerender(); return; }

      if (act === 'comment-delete') {
        const item = btn.closest('.comment');
        if (!task || !item) return;
        const id = item.getAttribute('data-comment');
        const comment = task.comments.find(c => c.id === id);
        if (!comment || !canDeleteComment(comment, user)) return;
        confirmDialog({
          title: 'Удалить комментарий?',
          text: 'Комментарий будет удалён без возможности восстановления.',
          confirmText: 'Удалить',
          danger: true
        }).then(ok => {
          if (!ok) return;
          deleteComment(task, id, user);
          toast('Комментарий удалён');
          rerender();
          refreshShell();
        });
        return;
      }
    });

    /* --- Смена полей и загрузка файла --- */
    scope.addEventListener('change', e => {
      const task = currentTask();
      const user = Session.user;
      if (!task) return;

      const fileField = e.target.closest('[data-field="file"]');
      if (fileField) {
        if (!canEditTask(task, user)) { fileField.value = ''; return; }
        const file = fileField.files && fileField.files[0];
        if (!file) return;
        if (file.size > 200 * 1024) {
          toast('Файл больше 200 КБ — используйте ссылку', 'error');
          fileField.value = '';
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          addAttachment(task, { name: file.name, url: reader.result, kind: 'file' }, user);
          toast('Файл прикреплён');
          rerender();
        };
        reader.onerror = () => toast('Не удалось прочитать файл', 'error');
        reader.readAsDataURL(file);
        fileField.value = '';
        return;
      }

      const field = e.target.closest('[data-tact]');
      if (!field) return;
      const act = field.getAttribute('data-tact');

      if (act === 'status') {
        if (!canChangeStatus(task, user)) { toast('Нет прав для смены статуса', 'error'); rerender(); return; }
        const val = field.value;
        if (val === task.status) return;
        changeStatus(task, val, user);
        toast('Статус изменён: ' + STATUS_MAP[val].label);
        rerender();
        refreshShell();
        return;
      }

      if (act === 'assignee') {
        if (!canEditTask(task, user)) { toast('Нет прав для назначения исполнителя', 'error'); rerender(); return; }
        updateTask(task, { assigneeId: field.value }, user);
        toast('Исполнитель обновлён');
        rerender();
        refreshShell();
      }
    });

    /* --- Ctrl + Enter в форме комментария --- */
    scope.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.ctrlKey) return;
      const field = e.target.closest('[data-field="comment-input"]');
      if (!field) return;
      e.preventDefault();
      const send = qs('[data-tact="comment-send"]', scope);
      if (send) send.click();
    });
  }
};
