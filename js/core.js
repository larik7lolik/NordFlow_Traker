/* =========================================================
   NordFlow Tasks — core.js
   Хранилище, демо-данные, права, уведомления, утилиты
   ========================================================= */
'use strict';

/* ---------- Константы ---------- */

const STATUSES = [
  { id: 'backlog',     label: 'Бэклог',        order: 1 },
  { id: 'planned',     label: 'Запланировано', order: 2 },
  { id: 'in_progress', label: 'В работе',      order: 3 },
  { id: 'review',      label: 'На проверке',   order: 4 },
  { id: 'done',        label: 'Выполнено',     order: 5 }
];
const STATUS_MAP = Object.fromEntries(STATUSES.map(s => [s.id, s]));

const PRIORITIES = [
  { id: 'low',      label: 'Низкий',     rank: 1 },
  { id: 'medium',   label: 'Средний',    rank: 2 },
  { id: 'high',     label: 'Высокий',    rank: 3 },
  { id: 'critical', label: 'Критический', rank: 4 }
];
const PRIORITY_MAP = Object.fromEntries(PRIORITIES.map(p => [p.id, p]));

const PROJECT_STATUSES = [
  { id: 'planned', label: 'Планируется' },
  { id: 'active',  label: 'Активный' },
  { id: 'paused',  label: 'Приостановлен' },
  { id: 'done',    label: 'Завершён' },
  { id: 'archived',label: 'Архивный' }
];
const PROJECT_STATUS_MAP = Object.fromEntries(PROJECT_STATUSES.map(p => [p.id, p]));

const ROLES = [
  { id: 'admin',    label: 'Администратор' },
  { id: 'manager',  label: 'Руководитель проекта' },
  { id: 'employee', label: 'Сотрудник' }
];
const ROLE_MAP = Object.fromEntries(ROLES.map(r => [r.id, r]));

const NOTIF_TYPES = {
  assigned:   'Новая задача',
  deadline:   'Изменение срока',
  status:     'Изменение статуса',
  comment:    'Новый комментарий',
  due_soon:   'Приближается дедлайн',
  overdue:    'Просроченная задача',
  member:     'Добавлен в проект'
};

/* ---------- Утилиты ---------- */

function uid(prefix) {
  return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

function esc(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isoDate(date) {
  const d = new Date(date);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return d.getFullYear() + '-' + m + '-' + day;
}

function todayISO() { return isoDate(new Date()); }

function parseISODate(str) {
  if (!str) return null;
  const parts = String(str).slice(0, 10).split('-');
  if (parts.length !== 3) return null;
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

/** Разница в днях между датой и сегодня (отрицательная = в прошлом) */
function daysDiff(str) {
  const d = parseISODate(str);
  if (!d) return null;
  return Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
}

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

function fmtDate(str) {
  const d = parseISODate(str);
  if (!d) return '—';
  return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
}

function fmtDateShort(str) {
  const d = parseISODate(str);
  if (!d) return '—';
  return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()];
}

/** Человеческий срок: Сегодня / Завтра / Вчера / 12 дек */
function fmtDeadline(str) {
  const diff = daysDiff(str);
  if (diff === null) return '—';
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  if (diff === -1) return 'Вчера';
  const d = parseISODate(str);
  const base = d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()];
  return diff < 0 ? base + ' ' + d.getFullYear() : base;
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' +
    d.getFullYear() + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function relTime(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return fmtDateTime(iso);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'только что';
  if (min < 60) return min + ' мин назад';
  const h = Math.floor(min / 60);
  if (h < 24) return h + ' ч назад';
  const days = Math.floor(h / 24);
  if (days === 1) return 'вчера';
  if (days < 7) return days + ' дн. назад';
  return fmtDateShort(isoDate(new Date(iso)));
}

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

function debounce(fn, ms) {
  let t;
  return function () {
    const args = arguments, ctx = this;
    clearTimeout(t);
    t = setTimeout(() => fn.apply(ctx, args), ms);
  };
}

/** Сжатие фото аватара до dataURL 128px */
function resizeImage(file, maxSize) {
  const limit = maxSize || 128;
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Выберите изображение'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Не удалось обработать изображение'));
      img.onload = () => {
        const scale = Math.min(1, limit / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- Хранилище ---------- */

const DB_KEY = 'nordflow.tasks.v1';
const SESSION_KEY = 'nordflow.session.v1';
const THEME_KEY = 'nordflow.theme.v1';

const Store = {
  data: null,

  load() {
    if (this.data) return this.data;
    let raw = null;
    try { raw = localStorage.getItem(DB_KEY); } catch (e) { raw = null; }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.users && parsed.projects && parsed.tasks) {
          this.data = parsed;
          this.data.notifications = this.data.notifications || [];
          return this.data;
        }
      } catch (e) { /* повреждённые данные — пересоздаём */ }
    }
    this.data = seedData();
    this.save();
    return this.data;
  },

  save() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this.data));
    } catch (e) {
      toast('Не удалось сохранить данные: хранилище переполнено', 'error');
    }
  },

  reset() {
    this.data = seedData();
    this.save();
    return this.data;
  }
};

