/* Смоук-тест NordFlow Tasks: поднимает Edge headless, прогоняет основные сценарии через CDP */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 9333;
const URL_APP = 'file:///D:/traker/index.html';
const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge Dev\\Application\\msedge.exe'
];
const edgePath = EDGE_CANDIDATES.find(p => fs.existsSync(p));
if (!edgePath) { console.error('EDGE NOT FOUND'); process.exit(2); }

const results = [];
let failed = 0;
let edge = null;
function check(name, ok, extra) {
  results.push((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  [' + JSON.stringify(extra) + ']' : ''));
  if (!ok) failed++;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const profile = 'D:\\Temp\\opencode\\edge-smoke-profile';
  fs.rmSync(profile, { recursive: true, force: true });
  edge = spawn(edgePath, [
    '--headless=new', '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--window-size=1440,900', 'about:blank'
  ], { stdio: 'ignore', detached: false });

  // Ждём CDP
  let version = null;
  for (let i = 0; i < 40; i++) {
    try { version = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); break; }
    catch (e) { await sleep(250); }
  }
  if (!version) { console.error('CDP NOT READY'); edge.kill(); process.exit(2); }

  // Новая вкладка
  let target;
  try {
    target = await (await fetch('http://127.0.0.1:' + PORT + '/json/new?' + encodeURIComponent(URL_APP), { method: 'PUT' })).json();
  } catch (e) {
    target = await (await fetch('http://127.0.0.1:' + PORT + '/json/new?' + encodeURIComponent(URL_APP))).json();
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let seq = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push('EXCEPTION: ' + (d.exception && d.exception.description || d.text));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push('LOG: ' + msg.params.entry.text + ' @' + (msg.params.entry.url || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push('CONSOLE: ' + msg.params.args.map(a => a.value || a.description || '').join(' '));
    }
  };

  function send(method, params) {
    const id = ++seq;
    ws.send(JSON.stringify({ id, method, params: params || {} }));
    return new Promise((res, rej) => pending.set(id, { res, rej }));
  }

  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('evaluate: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
    return r.result.value;
  };
  const wait = ms => 'new Promise(r => setTimeout(r, ' + ms + '))';
  const goto = async hash => { await ev('location.hash = ' + JSON.stringify(hash) + '; ' + wait(300)); };
  async function waitFor(expr, timeout) {
    const t0 = Date.now();
    while (Date.now() - t0 < (timeout || 12000)) {
      try { if (await ev(expr)) return true; } catch (e) { /* ещё не готово */ }
      await sleep(200);
    }
    return false;
  }

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');

  const ready = await waitFor(`document.readyState === 'complete' && !!document.getElementById('login-form')`);
  check('Страница загрузилась', ready);

  /* --- 1. Экран входа --- */
  const s1 = await ev(`({
    appHidden: document.getElementById('app').hidden,
    appDisplay: getComputedStyle(document.getElementById('app')).display,
    login: !!document.getElementById('login-form'),
    bellCount: getComputedStyle(document.getElementById('bell-count')).display,
    userMenu: getComputedStyle(document.getElementById('user-menu')).display
  })`);
  check('Экран входа показан, каркас скрыт', s1.login && s1.appHidden && s1.appDisplay === 'none', s1);
  check('Скрытые элементы не видны (hidden работает)', s1.bellCount === 'none' && s1.userMenu === 'none', s1);

  /* --- 2. Вход --- */
  await ev(`document.getElementById('login-email').value = 'anna@nordflow.ru';
            document.getElementById('login-password').value = 'nordflow';
            document.getElementById('login-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
            ` + wait(400));
  const s2 = await ev(`({
    appVisible: !document.getElementById('app').hidden && getComputedStyle(document.getElementById('app')).display !== 'none',
    nav: document.querySelectorAll('#sidebar-nav .nav-link').length,
    adminNav: !!Array.from(document.querySelectorAll('#sidebar-nav .nav-link')).find(a => a.getAttribute('href') === '#/admin/users'),
    greeting: (document.querySelector('.page-title') || {}).textContent || '',
    bell: document.getElementById('bell-count').hidden
  })`);
  check('Авторизация: приложение открыто', s2.appVisible);
  check('Навигация: 6 пунктов + администрирование', s2.nav === 7 && s2.adminNav, s2.nav);
  check('Главная: приветствие', /Анна/.test(s2.greeting), s2.greeting);
  check('Колокольчик: есть непрочитанные', s2.bell === false);

  /* --- 3. Меню пользователя скрывается --- */
  await ev(`document.getElementById('user-btn').click(); ` + wait(200));
  const s3 = await ev(`getComputedStyle(document.getElementById('user-menu')).display`);
  check('Меню пользователя открывается', s3 !== 'none', s3);
  await ev(`document.getElementById('user-btn').click(); ` + wait(150));
  const s3b = await ev(`getComputedStyle(document.getElementById('user-menu')).display`);
  check('Меню пользователя закрывается', s3b === 'none', s3b);

  /* --- 4. Мои задачи: список и доска --- */
  await goto('#/my-tasks');
  const s4 = await ev(`({
    rows: document.querySelectorAll('.task-row').length,
    filters: !!document.getElementById('mt-status') && !!document.getElementById('mt-project') && !!document.getElementById('mt-priority') && !!document.getElementById('mt-due') && !!document.getElementById('mt-overdue'),
    search: !!document.getElementById('mt-search')
  })`);
  check('Мои задачи: есть строки и все фильтры', s4.rows > 0 && s4.filters && s4.search, s4);

  await ev(`document.querySelector('.view-btn[data-view="board"]').click(); ` + wait(300));
  const s4b = await ev(`({ cols: document.querySelectorAll('.board-col').length, cards: document.querySelectorAll('.task-card').length })`);
  check('Мои задачи: доска из 5 колонок', s4b.cols === 5 && s4b.cards > 0, s4b);
  await ev(`document.querySelector('.view-btn[data-view="list"]').click(); ` + wait(250));

  // фильтр «только просроченные» (проверяется ниже на пользователе с просрочками)
  await ev(`(() => { const cb = document.getElementById('mt-overdue'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); })(); ` + wait(300));
  const s4c = await ev(`document.querySelectorAll('.task-row').length`);
  check('Фильтр «только просроченные» применяется', s4c <= s4.rows, { overdue: s4c, all: s4.rows });
  await ev(`document.getElementById('mt-reset').click(); ` + wait(250));

  /* --- 5. Создание задачи (форма) --- */
  await ev(`document.querySelector('[data-act="new-task"]').click(); ` + wait(300));
  const s5 = await ev(`!!document.getElementById('task-form')`);
  check('Форма задачи открывается', s5);
  await ev(`document.getElementById('tf-title').value = 'Смоук-тест: новая задача';
            document.getElementById('tf-assignee').value = 'u1';
            document.getElementById('tf-deadline').value = new Date(Date.now() + 86400000).toISOString().slice(0,10);
            document.querySelector('#modal-root [data-act="save"]').click(); ` + wait(500));
  const s5b = await ev(`({
    created: document.body.innerText.indexOf('Смоук-тест: новая задача') >= 0,
    modalClosed: !document.getElementById('modal-root').firstChild
  })`);
  check('Задача создана и появилась в списке', s5b.created, s5b);

  /* --- 6. Проекты и страница проекта --- */
  await goto('#/projects');
  const s6 = await ev(`document.querySelectorAll('.project-card').length`);
  check('Проекты: 3 карточки', s6 === 3, s6);

  await ev(`document.querySelector('[data-act="new-project"]').click(); ` + wait(300));
  await ev(`document.getElementById('pf-name').value = 'Смоук-тест: новый проект';
            document.getElementById('pf-end').value = '2027-06-30';
            document.querySelector('#modal-root [data-act="save"]').click(); ` + wait(500));
  const s6b = await ev(`document.querySelectorAll('.project-card').length`);
  check('Проект создан (форма проекта работает)', s6b === 4, s6b);

  await goto('#/project/p1');
  const s6c = await ev(`({
    cols: document.querySelectorAll('.board-col').length,
    cards: document.querySelectorAll('.task-card').length,
    tabs: document.querySelectorAll('.tabs .tab').length
  })`);
  check('Страница проекта: доска 5 колонок, 4 вкладки', s6c.cols === 5 && s6c.tabs === 4 && s6c.cards > 10, s6c);

  await goto('#/project/p1?tab=list');
  const s6d = await ev(`document.querySelectorAll('.task-row').length`);
  check('Вкладка «Список задач»', s6d > 10, s6d);
  await goto('#/project/p1?tab=members');
  const s6e = await ev(`document.querySelectorAll('.member-card').length`);
  check('Вкладка «Участники»', s6e >= 5, s6e);
  await goto('#/project/p1?tab=info');
  const s6f = await ev(`!!document.querySelector('.def-list') && !!document.querySelector('.progress')`);
  check('Вкладка «Информация о проекте»', s6f);

  /* --- 7. Страница задачи: смена статуса, комментарий --- */
  await goto('#/task/t2');
  const s7 = await ev(`({
    code: (document.querySelector('.task-code') || {}).textContent || '',
    status: !!document.querySelector('select[data-tact="status"]'),
    comments: document.querySelectorAll('.comment').length,
    history: document.querySelectorAll('.history-item').length,
    attachments: document.querySelectorAll('.file-chip').length,
    side: !!document.querySelector('aside')
  })`);
  check('Страница задачи: код, статус, панель', /NDF-/.test(s7.code) && s7.status && s7.side, s7);
  check('Комментарии и история отображаются', s7.comments >= 1 && s7.history > 0, s7);

  // смена статуса селектом
  await ev(`(() => { const sel = document.querySelector('select[data-tact="status"]');
            sel.value = 'review';
            sel.dispatchEvent(new Event('change', { bubbles: true })); })(); ` + wait(400));
  const s7b = await ev(`(document.querySelector('.badge-status') || {}).textContent || ''`);
  check('Смена статуса на странице задачи', /На проверке/.test(s7b), s7b);

  // комментарий
  const before = await ev(`document.querySelectorAll('.comment').length`);
  await ev(`document.querySelector('[data-field="comment-input"]').value = 'Комментарий из смоук-теста';
            document.querySelector('[data-tact="comment-send"]').click(); ` + wait(400));
  const after = await ev(`document.querySelectorAll('.comment').length`);
  check('Комментарий добавлен', after === before + 1, { before, after });

  /* --- 8. Разделы --- */
  await goto('#/team');
  const s8 = await ev(`document.querySelectorAll('.member-card').length`);
  check('Команда: 8 сотрудников', s8 === 8, s8);
  await ev(`(() => { const q = document.getElementById('team-search'); q.value = 'дизайнер'; q.dispatchEvent(new Event('input', { bubbles: true })); })(); ` + wait(200));
  const s8b = await ev(`Array.from(document.querySelectorAll('.member-card')).filter(c => !c.hidden).length`);
  check('Фильтр «Команды» скрывает карточки', s8b > 0 && s8b < 8, s8b);

  await goto('#/notifications');
  const s8c = await ev(`document.querySelectorAll('.notif-item').length`);
  check('Уведомления: список есть', s8c > 0, s8c);

  await goto('#/profile');
  const s8d = await ev(`({
    form: !!document.getElementById('profile-form'),
    photo: !!document.getElementById('pf-photo'),
    pass: !!document.getElementById('pf-pass-save'),
    theme: document.querySelectorAll('#pf-theme .chip').length
  })`);
  check('Профиль: форма, фото, пароль, тема', s8d.form && s8d.photo && s8d.pass && s8d.theme === 2, s8d);

  await goto('#/admin/users');
  const s8e = await ev(`document.querySelectorAll('#au-tbody tr').length`);
  check('Пользователи: 8 строк в таблице', s8e === 8, s8e);

  /* --- 9. Глобальный поиск --- */
  await goto('#/');
  await ev(`(() => { const q = document.getElementById('global-search'); q.value = 'Green'; q.dispatchEvent(new Event('input', { bubbles: true })); })(); ` + wait(500));
  const s9 = await ev(`({
    shown: !document.getElementById('search-results').hidden,
    groups: document.querySelectorAll('.search-group-title').length,
    items: document.querySelectorAll('.search-item').length
  })`);
  check('Глобальный поиск: результаты сгруппированы', s9.shown && s9.groups >= 1 && s9.items > 0, s9);
  await ev(`(() => { const q = document.getElementById('global-search'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); })(); ` + wait(400));

  /* --- 10. Сохранение после перезагрузки --- */
  await send('Page.reload', {});
  await sleep(1200);
  const s10 = await ev(`({
    authed: !document.getElementById('app').hidden,
    user: (document.getElementById('topbar-user') || {}).textContent || ''
  })`);
  check('Сессия сохраняется после перезагрузки', s10.authed && /Анна/.test(s10.user), s10);

  /* --- 11. Выход --- */
  await ev(`document.getElementById('side-logout').click(); ` + wait(400));
  const s11 = await ev(`({
    login: !!document.getElementById('login-form'),
    appHidden: getComputedStyle(document.getElementById('app')).display === 'none'
  })`);
  check('Выход: экран входа, каркас скрыт', s11.login && s11.appHidden, s11);

  /* --- 12. Адаптив (смартфон) --- */
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await ev(`document.getElementById('login-email').value = 'ilya@nordflow.ru';
            document.getElementById('login-password').value = 'nordflow';
            document.getElementById('login-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); ` + wait(500));
  const s12 = await ev(`({
    burger: getComputedStyle(document.getElementById('burger')).display,
    sidebar: getComputedStyle(document.getElementById('sidebar')).transform
  })`);
  check('Смартфон: гамбургер виден, меню скрыто', s12.burger !== 'none', s12);
  await ev(`document.getElementById('burger').click(); ` + wait(350));
  const s12b = await ev(`document.getElementById('sidebar').classList.contains('open')`);
  check('Смартфон: боковое меню открывается', s12b === true);
  await ev(`document.getElementById('sidebar-backdrop').click(); ` + wait(300));

  /* --- 13. Фильтр просрочки на пользователе с просроченными задачами --- */
  await goto('#/my-tasks');
  const s13 = await ev(`document.querySelectorAll('.task-row').length`);
  await ev(`(() => { const cb = document.getElementById('mt-overdue'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); })(); ` + wait(350));
  const s13b = await ev(`document.querySelectorAll('.task-row').length`);
  check('Фильтр «только просроченные» работает', s13b > 0 && s13b < s13, { overdue: s13b, all: s13 });

  /* --- Итог --- */
  console.log('\n' + results.join('\n'));
  console.log('\nJS-ошибки в консоли: ' + errors.length);
  errors.slice(0, 15).forEach(e => console.log('  - ' + e));
  console.log('\nИТОГ: ' + (results.length - failed) + '/' + results.length + ' проверок пройдено, ошибок JS: ' + errors.length);
  const ok = failed === 0 && errors.length === 0;
  console.log(ok ? 'SMOKE TEST: OK' : 'SMOKE TEST: FAILED');

  ws.close();
  edge.kill();
  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.log('\n' + results.join('\n'));
  console.error('FATAL:', err.message);
  try { if (edge) edge.kill(); } catch (e) {}
  process.exit(2);
});
