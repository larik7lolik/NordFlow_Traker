# Контракт фронтенда NordFlow Tasks (для модулей представлений)

Статичный SPA без сборки. Классические `<script>`, общий глобальный scope. **Импорты/модули запрещены.**
Файлы: `index.html` → `js/core.js` → `js/ui.js` → `js/views-*.js` → `js/app.js`.

## Формат представления

Каждый файл представления регистрирует функции в глобальном объекте `Views`:

```js
Views.task = {
  title: 'Задача',              // необязательно
  render(route) { return html; },          // HTML-строка для #main
  mount(route, root) { /* навешать обработчики после вставки */ }
};
```

Объект `route`: `{ name, path, args: string[], query: object }`.
Маршруты: `''` home, `'my-tasks'`, `'projects'`, `'project'` (args[0]=id, query.tab='board|list|members|info`),
`'task'` (args[0]=id), `'team'`, `'notifications'`, `'profile'`, `'admin/users'`.

## Глобальное API (core.js)

Константы: `STATUSES, STATUS_MAP, PRIORITIES, PRIORITY_MAP, PROJECT_STATUSES, PROJECT_STATUS_MAP, ROLES, ROLE_MAP, NOTIF_TYPES`.

Утилиты: `uid, esc, isoDate, todayISO, parseISODate, daysDiff, fmtDate, fmtDateShort, fmtDeadline, fmtDateTime,
relTime, clamp, debounce, resizeImage(file, maxSize) -> Promise<dataURL>, startOfDay`.

Хранилище/сессия: `db(), Store.load/save/reset, Session.user (getter), Session.login/logout, getTheme(), setTheme(t)`.
Мутации: `Store.save()` после прямых правок объектов.

Запросы: `getUser(id), getProject(id), getTask(id), getTaskByCode(code), userName(u), isAdmin(u), isManager(u),
visibleProjects(u), canSeeProject(p,u), canManageProject(p,u), canCreateProject(u), canCreateTask(p,u),
canEditTask(t,u), canChangeStatus(t,u), canDeleteComment(c,u), canManageUsers(u), myTasks(u), teamTasks(u),
taskStats(list), projectStats(p), workload(userId), userStats(userId), latestUpdates(limit,user),
unreadCount(userId), userNotifications(userId)`.

Утилиты задач: `isOpen(t), isOverdue(t), isDueSoon(t,days), taskProject(t)`.

Мутации: `createTask(data,actor), updateTask(task,patch,actor), changeStatus(task,statusId,actor),
addComment(task,text,actor), editComment(task,commentId,text,actor), deleteComment(task,commentId,actor),
addAttachment(task,att,actor), removeAttachment(task,attId,actor), createProject(data,actor),
updateProject(project,patch,actor), pushHistory(task,user,text), nextTaskCode()`.

Уведомления: `notify(userId,type,text,taskId,projectId), markNotificationRead(id), markAllRead(userId),
checkDeadlines(user)`.

## Глобальное API (ui.js)

`el(html), qs(sel,root), qsa(sel,root), toast(text,type), openModal({title,subtitle,body,footer,size,onClose,sticky}) -> handle{el,body,foot,close},
closeModal(), confirmDialog({title,text,confirmText,cancelText,danger}) -> Promise<bool>`.

Бейджи/разметка: `avatarHTML(user, cls), statusBadge(id), priorityBadge(id), projectStatusBadge(id), roleBadge(id),
workloadHTML(load), emptyState(title, hint), overdueMark(task), taskCardHTML(task,{draggable}), taskRowHTML(task,{hideProject,showReporter}),
projectCardHTML(project), pageHead(title, sub, actionsHtml), statCard(label, value, tone, iconSvg), ICONS{tasks,overdue,week,projects},
memberOptions(project,selectedId,withEmpty), projectOptions(selectedId,user,withEmpty)`.

Формы: `openTaskForm({task?, projectId?, status?, onSaved?}), openProjectForm(project?), openEmployeeCard(userId)`.

## Глобальное API (app.js, определено позже — можно вызывать)

- `rerender()` — перерисовать текущий маршрут (после любых мутаций).
- `refreshShell()` — обновить бейдж уведомлений, аватар и меню в шапке.
- `go(hash)` — переход по хешу, например `go('#/task/t1')`.

## CSS-классы (исользовать только эти)

Layout: `page, page-head, page-titles, page-title, page-sub, page-actions, section, section-title, card, card-pad,
grid, grid-2, grid-3, grid-4, row, spread, muted, small, divider, tabs, tab, tab-active, toolbar, chips, chip, chip-active`.

Кнопки/поля: `btn, btn-primary, btn-ghost, btn-danger, btn-sm, btn-block, icon-btn, input, select, textarea, label,
field, field-required, form, form-grid, form-row, checkbox-row, error-text, hint, invalid, file-label`.

Таблицы/списки: `table, table-wrap, list, empty, empty-title, empty-hint`.

Задачи: `task-card, task-card-title, task-card-top, task-card-meta, task-card-foot, task-code, task-row,
task-row-main, task-row-title, task-row-project, task-row-deadline, task-row-assignee, task-row-reporter, overdue,
overdue-mark, is-overdue, tags, tag, counter, file-chip, file-chip-x, attach-list, attach-add`.

Kanban: `board, board-col, board-col-head, board-col-title, board-count, board-cards, board-empty, drag-over, board-hint`.

Комментарии/история: `comments, comment, comment-head, comment-body, comment-text, comment-actions, comment-form,
history, history-item, history-avatar, history-text, edited`.

Прочее: `notif-list, notif-item, notif-item-unread, notif-icon, notif-text, notif-time, member-card, member-head,
member-name, member-role, member-stats, emp-head, emp-head-info, emp-badges, stat-row, stat-row-3, stat, stat-value,
stat-label, stat-danger, stat-card, stat-card-icon, stat-card-body, progress, workload, workload-bar, workload-fill,
workload-num, workload-ok, workload-warn, workload-danger, avatar, avatar-xs, avatar-sm, avatar-lg, avatar-xl,
badge, badge-status, badge-prio, badge-proj, badge-role, badge-plain, badge-count, prio-dot, auth-*, confirm-text,
modal-actions, check-grid, check-item, check-info, check-name, check-sub`.

## Правила

1. Данные всегда читать через `db()`/запросы, писать — через мутации core.js, затем `Store.save()` (мутации делают сами).
2. После изменения — `rerender()` и/или `refreshShell()`.
3. Экранировать весь пользовательский текст через `esc()`.
4. Не использовать `innerHTML` с неэкранированным вводом.
5. Клик по строке/карточке задачи → `go('#/task/' + id)`; по проекту → `go('#/project/' + id)`.
6. Проверять права (`canEditTask`, `canChangeStatus`, `canDeleteComment`…) и скрывать недоступные действия.
7. Русский язык интерфейса, даты через `fmtDate/fmtDeadline/fmtDateTime/relTime`.
8. Стилей в JS не задавать; inline-стили допустимы только для ширины прогресс-бара и цвета аватара.