function db() { return Store.load(); }

/* ---------- Сессия ---------- */

const Session = {
  get currentId() {
    try { return localStorage.getItem(SESSION_KEY); } catch (e) { return null; }
  },
  get user() {
    const id = this.currentId;
    if (!id) return null;
    return getUser(id);
  },
  login(email, password) {
    const mail = String(email || '').trim().toLowerCase();
    const user = db().users.find(u => u.email.toLowerCase() === mail);
    if (!user || user.password !== password) return null;
    try { localStorage.setItem(SESSION_KEY, user.id); } catch (e) {}
    return user;
  },
  logout() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
  },
  isAuthed() { return !!this.user; }
};

/* ---------- Демо-данные ---------- */

function seedData() {
  const d = n => {
    const x = new Date();
    x.setDate(x.getDate() + n);
    return isoDate(x);
  };
  const ago = h => new Date(Date.now() - h * 3600000).toISOString();

  const users = [
    { id: 'u1', email: 'anna@nordflow.ru',   password: 'nordflow', firstName: 'Анна',    lastName: 'Волкова',  position: 'Операционный директор',  role: 'admin',    photo: null },
    { id: 'u2', email: 'maxim@nordflow.ru',  password: 'nordflow', firstName: 'Максим',  lastName: 'Орлов',    position: 'Руководитель проекта',   role: 'manager',  photo: null },
    { id: 'u3', email: 'elena@nordflow.ru',  password: 'nordflow', firstName: 'Елена',   lastName: 'Соколова', position: 'Дизайнер',               role: 'employee', photo: null },
    { id: 'u4', email: 'ilya@nordflow.ru',   password: 'nordflow', firstName: 'Илья',    lastName: 'Морозов',  position: 'Frontend-разработчик',   role: 'employee', photo: null },
    { id: 'u5', email: 'victor@nordflow.ru', password: 'nordflow', firstName: 'Виктор',  lastName: 'Лебедев',  position: 'Backend-разработчик',    role: 'employee', photo: null },
    { id: 'u6', email: 'olga@nordflow.ru',   password: 'nordflow', firstName: 'Ольга',   lastName: 'Крылова',  position: 'Маркетолог',             role: 'employee', photo: null },
    { id: 'u7', email: 'dmitry@nordflow.ru', password: 'nordflow', firstName: 'Дмитрий', lastName: 'Фролов',   position: 'Тестировщик',            role: 'employee', photo: null },
    { id: 'u8', email: 'maria@nordflow.ru',  password: 'nordflow', firstName: 'Мария',   lastName: 'Белова',   position: 'Аналитик',               role: 'manager',  photo: null }
  ];

  const projects = [
    {
      id: 'p1', key: 'GRS',
      name: 'Разработка сайта для клиента «GreenStone»',
      description: 'Корпоративный сайт с каталогом товаров, адаптивной вёрсткой и интеграцией с платёжной системой.',
      leadId: 'u2', memberIds: ['u1', 'u2', 'u3', 'u4', 'u5', 'u7', 'u8'],
      startDate: d(-45), endDate: d(20), status: 'active',
      allowEmployeeCreate: true, createdAt: ago(24 * 46)
    },
    {
      id: 'p2', key: 'ADS',
      name: 'Запуск рекламной кампании NordFlow',
      description: 'Медиаплан, креативы, настройка аналитики и запуск контекстной и таргетированной рекламы.',
      leadId: 'u8', memberIds: ['u1', 'u3', 'u6', 'u7', 'u8'],
      startDate: d(-20), endDate: d(12), status: 'active',
      allowEmployeeCreate: true, createdAt: ago(24 * 21)
    },
    {
      id: 'p3', key: 'AUT',
      name: 'Внутренняя автоматизация отдела продаж',
      description: 'Импорт лидов из CRM, дашборд воронки продаж и автоматическая рассылка предложений.',
      leadId: 'u2', memberIds: ['u2', 'u4', 'u5', 'u8'],
      startDate: d(-5), endDate: d(45), status: 'planned',
      allowEmployeeCreate: false, createdAt: ago(24 * 6)
    }
  ];

  // [проект, название, статус, исполнитель, постановщик, приоритет, создано(дней назад), дедлайн(дней), теги, описание]
  const raw = [
    ['p1', 'Собрать дизайн-макеты главной страницы', 'done', 'u3', 'u2', 'high', 40, -20, ['дизайн'], 'Подготовить три концепции главной страницы и согласовать итоговый вариант с клиентом.'],
    ['p1', 'Сверстать адаптивную главную страницу', 'in_progress', 'u4', 'u2', 'high', 25, 3, ['вёрстка', 'frontend'], 'Вёрстка по утверждённому макету: десктоп, планшет, смартфон. Критерий — отсутствие горизонтальной прокрутки.'],
    ['p1', 'Реализовать форму обратной связи', 'planned', 'u4', 'u2', 'medium', 12, 7, ['frontend'], 'Форма с валидацией, анти-спамом и уведомлением менеджера о новом обращении.'],
    ['p1', 'Настроить API для каталога товаров', 'in_progress', 'u5', 'u2', 'critical', 18, 2, ['backend', 'api'], 'REST-эндпоинты каталога, фильтры, пагинация, документация.'],
    ['p1', 'Покрыть каталог юнит-тестами', 'backlog', 'u5', 'u2', 'medium', 8, 14, ['тесты'], 'Покрытие не менее 70% по модулю каталога.'],
    ['p1', 'Провести регрессионное тестирование', 'backlog', 'u7', 'u2', 'high', 5, 16, ['qa'], 'Полный прогон сценариев перед показом клиенту.'],
    ['p1', 'Оптимизировать скорость загрузки', 'review', 'u4', 'u2', 'high', 15, -1, ['performance'], 'Lighthouse Performance ≥ 90, сжатие картинок, ленивая загрузка блоков.'],
    ['p1', 'Подготовить контент для страницы «О нас»', 'done', 'u3', 'u2', 'low', 30, -8, ['контент'], 'Тексты, фото команды, иконографика.'],
    ['p1', 'Интегрировать платёжный модуль', 'backlog', 'u5', 'u2', 'critical', 3, 21, ['backend', 'платежи'], 'Подключение эквайринга, тестовые платежи, вебхуки.'],
    ['p1', 'Исправить баги после демо клиента', 'in_progress', 'u7', 'u2', 'high', 4, -2, ['qa', 'баги'], 'Список замечаний из протокола демо: 14 пунктов, закрыто 9.'],
    ['p1', 'Согласовать структуру меню с клиентом', 'done', 'u2', 'u1', 'medium', 35, -15, ['коммуникации'], 'Два раунда правок, утверждена финальная структура.'],
    ['p1', 'Перенести сайт на боевой сервер', 'backlog', 'u5', 'u2', 'medium', 1, 25, ['деплой'], 'Настройка окружения, SSL, резервные копии.'],
    ['p1', 'Утвердить бюджет проекта GreenStone', 'in_progress', 'u1', 'u2', 'high', 6, 2, ['бюджет'], 'Согласование итоговой сметы и резерва на непредвиденные работы.'],

    ['p2', 'Сформировать медиаплан кампании', 'done', 'u6', 'u8', 'high', 18, -6, ['медиаплан'], 'Распределение бюджета по каналам с прогнозом CPA.'],
    ['p2', 'Написать тексты для контекстной рекламы', 'in_progress', 'u6', 'u8', 'medium', 10, 4, ['копирайтинг'], '12 групп объявлений, 3 варианта заголовков в каждой.'],
    ['p2', 'Дизайн баннеров для РСЯ', 'review', 'u3', 'u8', 'high', 9, -1, ['дизайн'], 'Баннеры 4 форматов, адаптация под мобильные.'],
    ['p2', 'Настроить события аналитики', 'planned', 'u8', 'u1', 'medium', 6, 6, ['аналитика'], 'Цели, кастомные события, сквозная метка UTM.'],
    ['p2', 'Собрать семантику для кампании', 'done', 'u6', 'u8', 'medium', 14, -4, ['seo'], 'Около 1200 ключей, кластеризация.'],
    ['p2', 'Подготовить посты для соцсетей', 'backlog', 'u6', 'u8', 'low', 2, 10, ['smm'], 'Контент-план на две недели, 8 постов.'],
    ['p2', 'Проверить рекламные кабинеты', 'backlog', 'u7', 'u8', 'medium', 1, 8, ['qa'], 'Доступы, модерация, корректность счётчиков.'],
    ['p2', 'Оценить бюджет кампании', 'in_progress', 'u8', 'u1', 'critical', 7, -2, ['бюджет'], 'Сравнение прогноза с фактическими ставками за неделю.'],
    ['p2', 'Оформить UTM-метки', 'done', 'u8', 'u8', 'low', 12, -5, ['аналитика'], 'Единый шаблон меток для всех источников.'],
    ['p2', 'Провести планёрку по кампании', 'done', 'u1', 'u8', 'medium', 8, -2, ['встреча'], 'Итоги недели, корректировка плана.'],

    ['p3', 'Собрать требования от отдела продаж', 'review', 'u8', 'u2', 'high', 4, 3, ['аналитика'], 'Интервью с 6 менеджерами, свод требований в Confluence.'],
    ['p3', 'Спроектировать схему базы данных', 'done', 'u5', 'u2', 'high', 5, -1, ['backend', 'схема'], 'ER-диаграмма, согласована с руководителем.'],
    ['p3', 'Реализовать импорт лидов из CRM', 'in_progress', 'u5', 'u2', 'critical', 3, 5, ['backend', 'интеграции'], 'Синхронизация по API, обработка ошибок, журнал импорта.'],
    ['p3', 'Сделать дашборд по воронке продаж', 'backlog', 'u4', 'u2', 'medium', 2, 18, ['frontend', 'аналитика'], 'Графики конверсии и среднего чека по менеджерам.'],
    ['p3', 'Автоматизировать рассылку предложений', 'backlog', 'u5', 'u2', 'low', 1, 30, ['автоматизация'], 'Шаблоны писем, триггеры по статусу лида.'],
    ['p3', 'Написать документацию по системе', 'backlog', 'u8', 'u2', 'low', 0, 40, ['документация'], 'Руководство пользователя и описание интеграций.'],
    ['p3', 'Протестировать сценарии импорта', 'backlog', 'u7', 'u2', 'high', 0, 12, ['qa'], 'Проверка на выгрузках из двух CRM.']
  ];

  const tasks = raw.map((r, i) => {
    const createdAt = (() => {
      const x = new Date();
      x.setDate(x.getDate() - r[6]);
      x.setHours(9 + (i % 8), (i * 7) % 60, 0, 0);
      return x.toISOString();
    })();
    const task = {
      id: 't' + (i + 1),
      code: 'NDF-' + (101 + i),
      projectId: r[0],
      title: r[1],
      status: r[2],
      assigneeId: r[3],
      reporterId: r[4],
      priority: r[5],
      createdAt,
      deadline: d(r[7]),
      tags: r[8] || [],
      description: r[9] || '',
      attachments: [],
      comments: [],
      history: [
        { id: uid('h'), userId: r[4], text: 'создал(а) задачу', createdAt }
      ],
      updatedAt: createdAt
    };
    return task;
  });

  const taskByTitle = title => tasks.find(t => t.title === title);

  // Вложения
  taskByTitle('Собрать дизайн-макеты главной страницы').attachments.push(
    { id: uid('a'), name: 'Макеты главной.fig', url: 'https://www.figma.com/file/nordflow-greystone', kind: 'link' }
  );
  taskByTitle('Сформировать медиаплан кампании').attachments.push(
    { id: uid('a'), name: 'Медиаплан Q1.xlsx', url: 'https://drive.google.com/media-plan', kind: 'link' },
    { id: uid('a'), name: 'Прогноз CPA.pdf', url: 'https://drive.google.com/cpa-forecast', kind: 'link' }
  );
  taskByTitle('Собрать требования от отдела продаж').attachments.push(
    { id: uid('a'), name: 'Свод требований', url: 'https://confluence.nordflow.ru/sales-requirements', kind: 'link' }
  );

  // История статусов
  const statusFlow = ['planned', 'in_progress', 'review', 'done'];
  tasks.forEach(t => {
    if (t.status === 'backlog') return;
    const targetIdx = statusFlow.indexOf(t.status);
    const startIdx = 0;
    for (let i = startIdx; i <= targetIdx; i++) {
      if (i === 0 && t.status === 'backlog') continue;
      const h = 24 * (2 + i * 3) + (t.id.length * 5);
      const when = new Date(Date.now() - h * 3600000).toISOString();
      if (new Date(when) < new Date(t.createdAt)) continue;
      t.history.push({
        id: uid('h'),
        userId: i === targetIdx ? t.assigneeId : t.reporterId,
        text: 'перевёл(а) задачу в статус «' + STATUS_MAP[statusFlow[i]].label + '»',
        createdAt: when
      });
      t.updatedAt = when;
    }
    if (t.status === 'done') {
      const when = new Date(Date.now() - 20 * 3600000).toISOString();
      t.history.push({ id: uid('h'), userId: t.assigneeId, text: 'отметил(а) задачу выполненной', createdAt: when });
      t.updatedAt = when;
    }
  });

  // Комментарии: [задача, автор, текст, часов назад]
  const rawComments = [
    ['Оптимизировать скорость загрузки', 'u2', 'Подскажите, какой сейчас показатель по Lighthouse?', 30],
    ['Оптимизировать скорость загрузки', 'u4', 'Сейчас 74, после сжатия картинок будет около 92. Отчитаюсь сегодня.', 28],
    ['Оптимизировать скорость загрузки', 'u2', 'Отлично, тогда жду результат к вечеру и отправляю на проверке клиенту.', 26],
    ['Исправить баги после демо клиента', 'u7', 'Закрыл 9 из 14 замечаний. Остальные зависят от контента.', 20],
    ['Исправить баги после демо клиента', 'u2', 'Контент передаст Елена до обеда, продолжаем после.', 18],
    ['Дизайн баннеров для РСЯ', 'u3', 'Загрузила 8 вариантов, жду комментарий по стилистике.', 14],
    ['Дизайн баннеров для РСЯ', 'u8', 'Второй вариант ближе к брендбуку. Пожалуйста, приведи размеры к шаблону.', 12],
    ['Оценить бюджет кампании', 'u1', 'Фактические ставки выше прогноза на 18%. Нужен пересмотр до пятницы.', 10],
    ['Оценить бюджет кампании', 'u8', 'Пересчитываю с учётом новых данных, представлю два сценария.', 8],
    ['Сверстать адаптивную главную страницу', 'u4', 'Десктоп готов, сейчас адаптирую планшетную версию.', 6],
    ['Реализовать импорт лидов из CRM', 'u5', 'API отдаёт дубли по телефону, добавляю дедупликацию.', 5],
    ['Собрать требования от отдела продаж', 'u8', 'Провела 5 интервью, осталось одно — встреча с Дмитрием.', 4],
    ['Настроить API для каталога товаров', 'u5', 'Готовы фильтры и пагинация, документацию обновляю.', 3],
    ['Утвердить бюджет проекта GreenStone', 'u1', 'Смета приняла, резерв 10% пока оставляем.', 2],
    ['Провести планёрку по кампании', 'u6', 'Протокол встречи добавила в задачу.', 30]
  ];
  rawComments.forEach(c => {
    const t = taskByTitle(c[0]);
    if (!t) return;
    const createdAt = new Date(Date.now() - c[3] * 3600000).toISOString();
    t.comments.push({ id: uid('c'), userId: c[1], text: c[2], createdAt, editedAt: null });
    t.history.push({ id: uid('h'), userId: c[1], text: 'оставил(а) комментарий', createdAt });
    t.updatedAt = createdAt;
  });

  // Уведомления для демонстрации
  const notifications = [
    { id: uid('n'), userId: 'u1', type: 'deadline',   text: 'Срок задачи «Оценить бюджет кампании» изменён на ' + fmtDate(d(-2)), taskId: taskByTitle('Оценить бюджет кампании').id, projectId: 'p2', createdAt: ago(10), read: false },
    { id: uid('n'), userId: 'u1', type: 'assigned',   text: 'Вам назначена задача «Утвердить бюджет проекта GreenStone»', taskId: taskByTitle('Утвердить бюджет проекта GreenStone').id, projectId: 'p1', createdAt: ago(26 * 6), read: false },
    { id: uid('n'), userId: 'u1', type: 'comment',    text: 'Новый комментарий в задаче «Оценить бюджет кампании»', taskId: taskByTitle('Оценить бюджет кампании').id, projectId: 'p2', createdAt: ago(8), read: true },
    { id: uid('n'), userId: 'u2', type: 'status',     text: 'Статус задачи «Оптимизировать скорость загрузки» изменён на «На проверке»', taskId: taskByTitle('Оптимизировать скорость загрузки').id, projectId: 'p1', createdAt: ago(26), read: false },
    { id: uid('n'), userId: 'u4', type: 'assigned',   text: 'Вам назначена задача «Реализовать форму обратной связи»', taskId: taskByTitle('Реализовать форму обратной связи').id, projectId: 'p1', createdAt: ago(24 * 3), read: false },
    { id: uid('n'), userId: 'u5', type: 'comment',    text: 'Новый комментарий в задаче «Реализовать импорт лидов из CRM»', taskId: taskByTitle('Реализовать импорт лидов из CRM').id, projectId: 'p3', createdAt: ago(5), read: false },
    { id: uid('n'), userId: 'u3', type: 'deadline',   text: 'Срок задачи «Дизайн баннеров для РСЯ» — сегодня', taskId: taskByTitle('Дизайн баннеров для РСЯ').id, projectId: 'p2', createdAt: ago(12), read: true },
    { id: uid('n'), userId: 'u8', type: 'member',     text: 'Вы добавлены в проект «Внутренняя автоматизация отдела продаж»', taskId: null, projectId: 'p3', createdAt: ago(24 * 5), read: true }
  ];

  return { users, projects, tasks, notifications, version: 1, taskSeq: 101 + tasks.length };
}

