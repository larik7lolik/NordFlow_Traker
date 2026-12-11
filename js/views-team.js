/* =========================================================
   NordFlow Tasks — views-team.js
   Разделы: Команда, Уведомления, Профиль, Пользователи (админ)
   ========================================================= */
'use strict';

/* =========================================================
   1. Команда — #/team
   ========================================================= */

/** Иконка-статистика для карточки сотрудника */
function teamPageStatIcon(kind) {
  if (kind === 'active') {
    return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.01"/></svg>';
}

/** Карточка сотрудника в разделе «Команда» */
function teamPageCard(user, viewer) {
  const stats = userStats(user.id);
  const viewable = !!(isAdmin(viewer) || isManager(viewer) || (viewer && viewer.id === user.id));
  const name = (userName(user) + ' ' + (user.position || '')).toLowerCase();

  return '' +
  '<article class="member-card"' +
    ' data-user-id="' + esc(user.id) + '"' +
    ' data-role="' + esc(user.role) + '"' +
    ' data-search="' + esc(name) + '"' +
    ' data-viewable="' + (viewable ? '1' : '0') + '"' +
    (viewable ? ' tabindex="0" role="button"' : '') + '>' +
    '<div class="member-head">' +
      avatarHTML(user, 'avatar-lg') +
      '<div class="member-info">' +
        '<span class="member-name">' + esc(userName(user)) + '</span>' +
        '<span class="member-role">' + esc(user.position || '—') + '</span>' +
      '</div>' +
      roleBadge(user.role) +
    '</div>' +
    '<a class="muted small" href="mailto:' + esc(user.email) + '">' + esc(user.email) + '</a>' +
    '<div class="member-stats">' +
      '<div class="stat">' +
        '<span class="stat-value">' + stats.active + '</span>' +
        '<span class="stat-label">Активных</span>' +
      '</div>' +
      '<div class="stat">' +
        '<span class="stat-value' + (stats.overdue > 0 ? ' stat-danger' : '') + '">' + stats.overdue + '</span>' +
        '<span class="stat-label">Просрочено</span>' +
      '</div>' +
      '<div class="stat">' +
        '<span class="stat-value">' + stats.load + '%</span>' +
        '<span class="stat-label">Загрузка</span>' +
      '</div>' +
    '</div>' +
    workloadHTML(stats.load) +
  '</article>';
}

Views.team = {
  title: 'Команда',

  render(route) {
    const me = Session.user;
    const users = db().users.slice();

    const cards = users.map(u => teamPageCard(u, me)).join('');

    const chips = [
      { id: 'all', label: 'Все' },
      { id: 'admin', label: 'Администратор' },
      { id: 'manager', label: 'Руководитель' },
      { id: 'employee', label: 'Сотрудник' }
    ];

    return '' +
    '<div class="page">' +
      pageHead('Команда', 'Сотрудники NordFlow и их загрузка') +

      '<div class="toolbar">' +
        '<input class="input" id="team-search" type="search" autocomplete="off" placeholder="Поиск по имени или должности…">' +
        '<div class="chips" id="team-role-chips">' +
          chips.map((c, i) =>
            '<button class="chip' + (i === 0 ? ' chip-active' : '') + '" type="button" data-role="' + esc(c.id) + '">' + esc(c.label) + '</button>'
          ).join('') +
        '</div>' +
        '<button class="btn btn-ghost btn-sm" type="button" id="team-reset">Сбросить</button>' +
      '</div>' +

      '<p class="muted small" id="team-count"></p>' +

      '<div class="grid grid-3" id="team-grid">' + cards + '</div>' +
    '</div>';
  },

  mount(route, root) {
    const grid = qs('#team-grid', root);
    if (!grid) return;

    const search = qs('#team-search', root);
    const countEl = qs('#team-count', root);
    const chipsBox = qs('#team-role-chips', root);
    const resetBtn = qs('#team-reset', root);
    const cards = qsa('.member-card', grid);

    let role = 'all';

    function applyFilter() {
      const q = String(search && search.value || '').trim().toLowerCase();
      let shown = 0;
      cards.forEach(card => {
        const matchRole = role === 'all' || card.getAttribute('data-role') === role;
        const matchText = !q || card.getAttribute('data-search').indexOf(q) >= 0;
        const ok = matchRole && matchText;
        card.hidden = !ok;
        if (ok) shown++;
      });
      if (countEl) {
        countEl.textContent = 'Найдено: ' + shown + ' из ' + cards.length;
      }
    }

    if (search) search.addEventListener('input', applyFilter);

    if (chipsBox) {
      chipsBox.addEventListener('click', e => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        qsa('.chip', chipsBox).forEach(c => c.classList.remove('chip-active'));
        chip.classList.add('chip-active');
        role = chip.getAttribute('data-role') || 'all';
        applyFilter();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (search) search.value = '';
        role = 'all';
        qsa('.chip', chipsBox).forEach((c, i) => c.classList.toggle('chip-active', i === 0));
        applyFilter();
      });
    }

    grid.addEventListener('click', e => {
      const card = e.target.closest('.member-card');
      if (!card) return;
      if (e.target.closest('a')) return;
      if (card.getAttribute('data-viewable') !== '1') return;
      openEmployeeCard(card.getAttribute('data-user-id'));
    });

    grid.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.member-card');
      if (!card || card.getAttribute('data-viewable') !== '1') return;
      e.preventDefault();
      openEmployeeCard(card.getAttribute('data-user-id'));
    });

    applyFilter();
  }
};

