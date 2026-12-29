'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    modal = $('modal');
  let data = JSON.parse($('portal-data').textContent);
  let category = 0,
    draft = [],
    busy = false,
    timer;
  const ar = data.lang === 'ar',
    t = (en, arabic) => (ar ? arabic : en);
  const num = (n) => n.toLocaleString(ar ? 'ar-EG' : 'en-US');
  const locale = ar ? 'ar-EG' : 'en-GB';
  const escape = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const categories = [
    t('All apps', 'الكل'),
    t('Academics', 'التعليم'),
    t('Operations', 'العمليات'),
    t('Communication', 'التواصل'),
    t('System', 'النظام'),
  ];
  const names = () => [
    t('Home', 'الرئيسية'),
    t('My tasks', 'مهامي'),
    t('Schedule', 'جدولي'),
    t('Applications', 'التطبيقات'),
  ];
  const styles = {
    school: [1, 'GraduationCap', 'blue'],
    registration: [2, 'Wallet', 'green'],
    employees: [2, 'UsersRound', 'teal'],
    'exam-management': [1, 'NotebookPen', 'amber'],
    messages: [3, 'MessageSquareText', 'purple'],
    transportation: [2, 'Bus', 'red'],
    attendance: [2, 'CalendarCheck', 'blue'],
    stores: [2, 'PackageOpen', 'amber'],
    exam: [1, 'ClipboardList', 'purple'],
    'academy-media-library': [1, 'LibraryBig', 'red'],
    communications: [3, 'Megaphone', 'blue'],
    'student-evaluation': [1, 'Star', 'green'],
    supervision: [1, 'Presentation', 'teal'],
    kg: [1, 'Baby', 'purple'],
    'student-gateway': [1, 'BookOpen', 'blue'],
    emis: [2, 'Landmark', 'amber'],
    'pdf-tools': [4, 'FileStack', 'red'],
    users: [4, 'ShieldCheck', 'purple'],
    core: [4, 'Database', 'teal'],
    'oracle-sync': [4, 'CloudSync', 'blue'],
    tools: [4, 'Gauge', 'green'],
  };
  const style = (id) => styles[id.replace(/^olama-/, '')] || [4, 'LayoutGrid', 'blue'];
  const find = (id) => data.actions.find((a) => a.id === id);
  const pinTile = (a) =>
    tile(
      {
        'daily.monitor': 'ClipboardCheck',
        'daily.schedule': 'CalendarDays',
        'billing.invoices': 'FileText',
        'messages.direct': 'Send',
        'stores.books_withdrawal': 'BookOpen',
      }[a.id] || style(a.module)[1],
      style(a.module)[2],
    );
  const searchHint = () => t('Search apps and actions', 'البحث في التطبيقات والإجراءات');
  const icon = (name, size = 20, cls = '') =>
    '<svg class="icon ' +
    cls +
    '" width="' +
    size +
    '" height="' +
    size +
    '" aria-hidden="true"><use href="#i' +
    name +
    '"/></svg>';
  const tile = (name, color) => '<span class="tile ' + color + '">' + icon(name, 22) + '</span>';
  const next = () => icon('ChevronRight', 18, 'forward');
  const link = (click, txt) =>
    '<button class="link" data-go="' + click + '">' + txt + icon('ArrowRight', 16, 'forward') + '</button>';
  const line = (name, sub = '') =>
    '<span class="copy"><strong>' +
    name +
    '</strong>' +
    (sub ? '<small>' + sub + '</small>' : '') +
    '</span>';
  const nav = () =>
    names()
      .map(
        (title, i) =>
          '<button data-go="' + ['home', 'tasks', 'schedule', 'apps'][i] + '">' + title + '</button>',
      )
      .join('');
  const title = (txt, side = '') => '<div class="title"><h2>' + txt + '</h2>' + side + '</div>';
  const count = (n) => '<span class="count">' + num(n) + '</span>';
  function show(heading, content) {
    $('modal').innerHTML =
      '<div class="title"><h2 id="dialogTitle">' +
      heading +
      '</h2><button data-go="close" aria-label="' +
      t('Close', 'إغلاق') +
      '">' +
      icon('X') +
      '</button></div><div class="body">' +
      content +
      '</div>';
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    const first = modal.querySelector('input') || modal.querySelector('button');
    first?.focus({ preventScroll: true });
  }
  const primary = (go, txt) => '<button class="primary" data-go="' + go + '">' + txt + '</button>';
  const note = (msg) => '<p class="note">' + msg + '</p>';
  function toast(msg) {
    clearTimeout(timer);
    $('toast').textContent = msg;
    $('toast').classList.add('visible');
    timer = setTimeout(() => $('toast').classList.remove('visible'), 2800);
  }

  function actionRow(a, edit = false) {
    return (
      '<button class="row" data-go="' +
      (edit ? 'toggle:' : 'a:') +
      escape(a.id) +
      '">' +
      pinTile(a) +
      line(escape(a.title), escape(a.owner)) +
      (edit
        ? icon(draft.includes(a.id) ? 'CheckCircle2' : 'Plus', 21, draft.includes(a.id) ? 'selected' : '')
        : next()) +
      '</button>'
    );
  }
  function tasks() {
    return Object.entries(data.tasks).map(([id, detail]) => {
      const a = find(id);
      return (
        '<button class="row task" data-go="a:' +
        escape(id) +
        '">' +
        pinTile(a) +
        line(escape(a.title), escape(a.owner)) +
        (detail ? '<span class="time">' + escape(detail) + '</span>' : '') +
        next() +
        '</button>'
      );
    });
  }
  function events() {
    return data.agenda.map(
      ([time, name, place, id]) =>
        '<button class="row event" data-go="a:' +
        escape(id) +
        '"><time>' +
        escape(time) +
        '</time><span class="dot"></span>' +
        line(escape(name), escape(place)) +
        '</button>',
    );
  }
  function render() {
    document.title = t('Olama · Employee portal', 'علماء · بوابة الموظفين');
    const initials = Array.from(data.name)[0];
    $('head').innerHTML =
      '<button class="mobile" data-go="menu" aria-label="' +
      t('Menu', 'القائمة') +
      '">' +
      icon('Menu') +
      '</button>' +
      '<button class="brand" data-go="home"><svg width="42" height="39" aria-hidden="true"><use href="#logo"/></svg>' +
      t('Olama', 'علماء') +
      '</button>' +
      '<nav>' +
      nav() +
      '</nav><div class="controls">' +
      '<button class="search" data-go="search" aria-label="' +
      searchHint() +
      '">' +
      icon('Search', 18) +
      '<span>' +
      searchHint() +
      '</span><kbd dir="ltr">Ctrl K</kbd></button>' +
      '<button class="bell ' +
      (Object.values(data.tasks).some(Boolean) ? 'unread' : '') +
      '" aria-label="' +
      t('Notifications', 'الإشعارات') +
      '" data-go="alerts">' +
      icon('Bell', 21) +
      '</button>' +
      '<button class="profile" data-go="user"><span class="avatar">' +
      escape(initials) +
      '</span>' +
      line(escape(data.name), escape(data.role)) +
      icon('ChevronDown', 16) +
      '</button></div>';
    const date = new Date(data.date + 'T12:00:00').toLocaleDateString(locale, { dateStyle: 'full' });
    $('welcome').innerHTML =
      '<div class="date">' +
      icon('CalendarDays', 17) +
      date +
      '</div><h1>' +
      t('Welcome, ', 'أهلاً، ') +
      escape(data.name.split(' ')[0]) +
      '</h1><div class="school">' +
      escape(data.school) +
      (data.year
        ? '<i></i><span>' +
          t('Academic year', 'العام الدراسي') +
          ' <bdi dir="ltr">' +
          escape(data.year) +
          '</bdi></span>'
        : '') +
      '</div>';
    $('shortcuts').innerHTML =
      title(
        t('My shortcuts', 'اختصاراتي'),
        '<button class="link" data-go="edit">' +
          icon('PencilLine', 16) +
          t('Edit shortcuts', 'تعديل الاختصارات') +
          '</button>',
      ) +
      '<div class="grid pins">' +
      data.pins
        .map((id) => {
          const a = find(id);
          return (
            '<button class="card" data-go="a:' +
            escape(id) +
            '">' +
            pinTile(a) +
            line(escape(a.title), escape(a.owner)) +
            '</button>'
          );
        })
        .join('') +
      (!data.pins.length
        ? '<button class="card add" data-go="edit">' +
          icon('Plus') +
          t('Add shortcut', 'إضافة اختصار') +
          '</button>'
        : '') +
      '</div>';
    const work = tasks(),
      schedule = events();
    $('tasks').innerHTML =
      title(names()[1] + count(work.length), link('tasks', t('View all', 'عرض الكل'))) +
      (work.slice(0, 3).join('') || emptyTasks());
    $('schedule').innerHTML =
      title(t('Today’s schedule', 'جدول اليوم'), link('schedule', t('Full schedule', 'الجدول الكامل'))) +
      '<div class="timeline">' +
      (schedule.slice(0, 3).join('') || emptySchedule()) +
      '</div>';
    renderApps();
    $('foot').innerHTML =
      '<span id="status" role="status"></span><button data-go="refresh">' +
      icon('RefreshCw', 16) +
      t('Refresh', 'تحديث') +
      '</button>' +
      (data.switchBack
        ? '<button data-go="switchBack">' + t('Switch back', 'العودة للحساب الأصلي') + '</button>'
        : '') +
      (data.admin
        ? '<button data-go="admin">' + icon('Settings', 16) + t('Administration', 'الإدارة') + '</button>'
        : '') +
      '<button data-go="logout">' +
      t('Sign out', 'تسجيل الخروج') +
      '</button>';
    status();
  }
  const emptyTasks = () =>
    '<div class="empty">' +
    icon('CircleCheckBig', 26) +
    t('No tasks assigned', 'لا توجد مهام مسندة') +
    '</div>';
  const emptySchedule = () =>
    '<div class="empty">' +
    icon('CalendarDays', 26) +
    t('No events scheduled today', 'لا توجد مواعيد اليوم') +
    '</div>';
  function renderApps() {
    const apps = data.modules.filter((m) => !category || (m.group || style(m.id)[0]) === category);
    const filters = categories
      .map(
        (c, i) =>
          '<button class="filter" data-go="group:' +
          i +
          '" aria-pressed="' +
          (category === i) +
          '">' +
          c +
          '</button>',
      )
      .join('');
    $('apps').innerHTML =
      title(names()[3] + count(apps.length), '<div class="filters">' + filters + '</div>') +
      '<div class="grid directory">' +
      apps
        .map(
          (m) =>
            '<button data-go="m:' +
            escape(m.id) +
            '" class="card">' +
            tile(...style(m.id).slice(1)) +
            '<strong>' +
            escape(m.name) +
            '</strong>' +
            next() +
            '</button>',
        )
        .join('') +
      '</div>';
  }
  function results() {
    const normalize = (s) => s.toLowerCase().trim().replace(/[أإآ]/g, 'ا');
    const q = normalize($('query').value);
    const edit = !!$('save');
    const matches = data.actions.filter((a) =>
      normalize(a.title + ' ' + a.owner + ' ' + a.aliases).includes(q),
    );
    if (edit) matches.sort((a, b) => Number(draft.includes(b.id)) - Number(draft.includes(a.id)));
    $('matches').innerHTML =
      matches.map((a) => actionRow(a, edit)).join('') || note(t('No results', 'لا توجد نتائج'));
    if (edit) $('save').textContent = t('Save shortcuts', 'حفظ الاختصارات') + ' (' + num(draft.length) + ')';
  }
  function search(edit = false) {
    draft = [...data.pins];
    show(
      edit ? t('Edit shortcuts', 'تعديل الاختصارات') : searchHint(),
      '<div class="input">' +
        icon('Search', 18) +
        '<input id="query" type="search" autocomplete="off" aria-label="' +
        searchHint() +
        '" placeholder="' +
        searchHint() +
        '"></div><div id="matches"></div>' +
        (edit ? '<button class="primary" id="save" data-go="save"></button>' : ''),
    );
    $('query').oninput = results;
    results();
  }
  function go(command) {
    const [op, ...parts] = command.split(':'),
      id = parts.join(':');
    switch (op) {
      case 'close':
        modal.close();
        break;
      case 'home':
      case 'apps':
        modal.close();
        if (op === 'home') window.scrollTo(0, 0);
        else $('apps').scrollIntoView();
        break;
      case 'menu':
        show(document.title, '<div class="mobileNav">' + nav() + '</div>');
        break;
      case 'search':
        search();
        break;
      case 'edit':
        search(true);
        break;
      case 'toggle':
        draft = draft.includes(id) ? draft.filter((x) => x !== id) : [...draft, id];
        results();
        break;
      case 'save':
        sync(true);
        break;
      case 'refresh':
        sync();
        break;
      case 'user':
        show(
          escape(data.name),
          note(escape(data.role)) +
            (find('profile.my_profile')
              ? primary('a:profile.my_profile', escape(find('profile.my_profile').title))
              : '') +
            (data.admin ? primary('admin', t('Administration', 'الإدارة')) : '') +
            primary('logout', t('Sign out', 'تسجيل الخروج')),
        );
        break;
      case 'switchBack':
        if (data.switchBack) location.assign(data.switchBack);
        break;
      case 'logout':
        location.assign(data.logout);
        break;
      case 'admin':
        if (data.admin) location.assign(data.admin);
        break;
      case 'tasks':
        show(names()[1], tasks().join('') || emptyTasks());
        break;
      case 'alerts':
        show(
          t('Notifications', 'الإشعارات'),
          tasks()
            .filter((_, i) => Object.values(data.tasks)[i])
            .join('') || note(t('No pending notifications', 'لا توجد إشعارات معلقة')),
        );
        break;
      case 'schedule':
        show(names()[2], events().join('') || emptySchedule());
        break;
      case 'group':
        category = +id;
        renderApps();
        document.querySelector('.filter[aria-pressed=true]').focus({ preventScroll: true });
        break;
      case 'a':
        if (find(id)) location.assign(find(id).url);
        break;
      case 'm':
        show(
          escape(data.modules.find((m) => m.id === id).name),
          data.actions
            .filter((a) => a.module === id)
            .map((a) => actionRow(a))
            .join(''),
        );
        break;
    }
  }
  function status(error = false) {
    $('status').classList.toggle('error', error);
    $('status').textContent = error
      ? t('Refresh failed. Retrying…', 'تعذّر التحديث. ستتم إعادة المحاولة…')
      : t('Last checked ', 'آخر تحقق ') + new Date().toLocaleTimeString(locale);
  }
  async function sync(save = false) {
    if (busy) {
      if (save && $('save')) {
        $('save').disabled = true;
        setTimeout(() => {
          if (modal.open && $('save')) sync(true);
        }, 300);
      }
      return;
    }
    if (!save && document.hidden) return;
    busy = true;
    try {
      const options = {
        cache: 'no-store',
        headers: { 'X-Olama-Nonce': data.nonce, 'X-Olama-Hash': data.hash },
        signal: AbortSignal.timeout(20000),
      };
      if (save) {
        $('save')?.setAttribute('disabled', '');
        options.method = 'POST';
        options.body = new URLSearchParams({ pins: JSON.stringify(draft) });
      }
      const response = await fetch('admin.php?page=olama-dashboard&portal_data=1', options);
      if (response.redirected || response.status === 403) {
        location.reload();
        return;
      }
      const result = await response.json();
      if (!result.success) throw Error();
      const fresh = result.data;
      if (fresh.unchanged) {
        data.nonce = fresh.nonce;
        status();
        return;
      }
      if (fresh.lang !== data.lang || fresh.assets !== data.assets) {
        location.reload();
        return;
      }
      if (save || fresh.hash !== data.hash) {
        if (
          !save &&
          $('save') &&
          modal.open &&
          fresh.actions.every((a) => find(a.id)) &&
          data.actions.length === fresh.actions.length
        )
          return;
        modal.close();
        data = fresh;
        render();
        toast(save ? t('Shortcuts saved', 'تم حفظ الاختصارات') : t('Portal updated', 'تم تحديث البوابة'));
      } else data.nonce = fresh.nonce;
      status();
    } catch {
      status(true);
      if (save) show(t('Unable to save', 'تعذّر الحفظ'), primary('save', t('Retry', 'إعادة المحاولة')));
    } finally {
      busy = false;
    }
  }
  window.addEventListener('focus', () => sync());
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) sync();
  });
  document.addEventListener('visibilitychange', () => sync());
  window.addEventListener('storage', (e) => {
    if (e.key === 'olama-revision') sync();
  });
  setInterval(() => sync(), 30000);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) go(b.dataset.go);
    if (e.target === modal) {
      const r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        modal.close();
    }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
      e.preventDefault();
      search();
    }
    if (e.key === 'Escape' && modal.open) {
      e.preventDefault();
      modal.close();
      return;
    }
    if (e.key === 'Enter' && e.target.id === 'query') {
      e.preventDefault();
      $('matches').querySelector('button')?.click();
    }
  });
  render();
})();