/* ---------- Запросы ---------- */

function getUser(id) { return db().users.find(u => u.id === id) || null; }
function getProject(id) { return db().projects.find(p => p.id === id) || null; }
function getTask(id) { return db().tasks.find(t => t.id === id) || null; }
function getTaskByCode(code) {
  const c = String(code || '').trim().toUpperCase();
  return db().tasks.find(t => t.code.toUpperCase() === c) || null;
}

function userName(u) { return u ? (u.firstName + ' ' + u.lastName) : '—'; }

function isAdmin(u) { return !!u && u.role === 'admin'; }
function isManager(u) { return !!u && (u.role === 'manager' || u.role === 'admin'); }

function taskProject(task) { return getProject(task.projectId); }

function isOpen(task) { return task.status !== 'done'; }

function isOverdue(task) {
  if (!task || task.status === 'done' || !task.deadline) return false;
  return daysDiff(task.deadline) < 0;
}

function isDueSoon(task, days) {
  if (!task || task.status === 'done' || !task.deadline) return false;
  const diff = daysDiff(task.deadline);
  return diff !== null && diff >= 0 && diff <= (days === undefined ? 2 : days);
}

/** Проекты, доступные пользователю */
function visibleProjects(user) {
  const all = db().projects;
  if (!user) return [];
  if (isAdmin(user)) return all;
  return all.filter(p => p.leadId === user.id || p.memberIds.includes(user.id));
}