/* =========================================================
   2. Уведомления — #/notifications
   ========================================================= */

/** Inline-иконка уведомления по типу (18px) */
function notifPageIcon(type) {
  const open = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  const close = '</svg>';
  if (type === 'assigned') {
    return open + '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>' + close;
  }
  if (type === 'comment') {
    return open + '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' + close;
  }
  if (type === 'overdue') {
    return open + '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.01"/>' + close;
  }
  if (type === 'deadline' || type === 'due_soon') {
    return open + '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' + close;
  }
  if (type === 'status') {
    return open + '<path d="m5 13 4 4L19 7"/>' + close;
  }
  if (type === 'member') {
    return open + '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' + close;
  }
  return open + '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/>' + close;
}

/** Элемент списка уведомлений */
function notifPageItem(n) {
  const typeLabel = NOTIF_TYPES[n.type] || 'Уведомление';
  return '' +
  '<div class="notif-item' + (n.read ? '' : ' notif-item-unread') + '" data-notif-id="' + esc(n.id) + '"' +
    ' data-task="' + esc(n.taskId || '') + '" data-project="' + esc(n.projectId || '') + '" tabindex="0" role="button">' +
    '<span class="notif-icon">' + notifPageIcon(n.type) + '</span>' +
    '<div>' +
      '<span class="badge badge-plain">' + esc(typeLabel) + '</span>' +
      '<p class="notif-text">' + esc(n.text) + '</p>' +
      '<span class="notif-time">' + esc(relTime(n.createdAt)) + '</span>' +
    '</div>' +
    (n.read ? '' : '<span class="badge-count" aria-label="Не прочитано"></span>') +
  '</div>';
}

Views.notifications = {
  title: 'Уведомления',

  render(route) {
    const me = Session.user;
    const list = userNotifications(me.id);

    return '' +
    '<div class="page">' +
      pageHead(
        'Уведомления',
        'Назначения, комментарии и напоминания о сроках',
        list.some(n => !n.read)
          ? '<button class="btn btn-ghost btn-sm" type="button" id="notif-mark-all">Отметить все прочитанными</button>'
          : ''
      ) +
      (list.length
        ? '<div class="notif-list" id="notif-list">' + list.map(notifPageItem).join('') + '</div>'
        : emptyState('Новых уведомлений нет', 'Здесь появятся назначения, комментарии и напоминания о сроках')) +
    '</div>';
  },

  mount(route, root) {
    const me = Session.user;

    const markAll = qs('#notif-mark-all', root);
    if (markAll) {
      markAll.addEventListener('click', () => {
        markAllRead(me.id);
        toast('Все уведомления отмечены прочитанными');
        rerender();
        refreshShell();
      });
    }

    const list = qs('#notif-list', root);
    if (!list) return;

    function openItem(item) {
      const id = item.getAttribute('data-notif-id');
      markNotificationRead(id);
      const taskId = item.getAttribute('data-task');
      const projectId = item.getAttribute('data-project');
      if (taskId) { go('#/task/' + taskId); refreshShell(); return; }
      if (projectId) { go('#/project/' + projectId); refreshShell(); return; }
      // Некуда переходить — просто обновляем список
      rerender();
      refreshShell();
    }

    list.addEventListener('click', e => {
      const item = e.target.closest('.notif-item');
      if (!item) return;
      openItem(item);
    });

    list.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const item = e.target.closest('.notif-item');
      if (!item) return;
      e.preventDefault();
      openItem(item);
    });
  }
};

