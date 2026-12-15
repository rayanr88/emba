(function () {
  'use strict';
  const DATA = window.EMBA || { courses: [] };
  const app = document.getElementById('app');
  const KEY = 'emba-progress-v1';
  const DAY = 864e5;
  const BOX_DAYS = [0, 1, 3, 7, 14, 30];

  // ---------- التخزين في المتصفح فقط ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { q: {}, c: {} }; }
    catch (e) { return { q: {}, c: {} }; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { /* وضع خاص أو تخزين مغلق */ } }
  let P = load();
  let inkCtx = null; // أدوات التعليم على الملخص المفتوح حاليًا

  // ---------- أداة لبناء العناصر بأمان ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : String(kid));
    }
    return el;
  }
  // [5,6,7,8,14] ← "5–8، 14"
  function pageText(pages) {
    const out = [];
    for (let i = 0; i < pages.length; i++) {
      let j = i;
      while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
      out.push(j > i + 1 ? `${pages[i]}–${pages[j]}` : (j === i + 1 ? `${pages[i]}، ${pages[j]}` : `${pages[i]}`));
      i = j;
    }
    return out.join('، ');
  }
  const src = (pages, tutor) => (pages && pages.length)
    ? h('span', { class: 'src' + (tutor ? ' tutor-src' : '') }, tutor ? 'ملخص إضافي ص ' : 'شريحة ', h('bdi', null, pageText(pages))) : null;
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function render(...nodes) {
    inkCtx = null; hideHl();
    app.replaceChildren(...nodes.flat(Infinity).filter(n => n != null && n !== false));
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else window.scrollTo(0, 0);
    reveal(app);
  }

  // ---------- الحركة ----------
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // سكرول ناعم بعجلة الماوس فقط (Lenis) — اللمس في الجوال يبقى طبيعيًا
  let lenis = null;
  if (!calm && window.Lenis) {
    lenis = new Lenis({ lerp: 0.12, syncTouch: false,
      prevent: n => !!(n.closest && n.closest('.search-panel, [data-lenis-prevent]')) });
    if (window.gsap) { gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else requestAnimationFrame(function raf(t) { lenis.raf(t); requestAnimationFrame(raf); });
  }
  // ظهور تدريجي للأقسام عند النزول
  function reveal(scope) {
    const els = scope.querySelectorAll('.section, .card');
    if (calm || !('IntersectionObserver' in window)) return;
    if (window.gsap) { // GSAP: دخول هادئ ومتتابع للبطاقات الظاهرة معًا
      gsap.set(els, { opacity: 0, y: 16 });
      let batch = [], t = 0;
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) { batch.push(e.target); io.unobserve(e.target); } });
        clearTimeout(t);
        t = setTimeout(() => {
          gsap.to(batch, { opacity: 1, y: 0, duration: .55, ease: 'power2.out', stagger: .06, clearProps: 'transform' });
          batch = [];
        }, 16);
      }, { rootMargin: '0px 0px -40px 0px' });
      els.forEach(el => io.observe(el));
      setTimeout(() => gsap.to(els, { opacity: 1, y: 0, duration: .3, overwrite: 'auto' }), 1800); // احتياط
      return;
    }
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -40px 0px' });
    els.forEach((el, i) => { el.classList.add('reveal'); el.style.transitionDelay = Math.min(i, 6) * 40 + 'ms'; io.observe(el); });
    // احتياط: لا يبقى شيء مخفيًا
    setTimeout(() => els.forEach(el => el.classList.add('in')), 1800);
  }
  // عدّاد يتصاعد من الصفر
  function countUp(el, to, ms, fmt) {
    if (calm) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, (t - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - k, 3)));
      el.textContent = fmt(v);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  // احتفال بالقصاصات الملونة
  function confetti() {
    if (calm) return;
    const cv = h('canvas', { id: 'confetti' }); document.body.append(cv);
    const W = cv.width = innerWidth, H = cv.height = innerHeight, ctx = cv.getContext('2d');
    const colors = ['#e5c25a', '#b8891b', '#0f5c46', '#4fc49d', '#f3d98b', '#6a3ea1'];
    const ps = Array.from({ length: 140 }, () => ({
      x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 12, vy: -Math.random() * 12 - 4,
      s: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: colors[Math.random() * colors.length | 0],
    }));
    const t0 = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); });
      if (t - t0 < 2600) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }

  // ---------- أيام المذاكرة المتتالية ----------
  const DAYS_KEY = 'emba-days';
  const today = () => new Date().toLocaleDateString('en-CA');
  function studyDays() { try { return JSON.parse(localStorage.getItem(DAYS_KEY)) || []; } catch (e) { return []; } }
  function markStudy() {
    const d = studyDays(), t = today();
    if (!d.includes(t)) { d.push(t); try { localStorage.setItem(DAYS_KEY, JSON.stringify(d.slice(-60))); } catch (e) { /* */ } }
  }
  function streak() {
    const set = new Set(studyDays()); let n = 0;
    const d = new Date();
    if (!set.has(d.toLocaleDateString('en-CA'))) d.setDate(d.getDate() - 1);
    while (set.has(d.toLocaleDateString('en-CA'))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // ---------- تلوين المصطلحات والتعاريف ----------
  const DEF_RE = /(^|[\s(])(و?يُ?عرّ?ف|و?تُ?عرّ?ف|عرّ?ف|عرفها|تعريف)|بأنه|بأنها/;
  function rich(text) {
    const i = text.indexOf(':');
    if (i > 0 && i < 70 && !text.slice(0, i).includes('"')) {
      return [h('span', { class: 'term' }, text.slice(0, i + 1)), text.slice(i + 1)];
    }
    return text;
  }
  const li = (text, canDef) => h('li', { class: canDef && DEF_RE.test(text) ? 'def' : null }, rich(text));

  // صيغة العدد بالعربية: 1 محاضرة واحدة · 2 محاضرتان · 3-10 محاضرات · 11+ محاضرة
  const NOUNS = {
    'محاضرة': ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'],
    'وحدة': ['وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة'],
    'فصل': ['فصل واحد', 'فصلان', 'فصول', 'فصلًا'],
    'سؤال': ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا'],
    'بطاقة': ['بطاقة واحدة', 'بطاقتان', 'بطاقات', 'بطاقة'],
    'تعريف': ['تعريف واحد', 'تعريفان', 'تعريفات', 'تعريفًا'],
    'معادلة': ['معادلة واحدة', 'معادلتان', 'معادلات', 'معادلة'],
    'قانون': ['قانون واحد', 'قانونان', 'قوانين', 'قانونًا'],
  };
  function count(n, noun) {
    const f = NOUNS[noun];
    if (n === 0) return `0 ${f[3]}`;
    if (n === 1) return f[0];
    if (n === 2) return f[1];
    return `${n} ${n >= 3 && n <= 10 ? f[2] : f[3]}`;
  }

  const QUOTES = [
    'ما تقرؤه اليوم قد يغيّر قرارًا تتخذه غدًا.',
    'بين مسؤوليات العمل وطموح الدراسة لك هنا مساحة.',
    'أجمل ما في المعرفة أن نتشاركها.',
    'بعض ما نتعلمه اليوم سنفهم قيمته بعد سنوات.',
    'لعل فكرة تقرؤها اليوم تختصر عليك طريقًا طويلًا.',
    'لا بأس أن تمضي على مهل ما دمت تمضي.',
    'لكل منا مشاغله ويجمعنا طموح واحد.',
    'في زحام يومك يكفي أن تمنح المعرفة بعض الوقت.',
    'ما نكتسبه من هذه الرحلة أبقى من درجاتها.',
    'نعود إلى مقاعد الدراسة وفي جعبتنا من التجارب ما يثريها.',
    'للمعرفة أثر يتجاوز قاعة المحاضرة.',
    'من أجمل مكاسب هذه الرحلة من نشاركهم إياها.',
    'قد تبدأ الفكرة في محاضرة وتنتهي بقرار يصنع فرقًا.',
    'كلما اتسعت معرفتنا اتسعت أمامنا الخيارات.',
    'للخبرة أن تعلّمنا وللعلم أن يعيد ترتيب خبراتنا.',
    'نقرأ الفكرة نفسها ويرى كل منا فيها شيئًا مختلفًا.',
    'أحيانًا تكفينا فكرة واحدة لنرى الأمور من زاوية أخرى.',
    'ما بين المحاضرة والتطبيق تبدأ متعة التعلم.',
    'جميل أن نجد في يوم مزدحم وقتًا لأنفسنا ولما نطمح إليه.',
    'سنوات الدراسة تمضي ويبقى ما أضافته إلينا.',
  ];
  // عبارات تصميم «وطن»: تحلّ محل عبارات الرئيسية وأسفل الموقع ما دام التصميم مفعّلًا
  const WATAN_QUOTES = [
    'منيع بأبطاله آمن بحماته عصي على أعدائه.',
    'وطننا بالعز والمجد مصيون.',
    'يا مال العز يا فخرنا الميمون.',
    'قواتنا المسلحة: عزيمة ثابتة وولاء راسخ وعهد بأن يبقى الوطن عزيزًا آمنًا.',
    'حماة الثغور حصن الوطن ودرع أمانه.',
  ];
  const FOOT_QUOTES = [
    'لطموحٍ يجمعنا.',
    'لعلّ في هذا الجهد ما ينفعنا جميعًا.',
    'نتشارك المعرفة ويجمعنا الطموح.',
    'وما أجمل أن نبلغ غاياتنا معًا.',
    'للمعرفة جمالٌ يزداد حين نتشاركها.',
    'عسى أن يكون لنا في هذه الرحلة أثرٌ طيب.',
    'بعض الرحلات تزداد جمالًا بمن نرافق.',
    'يجمعنا اليوم طلب العلم وغدًا ثماره.',
    'ما نتشاركه من علمٍ يبقى أثره.',
    'ولعلّ أجمل ما في الرحلة أن نمضيها معًا.',
    'ما أجمل أن يكون لنا في نجاح بعضنا نصيب.',
    'يبقى من العلم ما نفع ومن الرفقة ما طاب.',
    'لعلّ ما نتشاركه اليوم يثمر غدًا.',
    'في كل معرفة نتشاركها أثرٌ يمتد.',
    'جمعنا الطموح وألفت بيننا الرحلة.',
  ];
  // عبارة متغيرة: تثبت طوال الجلسة (sessionStorage)، وتتغير عند كل زيارة جديدة دون تكرار
  // حتى تُستعرض المجموعة كلها (localStorage). كل مجموعة بمفتاح مستقل، وتعمل دون تخزين عند تعذره.
  const phraseMemo = {};
  function pickPhrase(name, list) {
    if (phraseMemo[name]) return phraseMemo[name];
    return (phraseMemo[name] = pickPhraseNew(name, list));
  }
  function pickPhraseNew(name, list) {
    const cur = 'emba-ph-' + name, seen = 'emba-phs-' + name;
    try {
      const s = sessionStorage.getItem(cur);
      if (s !== null && list[+s]) return list[+s];
    } catch (e) { /* */ }
    let used = [];
    try { used = JSON.parse(localStorage.getItem(seen) || '[]').filter(i => i >= 0 && i < list.length); } catch (e) { used = []; }
    const last = used.length ? used[used.length - 1] : -1;
    if (used.length >= list.length) used = last >= 0 ? [last] : [];
    let pool = list.map((_, i) => i).filter(i => !used.includes(i));
    if (!pool.length) pool = list.map((_, i) => i);
    const i = pool[Math.floor(Math.random() * pool.length)];
    used.push(i);
    try { localStorage.setItem(seen, JSON.stringify(used)); sessionStorage.setItem(cur, String(i)); } catch (e) { /* */ }
    return list[i];
  }

  // ---------- البيانات ----------
  const lectures = [];
  DATA.courses.forEach(c => (c.lectures || []).concat(c.extras || []).forEach(l => lectures.push(l)));
  const findCourse = code => DATA.courses.find(c => c.code === code);
  const findLecture = id => lectures.find(l => l.id === id);
  const unitLabel = l => { if (l.label) return l.label; const c = findCourse(l.course); return (c && c.unit_label) || 'الوحدة'; };
  const hasWidget = l => (l.summary || []).some(s => s.widget);
  const qKey = (l, q) => l.id + ':' + q.id;
  const cKey = (l, i) => l.id + ':c' + i;

  // ---------- القراءة: علامة "قرأته"، وقت القراءة، ووضع القراءة فقط ----------
  const READ_WPM = 180; // كلمات في الدقيقة تقديريًا
  const readKey = (l, si) => l.id + ':' + si;
  const isRead = (l, si) => !!(P.r && P.r[readKey(l, si)]);
  const readingOnly = () => { try { return localStorage.getItem('emba-readonly') === '1'; } catch (e) { return false; } };
  function textOf(v) {
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(textOf).join(' ');
    if (v && typeof v === 'object') return Object.entries(v).filter(([k]) => k !== 'pages' && k !== 'widget').map(([, x]) => textOf(x)).join(' ');
    return '';
  }
  const secWordsCache = new WeakMap();
  const sectionWords = s => { if (!secWordsCache.has(s)) secWordsCache.set(s, textOf(s).split(/\s+/).filter(Boolean).length); return secWordsCache.get(s); };
  const lectureMinutes = l => Math.max(1, Math.round((l.summary || []).reduce((n, s) => n + sectionWords(s), 0) / READ_WPM));
  function remainingMinutes(l) { // دقائق الأقسام غير المقروءة
    const words = (l.summary || []).reduce((n, s, si) => n + (isRead(l, si) ? 0 : sectionWords(s)), 0);
    return words ? Math.max(1, Math.ceil(words / READ_WPM)) : 0;
  }
  function lectureProgress(l) {
    const total = (l.summary || []).length;
    let read = 0; (l.summary || []).forEach((s, si) => { if (isRead(l, si)) read++; });
    return { read, total, frac: total ? read / total : 0 };
  }
  function readingTotals(list) {
    let read = 0, total = 0, minsLeft = 0;
    (list || lectures.filter(l => !l.tutor)).forEach(l => { const p = lectureProgress(l); read += p.read; total += p.total; minsLeft += remainingMinutes(l); });
    return { read, total, minsLeft, pct: total ? Math.round(read / total * 100) : 0 };
  }
  function toggleReadingOnly() {
    try { localStorage.setItem('emba-readonly', readingOnly() ? '0' : '1'); } catch (e) { /* */ }
    document.documentElement.dataset.reading = readingOnly() ? '1' : '0';
    route();
  }

  // ---------- خطة القراءة حتى الاختبارات ----------
  // لكل مقرر: يُقسَّم ما لم يُقرأ على الأيام المتبقية، ويُترك آخر يوم قبل الاختبار للمراجعة السريعة. تتحدث تلقائيًا بما تقرأه.
  function buildPlan() {
    const courses = examList().map(e => ({ e, c: findCourse(e.code), D: daysTo(e.date) }))
      .filter(x => x.c && (x.c.lectures || []).length && x.D >= 0);
    const maxD = Math.max(0, ...courses.map(x => x.D));
    const days = Array.from({ length: maxD + 1 }, (_, t) => ({ t, items: [], mins: 0, exams: [] }));
    courses.forEach(x => {
      days[x.D].exams.push(x);
      const queue = x.c.lectures.filter(l => lectureProgress(l).frac < 1).sort((a, b) => a.number - b.number);
      const readDays = x.D >= 2 ? x.D - 1 : 1;
      for (let t = 0; t < x.D; t++) {
        if (x.D >= 2 && t === x.D - 1) { days[t].items.push({ type: 'review', c: x.c, D: x.D, mins: 20 }); days[t].mins += 20; continue; }
        const take = Math.ceil(queue.length / Math.max(1, readDays - t));
        queue.splice(0, take).forEach(l => { const mins = remainingMinutes(l); days[t].items.push({ type: 'read', c: x.c, l, D: x.D, mins }); days[t].mins += mins; });
      }
    });
    days.forEach(d => d.items.sort((a, b) => a.D - b.D));
    return { days, courses };
  }
  function dayLabel(t) {
    if (t === 0) return 'اليوم';
    if (t === 1) return 'غدًا';
    const d = new Date(); d.setDate(d.getDate() + t);
    return d.toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }).replace('،', '');
  }
  const daysWord = (d, gen) => d === 1 ? 'يوم' : d === 2 ? (gen ? 'يومين' : 'يومان') : d <= 10 ? d + ' أيام' : d + ' يومًا';
  const minsOnly = m => (m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتان' : m <= 10 ? m + ' دقائق' : m + ' دقيقة');
  const minsText = m => (m >= 60 ? `${Math.floor(m / 60)} ساعة${m % 60 ? ' و' + minsOnly(m % 60) : ''}` : minsOnly(m));
  function planItem(it) {
    if (it.type === 'review') return h('a', { class: 'plan-item', href: '#r-' + it.c.code },
      h('span', null, h('strong', null, 'المراجعة النهائية: '), 'المراجعة السريعة لـ' + it.c.name + ' وما تبقى من الأيام السابقة'), h('span', { class: 'meta' }, `نحو ${minsOnly(it.mins)}`));
    const p = lectureProgress(it.l);
    return h('a', { class: 'plan-item', href: `#l-${it.l.id}-summary` },
      h('span', null, `${unitLabel(it.l)} ${it.l.number}: ${it.l.title}`),
      h('span', { class: 'meta' }, `نحو ${minsOnly(it.mins)}` + (p.read ? ` · قرأت ${p.read} من ${p.total}` : '')));
  }
  function planGroups(items) { // تجميع عناصر اليوم حسب المقرر
    const by = new Map();
    items.forEach(it => { if (!by.has(it.c.code)) by.set(it.c.code, { c: it.c, D: it.D, list: [] }); by.get(it.c.code).list.push(it); });
    return [...by.values()];
  }
  function viewPlan() {
    const plan = buildPlan(), today = plan.days[0] || { items: [], mins: 0, exams: [] }, ro = readingOnly();
    const todayCard = h('div', { class: 'card' },
      h('div', { class: 'read-top' }, h('strong', null, 'اليوم'), h('span', { class: 'meta' }, today.mins ? `إجمالي نحو ${minsText(today.mins)}` : '')),
      today.exams.length ? h('p', { class: 'ok-note' }, 'اليوم موعد اختبارك: ' + today.exams.map(x => x.c.name).join(' و ') + '. وفقك الله ويسّر لك.') : null,
      today.items.length ? planGroups(today.items).map(g => h('div', { class: 'plan-group' },
        h('div', { class: 'plan-course' }, h('strong', null, g.c.name), h('span', { class: 'exam-chip' }, `الاختبار بعد ${daysWord(g.D, true)}`)),
        g.list.map(planItem),
        !ro ? g.list.filter(it => it.l).map(it => h('a', { class: 'plan-opt', href: `#l-${it.l.id}-quiz` }, `اختبر نفسك في ${unitLabel(it.l)} ${it.l.number}`)) : null))
        : h('p', { class: 'sub' }, today.exams.length ? '' : 'لا قراءة مقررة اليوم. استمتع بوقتك.'),
      today.mins > 150 ? h('p', { class: 'meta' }, 'جدولك اليوم مزدحم قليلًا. أنجز ما تستطيع وسنعيد توزيع الباقي تلقائيًا.') : null);
    const rest = plan.days.slice(1).filter(d => d.items.length || d.exams.length);
    const totals = plan.courses.map(x => {
      const p = readingTotals(x.c.lectures);
      return h('div', { class: 'plan-sum' }, h('strong', null, x.c.name),
        h('span', { class: 'meta' }, `${x.D === 0 ? 'اليوم' : 'بعد ' + daysWord(x.D, true)} · أنهيت ${p.pct}% · المتبقي نحو ${minsText(p.minsLeft)}`));
    });
    render(
      h('a', { href: '#home', class: 'back' }, '→ جميع المقررات'),
      h('h1', null, 'خطة المذاكرة'),
      h('p', { class: 'sub' }, 'تتوزع قراءاتك على الأيام المتبقية لكل اختبار مع تخصيص اليوم الأخير للمراجعة. وتتحدث الخطة تلقائيًا بحسب ما تنجزه.'),
      h('div', { class: 'row' }, h('button', { type: 'button', class: ro ? 'btn' : 'btn ghost', onclick: toggleReadingOnly }, ro ? 'وضع القراءة: مفعّل' : 'وضع القراءة: متوقف')),
      todayCard,
      rest.length ? h('div', { class: 'card' }, h('strong', null, 'الأيام المقبلة'),
        rest.slice(0, 7).map(d => h('div', { class: 'plan-day' },
          h('div', { class: 'plan-course' }, h('strong', null, dayLabel(d.t)), d.mins ? h('span', { class: 'meta' }, `نحو ${minsText(d.mins)}`) : null),
          d.exams.length ? h('p', { class: 'ok-note' }, 'اختبار ' + d.exams.map(x => x.c.name).join(' و ')) : null,
          d.items.map(planItem))),
        rest.length > 7 ? h('p', { class: 'meta' }, 'تمتد خطتك حتى آخر اختبار.') : null) : null,
      h('div', { class: 'card' }, h('strong', null, 'تقدمك في المقررات'), totals));
  }

  function wrongQuestions(list) {
    const out = [];
    list.forEach(l => (l.questions || []).forEach(q => {
      const r = P.q[qKey(l, q)];
      if (r && r.last === false) out.push({ l, q });
    }));
    return out;
  }
  function dueCards(list) {
    const now = Date.now(), out = [];
    list.forEach(l => (l.cards || []).forEach((c, i) => {
      const r = P.c[cKey(l, i)];
      if (r && r.due <= now) out.push({ l, c, i });
    }));
    return out;
  }
  function allCards(list) {
    const out = [];
    list.forEach(l => (l.cards || []).forEach((c, i) => out.push({ l, c, i })));
    return out;
  }

  // ---------- الاختبارات النهائية (من content/site.json: exams) ----------
  const examList = () => ((DATA.site && DATA.site.exams && DATA.site.exams.list) || []).slice().sort((a, b) => a.date.localeCompare(b.date));
  function daysTo(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const now = new Date(), today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((new Date(y, m - 1, d) - today0) / DAY);
  }
  function dateText(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }).replace('،', '');
  }
  const leftText = days => days === 0 ? 'اليوم' : days === 1 ? 'تبقى يوم واحد' : days === 2 ? 'تبقى يومان' : `تبقى ${days} ${days > 10 ? 'يومًا' : 'أيام'}`;
  // "متبقي ٢١ يومًا" على بطاقة كل مقرر
  function examChip(code) {
    const e = examList().find(x => x.code === code);
    if (!e) return null;
    const days = daysTo(e.date);
    const text = days < 0 ? 'انتهى الاختبار' : days === 0 ? 'الاختبار اليوم'
      : 'تبقى ' + (days === 1 ? 'يوم واحد' : days === 2 ? 'يومان' : `${days} ${days > 10 ? 'يومًا' : 'أيام'}`);
    return h('span', { class: 'exam-chip' + (days < 0 ? ' done' : '') }, text);
  }
  function examCountdown() {
    const next = examList().find(e => daysTo(e.date) >= 0);
    if (!next) return null;
    const c = findCourse(next.code), days = daysTo(next.date);
    return h('div', { class: 'cd-card' },
      h('a', { class: 'cd-top', href: '#exams' },
        h('div', null,
          h('div', { class: 'cd-small' }, `اختبارك القادم: ${c ? c.name : next.code}`),
          h('div', { class: 'cd-big' }, leftText(days)),
          h('div', { class: 'cd-small' }, dateText(next.date))),
        h('span', { class: 'cd-ico' }, icon('calendar'))));
  }
  function viewExams() {
    const ex = (DATA.site && DATA.site.exams) || {};
    render(
      h('a', { href: '#home', class: 'back' }, '→ جميع المقررات'),
      h('h1', null, 'جدول الاختبارات النهائية'),
      h('p', { class: 'sub' }, [ex.place, ex.section ? 'الشعبة ' + ex.section : null].filter(Boolean).join(' · ')),
      examList().map(e => {
        const c = findCourse(e.code), days = daysTo(e.date);
        return h('a', { class: 'card link-card exam-item' + (days < 0 ? ' done' : ''), href: '#c-' + e.code },
          h('div', { class: 'exam-head' },
            h('strong', null, c ? c.name : e.code),
            h('span', { class: 'exam-left' }, days < 0 ? 'انتهى' : leftText(days))),
          h('div', null, dateText(e.date), ' · ', ex.time),
          h('div', { class: 'meta' }, 'الموافق ', h('bdi', { dir: 'ltr' }, e.hijri), ' هـ · ', e.code));
      }),
      h('p', { class: 'meta' }, 'المواعيد خاصة بالشعبة الموضحة. يُرجى التأكد من موعد اختبارك عبر النظام الأكاديمي.'),
    );
  }

  // ---------- أيقونات (خطوط بسيطة) ----------
  const ICONS = {
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    chart: '<path d="M4 19V5M4 19h16M7 15l4-5 3 3 5-7"/>',
    layers: '<path d="M12 3l8 4-8 4-8-4 8-4zM4 12l8 4 8-4M4 17l8 4 8-4"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    megaphone: '<path d="M4 10v4h3l7 4V6L7 10H4zM17.5 9a4 4 0 010 6"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    spark: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    tools: '<path d="M14 6l4 4M4 20l7-7M13 4l7 7-3 3-7-7 3-3zM6 14l4 4-2 2-4-4 2-2z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  };
  function icon(name) {
    const span = document.createElement('span');
    span.className = 'ic';
    span.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
    return span;
  }
  const COURSE_LOOK = {
    '6501': { icon: 'chart', color: '#b45309' },
    '6401': { icon: 'calc', color: '#1d4ed8' },
    '6101': { icon: 'megaphone', color: '#7c3aed' },
    '6102': { icon: 'layers', color: '#0f6b52' },
  };

  // ---------- الصفحة الرئيسية ----------
  function viewHome() {
    const wrong = wrongQuestions(lectures).length, due = dueCards(lectures).length;
    const recs = Object.values(P.q), answered = recs.length, rightNow = recs.filter(r => r.last).length;
    const mastered = Object.values(P.c).filter(r => r.box >= 3).length;
    const st = streak();
    const ro = readingOnly(), rt = readingTotals();
    const nums = (ro ? [
      [rt.read, 'الأقسام المقروءة', ''],
      [rt.pct, 'تقدمك في القراءة', '%'],
      [rt.minsLeft, rt.minsLeft === 1 ? 'دقيقة قراءة متبقية' : rt.minsLeft === 2 ? 'دقيقتا قراءة متبقيتان' : rt.minsLeft <= 10 ? 'دقائق القراءة المتبقية' : 'دقيقة قراءة متبقية', ''],
      [st, 'أيام المواظبة', ''],
    ] : [
      [answered ? Math.round(rightNow / answered * 100) : 0, 'نسبة الإجابات الصحيحة', '%'],
      [answered, 'أسئلة أجبت عنها', ''],
      [mastered, 'بطاقات أتقنتها', ''],
      [st, 'أيام المواظبة', ''],
    ]).map(([v, label, unit]) => { const b = h('b', null, '0'); countUp(b, v, 900, x => x + unit); return h('div', { class: 'stat' }, b, h('span', null, label)); });
    const quote = h('div', { class: 'quote' }, design === 'watan' ? pickPhrase('home-w', WATAN_QUOTES) : pickPhrase('home', QUOTES));
    const level = (DATA.site && DATA.site.level) || 'المستوى الأول';
    const cd = examCountdown();
    if (cd) cd.append(quote); else quote.classList.add('quote-solo');
    const courseCard = c => {
      const look = COURSE_LOOK[c.code] || { icon: 'layers', color: '#0f6b52' };
      const style = `--ic:${look.color}`;
      if (!c.lectures) return h('div', { class: 'c2 soon2', style },
        h('span', { class: 'c2-ico' }, icon(look.icon)),
        h('span', { class: 'c2-body' }, h('strong', null, c.name), h('span', { class: 'meta' }, 'قريبًا')));
      const qs = c.lectures.reduce((s, l) => s + (l.questions || []).length, 0);
      const done = c.lectures.reduce((s, l) => s + (l.questions || []).filter(q => P.q[qKey(l, q)]).length, 0);
      const fill = h('i'), cr = readingTotals(c.lectures);
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = (ro ? cr.pct : (qs ? done / qs * 100 : 0)) + '%'; }));
      return h('a', { class: 'c2', style, href: '#c-' + c.code },
        h('span', { class: 'c2-row' },
          h('span', { class: 'c2-ico' }, icon(look.icon)),
          h('span', { class: 'c2-body' },
            h('strong', null, c.name),
            h('span', { class: 'meta' }, `${count(c.lectures.length, c.unit_label === 'المحاضرة' ? 'محاضرة' : c.unit_label === 'الفصل' ? 'فصل' : 'وحدة')}` + (ro ? '' : ` · ${count(qs, 'سؤال')}`) + (cr.read ? ` · قراءة ${cr.pct}%` : '')),
            h('span', { class: 'chips' }, examChip(c.code), (c.extras || []).length ? h('span', { class: 'extra-chip' }, 'ملخصات إضافية') : null)),
          c.lectures.some(hasWidget) ? h('span', { class: 'c2-tag' }, 'رسوم تفاعلية') : null),
        h('span', { class: 'bar2' }, fill));
    };
    const all = DATA.courses.concat((DATA.site && DATA.site.upcoming) || []).sort((a, b) => (a.order || 99) - (b.order || 99));
    // المقررات أولًا لتظهر من أول دخول؛ العدّاد والإحصائيات في عمود جانبي (وتحت المقررات في الجوال)
    render(h('div', { class: 'home' },
      h('div', { class: 'home-main' },
        h('section', { class: 'intro' },
          h('div', { class: 'badge2' }, 'مبادرة لطلاب ' + level),
          h('h1', null, 'يجمعنا الطموح ونمضي معًا'),
          h('p', { class: 'motto2' }, 'مساحة معرفية لطلاب ماجستير إدارة الأعمال التنفيذي')),
        h('div', { class: 'sec-head' }, h('h2', null, 'مقرراتي'), h('span', { class: 'chips' },
          h('button', { type: 'button', class: 'help-link', onclick: toggleReadingOnly }, ro ? 'وضع القراءة: مفعّل' : 'وضع القراءة'),
          h('a', { href: '#help', class: 'help-link' }, 'تعرّف على المنصة'))),
        (() => { // أكمل من حيث توقفت
          const last = P.rl && findLecture(P.rl.id);
          if (!last || lectureProgress(last).frac >= 1) return null;
          const secs = last.summary || [];
          let next = secs.findIndex((s, i) => i > P.rl.si && !isRead(last, i));
          if (next < 0) next = secs.findIndex((s, i) => !isRead(last, i));
          return h('a', { class: 'c2 continue', style: '--ic:#0f6b52', href: `#l-${last.id}-summary`, onclick: () => { pendingScroll = 'sec-' + next; } },
            h('span', { class: 'c2-body' }, h('strong', null, 'تابع من حيث توقفت'),
              h('span', { class: 'meta' }, `${unitLabel(last)} ${last.number}: ${last.title} · القسم ${next + 1}`)));
        })(),
        // "اقتراح اليوم" مؤجل بطلب المستخدم؛ غيّر false إلى true لإعادته
        false && (wrong || due) ? h('a', { class: 'card link-card suggest', href: '#review' },
          h('div', { class: 'tag' }, 'نقترح عليك اليوم'),
          h('div', null, [wrong ? `${count(wrong, 'سؤال')} للمراجعة` : null, due ? `${count(due, 'بطاقة')} حان موعد مراجعتها` : null].filter(Boolean).join(' و ')),
        ) : null,
        h('div', { class: 'course-list' }, all.filter(c => c.lectures).map(courseCard)),
        h('div', { class: 'soon-grid' }, all.filter(c => !c.lectures).map(courseCard)),
        (() => {
          const pl = buildPlan();
          if (!pl.courses.length) return null;
          const t = pl.days[0];
          return h('a', { class: 'c2', style: '--ic:#0f6b52', href: '#plan' },
            h('span', { class: 'c2-row' },
              h('span', { class: 'c2-ico' }, icon('calendar')),
              h('span', { class: 'c2-body' }, h('strong', null, 'خطتك للاستعداد للاختبارات'),
                h('span', { class: 'meta' }, t.mins ? `اليوم: قراءة نحو ${minsText(t.mins)}` : (t.exams.length ? 'اليوم موعد اختبارك وفقك الله' : 'لا قراءة مقررة اليوم')))));
        })(),
        h('a', { class: 'c2 exam2', style: '--ic:#3730a3', href: '#exams' },
          h('span', { class: 'c2-row' },
            h('span', { class: 'c2-ico' }, icon('clock')),
            h('span', { class: 'c2-body' },
              h('strong', null, 'جدول الاختبارات النهائية'),
              h('span', { class: 'meta' }, (DATA.site && DATA.site.exams && DATA.site.exams.time) || ''))),
          h('span', { class: 'exam-mini' }, examList().map(e => {
            const c = findCourse(e.code);
            return h('span', { class: 'exam-row' + (daysTo(e.date) < 0 ? ' done' : '') },
              h('span', null, c ? c.name : e.code),
              h('span', { class: 'exam-date' }, dateText(e.date)));
          })))),
      h('aside', { class: 'home-side' },
        cd || quote,
        h('div', { class: 'stats2' }, nums),
        h('p', { class: 'tagline2 about2' }, 'انطلقت EMBA Hub من رغبة في أن نجمع ما نحتاج إليه خلال رحلتنا في الماجستير التنفيذي في مكان واحد وأن نجعل المذاكرة أيسر والمعرفة أقرب وتبادل الفائدة بيننا أجمل.'),
        h('div', { class: 'info2' }, icon('spark'), h('span', null, 'هنا تجد محتوى المقررات وملخصاتها وأسئلتها التدريبية إلى جانب أدوات تساعدك على الفهم والمراجعة ومتابعة تقدمك. وتتيح لك الرسوم والمنحنيات التفاعلية تجربة المفاهيم وملاحظة أثر تغير القيم بنفسك.')),
        h('div', { class: 'info2 muted' }, icon('tools'), h('span', null, 'وما زالت المنصة تتطور وتكتمل بملاحظاتكم ومشاركاتكم.')),
        progressNote(),
        DATA.built ? h('p', { class: 'meta sub' }, 'آخر تحديث للمحتوى: ', h('bdi', { dir: 'ltr' }, DATA.built)) : null),
    ));
  }

  // سطر الخصوصية وزر مسح التقدم (تأكيد بضغطة ثانية)
  function progressNote() {
    let armed = false;
    const btn = h('button', { type: 'button', class: 'link', onclick: () => {
      if (!armed) {
        armed = true; btn.textContent = 'سيُحذف تقدمك الدراسي المحفوظ على هذا الجهاز. اضغط مرة أخرى للتأكيد.';
        setTimeout(() => { armed = false; btn.textContent = 'مسح التقدم'; }, 5000);
        return;
      }
      try { localStorage.removeItem(KEY); localStorage.removeItem(DAYS_KEY); } catch (e) { /* */ }
      P = { q: {}, c: {} };
      route();
    } }, 'مسح التقدم');
    return h('p', { class: 'meta progress-note' }, 'يُحفظ تقدمك تلقائيًا في متصفح هذا الجهاز. ', btn);
  }

  // ---------- المراجعة السريعة: التعريفات والقوانين (المعادلات) لكل مقرر ----------
  // معادلة: فيها × أو ÷، أو "=" مع رموز لاتينية/أرقام/جمع وطرح (وليست "=" بمعنى "تعني" في وصف رسم)
  const isFormula = t => /[÷×]/.test(t) || (/=/.test(t) && /[A-Za-z0-9]|[+−]/.test(t)) || /\b[A-Z]{2,}\s*[+−-]\s*[A-Z]{2,}\b/.test(t);
  const FORMULA_RE = { test: isFormula };
  const DEFN_RE = /(^|[\s(])(يعرف|يُعرف|تعرف|تُعرف|يعرّف|عرّف|عرف|عرفها|تعريف)|بأنه|بأنها|^[^:]{2,60}:\s*(هو|هي)\s/;
  function quickItems(c) {
    const out = [];
    (c.lectures || []).forEach(l => (l.summary || []).forEach((s, si) => {
      const add = (text, kind) => out.push({ l, si, heading: s.heading, text, kind });
      const texts = [].concat(s.points || [], s.subpoints || [], s.note ? [s.note] : []);
      texts.forEach(t => {
        if (/^(تنبيه|ملاحظة|سؤال)/.test(t)) return;
        if (FORMULA_RE.test(t)) add(t, 'formula');
        else if (DEFN_RE.test(t)) add(t, 'def');
      });
      if (s.table) s.table.rows.forEach(r => {
        const t = r.filter(Boolean).join(' : ');
        if (FORMULA_RE.test(t) || /المعادلة/.test(s.table.head.join(' '))) add(t, 'formula');
        else if (/تعريف|التعريف/.test(s.table.head.join(' ')) || /^المفهوم$/.test(s.table.head[0] || '')) add(t, 'def');
      });
    }));
    return out;
  }
  const KINDS = [['all', 'الكل'], ['def', 'التعريفات'], ['formula', 'القوانين والمعادلات']];
  function viewQuick(code, kind) {
    const c = findCourse(code);
    if (!c) return viewHome();
    kind = KINDS.some(k => k[0] === kind) ? kind : 'all';
    const items = quickItems(c);
    const shown = items.filter(i => kind === 'all' || i.kind === kind);
    const tag = { def: 'تعريف', formula: 'قانون' };
    const groups = [];
    shown.forEach(i => {
      let g = groups.find(x => x.l === i.l);
      if (!g) groups.push(g = { l: i.l, items: [] });
      g.items.push(i);
    });
    render(
      h('a', { href: '#c-' + c.code, class: 'back' }, '→ ' + c.name),
      h('h1', null, 'المراجعة السريعة'),
      h('p', { class: 'sub' }, 'جميع تعريفات المقرر وقوانينه ومعادلاته في مكان واحد. اختر أيًا منها للانتقال إلى موضعه في المحتوى.'),
      h('nav', { class: 'tabs' }, KINDS.map(([k, label]) => {
        const n = k === 'all' ? items.length : items.filter(i => i.kind === k).length;
        return h('a', { href: `#r-${c.code}-${k}`, class: k === kind ? 'on' : null }, `${label} (${n})`);
      })),
      shown.length ? groups.map(g => h('section', { class: 'quick-group' },
        h('h2', null, `${unitLabel(g.l)} ${g.l.number}: ${g.l.title}`),
        g.items.map(i => h('a', { class: 'quick-item ' + i.kind, href: `#l-${i.l.id}-summary`, onclick: () => { pendingScroll = 'sec-' + i.si; } },
          h('span', { class: 'quick-tag' }, tag[i.kind]),
          h('span', { class: 'quick-text' }, rich(i.text)),
          h('span', { class: 'meta' }, i.heading))))) : h('p', { class: 'sub' }, 'لم يُضف محتوى لهذا القسم بعد.'),
    );
  }

  // ---------- صفحة المقرر ----------
  function viewCourse(code, part) {
    const c = findCourse(code);
    if (!c) return viewHome();
    const ext = part === 'x' && (c.extras || []).length;
    const parts = (c.extras || []).length ? h('nav', { class: 'parts' },
      h('a', { href: '#c-' + c.code, class: ext ? null : 'on' }, h('span', { class: 'p-ico' }, '📘'),
        h('span', null, h('strong', null, 'محتوى المقرر'), h('small', null, 'وفق شرائح المحاضر'))),
      h('a', { href: '#x-' + c.code, class: ext ? 'on' : null }, h('span', { class: 'p-ico' }, '✍️'),
        h('span', null, h('strong', null, 'ملخصات إضافية'), h('small', null, 'ملخصات إضافية')))) : null;
    const lectureList = list => list.map((l, i) => {
      const total = (l.questions || []).length;
      const answered = (l.questions || []).filter(q => P.q[qKey(l, q)]).length;
      const fill = h('i'), rp = lectureProgress(l), ro = readingOnly();
      requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = (ro ? rp.frac * 100 : (total ? answered / total * 100 : 0)) + '%'; }));
      return h('a', { class: `card link-card unit k${i % 5}`, href: `#l-${l.id}-summary` },
        h('div', { class: 'unit-num' }, l.number),
        h('div', { class: 'unit-body' },
          h('strong', null, l.title),
          h('div', { class: 'meta' }, (ro ? '' : `${count(total, 'سؤال')} · ${count((l.cards || []).length, 'بطاقة')} · `) + `قراءة نحو ${minsOnly(lectureMinutes(l))}` + (hasWidget(l) ? ' · 📈 رسم تفاعلي' : '') + (rp.read ? ` · قرأت ${rp.read} من ${rp.total}` : '') + (!ro && answered ? ` · أجبت عن ${answered}` : '')),
          h('div', { class: 'bar' }, fill)),
      );
    });
    if (ext) return render(
      h('a', { href: '#home', class: 'back' }, '→ جميع المقررات'),
      h('h1', null, c.name),
      h('p', { class: 'sub' }, [c.code, c.level].filter(Boolean).join(' · ')),
      parts,
      h('div', { class: 'ext-note' }, 'ملخصات إضافية تساعدك على المراجعة وتبقى شرائح المحاضر المرجع الأساسي للمقرر.'),
      lectureList(c.extras),
    );
    render(
      h('a', { href: '#home', class: 'back' }, '→ جميع المقررات'),
      h('h1', null, c.name),
      h('p', { class: 'sub' }, [c.code, c.level].filter(Boolean).join(' · ')),
      parts,
      (c.lectures || []).length ? (() => {
        const q = quickItems(c), n = k => q.filter(i => i.kind === k).length;
        return h('a', { class: 'c2 quick-card', style: '--ic:#b45309', href: '#r-' + c.code },
          h('span', { class: 'c2-row' },
            h('span', { class: 'c2-ico' }, icon('spark')),
            h('span', { class: 'c2-body' },
              h('strong', null, 'المراجعة السريعة'),
              h('span', { class: 'meta' }, `${count(n('def'), 'تعريف')} · ${count(n('formula'), 'قانون')} من جميع موضوعات المقرر`))));
      })() : null,
      (c.lectures || []).length && !readingOnly() ? h('a', { class: 'c2 quick-card', style: '--ic:#3730a3', href: '#e-' + c.code },
        h('span', { class: 'c2-row' },
          h('span', { class: 'c2-ico' }, icon('clock')),
          h('span', { class: 'c2-body' },
            h('strong', null, 'اختبار شامل'),
            h('span', { class: 'meta' }, `${count(c.lectures.reduce((s, l) => s + (l.questions || []).length, 0), 'سؤال')} من جميع موضوعات المقرر مع إمكانية تحديد الوقت وتقرير يوضح أداءك`)))) : null,
      (c.lectures || []).length ? lectureList(c.lectures) : h('p', { class: 'sub' }, 'لم يُضف محتوى لهذا المقرر بعد.'),
    );
  }

  // ---------- صفحة الوحدة ----------
  const TABS = [['summary', 'الملخص'], ['quiz', 'اختبار'], ['cards', 'البطاقات'], ['discuss', 'للنقاش']];
  function viewLecture(id, tab) {
    const l = findLecture(id);
    if (!l) return viewHome();
    const c = findCourse(l.course);
    const tabs = TABS.filter(([k]) => !(readingOnly() && (k === 'quiz' || k === 'cards')));
    tab = tabs.some(t => t[0] === tab) ? tab : 'summary';
    const body = h('div');
    render(
      h('a', { href: (l.tutor ? '#x-' : '#c-') + l.course, class: 'back' }, '→ ' + (c ? c.name : 'المقرر') + (l.tutor ? ' · ملخصات إضافية' : '')),
      h('h1', null, `${unitLabel(l)} ${l.number}: ${l.title}`),
      l.tutor ? h('div', { class: 'ext-note' }, 'هذا ملخص إضافي وتشير أرقام الصفحات إلى صفحات الملخص نفسه.') : null,
      l.title_en ? h('p', { class: 'sub', dir: 'ltr', style: 'text-align:right' }, l.title_en) : null,
      // محتوى الدكتور = "المقرر"، وملخص المعلم = "الملخص"
      h('nav', { class: 'tabs' }, tabs.map(([k, label]) => h('a', { href: `#l-${l.id}-${k}`, class: k === tab ? 'on' : null },
        k === 'summary' && !l.tutor ? 'المقرر' : label))),
      body,
    );
    if (tab === 'summary') summary(body, l);
    if (tab === 'discuss') discuss(body, l);
    if (tab === 'quiz') quizSetup(body, [l], `${unitLabel(l)} ${l.number}`);
    if (tab === 'cards') cardsSetup(body, [l]);
  }

  // شريط تقدم القراءة وأزرار "قرأته" لكل قسم (تُحفظ في متصفح الطالب)
  function readControls(box, l) {
    const bar = h('div', { class: 'card read-bar' });
    const jump = i => { const el = box.querySelector('#sec-' + i); if (el) { el.classList.add('in', 'flash-hit'); el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); } };
    const setAll = on => {
      P.r = P.r || {};
      (l.summary || []).forEach((s, si) => { if (on) P.r[readKey(l, si)] = P.r[readKey(l, si)] || Date.now(); else delete P.r[readKey(l, si)]; });
      if (on) { P.rl = { id: l.id, si: (l.summary || []).length - 1 }; markStudy(); }
      save(); repaint();
    };
    function repaint() {
      const p = lectureProgress(l), mins = remainingMinutes(l);
      box.querySelectorAll('.read-btn').forEach(b => { const on = isRead(l, +b.dataset.si); b.classList.toggle('on', on); b.textContent = on ? 'تمت القراءة ✓' : 'أنهيت القراءة'; });
      const first = (l.summary || []).findIndex((s, si) => !isRead(l, si));
      bar.replaceChildren(
        h('div', { class: 'read-top' }, h('strong', null, 'تقدمك في القراءة'),
          h('span', { class: 'meta' }, `${p.read} من ${p.total} · ` + (first < 0 ? 'أنهيتها' : `المتبقي نحو ${minsOnly(mins)}`))),
        h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(p.frac * 100)}%` })),
        h('div', { class: 'row' },
          first >= 0 && p.read ? h('button', { type: 'button', class: 'btn', onclick: () => jump(first) }, 'تابع من حيث توقفت') : null,
          first >= 0 ? h('button', { type: 'button', class: 'btn ghost', onclick: () => setAll(true) }, 'أنهيت قراءة الجميع')
            : h('button', { type: 'button', class: 'btn ghost', onclick: () => setAll(false) }, 'إلغاء تحديد المقروء')));
    }
    const btn = si => h('button', { type: 'button', class: 'read-btn', 'data-si': si, onclick: () => {
      P.r = P.r || {};
      const k = readKey(l, si);
      if (P.r[k]) delete P.r[k]; else { P.r[k] = Date.now(); P.rl = { id: l.id, si }; markStudy(); }
      save(); repaint();
    } });
    return { bar, btn, repaint };
  }

  function summary(box, l) {
    const rc = readControls(box, l);
    box.append(rc.bar);
    if (l.objectives && l.objectives.length) {
      box.append(h('div', { class: 'card objectives' }, h('strong', null, `أهداف ${unitLabel(l)}`),
        h('ul', null, l.objectives.map(o => h('li', null, o)))));
    }
    (l.summary || []).forEach((s, si) => {
      const sec = h('section', { id: 'sec-' + si, class: `section k${si % 5}` + (s.external ? ' external' : '') },
        h('h2', null, h('span', { class: 'n' }, si + 1), s.heading, src(s.pages, l.tutor)),
        s.external ? h('div', { class: 'meta' }, 'إثراء من خارج المقرر') : null,
        s.focus ? h('div', { class: 'focus-tag' }, h('strong', null, 'نقطة تستحق التركيز'), s.focus === true ? null : ' · ' + s.focus) : null);
      if (s.points) {
        const list = h(s.ordered ? 'ol' : 'ul', null, s.points.map(p => li(p, !s.ordered)));
        sec.append(list);
        if (s.subpoints) {
          const last = list.lastElementChild;
          last.append(h('ul', null, s.subpoints.map(p => li(p, true))));
        }
      }
      if (s.table) {
        sec.append(h('div', { class: 'table-wrap' }, h('table', null,
          h('thead', null, h('tr', null, s.table.head.map(t => h('th', null, t)))),
          h('tbody', null, s.table.rows.map(r => h('tr', null, r.map(t => h('td', null, t))))))));
      }
      if (s.widget && s.widget.type === 'ppc') sec.append(ppcWidget(s.widget));
      if (s.widget && s.widget.type === 'demand') sec.append(demandWidget(s.widget));
      if (s.widget && s.widget.type === 'elasticity') sec.append(elasticityWidget(s.widget));
      if (s.widget && s.widget.type === 'production') sec.append(productionWidget(s.widget));
      if (s.widget && s.widget.type === 'filltable') sec.append(fillTableWidget(s.widget));
      if (s.note) sec.append(h('div', { class: 'note' }, s.note));
      sec.append(rc.btn(si));
      box.append(sec);
    });
    box.append(h('p', { class: 'meta sub' }, 'المصدر: ' + l.source));
    rc.repaint();
    annotate(box, l);
  }

  // ---------- التعليم على الشاشة: تظليل النص، والقلم والماركر ----------
  // كل شيء يُحفظ في متصفح الطالب فقط، لكل ملخص على حدة.
  // الرسم يُحفظ لكل قسم بإحداثيات نسبية لعرض القسم، فيبقى في مكانه إذا تغير حجم الشاشة.
  const INK_KEY = 'emba-ink-v1';
  const INK_PEN = { ink: null, red: '#dc2626', blue: '#2563eb' };
  const inkAll = () => { try { return JSON.parse(localStorage.getItem(INK_KEY)) || {}; } catch (e) { return {}; } };
  const r4 = v => Math.round(v * 10000) / 10000;
  const hlBtn = h('button', { type: 'button', class: 'hl-btn', hidden: true });
  document.body.append(hlBtn);
  let hlRange = null, hlMark = null;
  ['pointerdown', 'mousedown'].forEach(ev => hlBtn.addEventListener(ev, e => e.preventDefault()));
  function hideHl() { hlBtn.hidden = true; hlBtn.onclick = null; hlRange = null; hlMark = null; }
  function placeHl() {
    const target = hlMark || hlRange; if (!target) return;
    const r = target.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { hlBtn.style.visibility = 'hidden'; return; }
    hlBtn.style.visibility = '';
    const bw = hlBtn.offsetWidth || 120;
    hlBtn.style.top = Math.min(r.bottom + 10, innerHeight - 56) + 'px';
    hlBtn.style.left = Math.max(8, Math.min(r.left + r.width / 2 - bw / 2, innerWidth - bw - 8)) + 'px';
  }
  function showHl(label, fn) { hlBtn.textContent = label; hlBtn.onclick = fn; hlBtn.hidden = false; placeHl(); }
  window.addEventListener('scroll', () => { if (!hlBtn.hidden) placeHl(); }, { passive: true });
  document.addEventListener('selectionchange', () => {
    if (hlMark) return;
    const sel = document.getSelection();
    if (!inkCtx || !inkCtx.box.isConnected || inkCtx.drawing() || !sel || sel.isCollapsed || !sel.rangeCount || !String(sel).trim()) return hideHl();
    const r = sel.getRangeAt(0);
    const host = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    if (!host || !inkCtx.box.contains(host)) return hideHl();
    hlRange = r.cloneRange();
    showHl('🖍️ ظلّل', () => { const rg = hlRange; hideHl(); if (rg && inkCtx) inkCtx.highlight(rg); sel.removeAllRanges(); });
  });

  function textNodesIn(scope, range) {
    const out = [], w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const p = n.parentElement;
      if (!p || p.closest('.src, .n, svg, button, input, mark.hl, canvas')) continue;
      if (range && !range.intersectsNode(n)) continue;
      out.push(n);
    }
    return out;
  }
  function wrapText(node, a, b) {
    const mid = a > 0 ? node.splitText(a) : node;
    if (b - a < mid.length) mid.splitText(b - a);
    const m = h('mark', { class: 'hl' }); mid.replaceWith(m); m.append(mid); return m;
  }
  function unwrap(m) { const p = m.parentNode; m.replaceWith(...m.childNodes); if (p) p.normalize(); }

  function annotate(box, l) {
    const mine = inkAll()[l.id] || { hl: {}, s: {} };
    const secs = [...box.querySelectorAll('section.section')];
    const persist = () => {
      const empty = o => !Object.values(o).some(a => a && a.length);
      const all = inkAll();
      if (empty(mine.hl) && empty(mine.s)) delete all[l.id]; else all[l.id] = mine;
      try { localStorage.setItem(INK_KEY, JSON.stringify(all)); } catch (e) { /* تخزين مغلق */ }
    };

    // --- التظليل ---
    secs.forEach((sec, si) => (mine.hl[si] || []).forEach(t => {
      for (const n of textNodesIn(sec)) { const i = n.nodeValue.indexOf(t); if (i >= 0) { wrapText(n, i, i + t.length); break; } }
    }));
    function highlight(range) {
      const c = range.commonAncestorContainer;
      const nodes = textNodesIn(c.nodeType === 1 ? c : c.parentNode, range);
      let done = 0;
      nodes.forEach(n => {
        const si = secs.indexOf(n.parentElement.closest('section.section')); if (si < 0) return;
        const a = n === range.startContainer ? range.startOffset : 0;
        const b = n === range.endContainer ? range.endOffset : n.length;
        const t = n.nodeValue.slice(a, b); if (t.trim().length < 2) return;
        wrapText(n, a, b); (mine.hl[si] = mine.hl[si] || []).push(t); done++;
      });
      if (done) persist();
    }
    box.addEventListener('click', e => {
      const m = !mode && e.target.closest && e.target.closest('mark.hl');
      if (!m) return;
      hlMark = m;
      showHl('✕ إزالة التظليل', () => {
        const si = secs.indexOf(m.closest('section.section')), list = mine.hl[si] || [], i = list.indexOf(m.textContent);
        if (i >= 0) list.splice(i, 1);
        unwrap(m); hideHl(); persist();
      });
    });

    // --- الرسم: لوحة شفافة لكل قسم، تُنشأ عند أول رسم فيه ---
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const layers = new Map();
    const penColor = k => k === 'ink' ? (getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#1c1b17') : (INK_PEN[k] || k);
    const ro = 'ResizeObserver' in window ? new ResizeObserver(es => es.forEach(e => { const si = secs.indexOf(e.target); if (layers.has(si)) paint(si); })) : null;
    function layer(si) {
      let L = layers.get(si);
      if (!L) {
        const c = h('canvas', { class: 'ink-layer', 'aria-hidden': 'true' });
        secs[si].append(c);
        L = { c, ctx: c.getContext('2d'), w: 0, h: 0 };
        layers.set(si, L);
        if (ro) ro.observe(secs[si]);
      }
      return L;
    }
    function paint(si, extra) {
      const sec = secs[si], L = layer(si), W = sec.clientWidth, H = sec.clientHeight;
      if (L.w !== W || L.h !== H) { L.c.width = Math.round(W * dpr); L.c.height = Math.round(H * dpr); L.w = W; L.h = H; }
      const x = L.ctx;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      x.lineCap = 'round'; x.lineJoin = 'round';
      for (const s of (mine.s[si] || []).concat(extra ? [extra] : [])) {
        const p = s.p; if (!p || !p.length) continue;
        x.strokeStyle = s.t === 'marker' ? 'rgba(250, 204, 21, .45)' : penColor(s.c);
        x.lineWidth = s.w * W;
        x.beginPath(); x.moveTo(p[0] * W, p[1] * W);
        for (let i = 2; i < p.length; i += 2) x.lineTo(p[i] * W, p[i + 1] * W);
        if (p.length === 2) x.lineTo(p[0] * W + 0.1, p[1] * W);
        x.stroke();
      }
    }
    Object.keys(mine.s).forEach(k => { if (secs[+k] && mine.s[k].length) paint(+k); });

    let mode = false, tool = 'pen', color = 'ink', cur = null, curSi = -1;
    const undo = [];
    const pt = (e, sec) => { const r = sec.getBoundingClientRect(), W = sec.clientWidth; return [(e.clientX - r.left - sec.clientLeft) / W, (e.clientY - r.top - sec.clientTop) / W]; };
    function erase(si, q) {
      const list = mine.s[si]; if (!list || !list.length) return;
      const R = 14 / secs[si].clientWidth;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i].p;
        for (let j = 0; j < p.length; j += 2) {
          if (Math.hypot(p[j] - q[0], p[j + 1] - q[1]) < R + list[i].w / 2) { undo.push({ si, del: list[i], at: i }); list.splice(i, 1); break; }
        }
      }
      paint(si);
    }
    box.addEventListener('pointerdown', e => {
      if (!mode || tool === 'hand') return;
      const sec = e.target.closest && e.target.closest('section.section'); const si = secs.indexOf(sec);
      if (si < 0) return;
      e.preventDefault();
      try { sec.setPointerCapture(e.pointerId); } catch (err) { /* */ }
      curSi = si;
      if (tool === 'eraser') { cur = { erase: true }; erase(si, pt(e, sec)); return; }
      cur = { t: tool, c: color, w: r4((tool === 'marker' ? 18 : 2.6) / sec.clientWidth), p: pt(e, sec).map(r4) };
      paint(si, cur);
    });
    box.addEventListener('pointermove', e => {
      if (!cur) return;
      const sec = secs[curSi], q = pt(e, sec);
      if (cur.erase) return erase(curSi, q);
      const p = cur.p, W = sec.clientWidth;
      if (Math.hypot((q[0] - p[p.length - 2]) * W, (q[1] - p[p.length - 1]) * W) < 1.5) return;
      p.push(r4(q[0]), r4(q[1])); paint(curSi, cur);
    });
    const end = () => {
      if (!cur) return;
      if (!cur.erase) { (mine.s[curSi] = mine.s[curSi] || []).push(cur); undo.push({ si: curSi, add: cur }); paint(curSi); }
      cur = null; persist();
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    function doUndo() {
      const u = undo.pop(); if (!u) return hint('لا توجد تعديلات للتراجع عنها.');
      const list = mine.s[u.si] = mine.s[u.si] || [];
      if (u.add) { const i = list.lastIndexOf(u.add); if (i >= 0) list.splice(i, 1); }
      else list.splice(Math.min(u.at, list.length), 0, u.del);
      paint(u.si); persist();
    }

    // --- شريط الأدوات ---
    const tip = h('div', { class: 'ink-hint', hidden: true, role: 'status' });
    let tipT;
    function hint(t) { tip.textContent = t; tip.hidden = false; clearTimeout(tipT); tipT = setTimeout(() => { tip.hidden = true; }, 4000); }
    const tb = (k, label, ico, fn) => h('button', { type: 'button', class: 'ink-tool', 'data-k': k, title: label, 'aria-label': label, onclick: fn }, ico);
    const pick = k => () => { tool = k; sync(); };
    const dots = [['ink', 'أسود'], ['red', 'أحمر'], ['blue', 'أزرق']].map(([k, n]) =>
      h('button', { type: 'button', class: 'ink-dot', 'data-c': k, title: 'قلم ' + n, 'aria-label': 'قلم ' + n, onclick: () => { color = k; tool = 'pen'; sync(); } }));
    let armed = false;
    const clearBtn = tb('clear', 'مسح جميع الملاحظات والتظليل', '🗑️', () => {
      if (!armed) {
        armed = true; clearBtn.classList.add('armed');
        hint('اضغط مرة أخرى لمسح جميع الملاحظات والتظليل في هذه الصفحة.');
        setTimeout(() => { armed = false; clearBtn.classList.remove('armed'); }, 4000);
        return;
      }
      armed = false; clearBtn.classList.remove('armed');
      mine.s = {}; mine.hl = {}; undo.length = 0;
      box.querySelectorAll('mark.hl').forEach(unwrap);
      layers.forEach((L, si) => paint(si)); persist(); hint('تم المسح.');
    });
    const bar = h('div', { class: 'ink-bar', hidden: true, role: 'toolbar', 'aria-label': 'أدوات الكتابة والتظليل' },
      tb('pen', 'قلم', '✏️', pick('pen')), dots,
      tb('marker', 'ماركر', '🖍️', pick('marker')),
      tb('eraser', 'ممحاة', '🧽', pick('eraser')),
      tb('hand', 'تحريك الصفحة', '✋', pick('hand')),
      tb('undo', 'تراجع', '↩️', doUndo),
      clearBtn,
      h('button', { type: 'button', class: 'ink-done', onclick: () => setMode(false) }, 'تم'));
    const fab = h('button', { type: 'button', class: 'ink-fab', title: 'اكتب أو ظلّل على الصفحة', onclick: () => setMode(true) }, '✏️ اكتب وظلّل');
    // زر إلغاء كل التظليل (يظهر فقط إذا وُجد تظليل، ويحتاج ضغطتين)
    let hlArmed = false;
    const hlClear = h('button', { type: 'button', class: 'ink-fab hl-clear', hidden: true, onclick: () => {
      if (!hlArmed) {
        hlArmed = true; hlClear.textContent = 'اضغط مرة أخرى للتأكيد';
        setTimeout(() => { hlArmed = false; hlClear.textContent = '🖍️ إزالة التظليل بالكامل'; }, 4000);
        return;
      }
      hlArmed = false; hlClear.textContent = '🖍️ إزالة التظليل بالكامل';
      box.querySelectorAll('mark.hl').forEach(unwrap);
      mine.hl = {}; persist(); hideHl(); syncHl(); hint('أُزيل التظليل بالكامل.');
    } }, '🖍️ إزالة التظليل بالكامل');
    const syncHl = () => { hlClear.hidden = mode || !box.querySelector('mark.hl'); };
    new MutationObserver(syncHl).observe(box, { childList: true, subtree: true });
    function sync() {
      bar.querySelectorAll('.ink-tool').forEach(b => b.classList.toggle('on', b.dataset.k === tool));
      dots.forEach(d => d.classList.toggle('on', tool === 'pen' && d.dataset.c === color));
      box.classList.toggle('ink-draw', mode && tool !== 'hand');
    }
    function setMode(on) {
      mode = on; bar.hidden = !on; fab.hidden = on; hideHl(); sync(); syncHl();
      if (on) hint('اكتب بالقلم أو بإصبعك واختر أداة التحريك للتنقل ثم اضغط «تم» عند الانتهاء.');
    }
    box.append(tip, bar, fab, hlClear);
    syncHl();
    inkCtx = { box, highlight, drawing: () => mode, redraw: () => layers.forEach((L, si) => paint(si)) };
  }

  // ---------- رسم تفاعلي: منحنى إمكانيات الإنتاج ----------
  function ppcWidget(cfg) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = (tag, attrs, text) => {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
      if (text != null) el.textContent = text;
      return el;
    };
    const pts = cfg.points.slice().sort((a, b) => a[1] - b[1]);
    const maxX = pts[pts.length - 1][1], maxY = pts[0][2];
    const limX = maxX * 1.3, limY = maxY * 1.3;
    const W = 360, H = 280, L = 44, B = 40, T = 14, R = 14;
    const px = x => L + x / limX * (W - L - R), py = y => H - B - y / limY * (H - B - T);
    // قيمة المنحنى عند x (خطي بين نقاط الجدول كما هي)
    const frontier = x => {
      if (x > maxX) return -1;
      for (let i = 0; i < pts.length - 1; i++) {
        const [, x1, y1] = pts[i], [, x2, y2] = pts[i + 1];
        if (x >= x1 && x <= x2) return y1 + (y2 - y1) * (x - x1) / (x2 - x1);
      }
      return pts[0][2];
    };

    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ppc-svg', role: 'img', 'aria-label': 'منحنى إمكانيات الإنتاج', direction: 'ltr' });
    // شبكة ومحاور
    for (let x = 0; x <= Math.floor(limX); x++) svg.append(s('line', { x1: px(x), y1: py(0), x2: px(x), y2: py(limY), class: 'grid' }));
    const yStep = maxY > 20 ? 10 : (maxY > 10 ? 2 : 1);
    for (let y = 0; y <= limY; y += yStep) {
      svg.append(s('line', { x1: px(0), y1: py(y), x2: px(limX), y2: py(y), class: 'grid' }));
      svg.append(s('text', { x: L - 8, y: py(y) + 4, 'text-anchor': 'end', class: 'tick' }, y));
    }
    for (let x = 0; x <= Math.floor(limX); x++) svg.append(s('text', { x: px(x), y: H - B + 16, 'text-anchor': 'middle', class: 'tick' }, x));
    svg.append(s('line', { x1: px(0), y1: py(0), x2: px(limX), y2: py(0), class: 'axis' }));
    svg.append(s('line', { x1: px(0), y1: py(0), x2: px(0), y2: py(limY), class: 'axis' }));
    svg.append(s('text', { x: px(limX), y: H - 4, 'text-anchor': 'end', class: 'axis-label' }, cfg.x_label));
    svg.append(s('text', { x: L + 4, y: T + 4, 'text-anchor': 'start', class: 'axis-label' }, cfg.y_label));
    // المنطقة الممكنة والمنحنى
    const path = pts.map(p => `${px(p[1])},${py(p[2])}`).join(' ');
    svg.append(s('polygon', { points: `${px(0)},${py(0)} ${path} ${px(0)},${py(0)}`, class: 'feasible' }));
    svg.append(s('polyline', { points: path, class: 'curve' }));
    pts.forEach(p => {
      svg.append(s('circle', { cx: px(p[1]), cy: py(p[2]), r: 4, class: 'pt' }));
      svg.append(s('text', { x: px(p[1]) + 7, y: py(p[2]) - 6, class: 'pt-label' }, p[0]));
    });
    const guideX = s('line', { class: 'guide' }), guideY = s('line', { class: 'guide' });
    const dot = s('circle', { r: 7, class: 'me' });
    svg.append(guideX, guideY, dot);

    const xIn = h('input', { type: 'range', min: 0, max: limX.toFixed(1), step: 0.1, value: 1, dir: 'ltr', 'aria-label': cfg.x_label });
    const yIn = h('input', { type: 'range', min: 0, max: limY.toFixed(1), step: 0.1, value: 5, dir: 'ltr', 'aria-label': cfg.y_label });
    const xOut = h('b'), yOut = h('b');
    const verdict = h('div', { class: 'verdict' });
    const costRows = [];
    const costTable = h('div', { class: 'table-wrap' }, h('table', null,
      h('thead', null, h('tr', null, ['الانتقال', `زيادة ${cfg.x_label}`, `التضحية من ${cfg.y_label}`].map(t => h('th', null, t)))),
      h('tbody', null, pts.slice(1).map((p, i) => {
        const a = pts[i], row = h('tr', null,
          h('td', null, `${a[0]} ← ${p[0]}`),
          h('td', null, h('bdi', { dir: 'ltr' }, `+${+(p[1] - a[1]).toFixed(2)}`)),
          h('td', null, `${+(a[2] - p[2]).toFixed(2)}`));
        costRows.push({ row, x1: a[1], x2: p[1] });
        return row;
      }))));

    function update() {
      const x = +xIn.value, y = +yIn.value;
      xOut.textContent = x.toFixed(1); yOut.textContent = y.toFixed(1);
      dot.setAttribute('cx', px(x)); dot.setAttribute('cy', py(y));
      guideX.setAttribute('x1', px(x)); guideX.setAttribute('x2', px(x)); guideX.setAttribute('y1', py(0)); guideX.setAttribute('y2', py(y));
      guideY.setAttribute('x1', px(0)); guideY.setAttribute('x2', px(x)); guideY.setAttribute('y1', py(y)); guideY.setAttribute('y2', py(y));
      const f = frontier(x), tol = maxY * 0.03;
      let cls, text;
      if (f >= 0 && Math.abs(y - f) <= tol) { cls = 'on'; text = '✅ على المنحنى: كفاءة اقتصادية، كل الموارد مستغلة استغلالًا كاملًا.'; }
      else if (f >= 0 && y < f) { cls = 'in'; text = `⚠️ داخل المنحنى: ممكن لكنه غير مرغوب فيه (موارد معطلة). تقدر تزيد ${cfg.y_label} إلى ${f.toFixed(1)} دون أي تضحية.`; }
      else { cls = 'out'; text = '⛔ خارج المنحنى: مرغوب فيه لكنه غير ممكن بالموارد الحالية.'; }
      dot.setAttribute('class', 'me ' + cls);
      verdict.className = 'verdict ' + cls;
      verdict.textContent = text;
      costRows.forEach(c => c.row.classList.toggle('here', x > c.x1 && x <= c.x2));
    }
    xIn.addEventListener('input', update);
    yIn.addEventListener('input', update);
    const snaps = h('div', { class: 'row snaps' }, 'انتقل إلى نقطة: ', pts.map(p =>
      h('button', { type: 'button', class: 'chip', onclick: () => { xIn.value = p[1]; yIn.value = p[2]; update(); } }, p[0])));
    update();

    return h('div', { class: 'ppc' },
      h('div', { class: 'ppc-head' }, '🧪 جرّب بنفسك'),
      svg,
      h('label', { class: 'slider' }, h('span', null, `${cfg.x_label}: `, xOut), xIn),
      h('label', { class: 'slider' }, h('span', null, `${cfg.y_label}: `, yOut), yIn),
      snaps,
      verdict,
      h('div', { class: 'meta' }, `تكلفة الفرصة البديلة عند الانتقال على المنحنى (${cfg.unit}). لاحظ أنها تتزايد:`),
      costTable);
  }

  // ---------- رسم تفاعلي: دالة الطلب Qd = a − bP ومرونة الطلب السعرية ----------
  function demandWidget(cfg) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = (tag, attrs, text) => {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
      if (text != null) el.textContent = text;
      return el;
    };
    const fmt = (x, d = 2) => (Math.round(x * 10 ** d) / 10 ** d).toString();
    const W = 360, H = 270, L = 40, B = 36, T = 14, R = 14;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ppc-svg', role: 'img', 'aria-label': 'منحنى الطلب', direction: 'ltr' });
    const aIn = h('input', { type: 'range', min: 6, max: 40, step: 1, value: cfg.a, dir: 'ltr', 'aria-label': 'العدد الثابت a' });
    const bIn = h('input', { type: 'range', min: 1, max: 6, step: 0.5, value: cfg.b, dir: 'ltr', 'aria-label': 'الميل b' });
    const p0In = h('input', { type: 'range', min: 0, max: 10, step: 0.5, value: cfg.p0, dir: 'ltr', 'aria-label': 'السعر الأول P0' });
    const p1In = h('input', { type: 'range', min: 0, max: 10, step: 0.5, value: cfg.p1, dir: 'ltr', 'aria-label': 'السعر الثاني P1' });
    const aOut = h('b'), bOut = h('b'), p0Out = h('b'), p1Out = h('b');
    const eq = h('div', { class: 'eq' }), steps = h('div', { class: 'eq-steps' }), verdict = h('div', { class: 'verdict' });

    function update() {
      const a = +aIn.value, b = +bIn.value, pMax = a / b;
      p0In.max = p1In.max = fmt(pMax, 1);
      let p0 = Math.min(+p0In.value, pMax), p1 = Math.min(+p1In.value, pMax);
      const q0 = a - b * p0, q1 = a - b * p1;
      aOut.textContent = a; bOut.textContent = b; p0Out.textContent = p0; p1Out.textContent = p1;
      eq.replaceChildren(h('bdi', { dir: 'ltr' }, `Qd = ${a} − ${b}P`));

      // الرسم: السعر رأسي والكمية أفقي (كما في الشرائح)
      svg.replaceChildren();
      const qMax = Math.ceil(a / 5) * 5, pTop = Math.ceil(pMax);
      const px = q => L + q / qMax * (W - L - R), py = p => H - B - p / pTop * (H - B - T);
      for (let q = 0; q <= qMax; q += qMax / 5) {
        svg.append(s('line', { x1: px(q), y1: py(0), x2: px(q), y2: py(pTop), class: 'grid' }));
        svg.append(s('text', { x: px(q), y: H - B + 15, 'text-anchor': 'middle', class: 'tick' }, q));
      }
      const pStep = pTop > 10 ? 2 : 1;
      for (let p = 0; p <= pTop; p += pStep) {
        svg.append(s('line', { x1: px(0), y1: py(p), x2: px(qMax), y2: py(p), class: 'grid' }));
        svg.append(s('text', { x: L - 7, y: py(p) + 4, 'text-anchor': 'end', class: 'tick' }, p));
      }
      svg.append(s('line', { x1: px(0), y1: py(0), x2: px(qMax), y2: py(0), class: 'axis' }));
      svg.append(s('line', { x1: px(0), y1: py(0), x2: px(0), y2: py(pTop), class: 'axis' }));
      svg.append(s('text', { x: px(qMax), y: H - 3, 'text-anchor': 'end', class: 'axis-label' }, 'Qd الكمية'));
      svg.append(s('text', { x: L + 4, y: T + 4, class: 'axis-label' }, 'P السعر'));
      svg.append(s('line', { x1: px(a), y1: py(0), x2: px(0), y2: py(pMax), class: 'curve' }));
      svg.append(s('text', { x: px(a * 0.15) + 6, y: py(pMax * 0.85) - 6, class: 'pt-label' }, 'D'));
      [[q0, p0, 'A'], [q1, p1, 'B']].forEach(([q, p, n]) => {
        svg.append(s('line', { x1: px(q), y1: py(0), x2: px(q), y2: py(p), class: 'guide' }));
        svg.append(s('line', { x1: px(0), y1: py(p), x2: px(q), y2: py(p), class: 'guide' }));
        svg.append(s('circle', { cx: px(q), cy: py(p), r: 6, class: 'me ' + (n === 'A' ? 'on' : 'in') }));
        svg.append(s('text', { x: px(q) + 8, y: py(p) - 8, class: 'pt-label' }, n));
      });

      // المرونة بطريقة المحاضرة: Ed = ((Q0 − Q1) / Q0) ÷ ((P0 − P1) / P0)
      if (p0 === p1) {
        steps.replaceChildren(h('span', null, 'اختر سعرين مختلفين لحساب المرونة.'));
        verdict.className = 'verdict'; verdict.textContent = '';
        return;
      }
      if (q0 === 0 || p0 === 0) {
        steps.replaceChildren(h('span', null, 'السعر الأول أو الكمية الأولى صفر فلا يمكن القسمة عليهما. غيّر السعر الأول.'));
        verdict.className = 'verdict'; verdict.textContent = '';
        return;
      }
      const dq = (q0 - q1) / q0, dp = (p0 - p1) / p0, ed = dq / dp, abs = Math.abs(ed);
      steps.replaceChildren(
        h('div', null, h('bdi', { dir: 'ltr' }, `A: P0 = ${p0} → Q0 = ${a} − ${b}×${p0} = ${fmt(q0)}`)),
        h('div', null, h('bdi', { dir: 'ltr' }, `B: P1 = ${p1} → Q1 = ${a} − ${b}×${p1} = ${fmt(q1)}`)),
        h('div', null, h('bdi', { dir: 'ltr' }, `Ed = ((Q0 − Q1) / Q0) ÷ ((P0 − P1) / P0)`)),
        h('div', null, h('bdi', { dir: 'ltr' }, `Ed = (${fmt(q0 - q1)} / ${fmt(q0)}) ÷ (${fmt(p0 - p1)} / ${p0}) = ${fmt(dq, 3)} ÷ ${fmt(dp, 3)} = `), h('b', null, h('bdi', { dir: 'ltr' }, fmt(ed)))));
      let cls, text;
      if (Math.abs(abs - 1) < 0.005) { cls = 'in'; text = 'طلب متكافئ المرونة (أحادي): |Ed| = 1، التغير في الكمية يساوي التغير في السعر.'; }
      else if (abs > 1) { cls = 'on'; text = `طلب مرن: |Ed| = ${fmt(abs)} أكبر من 1، الكمية تتغير بنسبة أكبر من تغير السعر.`; }
      else { cls = 'out'; text = `طلب غير مرن: |Ed| = ${fmt(abs)} أقل من 1، الكمية تتغير بنسبة أقل من تغير السعر.`; }
      verdict.className = 'verdict ' + cls; verdict.textContent = text;
    }
    [aIn, bIn, p0In, p1In].forEach(i => i.addEventListener('input', update));
    update();

    return h('div', { class: 'ppc' },
      h('div', { class: 'ppc-head' }, '🧪 استكشف دالة الطلب والمرونة'),
      eq,
      svg,
      h('label', { class: 'slider' }, h('span', null, 'العدد الثابت a: ', aOut), aIn),
      h('label', { class: 'slider' }, h('span', null, 'الميل b: ', bOut), bIn),
      h('label', { class: 'slider' }, h('span', null, 'السعر الأول P0 (النقطة A): ', p0Out), p0In),
      h('label', { class: 'slider' }, h('span', null, 'السعر الثاني P1 (النقطة B): ', p1Out), p1In),
      h('div', { class: 'meta' }, 'خطوات حساب مرونة الطلب السعرية بين النقطتين (بطريقة المحاضرة):'),
      steps,
      verdict);
  }

  // ---------- دالة الإنتاج: الناتج الكلي والمتوسط والحدي ومراحل الإنتاج ----------
  // cfg.rows = [[L, TP], ...] بزيادة عامل واحد كل صف، cfg.fixed = وصف العنصر الثابت
  function productionWidget(cfg) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = (tag, attrs, text) => {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
      if (text != null) el.textContent = text;
      return el;
    };
    const fmt = x => (Math.round(x * 100) / 100).toString();
    const rows = cfg.rows.map(([L, TP], i, a) => ({ L, TP, AP: L ? TP / L : 0, MP: i ? TP - a[i - 1][1] : 0 }));
    let apMax = 0, apMaxL = 0;
    rows.forEach(r => { if (r.L && r.AP >= apMax) { apMax = r.AP; apMaxL = r.L; } });
    const stage = r => !r.L ? 0 : r.L <= apMaxL ? 1 : r.MP >= 0 ? 2 : 3;
    const STAGES = ['', 'المرحلة الأولى: تزايد الغلة', 'المرحلة الثانية: تناقص الغلة', 'المرحلة الثالثة: الغلة السالبة'];
    const maxL = rows[rows.length - 1].L, tpTop = Math.ceil(Math.max(...rows.map(r => r.TP)) / 10) * 10;
    const amTop = Math.ceil(Math.max(...rows.map(r => Math.max(r.AP, r.MP))) / 5) * 5;
    const amBot = Math.min(0, Math.floor(Math.min(...rows.map(r => r.MP)) / 5) * 5);
    const W = 360, H = 330, Lp = 36, R = 12;
    const px = l => Lp + l / maxL * (W - Lp - R);
    const tY = v => 150 - v / tpTop * 130;            // اللوحة العليا: الناتج الكلي
    const aY = v => 300 - (v - amBot) / (amTop - amBot) * 120; // اللوحة السفلى: المتوسط والحدي
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ppc-svg', role: 'img', 'aria-label': 'منحنيات الناتج الكلي والمتوسط والحدي', direction: 'ltr' });
    const lIn = h('input', { type: 'range', min: 0, max: maxL, step: 1, value: Math.min(cfg.start || 3, maxL), dir: 'ltr', 'aria-label': 'عدد العمال L' });
    const lOut = h('b'), steps = h('div', { class: 'eq-steps' }), verdict = h('div', { class: 'verdict' });
    const tbody = h('tbody');
    rows.forEach(r => tbody.append(h('tr', null, [r.L, r.TP, r.L ? fmt(r.AP) : '—', r.L ? r.MP : '—'].map(v => h('td', null, h('bdi', { dir: 'ltr' }, String(v)))))));

    function update() {
      const L = +lIn.value, r = rows.find(x => x.L === L), st = stage(r);
      lOut.textContent = L;
      svg.replaceChildren();
      // خلفية المراحل الثلاث
      const s1 = apMaxL, s2 = (rows.find(x => x.L > apMaxL && x.MP < 0) || { L: maxL + 1 }).L - 1;
      [[0, s1, 'st1'], [s1, s2, 'st2'], [s2, maxL, 'st3']].forEach(([a, b, c]) => {
        if (b > a) { svg.append(s('rect', { x: px(a), y: 14, width: px(b) - px(a), height: 286, class: 'stage-band ' + c })); }
      });
      [['1', (0 + s1) / 2], ['2', (s1 + s2) / 2], ['3', (s2 + maxL) / 2]].forEach(([n, at]) => {
        if (at <= maxL && at >= 0) svg.append(s('text', { x: px(at), y: 26, 'text-anchor': 'middle', class: 'tick' }, n));
      });
      for (let l = 0; l <= maxL; l++) svg.append(s('text', { x: px(l), y: 318, 'text-anchor': 'middle', class: 'tick' }, l));
      [0, tpTop / 2, tpTop].forEach(v => {
        svg.append(s('line', { x1: px(0), y1: tY(v), x2: px(maxL), y2: tY(v), class: 'grid' }));
        svg.append(s('text', { x: Lp - 5, y: tY(v) + 4, 'text-anchor': 'end', class: 'tick' }, v));
      });
      [amBot, 0, amTop].filter((v, i, a) => a.indexOf(v) === i).forEach(v => {
        svg.append(s('line', { x1: px(0), y1: aY(v), x2: px(maxL), y2: aY(v), class: v === 0 ? 'axis' : 'grid' }));
        svg.append(s('text', { x: Lp - 5, y: aY(v) + 4, 'text-anchor': 'end', class: 'tick' }, v));
      });
      svg.append(s('line', { x1: px(0), y1: tY(0), x2: px(maxL), y2: tY(0), class: 'axis' }));
      const line = (fy, key, cls, from) => s('polyline', { points: rows.filter(x => x.L >= from).map(x => px(x.L) + ',' + fy(x[key])).join(' '), class: cls });
      svg.append(line(tY, 'TP', 'curve', 0), line(aY, 'AP', 'c-ap', 1), line(aY, 'MP', 'c-mp', 1));
      svg.append(s('text', { x: px(maxL) - 2, y: tY(rows[rows.length - 1].TP) - 6, 'text-anchor': 'end', class: 'pt-label' }, 'TP'));
      svg.append(s('text', { x: W - R, y: 176, 'text-anchor': 'end', class: 'lbl-ap' }, 'AP'));
      svg.append(s('text', { x: W - R - 30, y: 176, 'text-anchor': 'end', class: 'lbl-mp' }, 'MP'));
      svg.append(s('line', { x1: px(L), y1: 14, x2: px(L), y2: 300, class: 'guide' }));
      svg.append(s('circle', { cx: px(L), cy: tY(r.TP), r: 6, class: 'me on' }));
      if (L) {
        svg.append(s('circle', { cx: px(L), cy: aY(r.AP), r: 5, class: 'dot-ap' }));
        svg.append(s('circle', { cx: px(L), cy: aY(r.MP), r: 5, class: 'dot-mp' }));
      }
      [...tbody.children].forEach((tr, i) => tr.classList.toggle('row-on', rows[i].L === L));
      if (!L) {
        steps.replaceChildren(h('span', null, 'حرّك المؤشر لإضافة العمال وملاحظة التغير في الإنتاج.'));
        verdict.className = 'verdict'; verdict.textContent = '';
        return;
      }
      const prev = rows.find(x => x.L === L - 1);
      steps.replaceChildren(
        h('div', null, h('bdi', { dir: 'ltr' }, `TP = ${r.TP}`)),
        h('div', null, h('bdi', { dir: 'ltr' }, `AP = TP ÷ L = ${r.TP} ÷ ${L} = `, h('b', null, fmt(r.AP)))),
        h('div', null, h('bdi', { dir: 'ltr' }, `MP = ΔTP ÷ ΔL = (${r.TP} − ${prev.TP}) ÷ 1 = `, h('b', null, String(r.MP)))));
      const why = st === 1 ? 'الناتج المتوسط ما زال يتزايد، وتنتهي المرحلة عند أعلى ناتج متوسط (AP = MP).'
        : st === 2 ? 'الناتج الكلي يتزايد بمعدلات متناقصة، والناتج الحدي يتناقص حتى يصل إلى الصفر (أعلى ناتج كلي).'
        : 'الناتج الحدي سالب، فالناتج الكلي يتناقص. لا ينبغي للمنتج أن يصل لهذه المرحلة.';
      verdict.className = 'verdict ' + (st === 1 ? 'on' : st === 2 ? 'in' : 'out');
      verdict.textContent = STAGES[st] + ': ' + why;
    }
    lIn.addEventListener('input', update);
    update();
    return h('div', { class: 'ppc' },
      h('div', { class: 'ppc-head' }, '🧪 أضف عاملًا ولاحظ أثره في الإنتاج' + (cfg.fixed ? ' (' + cfg.fixed + ')' : '')),
      svg,
      h('label', { class: 'slider' }, h('span', null, 'عدد العمال L: ', lOut), lIn),
      steps, verdict,
      h('div', { class: 'table-wrap' }, h('table', { class: 'prod-table' },
        h('thead', null, h('tr', null, ['L العمال', 'TP الكلي', 'AP المتوسط', 'MP الحدي'].map(t => h('th', null, t)))), tbody)));
  }

  // ---------- تمرين "أكمل الجدول": يكتب الطالب الناتج ويعرف صح أو خطأ ----------
  // الخانة المطلوبة تُكتب في المحتوى {"a": 52.2} (والسماحية اختيارية {"a": 1.66, "tol": 0.01})
  function fillTableWidget(cfg) {
    // يقبل الأرقام العربية، وفواصل الآلاف (240,000)، والفاصلة العشرية العربية
    const toNum = v => parseFloat(String(v).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[,٬\s]/g, '').replace('٫', '.').replace('،', '.').replace('−', '-'));
    const cells = [];
    const tbody = h('tbody', null, cfg.rows.map(r => h('tr', null, r.map(c => {
      if (c && typeof c === 'object') {
        const inp = h('input', { type: 'text', inputmode: 'decimal', dir: 'ltr', class: 'ft-in', 'aria-label': 'أدخل الناتج', autocomplete: 'off' });
        cells.push({ inp, a: c.a, tol: c.tol != null ? c.tol : 0.051 });
        return h('td', null, inp);
      }
      return h('td', null, h('bdi', { dir: 'ltr' }, String(c)));
    }))));
    const result = h('div', { class: 'verdict' });
    function check() {
      let ok = 0, empty = 0;
      cells.forEach(c => {
        const v = toNum(c.inp.value);
        c.inp.classList.remove('ok', 'bad');
        if (c.inp.value.trim() === '' || isNaN(v)) { empty++; return; }
        const good = Math.abs(v - c.a) <= c.tol;
        c.inp.classList.add(good ? 'ok' : 'bad'); if (good) ok++;
      });
      const all = cells.length;
      result.className = 'verdict ' + (ok === all ? 'on' : ok ? 'in' : 'out');
      result.textContent = ok === all ? 'أحسنت جميع إجاباتك صحيحة.'
        : `صحيح ${ok} من ${all}` + (empty ? ` · ${empty} خانة فارغة` : '') + '. راجع القيم الموضحة باللون الأحمر.';
      markStudy();
    }
    function reveal() {
      cells.forEach(c => { c.inp.value = c.a; c.inp.classList.remove('bad'); c.inp.classList.add('ok'); });
      result.className = 'verdict in'; result.textContent = 'هذه الإجابات النموذجية. يمكنك مسحها والمحاولة مجددًا.';
    }
    function reset() { cells.forEach(c => { c.inp.value = ''; c.inp.classList.remove('ok', 'bad'); }); result.className = 'verdict'; result.textContent = ''; }
    return h('div', { class: 'ppc fill-table' },
      h('div', { class: 'ppc-head' }, '✍️ ' + (cfg.title || 'أكمل الجدول')),
      cfg.hint ? h('div', { class: 'meta' }, cfg.hint) : null,
      h('div', { class: 'table-wrap' }, h('table', { class: 'prod-table' },
        h('thead', null, h('tr', null, cfg.head.map(t => h('th', null, t)))), tbody)),
      h('div', { class: 'ft-actions' },
        h('button', { type: 'button', class: 'btn', onclick: check }, 'تحقق'),
        h('button', { type: 'button', class: 'btn ghost', onclick: reveal }, 'عرض الإجابات'),
        h('button', { type: 'button', class: 'btn ghost', onclick: reset }, 'امسح')),
      result);
  }

  // ---------- حاسبة المرونات الثلاث (بطريقة المحاضرة) ----------
  function elasticityWidget(cfg) {
    const TYPES = {
      price: { name: 'مرونة الطلب السعرية', q: 'الكمية المطلوبة Q', x: 'السعر P', sym: 'Ed', xs: 'P' },
      income: { name: 'مرونة الطلب الدخلية', q: 'الكمية المطلوبة Q', x: 'الدخل I', sym: 'Edi', xs: 'I' },
      cross: { name: 'مرونة الطلب التقاطعية', q: 'الكمية المطلوبة من (X) Qx', x: 'سعر السلعة (Y) Py', sym: 'Ed(x,y)', xs: 'Py' },
    };
    let type = cfg.kind || 'price';
    const fmt = (x, d = 3) => (Math.round(x * 10 ** d) / 10 ** d).toString();
    const num = (v, label) => h('input', { type: 'number', step: 'any', value: v, dir: 'ltr', inputmode: 'decimal', 'aria-label': label, class: 'num-in' });
    const v = cfg.values || {};
    const q0 = num(v.q0 ?? 8, 'Q0'), q1 = num(v.q1 ?? 6, 'Q1'), x0 = num(v.x0 ?? 1, 'X0'), x1 = num(v.x1 ?? 2, 'X1');
    const qL0 = h('span'), qL1 = h('span'), xL0 = h('span'), xL1 = h('span');
    const steps = h('div', { class: 'eq-steps' }), verdict = h('div', { class: 'verdict' });
    const tabs = h('div', { class: 'row snaps' });
    function drawTabs() {
      tabs.replaceChildren(...Object.entries(TYPES).map(([k, t]) =>
        h('button', { type: 'button', class: 'chip' + (k === type ? ' chip-on' : ''), onclick: () => { type = k; drawTabs(); update(); } }, t.name)));
    }
    function update() {
      const t = TYPES[type];
      qL0.textContent = t.q + ' قبل (Q0)'; qL1.textContent = t.q + ' بعد (Q1)';
      xL0.textContent = t.x + ' قبل (' + t.xs + '0)'; xL1.textContent = t.x + ' بعد (' + t.xs + '1)';
      const a = +q0.value, b = +q1.value, c = +x0.value, d = +x1.value;
      if (!a || !c || c === d || [a, b, c, d].some(n => Number.isNaN(n))) {
        steps.replaceChildren(h('span', null, 'أدخل قيمًا صحيحة: القيمة الأولى لا تساوي صفرًا والقيمتان الثانيتان مختلفتان.'));
        verdict.className = 'verdict'; verdict.textContent = ''; return;
      }
      const dq = (a - b) / a, dx = (c - d) / c, e = dq / dx;
      steps.replaceChildren(
        h('div', null, h('bdi', { dir: 'ltr' }, `${t.sym} = ((Q0 − Q1) / Q0) ÷ ((${t.xs}0 − ${t.xs}1) / ${t.xs}0)`)),
        h('div', null, h('bdi', { dir: 'ltr' }, `${t.sym} = (${fmt(a - b)} / ${a}) ÷ (${fmt(c - d)} / ${c}) = ${fmt(dq)} ÷ ${fmt(dx)} = `), h('b', null, h('bdi', { dir: 'ltr' }, fmt(e, 2)))));
      const abs = Math.abs(e);
      let cls = 'in', text = '';
      if (type === 'price') {
        if (Math.abs(abs - 1) < 0.005) text = 'طلب متكافئ المرونة (أحادي): |Ed| = 1.';
        else if (abs > 1) { cls = 'on'; text = `طلب مرن: |Ed| = ${fmt(abs, 2)} > 1.`; }
        else { cls = 'out'; text = `طلب غير مرن: |Ed| = ${fmt(abs, 2)} < 1.`; }
      } else if (type === 'income') {
        if (e > 0) { cls = 'on'; text = `مرونة دخلية موجبة (${fmt(e, 2)}): الكمية المطلوبة تزيد مع زيادة الدخل (علاقة طردية؛ سلعة عادية).`; }
        else if (e < 0) { cls = 'out'; text = `مرونة دخلية سالبة (${fmt(e, 2)}): الكمية المطلوبة تقل مع زيادة الدخل (علاقة عكسية؛ سلعة دنيا).`; }
        else text = 'المرونة الدخلية صفر: الكمية لا تتأثر بالدخل.';
      } else {
        if (e > 0) { cls = 'on'; text = `إشارة المرونة موجبة (${fmt(e, 2)}): السلعتان بديلتان.`; }
        else if (e < 0) { cls = 'out'; text = `إشارة المرونة سالبة (${fmt(e, 2)}): السلعتان مكملتان.`; }
        else text = 'المرونة صفر: لا علاقة بين السلعتين.';
      }
      verdict.className = 'verdict ' + cls; verdict.textContent = text;
    }
    [q0, q1, x0, x1].forEach(i => i.addEventListener('input', update));
    drawTabs(); update();
    const field = (lab, inp) => h('label', { class: 'num-field' }, lab, inp);
    return h('div', { class: 'ppc' },
      h('div', { class: 'ppc-head' }, '🧮 حاسبة المرونة وفق طريقة المحاضرة'),
      tabs,
      h('div', { class: 'num-grid' }, field(qL0, q0), field(qL1, q1), field(xL0, x0), field(xL1, x1)),
      steps, verdict,
      h('div', { class: 'meta' }, 'أدخل قيم أمثلة المحاضرة وقارن النتائج.'));
  }

  function discuss(box, l) {
    box.append(h('p', { class: 'sub' }, 'أسئلة طرحها المحاضر للنقاش. خذ وقتك في التفكير قبل العودة إلى المحتوى.'));
    (l.discussion || []).forEach(d => box.append(h('div', { class: 'card' }, d.q, src(d.pages))));
  }

  // ---------- الاختبار ----------
  function quizSetup(box, list, label) {
    const all = [];
    list.forEach(l => (l.questions || []).forEach(q => all.push({ l, q })));
    const wrong = wrongQuestions(list);
    box.replaceChildren(
      h('div', { class: 'card' },
        h('p', null, `${label}: ${count(all.length, 'سؤال')}. الإجابات تظهر بعد إنهاء الاختبار.`),
        h('div', { class: 'row' },
          all.length > 10 ? h('button', { class: 'btn', onclick: () => quizRun(box, shuffle(all).slice(0, 10), list, label) }, '10 أسئلة') : null,
          h('button', { class: all.length > 10 ? 'btn ghost' : 'btn', onclick: () => quizRun(box, shuffle(all), list, label) }, 'كل الأسئلة'),
          wrong.length ? h('button', { class: 'btn ghost', onclick: () => quizRun(box, shuffle(wrong), list, label) }, `التي أخطأت فيها (${wrong.length})`) : null,
        ),
      ),
    );
  }

  // رابط "أبلغ عن خطأ": رسالة جاهزة تصل لمعدّ المنصة، ورقمه لا يظهر في الصفحة
  function reportLink(l, what, text, pages) {
    const w = DATA.site && DATA.site.whatsapp;
    if (!w) return null;
    const c = findCourse(l.course);
    const msg = ['ملاحظة على محتوى EMBA Hub', `المقرر: ${c ? c.name : l.course}`, `${unitLabel(l)} ${l.number}`,
      `${what}${pages && pages.length ? ' · شريحة ' + pageText(pages) : ''}`, `"${String(text).slice(0, 110)}"`, 'ملاحظتي:'].join('\n');
    return h('a', { class: 'report', href: 'https://wa.me/' + String(w).replace(/\D/g, '') + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener' }, 'أبلغ عن خطأ');
  }

  const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // opts: { seconds } مؤقت بالثواني · { onDone(pct, total, timedOut) } عند الانتهاء
  function quizRun(box, items, list, label, opts = {}) {
    const answers = new Map();
    let graded = false, timer = null;
    const blocks = items.map((it, n) => {
      const q = it.q;
      const opts2 = q.type === 'tf'
        ? [{ t: 'صح', v: true }, { t: 'خطأ', v: false }]
        : shuffle(q.options.map((t, i) => ({ t, v: i })));
      const buttons = opts2.map(o => h('button', {
        class: 'opt', type: 'button',
        onclick: e => {
          answers.set(n, o.v);
          buttons.forEach(b => b.classList.remove('sel'));
          e.currentTarget.classList.add('sel');
          counter.textContent = `أجبت عن ${answers.size} من ${items.length}`;
        },
      }, o.t));
      buttons.forEach((b, i) => { b._v = opts2[i].v; });
      const block = h('div', { class: 'card q' }, h('div', { class: 'num' }, `السؤال ${n + 1}`), h('div', null, q.q), buttons);
      return { it, buttons, block };
    });
    const counter = h('span', { class: 'meta' }, `أجبت عن 0 من ${items.length}`);
    let warned = false;
    const finish = h('button', { class: 'btn', onclick: () => {
      // تأكيد داخل الصفحة بدل confirm (لا يعمل داخل الرابط المنشور)
      if (answers.size < items.length && !warned) {
        warned = true;
        counter.textContent = `تبقى لديك ${count(items.length - answers.size, 'سؤال')} دون إجابة وستُحتسب ضمن الإجابات الخاطئة. اضغط «إنهاء» مرة أخرى للتأكيد.`;
        return;
      }
      grade(false);
    } }, 'إنهاء الاختبار وعرض النتيجة');

    let bar = null;
    if (opts.seconds) {
      const deadline = Date.now() + opts.seconds * 1000;
      const left = h('b', { dir: 'ltr' }, fmtTime(opts.seconds));
      bar = h('div', { class: 'exam-bar' }, h('span', null, 'الوقت المتبقي'), left,
        h('span', { class: 'meta' }, `${items.length} سؤالًا`));
      timer = setInterval(() => {
        if (!bar.isConnected) { clearInterval(timer); return; } // غادر الطالب الصفحة
        const r = (deadline - Date.now()) / 1000;
        left.textContent = fmtTime(r);
        bar.classList.toggle('low', r <= 60);
        if (r <= 0) grade(true);
      }, 500);
    }
    box.replaceChildren(...[bar, ...blocks.map(b => b.block), h('div', { class: 'row' }, finish, counter)].filter(Boolean));
    window.scrollTo(0, box.offsetTop - 80);

    function grade(timedOut) {
      if (graded) return;
      graded = true; clearInterval(timer);
      let right = 0;
      const byLec = new Map();
      blocks.forEach(({ it, buttons, block }, n) => {
        const q = it.q, given = answers.has(n) ? answers.get(n) : undefined;
        const ok = given === q.answer;
        if (ok) right++;
        const row = byLec.get(it.l.id) || { l: it.l, right: 0, total: 0 };
        row.total++; if (ok) row.right++; byLec.set(it.l.id, row);
        const k = qKey(it.l, q), r = P.q[k] || { right: 0, wrong: 0 };
        r.last = ok; r.at = Date.now(); ok ? r.right++ : r.wrong++;
        P.q[k] = r;
        buttons.forEach(b => {
          b.disabled = true;
          if (b._v === q.answer) b.classList.add('right');
          else if (b._v === given) b.classList.add('wrong');
        });
        block.append(h('div', { class: 'explain' },
          h('strong', { class: ok ? 'ok' : 'no' }, ok ? 'إجابة صحيحة. ' : (given === undefined ? 'لم تُجب. ' : 'إجابة خاطئة. ')),
          q.explanation, src(q.pages, q.tutor),
          list.length > 1 ? h('span', { class: 'src' }, unitLabel(it.l) + ' ' + it.l.number) : null,
          reportLink(it.l, `سؤال ${q.id}`, q.q, q.pages)));
      });
      const pct = Math.round(right / items.length * 100);
      if (opts.onDone) opts.onDone(pct, items.length, timedOut);
      save(); markStudy();
      const cheer = pct >= 90 ? 'أداء متميز أحسنت.' : pct >= 75 ? 'نتيجة رائعة واصل تقدمك.'
        : pct >= 50 ? 'أداء جيد ومراجعة بسيطة ستصنع فرقًا.' : 'خذ وقتك في مراجعة ما فاتك ثم جرّب مرة أخرى.';
      const ring = h('div', { class: 'ring', style: '--p:0' }), num = h('div', { class: 'score' }, '0');
      ring.append(h('div', null, num));
      // أين أخطأت؟ للاختبارات التي تشمل أكثر من محاضرة، مرتبة من الأضعف
      if (list.length > 1) {
        const weak = [...byLec.values()].filter(r => r.right < r.total).sort((a, b) => a.right / a.total - b.right / b.total);
        box.prepend(weak.length ? h('div', { class: 'card weak' }, h('strong', null, 'ما يستحق مزيدًا من المراجعة'),
          weak.map(r => h('div', { class: 'weak-row' },
            h('div', { class: 'weak-head' }, h('span', null, `${unitLabel(r.l)} ${r.l.number}: ${r.l.title}`), h('b', null, `${r.right} من ${r.total}`)),
            h('div', { class: 'bar' }, h('i', { style: `width:${Math.round(r.right / r.total * 100)}%` })),
            h('div', { class: 'row' },
              h('button', { class: 'btn ghost', onclick: () => quizRun(box, shuffle((r.l.questions || []).map(q => ({ l: r.l, q }))), [r.l], `${unitLabel(r.l)} ${r.l.number}`) }, 'أعد الاختبار'),
              h('a', { class: 'btn ghost', href: `#l-${r.l.id}-summary` }, 'راجع المحتوى')))))
          : h('div', { class: 'card' }, 'أحسنت أداؤك متوازن في جميع الموضوعات.'));
      }
      box.prepend(h('div', { class: 'card result' },
        ring,
        h('div', { class: 'cheer' }, timedOut ? 'انتهى وقت الاختبار. ' + cheer : cheer),
        h('div', { class: 'meta' }, `${right} من ${items.length} · حفظنا الأسئلة التي أخطأت فيها لتعود إليها متى شئت.`),
        h('div', { class: 'row', style: 'margin-top:10px;justify-content:center' },
          opts.again ? h('button', { class: 'btn gold', onclick: opts.again }, 'اختبار جديد')
            : h('button', { class: 'btn gold', onclick: () => quizSetup(box, list, label) }, 'اختبار جديد'))));
      countUp(num, pct, 1100, v => v + '%');
      if (calm) ring.style.setProperty('--p', pct);
      else {
        const t0 = performance.now();
        (function grow(t) { const k = Math.min(1, (t - t0) / 1100); ring.style.setProperty('--p', pct * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(grow); })(t0);
      }
      if (pct >= 80) setTimeout(confetti, 600);
      finish.remove(); counter.remove(); if (bar) bar.remove();
      window.scrollTo(0, box.offsetTop - 80);
    }
  }

  // ---------- الاختبار الشامل لكل مقرر ----------
  const EXAM_SEC_PER_Q = 60;
  function sampleExam(c, n) { // أسئلة موزعة على كل المحاضرات بالتساوي تقريبًا
    const pools = c.lectures.map(l => shuffle((l.questions || []).map(q => ({ l, q }))));
    const out = [];
    for (let i = 0; out.length < n && pools.some(p => p.length); i++) { const p = pools[i % pools.length]; if (p.length) out.push(p.shift()); }
    return shuffle(out);
  }
  function viewExam(code) {
    const c = findCourse(code);
    if (!c || !(c.lectures || []).length) return viewHome();
    const total = c.lectures.reduce((s, l) => s + (l.questions || []).length, 0);
    const sizes = [20, 30, 50].filter(n => n < total).concat([total]);
    let n = sizes.includes(30) ? 30 : sizes[0], timed = true;
    const hist = ((P.e || {})[code] || []).slice(-5);
    // أضعف المحاضرات حسب كل ما أجاب عنه الطالب سابقًا (بعد 3 إجابات على الأقل)
    const weak = c.lectures.map(l => {
      let r = 0, w = 0;
      (l.questions || []).forEach(q => { const x = P.q[qKey(l, q)]; if (x) { r += x.right || 0; w += x.wrong || 0; } });
      return { l, n: r + w, pct: r + w ? Math.round(r / (r + w) * 100) : 0 };
    }).filter(x => x.n >= 3 && x.pct < 75).sort((a, b) => a.pct - b.pct).slice(0, 3);
    const box = h('div');
    const chips = h('div', { class: 'row' });
    const note = h('p', { class: 'meta' });
    function paint() {
      chips.replaceChildren(...sizes.map(s => h('button', { type: 'button', class: s === n ? 'btn' : 'btn ghost', onclick: () => { n = s; paint(); } }, s === total ? `جميع الأسئلة (${s})` : `${s} سؤالًا`)),
        h('button', { type: 'button', class: timed ? 'btn gold' : 'btn ghost', onclick: () => { timed = !timed; paint(); } }, timed ? 'بمؤقت' : 'دون مؤقت'));
      note.textContent = timed ? `المدة ${Math.ceil(n * EXAM_SEC_PER_Q / 60)} دقيقة بمعدل دقيقة للسؤال. عند انتهائها تُسلَّم إجاباتك تلقائيًا.` : 'تدرّب على مهل دون التقيد بوقت.';
    }
    function start() {
      const run = () => quizRun(box, sampleExam(c, n), c.lectures, 'اختبار شامل', {
        seconds: timed ? n * EXAM_SEC_PER_Q : 0, again: () => viewExam(code),
        onDone: pct => { P.e = P.e || {}; (P.e[code] = P.e[code] || []).push({ t: Date.now(), pct, n }); P.e[code] = P.e[code].slice(-20); },
      });
      run();
    }
    paint();
    render(
      h('a', { href: '#c-' + code, class: 'back' }, '→ ' + c.name),
      h('h1', null, 'اختبار شامل'),
      h('p', { class: 'sub' }, 'أسئلة متنوعة من جميع موضوعات المقرر مع إمكانية تحديد الوقت وتقرير يوضح أداءك وما يحتاج إلى مراجعة.'),
      box.appendChild(h('div', { class: 'card' },
        h('p', null, 'عدد الأسئلة'), chips, note,
        h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn', onclick: start }, 'ابدأ الاختبار')))) && box,
      hist.length ? h('div', { class: 'card' }, h('strong', null, 'نتائجك الأخيرة'),
        h('p', { class: 'meta' }, hist.map(x => `${x.pct}%`).join(' · '), ' (من الأقدم إلى الأحدث)')) : null,
      weak.length ? h('div', { class: 'card' }, h('strong', null, 'موضوعات تستحق المراجعة بناءً على نتائجك السابقة'),
        weak.map(x => h('a', { class: 'weak-link', href: `#l-${x.l.id}-quiz` }, `${unitLabel(x.l)} ${x.l.number}: ${x.l.title}`, h('b', null, ` ${x.pct}%`)))) : null,
    );
  }

  // ---------- البطاقات ----------
  function cardsSetup(box, list) {
    const all = allCards(list), due = dueCards(list);
    const fresh = all.filter(x => !P.c[cKey(x.l, x.i)]);
    box.replaceChildren(h('div', { class: 'card' },
      h('p', null, 'حاول تذكّر الإجابة قبل أن تقلب البطاقة.'),
      h('div', { class: 'row' },
        due.length ? h('button', { class: 'btn', onclick: () => cardsRun(box, shuffle(due), list) }, `للمراجعة اليوم (${due.length})`) : null,
        fresh.length ? h('button', { class: due.length ? 'btn ghost' : 'btn', onclick: () => cardsRun(box, shuffle(fresh), list) }, `بطاقات جديدة (${fresh.length})`) : null,
        h('button', { class: 'btn ghost', onclick: () => cardsRun(box, shuffle(all), list) }, `جميع البطاقات (${all.length})`),
      )));
  }

  function cardsRun(box, queue, list) {
    const total = queue.length;
    let done = 0, remembered = 0;
    const retried = new Set();
    next();

    function next() {
      if (!queue.length) {
        const good = remembered / total >= .8;
        box.replaceChildren(h('div', { class: 'card result' },
          h('div', { class: 'cheer' }, good ? 'أحسنت تذكّرت جميع البطاقات.' : 'أحسنت اكتملت جولتك.'),
          h('div', { class: 'score' }, `${remembered} / ${total}`),
          h('p', { class: 'meta' }, 'تذكرتها من المحاولة الأولى. ستظهر لك البطاقات التي لم تتذكّرها مجددًا في موعد مراجعتها.'),
          h('button', { class: 'btn gold', onclick: () => cardsSetup(box, list) }, 'جولة أخرى')));
        if (good) setTimeout(confetti, 300);
        return;
      }
      const it = queue.shift();
      let flipped = false;
      const face = h('div', { class: 'card flash', role: 'button', tabindex: '0' },
        h('div', { class: 'side' }, 'اضغط لعرض الإجابة'), h('div', null, it.c.front));
      const actions = h('div', { class: 'row' });
      const flip = () => {
        if (flipped) return;
        flipped = true;
        const show = () => {
          face.classList.add('backside');
          face.replaceChildren(h('div', { class: 'side' }, it.c.front), h('div', { class: 'back' }, it.c.back), h('div', null, src(it.c.pages, it.c.tutor), reportLink(it.l, `بطاقة ${it.i + 1}`, it.c.front, it.c.pages)));
          face.classList.remove('turn');
          actions.append(
            h('button', { class: 'btn ghost', onclick: () => rate(it, false) }, 'لم أتذكرها'),
            h('button', { class: 'btn', onclick: () => rate(it, true) }, 'تذكرتها'));
        };
        if (calm) return show();
        face.classList.add('turn');
        setTimeout(show, 250);
      };
      face.addEventListener('click', e => { if (e.target.closest && e.target.closest('a')) return; flip(); });
      face.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
      box.replaceChildren(
        h('div', { class: 'progress' }, h('div', { style: `width:${Math.round(done / total * 100)}%` })),
        h('div', { class: 'meta' }, `البطاقة ${done + 1} من ${total}`),
        h('div', { class: 'flash-wrap' }, face), actions);
    }

    function rate(it, ok) {
      const k = cKey(it.l, it.i), r = P.c[k] || { box: 0 };
      if (ok) {
        r.box = Math.min(r.box + 1, BOX_DAYS.length - 1);
        if (!retried.has(k)) remembered++;
        done++;
      } else {
        r.box = 0;
        if (!retried.has(k)) { retried.add(k); queue.push(it); } else done++;
      }
      r.due = Date.now() + BOX_DAYS[r.box] * DAY;
      P.c[k] = r; save(); markStudy();
      next();
    }
  }

  // ---------- صفحة المراجعة ----------
  function viewReview() {
    const wrong = wrongQuestions(lectures), due = dueCards(lectures);
    const qBox = h('div'), cBox = h('div');
    render(
      h('h1', null, 'المراجعة'),
      h('p', { class: 'sub' }, 'جمعنا لك ما يستحق المراجعة بناءً على إجاباتك السابقة. اختر ما يناسبك.'),
      h('h2', null, 'أسئلة أخطأت فيها'),
      wrong.length ? qBox : h('p', { class: 'sub' }, 'لا توجد أسئلة محفوظة للمراجعة حاليًا.'),
      h('h2', null, 'بطاقات حان موعد مراجعتها'),
      due.length ? cBox : h('p', { class: 'sub' }, 'لا توجد بطاقات تحتاج إلى مراجعة الآن.'),
    );
    if (wrong.length) {
      qBox.append(h('div', { class: 'card' }, h('p', null, `${count(wrong.length, 'سؤال')} من محاضرات ووحدات مختلفة.`),
        h('button', { class: 'btn', onclick: () => quizRun(qBox, shuffle(wrong), lectures, 'المراجعة') }, 'ابدأ')));
    }
    if (due.length) {
      cBox.append(h('div', { class: 'card' }, h('p', null, `${count(due.length, 'بطاقة')}.`),
        h('button', { class: 'btn', onclick: () => cardsRun(cBox, shuffle(due), lectures) }, 'ابدأ')));
    }
  }

  // ---------- دليل الاستخدام المختصر (حدّثه إذا تغيرت ميزات الموقع) ----------
  const HELP = [
    ['اختر مقررك', 'ابدأ باختيار المقرر ثم انتقل إلى المحاضرة التي ترغب في دراستها. وستجد في «المراجعة السريعة» جميع التعريفات والقوانين والمعادلات مجتمعة.'],
    ['خطط لمذاكرتك', 'توزّع الخطة قراءاتك على الأيام المتبقية لكل اختبار وتخصص اليوم الأخير للمراجعة. عند الانتهاء من قراءة أي قسم اضغط «أنهيت القراءة» لتتحدث خطتك تلقائيًا.'],
    ['اقرأ بهدوء', 'فعّل «وضع القراءة» لإخفاء الاختبارات والبطاقات مؤقتًا والتركيز على المحتوى. ويمكنك إعادتها في أي وقت.'],
    ['ارجع إلى المصدر', 'أُعدّ محتوى المحاضرات بالاستناد إلى شرائح المحاضرين وستجد رقم الشريحة بجانب كل فكرة لتسهيل الرجوع إليها.'],
    ['استفد من الملخصات', 'تتوفر ملخصات إضافية لمقرري الاقتصاد الإداري والأساليب الكمية في قسم مستقل داخل كل مقرر وتبقى شرائح المحاضر المرجع الأساسي.'],
    ['اختبر فهمك', 'اختر عشرة أسئلة أو جميع الأسئلة واطّلع على الإجابات وشرحها بعد الانتهاء. ويمكنك أيضًا خوض اختبار شامل للمقرر والحصول على تقرير يوضح أداءك.'],
    ['راجع بالبطاقات', 'حاول تذكّر الإجابة قبل قلب البطاقة ثم اختر «تذكرتها» أو «لم أتذكرها» لتحديد موعد مراجعتها القادمة.'],
    ['عد إلى ما يحتاج مراجعة', 'ستجد في قسم المراجعة الأسئلة التي أخطأت فيها والبطاقات التي حان موعد مراجعتها.'],
    ['اكتب وظلّل', 'حدّد أي نص لتظليله أو استخدم أدوات الكتابة والتظليل لإضافة ملاحظاتك على الصفحة. واضغط «تم» عند الانتهاء.'],
    ['ابحث في جميع المقررات', 'استخدم أيقونة البحث أعلى الصفحة للوصول إلى ما تبحث عنه في جميع المقررات.'],
    ['اختر ما يناسبك', 'يمكنك تغيير حجم الخط واختيار المظهر الذي يناسبك من بين التصاميم المتاحة.'],
    ['احتفظ بتقدمك', 'لا تحتاج إلى تسجيل الدخول. يُحفظ تقدمك وملاحظاتك وتظليلك في متصفح هذا الجهاز فقط ولا تنتقل تلقائيًا إلى الأجهزة الأخرى.'],
    ['شاركنا ملاحظاتك', 'إذا لاحظت خطأ في سؤال أو بطاقة اضغط «أبلغ عن خطأ» لتجهيز رسالة بالملاحظة. ولأي اقتراح آخر يمكنك التواصل من أسفل الصفحة.'],
  ];
  function viewHelp() {
    render(
      h('a', { href: '#home', class: 'back' }, '→ جميع المقررات'),
      h('h1', null, 'تعرّف على المنصة'),
      HELP.map(([title, text], i) => h('div', { class: 'card help-step' },
        h('span', { class: 'help-ico', 'aria-hidden': 'true' }, String(i + 1)),
        h('div', null, h('strong', null, title), h('p', null, text)))),
    );
  }

  // ---------- التنقل ----------
  // العناوين بصيغة بسيطة: #c-6102 · #l-6102-u2-quiz · #review
  function route() {
    const hash = decodeURIComponent(location.hash.slice(1));
    let m;
    if ((m = hash.match(/^c-(.+)$/))) return viewCourse(m[1]);
    if ((m = hash.match(/^x-(.+)$/))) return viewCourse(m[1], 'x');
    if ((m = hash.match(/^l-(.+)-(summary|quiz|cards|discuss)$/))) return viewLecture(m[1], m[2]);
    if ((m = hash.match(/^r-(.+?)(?:-(all|def|formula))?$/))) return viewQuick(m[1], m[2]);
    if (hash === 'plan') return viewPlan();
    if (readingOnly() && (hash === 'review' || /^e-/.test(hash))) return viewHome();
    if (hash === 'review') return viewReview();
    if (hash === 'help') return viewHelp();
    if ((m = hash.match(/^e-(.+)$/))) return viewExam(m[1]);
    if (hash === 'exams') return viewExams();
    return viewHome();
  }
  window.addEventListener('hashchange', route);

  // ---------- البحث ----------
  const norm = t => String(t).replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
  const STOP = new Set(['ما', 'هي', 'هو', 'في', 'من', 'على', 'الى', 'الي', 'عن', 'ماذا', 'كيف', 'لماذا', 'هل', 'و', 'او', 'مع', 'بين']);
  let INDEX = null;
  function buildIndex() {
    INDEX = [];
    lectures.forEach(l => (l.summary || []).forEach((s, si) => {
      const parts = [].concat(s.points || [], s.subpoints || [], s.note || [],
        s.table ? [s.table.head.join(' '), ...s.table.rows.map(r => r.join(' '))] : []);
      const body = parts.join(' • ');
      INDEX.push({ l, si, heading: s.heading, body, nh: norm(s.heading), nb: norm(body) });
    }));
  }
  function searchFor(q) {
    if (!INDEX) buildIndex();
    const words = norm(q).split(/[\s،,؟?.:]+/).filter(w => w && !STOP.has(w))
      .map(w => (w.length > 4 && w.startsWith('ال')) ? w.slice(2) : w);
    if (!words.length) return [];
    return INDEX.map(e => {
      let score = 0;
      for (const w of words) {
        if (e.nh.includes(w)) score += 3; else if (e.nb.includes(w)) score += 1; else return null;
      }
      return { e, score, first: words[0] };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 20);
  }
  function snippet(text, word) {
    const i = norm(text).indexOf(word);
    if (i < 0) return [text.slice(0, 110) + (text.length > 110 ? '…' : '')];
    const a = Math.max(0, i - 45), b = Math.min(text.length, i + word.length + 65);
    return [(a > 0 ? '…' : '') + text.slice(a, i), h('mark', null, text.slice(i, i + word.length)), text.slice(i + word.length, b) + (b < text.length ? '…' : '')];
  }
  let pendingScroll = null;
  const sPanel = document.getElementById('search'), sInput = document.getElementById('search-input'), sOut = document.getElementById('search-results');
  function openSearch() { sPanel.hidden = false; sInput.focus(); }
  function closeSearch() { sPanel.hidden = true; sInput.value = ''; sOut.replaceChildren(); }
  document.getElementById('search-open').addEventListener('click', () => (sPanel.hidden ? openSearch() : closeSearch()));
  document.getElementById('search-close').addEventListener('click', closeSearch);
  sInput.addEventListener('keydown', e => { if (e.key === 'Escape') closeSearch(); });
  sInput.addEventListener('input', () => {
    const q = sInput.value.trim();
    if (q.length < 2) return sOut.replaceChildren();
    const res = searchFor(q);
    if (!res.length) return sOut.replaceChildren(h('div', { class: 'sr-empty' }, 'لم نجد ما تبحث عنه. جرّب كلمة أخرى.'));
    sOut.replaceChildren(...res.map(({ e, first }) => {
      const c = findCourse(e.l.course);
      return h('a', { class: 'sr', href: `#l-${e.l.id}-summary`, onclick: ev => {
          pendingScroll = 'sec-' + e.si; closeSearch();
          if (location.hash === `#l-${e.l.id}-summary`) { ev.preventDefault(); window.dispatchEvent(new HashChangeEvent('hashchange')); }
        } },
        h('strong', null, e.heading),
        h('span', { class: 'meta' }, `${c ? c.name : ''} · ${unitLabel(e.l)} ${e.l.number}` + (e.l.tutor ? ' · ملخص إضافي' : '')),
        h('span', { class: 'sr-snip' }, snippet(e.body, first)));
    }));
  });
  // بعد الانتقال من نتيجة بحث: انزل للقسم المطلوب
  window.addEventListener('hashchange', () => setTimeout(() => {
    if (!pendingScroll) return;
    const el = document.getElementById(pendingScroll); pendingScroll = null;
    if (el) { el.classList.add('in', 'flash-hit'); el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }
  }, 60));

  // احتساب زيارة كل صفحة داخلية (مقرر/محاضرة) في إحصائيات GoatCounter
  window.addEventListener('hashchange', () => {
    try {
      if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: location.pathname + location.hash, title: document.title });
      }
    } catch (e) { /* الإحصائيات اختيارية */ }
  });

  // ---------- التصاميم: أساسي · عسير · طويق · ليلي · خزامى · ورد (يختار الطالب، ويُحفظ في متصفحه) ----------
  const DESIGNS = {
    basic: { name: 'أساسي', mode: 'light', swatch: '#ffffff' }, // الرئيسي: ألوان الموقع الأساسية في style.css
    watan: { name: 'وطن', mode: 'light', swatch: '#0b6b3a' },
    asir: { name: 'عسير', mode: 'light', swatch: '#24594b' },
    tuwaiq: { name: 'طويق', mode: 'light', swatch: '#8a4b2a' },
    night: { name: 'ليلي', mode: 'dark', swatch: '#132440' },
    khuzama: { name: 'خزامى', mode: 'light', swatch: '#6b4ea0' },
    ward: { name: 'ورد', mode: 'light', swatch: '#d9648a' },
  };
  const root = document.documentElement;
  let design = null;
  try { design = localStorage.getItem('emba-design'); } catch (e) { /* */ }
  if (!DESIGNS[design]) design = 'basic'; // أول دخول: الأساسي دائمًا

  const themeBtn = document.getElementById('theme');
  const menu = h('div', { class: 'design-menu', hidden: true }, Object.entries(DESIGNS).map(([key, d]) =>
    h('button', { type: 'button', 'data-d': key, onclick: () => {
      design = key; menu.hidden = true; applyDesign();
      try { localStorage.setItem('emba-design', key); } catch (e) { /* */ }
    } }, h('i', { style: 'background:' + d.swatch }), d.name)));
  // حجم الخط: ثلاث درجات، يُحفظ في المتصفح
  let fs = 0;
  try { fs = +localStorage.getItem('emba-fs') || 0; } catch (e) { /* */ }
  const fsRow = h('div', { class: 'fs-row' }, h('span', null, 'حجم الخط'),
    [0, 1, 2].map(i => h('button', { type: 'button', 'data-fs': i, 'aria-label': ['عادي', 'كبير', 'أكبر'][i], style: `font-size:${14 + i * 3}px`, onclick: () => {
      fs = i; try { localStorage.setItem('emba-fs', String(i)); } catch (e) { /* */ } applyFs();
    } }, 'أ')));
  menu.append(fsRow);
  function applyFs() { root.dataset.fs = String(fs); fsRow.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.fs === fs)); }
  themeBtn.parentNode.append(menu);
  themeBtn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; });
  document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.hidden = true; });

  function refreshPhrases() { // تبديل العبارات فورًا عند تغيير التصميم دون إعادة رسم الصفحة
    const w = design === 'watan';
    const q = document.querySelector('#app .quote');
    if (q) q.textContent = pickPhrase(w ? 'home-w' : 'home', w ? WATAN_QUOTES : QUOTES);
    const f = document.getElementById('foot-quote');
    if (f) f.textContent = pickPhrase(w ? 'foot-w' : 'foot', w ? WATAN_QUOTES : FOOT_QUOTES);
  }
  function applyDesign() {
    root.dataset.design = design;
    refreshPhrases();
    root.dataset.theme = DESIGNS[design].mode;
    menu.querySelectorAll('button[data-d]').forEach(b => b.classList.toggle('on', b.dataset.d === design));
    if (inkCtx) inkCtx.redraw(); // لون القلم الأسود يتبع الوضع الليلي
  }

  // ---------- التواصل (من content/site.json) ----------
  const site = DATA.site || {};
  const contact = document.getElementById('contact');
  const footQuote = document.getElementById('foot-quote');
  if (footQuote) footQuote.textContent = pickPhrase('foot', FOOT_QUOTES);
  // إذا أُضيف رقم واتساب: سطر تواصل، ويصبح توقيع "ريان" رابطًا للمحادثة
  if (site.whatsapp) {
    const digits = String(site.whatsapp).replace(/\D/g, '');
    const wa = 'https://wa.me/' + digits;
    // الرقم لا يُكتب في الصفحة (قرار ريان)، يبقى داخل الرابط فقط
    if (contact) contact.append(h('a', { href: wa, target: '_blank', rel: 'noopener', class: 'contact-link' }, 'تواصل معي'));
    const sig = document.querySelector('.signature');
    if (sig) {
      const link = h('a', { href: wa, target: '_blank', rel: 'noopener', class: 'signature', 'aria-label': 'تواصل مع ريان' });
      link.append(...sig.childNodes, h('div', { class: 'wa-hint' }, 'تواصل معي'));
      sig.replaceWith(link);
    }
  }

  const revLink = document.querySelector('a[href="#review"]'); if (revLink) revLink.classList.add('q-ui');
  root.dataset.reading = readingOnly() ? '1' : '0';
  applyFs();
  route();
  applyDesign();
})();