function canSeeProject(project, user) {
  if (!project || !user) return false;
  if (isAdmin(user)) return true;
  return project.leadId === user.id || project.memberIds.includes(user.id);
}

function canManageProject(project, user) {
  if (!project || !user) return false;
  if (isAdmin(user)) return true;
  return project.leadId === user.id && user.role === 'manager';
}

function canCreateProject(user) { return isAdmin(user); }

function canCreateTask(project, user) {
  if (!project || !user) return false;
  if (isAdmin(user)) return true;
  if (canManageProject(project, user)) return true;
  return project.memberIds.includes(user.id) && project.allowEmployeeCreate;
}

function canEditTask(task, user) {
  if (!task || !user) return false;
  if (isAdmin(user)) return true;
  const project = getProject(task.projectId);
  if (canManageProject(project, user)) return true;
  return false;
}

function canChangeStatus(task, user) {
  if (!task || !user) return false;
  if (canEditTask(task, user)) return true;
  return task.assigneeId === user.id || task.reporterId === user.id;
}

function canDeleteComment(comment, user) {
  if (!comment || !user) return false;
  return isAdmin(user) || comment.userId === user.id;
}

function canManageUsers(user) { return isAdmin(user); }

function canEditProfileField(field, user) {
  return ['email', 'role'].includes(field) ? isAdmin(user) : true;
}