/* =========================================================
   3. Настройки профиля — #/profile
   ========================================================= */

/** Валидация электронной почты */
function profilePageValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

/** Ошибка поля в форме профиля */
function profilePageSetError(root, name, on, message) {
  const msg = qs('[data-err="' + name + '"]', root);
  if (msg) {
    if (message) msg.textContent = message;
    msg.hidden = !on;
  }
  const field = qs('[data-field="' + name + '"]', root);
  if (field) field.classList.toggle('invalid', !!on);
}

Views.profile = {
  title: 'Настройки профиля',

  render(route) {
    const me = Session.user;
    const asAdmin = isAdmin(me);
    const theme = getTheme();

    const roleOptions = ROLES.map(r =>
      '<option value="' + esc(r.id) + '"' + (me.role === r.id ? ' selected' : '') + '>' + esc(r.label) + '</option>'
    ).join('');

    return '' +
    '<div class="page">' +
      pageHead('Настройки профиля', 'Личные данные, безопасность и внешний вид') +

      '<form class="form" id="profile-form" novalidate>' +

        '<div class="card"><div class="card-pad">' +
          '<h2 class="section-title">Личные данные</h2>' +

          '<div class="row spread">' +
            '<div class="row">' +
              avatarHTML(me, 'avatar-xl') +
              '<div class="field">' +
                '<label class="label">Фото профиля</label>' +
                '<div class="row">' +
                  '<label class="btn btn-ghost btn-sm file-label">Загрузить фото<input type="file" id="pf-photo" accept="image/*" hidden></label>' +
                  (me.photo ? '<button class="btn btn-ghost btn-sm" type="button" id="pf-photo-remove">Убрать фото</button>' : '') +
                '</div>' +
                '<p class="hint">JPG или PNG, автоматически уменьшается до 128 px</p>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="form-grid">' +
            '<div class="field field-required">' +
              '<label class="label" for="pf-first">Имя</label>' +
              '<input class="input" id="pf-first" data-field="firstName" type="text" maxlength="60" value="' + esc(me.firstName) + '">' +
              '<p class="error-text" data-err="firstName" hidden>Укажите имя</p>' +
            '</div>' +
            '<div class="field field-required">' +
              '<label class="label" for="pf-last">Фамилия</label>' +
              '<input class="input" id="pf-last" data-field="lastName" type="text" maxlength="60" value="' + esc(me.lastName) + '">' +
              '<p class="error-text" data-err="lastName" hidden>Укажите фамилию</p>' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label class="label" for="pf-position">Должность</label>' +
            '<input class="input" id="pf-position" type="text" maxlength="80" value="' + esc(me.position || '') + '">' +
          '</div>' +

          '<div class="form-grid">' +
            '<div class="field">' +
              '<label class="label" for="pf-email">Электронная почта</label>' +
              '<input class="input" id="pf-email" data-field="email" type="email" value="' + esc(me.email) + '"' +
                (asAdmin ? '' : ' disabled') + '>' +
              '<p class="error-text" data-err="email" hidden>Укажите корректный и незанятый адрес</p>' +
              (asAdmin ? '' : '<p class="hint">Эти поля может изменить администратор</p>') +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pf-role">Роль</label>' +
              '<select class="select" id="pf-role" data-field="role"' + (asAdmin ? '' : ' disabled') + '>' + roleOptions + '</select>' +
              (asAdmin ? '' : '<p class="hint">Эти поля может изменить администратор</p>') +
            '</div>' +
          '</div>' +
        '</div></div>' +

        '<div class="card"><div class="card-pad">' +
          '<h2 class="section-title">Смена пароля</h2>' +
          '<div class="form-grid">' +
            '<div class="field">' +
              '<label class="label" for="pf-pass-cur">Текущий пароль</label>' +
              '<input class="input" id="pf-pass-cur" type="password" autocomplete="current-password">' +
              '<p class="error-text" data-err="passCur" hidden>Текущий пароль указан неверно</p>' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pf-pass-new">Новый пароль</label>' +
              '<input class="input" id="pf-pass-new" type="password" autocomplete="new-password">' +
              '<p class="error-text" data-err="passNew" hidden>Минимум 6 символов</p>' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pf-pass-rep">Повторите новый пароль</label>' +
              '<input class="input" id="pf-pass-rep" type="password" autocomplete="new-password">' +
              '<p class="error-text" data-err="passRep" hidden>Пароли не совпадают</p>' +
            '</div>' +
          '</div>' +
          '<button class="btn btn-ghost" type="button" id="pf-pass-save">Обновить пароль</button>' +
        '</div></div>' +

        '<div class="card"><div class="card-pad">' +
          '<h2 class="section-title">Тема интерфейса</h2>' +
          '<div class="chips" id="pf-theme">' +
            '<button class="chip' + (theme === 'light' ? ' chip-active' : '') + '" type="button" data-theme="light">Светлая</button>' +
            '<button class="chip' + (theme === 'dark' ? ' chip-active' : '') + '" type="button" data-theme="dark">Тёмная</button>' +
          '</div>' +
        '</div></div>' +

        '<div class="row">' +
          '<button class="btn btn-primary" type="button" id="pf-save">Сохранить профиль</button>' +
          '<button class="btn btn-ghost" type="button" id="pf-logout">Выйти из аккаунта</button>' +
          '<button class="btn btn-danger" type="button" id="pf-reset">Сбросить демо-данные</button>' +
        '</div>' +

      '</form>' +
    '</div>';
  },

  mount(route, root) {
    const form = qs('#profile-form', root);
    if (!form) return;

    const me = Session.user;
    const asAdmin = isAdmin(me);

    /* --- Фото --- */
    const photoInput = qs('#pf-photo', root);
    if (photoInput) {
      photoInput.addEventListener('change', e => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        resizeImage(file, 128)
          .then(dataUrl => {
            const u = Session.user;
            u.photo = dataUrl;
            Store.save();
            toast('Фото обновлено');
            rerender();
            refreshShell();
          })
          .catch(err => toast(err.message || 'Не удалось обработать изображение', 'error'));
        e.target.value = '';
      });
    }

    const photoRemove = qs('#pf-photo-remove', root);
    if (photoRemove) {
      photoRemove.addEventListener('click', () => {
        const u = Session.user;
        u.photo = null;
        Store.save();
        toast('Фото удалено');
        rerender();
        refreshShell();
      });
    }

    /* --- Сохранение профиля --- */
    const saveBtn = qs('#pf-save', root);
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const u = Session.user;
        const firstName = qs('#pf-first', root).value.trim();
        const lastName = qs('#pf-last', root).value.trim();
        const position = qs('#pf-position', root).value.trim();
        const emailField = qs('#pf-email', root);
        const email = emailField.disabled ? u.email : emailField.value.trim();
        const roleField = qs('#pf-role', root);
        const role = roleField.disabled ? u.role : roleField.value;

        profilePageSetError(root, 'firstName', !firstName);
        profilePageSetError(root, 'lastName', !lastName);

        let emailOk = true;
        if (!emailField.disabled) {
          if (!profilePageValidEmail(email)) {
            emailOk = false;
            profilePageSetError(root, 'email', true, 'Укажите корректный адрес электронной почты');
          } else if (db().users.some(x => x.id !== u.id && x.email.toLowerCase() === email.toLowerCase())) {
            emailOk = false;
            profilePageSetError(root, 'email', true, 'Эта почта уже используется другим сотрудником');
          } else {
            profilePageSetError(root, 'email', false);
          }
        }

        if (!firstName || !lastName || !emailOk) {
          toast('Проверьте заполнение полей', 'error');
          return;
        }

        if (asAdmin && role !== u.role) {
          const ok = await confirmDialog({
            title: 'Смена роли',
            text: 'Вы измените собственную роль. Продолжить?',
            confirmText: 'Изменить роль'
          });
          if (!ok) return;
        }

        u.firstName = firstName;
        u.lastName = lastName;
        u.position = position;
        if (!emailField.disabled) u.email = email;
        if (!roleField.disabled) u.role = role;
        Store.save();

        toast('Профиль сохранён');
        refreshShell();
        rerender();
      });
    }

    /* --- Пароль --- */
    const passBtn = qs('#pf-pass-save', root);
    if (passBtn) {
      passBtn.addEventListener('click', () => {
        const u = Session.user;
        const cur = qs('#pf-pass-cur', root).value;
        const next = qs('#pf-pass-new', root).value;
        const rep = qs('#pf-pass-rep', root).value;

        const errCur = !!cur && cur !== u.password;
        const errCurEmpty = !cur;
        const errNew = !!next && next.length < 6;
        const errRep = !!next && next.length >= 6 && rep !== next;

        profilePageSetError(root, 'passCur', errCurEmpty || errCur, errCur ? 'Текущий пароль указан неверно' : 'Введите текущий пароль');
        profilePageSetError(root, 'passNew', !next || errNew);
        profilePageSetError(root, 'passRep', !rep || errRep);

        if (errCurEmpty || errCur || !next || errNew || !rep || errRep) {
          toast('Не удалось обновить пароль', 'error');
          return;
        }

        u.password = next;
        Store.save();
        qs('#pf-pass-cur', root).value = '';
        qs('#pf-pass-new', root).value = '';
        qs('#pf-pass-rep', root).value = '';
        profilePageSetError(root, 'passCur', false);
        profilePageSetError(root, 'passNew', false);
        profilePageSetError(root, 'passRep', false);
        toast('Пароль обновлён');
      });
    }

    /* --- Тема --- */
    const themeBox = qs('#pf-theme', root);
    if (themeBox) {
      themeBox.addEventListener('click', e => {
        const chip = e.target.closest('.chip');
        if (!chip) return;
        const t = chip.getAttribute('data-theme');
        setTheme(t);
        qsa('.chip', themeBox).forEach(c => c.classList.toggle('chip-active', c === chip));
        toast('Тема переключена: ' + (t === 'dark' ? 'тёмная' : 'светлая'));
      });
    }

    /* --- Выход --- */
    const logoutBtn = qs('#pf-logout', root);
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        Session.logout();
        go('#/login');
      });
    }

    /* --- Сброс демо-данных --- */
    const resetBtn = qs('#pf-reset', root);
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Сбросить демо-данные',
          text: 'Все задачи, проекты, пользователи и уведомления будут заменены исходным демонстрационным набором. Действие необратимо.',
          confirmText: 'Сбросить',
          danger: true
        });
        if (!ok) return;
        Store.reset();
        Session.logout();
        toast('Демо-данные сброшены');
        go('#/login');
      });
    }
  }
};

/* =========================================================
   4. Пользователи (администрирование) — #/admin/users
   ========================================================= */

/** Модальная форма создания/редактирования пользователя */
function adminPageUserForm(existing) {
  const roleOptions = ROLES.map(r =>
    '<option value="' + esc(r.id) + '"' + ((existing ? existing.role : 'employee') === r.id ? ' selected' : '') + '>' + esc(r.label) + '</option>'
  ).join('');

  const body =
    '<form class="form" id="au-form" novalidate>' +
      '<div class="form-grid">' +
        '<div class="field field-required">' +
          '<label class="label" for="au-first">Имя</label>' +
          '<input class="input" id="au-first" data-field="firstName" type="text" maxlength="60" value="' + esc(existing ? existing.firstName : '') + '">' +
          '<p class="error-text" data-err="firstName" hidden>Укажите имя</p>' +
        '</div>' +
        '<div class="field field-required">' +
          '<label class="label" for="au-last">Фамилия</label>' +
          '<input class="input" id="au-last" data-field="lastName" type="text" maxlength="60" value="' + esc(existing ? existing.lastName : '') + '">' +
          '<p class="error-text" data-err="lastName" hidden>Укажите фамилию</p>' +
        '</div>' +
      '</div>' +

      '<div class="field field-required">' +
        '<label class="label" for="au-email">Электронная почта</label>' +
        '<input class="input" id="au-email" data-field="email" type="email" value="' + esc(existing ? existing.email : '') + '">' +
        '<p class="error-text" data-err="email" hidden>Укажите корректный незанятый адрес</p>' +
      '</div>' +

      '<div class="field field-required">' +
        '<label class="label" for="au-position">Должность</label>' +
        '<input class="input" id="au-position" type="text" maxlength="80" placeholder="Например: Frontend-разработчик" value="' + esc(existing ? existing.position : '') + '">' +
        '<p class="error-text" data-err="position" hidden>Укажите должность</p>' +
      '</div>' +

      '<div class="field field-required">' +
        '<label class="label" for="au-role">Роль</label>' +
        '<select class="select" id="au-role">' + roleOptions + '</select>' +
      '</div>' +

      '<div class="field ' + (existing ? '' : 'field-required') + '">' +
        '<label class="label" for="au-pass">Пароль</label>' +
        '<input class="input" id="au-pass" type="password" autocomplete="new-password" placeholder="' +
          (existing ? 'Оставить без изменения' : 'Минимум 6 символов') + '">' +
        '<p class="error-text" data-err="password" hidden>Пароль должен содержать минимум 6 символов</p>' +
        (existing ? '<p class="hint">Оставьте поле пустым, чтобы пароль не менялся</p>' : '') +
      '</div>' +
    '</form>';

  const handle = openModal({
    title: existing ? 'Редактирование пользователя' : 'Новый пользователь',
    subtitle: existing ? existing.email : '',
    body,
    footer:
      '<div class="modal-actions">' +
        '<button class="btn btn-ghost" type="button" data-act="cancel">Отмена</button>' +
        '<button class="btn btn-primary" type="button" data-act="save">' + (existing ? 'Сохранить' : 'Создать пользователя') + '</button>' +
      '</div>'
  });

  function setErr(name, on, message) {
    const msg = qs('[data-err="' + name + '"]', handle.el);
    if (msg) {
      if (message) msg.textContent = message;
      msg.hidden = !on;
    }
    const field = qs('[data-field="' + name + '"]', handle.el);
    if (field) field.classList.toggle('invalid', !!on);
  }

  qs('[data-act="cancel"]', handle.el).addEventListener('click', handle.close);

  qs('[data-act="save"]', handle.el).addEventListener('click', () => {
    const firstName = qs('#au-first', handle.el).value.trim();
    const lastName = qs('#au-last', handle.el).value.trim();
    const email = qs('#au-email', handle.el).value.trim();
    const position = qs('#au-position', handle.el).value.trim();
    const role = qs('#au-role', handle.el).value;
    const password = qs('#au-pass', handle.el).value;

    const emailValid = profilePageValidEmail(email);
    const emailFree = !db().users.some(u =>
      u.id !== (existing ? existing.id : null) && u.email.toLowerCase() === email.toLowerCase());

    setErr('firstName', !firstName);
    setErr('lastName', !lastName);
    setErr('position', !position);
    if (!emailValid) setErr('email', true, 'Укажите корректный адрес электронной почты');
    else if (!emailFree) setErr('email', true, 'Эта почта уже используется другим сотрудником');
    else setErr('email', false);

    let passOk = true;
    if (!existing) passOk = password.length >= 6;
    else if (password) passOk = password.length >= 6;
    setErr('password', !passOk);

    if (!firstName || !lastName || !email || !position || !emailValid || !emailFree || !passOk) {
      toast('Проверьте заполнение полей', 'error');
      return;
    }

    if (existing) {
      existing.firstName = firstName;
      existing.lastName = lastName;
      existing.email = email;
      existing.position = position;
      existing.role = role;
      if (password) existing.password = password;
      Store.save();
      toast('Пользователь обновлён');
    } else {
      db().users.push({
        id: uid('u'),
        email, password, firstName, lastName, position, role, photo: null
      });
      Store.save();
      toast('Пользователь создан');
    }

    handle.close();
    rerender();
    refreshShell();
  });

  return handle;
}