/** Задачи, где пользователь — исполнитель */
function myTasks(user) {
  if (!user) return [];
  return db().tasks.filter(t => t.assigneeId === user.id);
}

/** Задачи проектной команды (для руководителя) */
function teamTasks(user) {
  if (!user) return [];
  if (isAdmin(user)) return db().tasks.slice();
  const leadProjects = visibleProjects(user).filter(p => p.leadId === user.id);
  const ids = new Set();
  leadProjects.forEach(p => ids.add(p.id));
  return db().tasks.filter(t => ids.has(t.projectId));
}

function taskStats(tasks) {
  const list = tasks || [];
  let active = 0, overdue = 0, dueWeek = 0, done = 0;
  list.forEach(t => {
    if (t.status === 'done') { done++; return; }
    active++;
    if (isOverdue(t)) overdue++;
    const diff = daysDiff(t.deadline);
    if (diff !== null && diff >= 0 && diff <= 7) dueWeek++;
  });
  return { total: list.length, active, overdue, dueWeek, done };
}

function projectStats(project) {
  const tasks = db().tasks.filter(t => t.projectId === project.id);
  return {
    tasks,
    open: tasks.filter(isOpen).length,
    overdue: tasks.filter(isOverdue).length,
    done: tasks.filter(t => t.status === 'done').length,
    members: project.memberIds.length
  };
}