/** Строка таблицы пользователей */
function adminPageRow(u) {
  const stats = userStats(u.id);
  return '' +
  '<tr data-user-id="' + esc(u.id) + '">' +
    '<td data-label="Сотрудник">' +
      '<span class="row">' + avatarHTML(u, 'avatar-sm') +
        '<span class="member-name">' + esc(userName(u)) + '</span>' +
      '</span>' +
    '</td>' +
    '<td data-label="Email"><span class="muted">' + esc(u.email) + '</span></td>' +
    '<td data-label="Должность">' + esc(u.position || '—') + '</td>' +
    '<td data-label="Роль">' + roleBadge(u.role) + '</td>' +
    '<td data-label="Задачи">' +
      '<span>' + stats.active + ' активных</span>' +
      (stats.overdue > 0
        ? ' <span class="stat-danger">' + stats.overdue + ' просрочено</span>'
        : '') +
    '</td>' +
    '<td data-label="Действия">' +
      '<span class="row">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-act="edit">Редактировать</button>' +
        '<button class="btn btn-danger btn-sm" type="button" data-act="del">Удалить</button>' +
      '</span>' +
    '</td>' +
  '</tr>';
}

Views.adminUsers = {
  title: 'Пользователи',

  render(route) {
    const me = Session.user;
    if (!isAdmin(me)) {
      return '<div class="page">' + emptyState('Доступ запрещён', 'Раздел доступен администратору') + '</div>';
    }

    const users = db().users.slice();

    return '' +
    '<div class="page">' +
      pageHead(
        'Пользователи',
        'Управление сотрудниками и ролями',
        '<button class="btn btn-primary" type="button" id="au-add">Добавить пользователя</button>'
      ) +
      (users.length
        ? '<div class="table-wrap">' +
            '<table class="table">' +
              '<thead><tr>' +
                '<th>Сотрудник</th><th>Email</th><th>Должность</th><th>Роль</th><th>Задачи</th><th>Действия</th>' +
              '</tr></thead>' +
              '<tbody id="au-tbody">' + users.map(adminPageRow).join('') + '</tbody>' +
            '</table>' +
          '</div>'
        : emptyState('Пользователей пока нет', 'Нажмите «Добавить пользователя», чтобы создать сотрудника')) +
    '</div>';
  },

  mount(route, root) {
    if (!isAdmin(Session.user)) return;

    const addBtn = qs('#au-add', root);
    if (addBtn) addBtn.addEventListener('click', () => adminPageUserForm(null));

    const tbody = qs('#au-tbody', root);
    if (!tbody) return;

    tbody.addEventListener('click', async e => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const tr = btn.closest('tr');
      const id = tr.getAttribute('data-user-id');
      const user = getUser(id);
      if (!user) return;

      const act = btn.getAttribute('data-act');

      if (act === 'edit') {
        adminPageUserForm(user);
        return;
      }

      if (act === 'del') {
        if (user.id === Session.user.id) {
          toast('Нельзя удалить самого себя', 'error');
          return;
        }
        if (user.role === 'admin' && db().users.filter(x => x.role === 'admin').length <= 1) {
          toast('Нельзя удалить последнего администратора', 'error');
          return;
        }
        const ok = await confirmDialog({
          title: 'Удалить пользователя',
          text: 'Удалить «' + userName(user) + '»? Его задачи останутся без исполнителя, а проекты получат нового руководителя.',
          confirmText: 'Удалить',
          danger: true
        });
        if (!ok) return;
        // Чистим проекты: передаём руководство и убираем из участников
        db().projects.forEach(p => {
          if (p.leadId === user.id) {
            p.leadId = Session.user.id;
            if (!p.memberIds.includes(p.leadId)) p.memberIds.push(p.leadId);
          }
          if (p.memberIds.includes(user.id)) {
            p.memberIds = p.memberIds.filter(m => m !== user.id);
          }
        });
        const idx = db().users.findIndex(x => x.id === user.id);
        if (idx >= 0) db().users.splice(idx, 1);
        Store.save();
        toast('Пользователь удалён');
        rerender();
        refreshShell();
      }
    });
  }
};