/** Загрузка сотрудника: 0–100 */
function workload(userId) {
  const tasks = db().tasks.filter(t => t.assigneeId === userId && isOpen(t));
  const score = tasks.reduce((sum, t) => sum + PRIORITY_MAP[t.priority].rank * 1.5 + (isOverdue(t) ? 2 : 0), 0);
  return { open: tasks.length, overdue: tasks.filter(isOverdue).length, load: clamp(Math.round(score * 8), 0, 100) };
}

function userStats(userId) {
  const w = workload(userId);
  return { active: w.open, overdue: w.overdue, load: w.load };
}

/** Последние обновления в проектах (для главной) */
function latestUpdates(limit, user) {
  const visibleIds = new Set(visibleProjects(user).map(p => p.id));
  const entries = [];
  db().tasks.forEach(t => {
    if (!visibleIds.has(t.projectId)) return;
    t.history.forEach(h => entries.push({ task: t, entry: h }));
  });
  entries.sort((a, b) => new Date(b.entry.createdAt) - new Date(a.entry.createdAt));
  return entries.slice(0, limit || 8);
}

function unreadCount(userId) {
  return db().notifications.filter(n => n.userId === userId && !n.read).length;
}

function userNotifications(userId) {
  return db().notifications
    .filter(n => n.userId === userId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/* ---------- Уведомления ---------- */

function notify(userId, type, text, taskId, projectId) {
  if (!userId) return;
  db().notifications.unshift({
    id: uid('n'), userId, type, text,
    taskId: taskId || null, projectId: projectId || null,
    createdAt: new Date().toISOString(), read: false
  });
  // не храним бесконечно
  if (db().notifications.length > 400) db().notifications.length = 400;
}

function markNotificationRead(id) {
  const n = db().notifications.find(x => x.id === id);
  if (n) { n.read = true; Store.save(); }
}

function markAllRead(userId) {
  db().notifications.forEach(n => { if (n.userId === userId) n.read = true; });
  Store.save();
}

/** Напоминания о приближающихся и просроченных сроках */
function checkDeadlines(user) {
  if (!user) return;
  const list = db().tasks.filter(t => t.assigneeId === user.id && isOpen(t));
  const now = new Date().toISOString();
  let changed = false;
  list.forEach(t => {
    const key = 'dl_' + t.id + '_' + t.deadline;
    const exists = db().notifications.some(n => n.userId === user.id && n.key === key);
    if (exists) return;
    if (isOverdue(t)) {
      db().notifications.unshift({
        id: uid('n'), key, userId: user.id, type: 'overdue',
        text: 'Задача «' + t.title + '» просрочена (срок ' + fmtDate(t.deadline) + ')',
        taskId: t.id, projectId: t.projectId, createdAt: now, read: false
      });
      changed = true;
    } else if (isDueSoon(t, 2)) {
      db().notifications.unshift({
        id: uid('n'), key, userId: user.id, type: 'due_soon',
        text: 'Приближается дедлайн задачи «' + t.title + '» — ' + fmtDeadline(t.deadline).toLowerCase(),
        taskId: t.id, projectId: t.projectId, createdAt: now, read: false
      });
      changed = true;
    }
  });
  if (changed) { db().notifications.length = Math.min(db().notifications.length, 400); Store.save(); }
}

/* ---------- Мутации ---------- */

function pushHistory(task, user, text) {
  task.history.push({ id: uid('h'), userId: user ? user.id : null, text, createdAt: new Date().toISOString() });
  task.updatedAt = new Date().toISOString();
}

function createTask(data, actor) {
  const data0 = db();
  data0.taskSeq = (data0.taskSeq || 101) + 1;
  const task = {
    id: uid('t'),
    code: 'NDF-' + data0.taskSeq,
    projectId: data.projectId,
    title: data.title.trim(),
    description: data.description || '',
    status: data.status || 'backlog',
    assigneeId: data.assigneeId,
    reporterId: data.reporterId || (actor ? actor.id : null),
    priority: data.priority || 'medium',
    createdAt: new Date().toISOString(),
    deadline: data.deadline || '',
    tags: data.tags || [],
    attachments: data.attachments || [],
    comments: [],
    history: [{ id: uid('h'), userId: actor ? actor.id : null, text: 'создал(а) задачу', createdAt: new Date().toISOString() }],
    updatedAt: new Date().toISOString()
  };
  data0.tasks.push(task);
  Store.save();
  if (task.assigneeId && task.assigneeId !== task.reporterId) {
    notify(task.assigneeId, 'assigned', 'Вам назначена задача «' + task.title + '»', task.id, task.projectId);
    Store.save();
  }
  return task;
}

const FIELD_LABELS = {
  status: 'статус', priority: 'приоритет', assigneeId: 'исполнителя',
  deadline: 'срок', title: 'название', description: 'описание',
  projectId: 'проект', tags: 'теги'
};

function changeStatus(task, status, actor) {
  if (task.status === status) return false;
  const from = STATUS_MAP[task.status].label;
  task.status = status;
  pushHistory(task, actor, 'перевёл(а) задачу из «' + from + '» в «' + STATUS_MAP[status].label + '»');
  Store.save();

  const watchers = new Set([task.reporterId, task.assigneeId]);
  watchers.forEach(uid0 => {
    if (uid0 && uid0 !== actor.id) {
      notify(uid0, 'status', 'Статус задачи «' + task.title + '» изменён на «' + STATUS_MAP[status].label + '»', task.id, task.projectId);
    }
  });
  Store.save();
  return true;
}

function updateTask(task, patch, actor) {
  const changed = [];
  Object.keys(patch).forEach(key => {
    const before = task[key];
    const after = patch[key];
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    task[key] = after;
    changed.push(key);
  });
  if (!changed.length) return [];

  pushHistory(task, actor, 'изменил(а) ' + changed.map(k => FIELD_LABELS[k] || k).join(', '));
  Store.save();

  changed.forEach(key => {
    if (key === 'assigneeId' && patch.assigneeId && patch.assigneeId !== actor.id) {
      notify(patch.assigneeId, 'assigned', 'Вам назначена задача «' + task.title + '»', task.id, task.projectId);
    }
    if (key === 'deadline') {
      const target = task.assigneeId || task.reporterId;
      if (target && target !== actor.id) {
        notify(target, 'deadline', 'Срок задачи «' + task.title + '» изменён на ' + fmtDate(patch.deadline), task.id, task.projectId);
      }
    }
    if (key === 'status') {
      const watchers = [task.reporterId, task.assigneeId];
      watchers.forEach(w => {
        if (w && w !== actor.id) {
          notify(w, 'status', 'Статус задачи «' + task.title + '» изменён на «' + STATUS_MAP[task.status].label + '»', task.id, task.projectId);
        }
      });
    }
  });
  Store.save();
  return changed;
}

function addComment(task, text, actor) {
  const comment = {
    id: uid('c'), userId: actor.id, text: String(text).trim(),
    createdAt: new Date().toISOString(), editedAt: null
  };
  task.comments.push(comment);
  pushHistory(task, actor, 'оставил(а) комментарий');
  const watchers = new Set([task.assigneeId, task.reporterId]);
  watchers.forEach(w => {
    if (w && w !== actor.id) {
      notify(w, 'comment', 'Новый комментарий в задаче «' + task.title + '»', task.id, task.projectId);
    }
  });
  Store.save();
  return comment;
}

function editComment(task, commentId, text, actor) {
  const c = task.comments.find(x => x.id === commentId);
  if (!c) return null;
  if (!canDeleteComment(c, actor)) return null;
  c.text = String(text).trim();
  c.editedAt = new Date().toISOString();
  Store.save();
  return c;
}

function deleteComment(task, commentId, actor) {
  const idx = task.comments.findIndex(x => x.id === commentId);
  if (idx < 0) return false;
  const c = task.comments[idx];
  if (!canDeleteComment(c, actor)) return false;
  task.comments.splice(idx, 1);
  pushHistory(task, actor, 'удалил(а) комментарий');
  Store.save();
  return true;
}

function addAttachment(task, att, actor) {
  task.attachments.push(Object.assign({ id: uid('a') }, att));
  pushHistory(task, actor, 'прикрепил(а) вложение «' + att.name + '»');
  Store.save();
}

function removeAttachment(task, attId, actor) {
  const idx = task.attachments.findIndex(a => a.id === attId);
  if (idx < 0) return false;
  const name = task.attachments[idx].name;
  task.attachments.splice(idx, 1);
  pushHistory(task, actor, 'удалил(а) вложение «' + name + '»');
  Store.save();
  return true;
}

function createProject(data, actor) {
  const project = {
    id: uid('p'),
    key: data.key || String(data.name || 'PRJ').replace(/[^A-Za-zА-Яа-я]/g, '').slice(0, 3).toUpperCase(),
    name: data.name.trim(),
    description: data.description || '',
    leadId: data.leadId,
    memberIds: Array.from(new Set(data.memberIds || [])),
    startDate: data.startDate || todayISO(),
    endDate: data.endDate || '',
    status: data.status || 'planned',
    allowEmployeeCreate: !!data.allowEmployeeCreate,
    createdAt: new Date().toISOString()
  };
  if (!project.memberIds.includes(project.leadId)) project.memberIds.unshift(project.leadId);
  db().projects.push(project);
  project.memberIds.forEach(m => {
    if (m !== actor.id) notify(m, 'member', 'Вы добавлены в проект «' + project.name + '»', null, project.id);
  });
  Store.save();
  return project;
}

function updateProject(project, patch, actor) {
  const changed = [];
  Object.keys(patch).forEach(key => {
    if (JSON.stringify(project[key]) === JSON.stringify(patch[key])) return;
    project[key] = patch[key];
    changed.push(key);
  });
  if (changed.includes('memberIds')) {
    project.memberIds.forEach(m => {
      const already = db().notifications.some(n => n.type === 'member' && n.projectId === project.id && n.userId === m && n.createdAt > project.createdAt);
      if (!already && m !== actor.id) notify(m, 'member', 'Вы добавлены в проект «' + project.name + '»', null, project.id);
    });
  }
  if (changed.length) Store.save();
  return changed;
}

function archiveProject(project, actor) {
  project.status = 'archived';
  Store.save();
  return project;
}

function nextTaskCode() {
  const data0 = db();
  data0.taskSeq = (data0.taskSeq || 101) + 1;
  return 'NDF-' + data0.taskSeq;
}

/* ---------- Тема ---------- */

function getTheme() {
  try { return localStorage.getItem(THEME_KEY) || 'light'; } catch (e) { return 'light'; }
}

function setTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  document.documentElement.setAttribute('data-theme', theme);
}
