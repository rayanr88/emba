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
  const src = pages => (pages && pages.length) ? h('span', { class: 'src' }, 'شريحة ', h('bdi', null, pageText(pages))) : null;
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function render(...nodes) {
    app.replaceChildren(...nodes.flat(Infinity).filter(n => n != null && n !== false));
    window.scrollTo(0, 0);
    reveal(app);
  }

  // ---------- الحركة ----------
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ظهور تدريجي للأقسام عند النزول
  function reveal(scope) {
    const els = scope.querySelectorAll('.section, .card');
    if (calm || !('IntersectionObserver' in window)) return;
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

  const QUOTES = [
    'كل سؤال تحله اليوم خطوة أقرب للتميز.',
    'التميز ليس صدفة، بل عادة تتكرر كل يوم.',
    'خمس دقائق مراجعة الآن أفضل من ساعة قلق قبل الاختبار.',
    'ابدأ بوحدة واحدة… والباقي يلحق.',
    'افهم، اختبر نفسك، ثم راجع. هذه هي المذاكرة الذكية.',
    'القائد يتعلم كل يوم، وأنت اليوم على الطريق.',
  ];

  // ---------- البيانات ----------
  const lectures = [];
  DATA.courses.forEach(c => (c.lectures || []).forEach(l => lectures.push(l)));
  const findCourse = code => DATA.courses.find(c => c.code === code);
  const findLecture = id => lectures.find(l => l.id === id);
  const unitLabel = l => { const c = findCourse(l.course); return (c && c.unit_label) || 'الوحدة'; };
  const qKey = (l, q) => l.id + ':' + q.id;
  const cKey = (l, i) => l.id + ':c' + i;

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

  // ---------- الصفحة الرئيسية ----------
  function viewHome() {
    const wrong = wrongQuestions(lectures).length, due = dueCards(lectures).length;
    const recs = Object.values(P.q), answered = recs.length, rightNow = recs.filter(r => r.last).length;
    const mastered = Object.values(P.c).filter(r => r.box >= 3).length;
    const st = streak();
    const nums = [
      [answered, 'سؤالًا أجبت عنه'],
      [answered ? Math.round(rightNow / answered * 100) : 0, 'نسبة الصواب %'],
      [mastered, 'بطاقة أتقنتها'],
      [st, 'أيام متتالية'],
    ].map(([v, label]) => { const b = h('b', null, '0'); countUp(b, v, 900, x => x); return h('div', { class: 'stat' }, b, h('span', null, label)); });
    const quote = h('div', { class: 'quote' }, QUOTES[Math.floor(Date.now() / 864e5) % QUOTES.length]);
    if (!calm) {
      let qi = 0;
      const timer = setInterval(() => {
        if (!quote.isConnected) return clearInterval(timer);
        quote.style.opacity = 0;
        setTimeout(() => { qi = (qi + 1) % QUOTES.length; quote.textContent = QUOTES[qi]; quote.style.opacity = 1; }, 500);
      }, 7000);
    }
    render(
      h('section', { class: 'hero' },
        h('div', { class: 'badge' }, '✦ مبادرة لطلاب المستوى الأول'),
        h('h1', null, 'رحلتك نحو التميز'),
        h('p', { class: 'tagline' }, 'مبادرة للمذاكرة السريعة في أي مكان ووقت، لطلاب المستوى الأول في برنامج الماجستير التنفيذي في إدارة الأعمال (EMBA). ملخصات واختبارات وبطاقات من محاضرات المقررات، اختر ما يناسبك وابدأ.'),
        quote,
        h('div', { class: 'stats' }, nums),
      ),
      // "اقتراح اليوم" مؤجل بطلب المستخدم؛ غيّر false إلى true لإعادته
      false && (wrong || due) ? h('a', { class: 'card link-card suggest', href: '#review' },
        h('div', { class: 'tag' }, '✦ اقتراح اليوم · اختياري'),
        h('div', null, [wrong ? `${wrong} سؤالًا أخطأت فيها سابقًا` : null, due ? `${due} بطاقة حان موعد مراجعتها` : null].filter(Boolean).join('، ')),
      ) : null,
      DATA.courses.map(c => h('a', { class: 'card link-card course-card', href: '#c-' + c.code },
        h('strong', null, c.name),
        h('div', { class: 'meta' }, `${c.code} · ${(c.lectures || []).length} ${c.unit_label === 'المحاضرة' ? 'محاضرات' : 'وحدات'} · ${(c.lectures || []).reduce((s, l) => s + (l.questions || []).length, 0)} سؤالًا`),
      )),
      DATA.built ? h('p', { class: 'meta sub' }, 'آخر تحديث للمحتوى: ', h('bdi', { dir: 'ltr' }, DATA.built)) : null,
    );
  }

  // ---------- صفحة المقرر ----------
  function viewCourse(code) {
    const c = findCourse(code);
    if (!c) return viewHome();
    render(
      h('a', { href: '#home', class: 'back' }, '→ كل المقررات'),
      h('h1', null, c.name),
      h('p', { class: 'sub' }, [c.code, c.level].filter(Boolean).join(' · ')),
      (c.lectures || []).length ? c.lectures.map((l, i) => {
        const total = (l.questions || []).length;
        const answered = (l.questions || []).filter(q => P.q[qKey(l, q)]).length;
        const fill = h('i');
        requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = (total ? answered / total * 100 : 0) + '%'; }));
        return h('a', { class: `card link-card unit k${i % 5}`, href: `#l-${l.id}-summary` },
          h('div', { class: 'unit-num' }, l.number),
          h('div', { class: 'unit-body' },
            h('strong', null, l.title),
            h('div', { class: 'meta' }, `${total} سؤالًا · ${(l.cards || []).length} بطاقة` + (answered ? ` · أجبت عن ${answered}` : '')),
            h('div', { class: 'bar' }, fill)),
        );
      }) : h('p', { class: 'sub' }, 'لم يُضف محتوى لهذا المقرر بعد.'),
    );
  }

  // ---------- صفحة الوحدة ----------
  const TABS = [['summary', 'الملخص'], ['quiz', 'اختبار'], ['cards', 'البطاقات'], ['discuss', 'للنقاش']];
  function viewLecture(id, tab) {
    const l = findLecture(id);
    if (!l) return viewHome();
    const c = findCourse(l.course);
    tab = TABS.some(t => t[0] === tab) ? tab : 'summary';
    const body = h('div');
    render(
      h('a', { href: '#c-' + l.course, class: 'back' }, '→ ' + (c ? c.name : 'المقرر')),
      h('h1', null, `${unitLabel(l)} ${l.number}: ${l.title}`),
      l.title_en ? h('p', { class: 'sub', dir: 'ltr', style: 'text-align:right' }, l.title_en) : null,
      h('nav', { class: 'tabs' }, TABS.map(([k, label]) => h('a', { href: `#l-${l.id}-${k}`, class: k === tab ? 'on' : null }, label))),
      body,
    );
    if (tab === 'summary') summary(body, l);
    if (tab === 'discuss') discuss(body, l);
    if (tab === 'quiz') quizSetup(body, [l], `${unitLabel(l)} ${l.number}`);
    if (tab === 'cards') cardsSetup(body, [l]);
  }

  function summary(box, l) {
    if (l.objectives && l.objectives.length) {
      box.append(h('div', { class: 'card objectives' }, h('strong', null, `🎯 تهدف هذه ${unitLabel(l)} إلى:`),
        h('ul', null, l.objectives.map(o => h('li', null, o)))));
    }
    (l.summary || []).forEach((s, si) => {
      const sec = h('section', { class: `section k${si % 5}` + (s.external ? ' external' : '') },
        h('h2', null, h('span', { class: 'n' }, si + 1), s.heading, src(s.pages)),
        s.external ? h('div', { class: 'meta' }, 'إضافة من خارج المقرر') : null);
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
      if (s.note) sec.append(h('div', { class: 'note' }, s.note));
      box.append(sec);
    });
    box.append(h('p', { class: 'meta sub' }, 'المصدر: ' + l.source));
  }

  function discuss(box, l) {
    box.append(h('p', { class: 'sub' }, 'أسئلة طرحها المحاضر للنقاش. فكّر في إجابتك، ثم ارجع إلى الملخص.'));
    (l.discussion || []).forEach(d => box.append(h('div', { class: 'card' }, d.q, src(d.pages))));
  }

  // ---------- الاختبار ----------
  function quizSetup(box, list, label) {
    const all = [];
    list.forEach(l => (l.questions || []).forEach(q => all.push({ l, q })));
    const wrong = wrongQuestions(list);
    box.replaceChildren(
      h('div', { class: 'card' },
        h('p', null, `${label}: ${all.length} سؤالًا. الإجابات تظهر بعد إنهاء الاختبار.`),
        h('div', { class: 'row' },
          all.length > 10 ? h('button', { class: 'btn', onclick: () => quizRun(box, shuffle(all).slice(0, 10), list, label) }, '10 أسئلة') : null,
          h('button', { class: all.length > 10 ? 'btn ghost' : 'btn', onclick: () => quizRun(box, shuffle(all), list, label) }, 'كل الأسئلة'),
          wrong.length ? h('button', { class: 'btn ghost', onclick: () => quizRun(box, shuffle(wrong), list, label) }, `التي أخطأت فيها (${wrong.length})`) : null,
        ),
      ),
    );
  }

  function quizRun(box, items, list, label) {
    const answers = new Map();
    const blocks = items.map((it, n) => {
      const q = it.q;
      const opts = q.type === 'tf'
        ? [{ t: 'صح', v: true }, { t: 'خطأ', v: false }]
        : shuffle(q.options.map((t, i) => ({ t, v: i })));
      const buttons = opts.map(o => h('button', {
        class: 'opt', type: 'button',
        onclick: e => {
          answers.set(n, o.v);
          buttons.forEach(b => b.classList.remove('sel'));
          e.currentTarget.classList.add('sel');
          counter.textContent = `أجبت عن ${answers.size} من ${items.length}`;
        },
      }, o.t));
      buttons.forEach((b, i) => { b._v = opts[i].v; });
      const block = h('div', { class: 'card q' }, h('div', { class: 'num' }, `السؤال ${n + 1}`), h('div', null, q.q), buttons);
      return { it, buttons, block };
    });
    const counter = h('span', { class: 'meta' }, `أجبت عن 0 من ${items.length}`);
    let warned = false;
    const finish = h('button', { class: 'btn', onclick: () => {
      // تأكيد داخل الصفحة بدل confirm (لا يعمل داخل الرابط المنشور)
      if (answers.size < items.length && !warned) {
        warned = true;
        counter.textContent = `بقي ${items.length - answers.size} سؤالًا بلا إجابة وستُحسب خطأ. اضغط "إنهاء" مرة أخرى للتأكيد.`;
        return;
      }
      grade();
    } }, 'إنهاء وعرض النتيجة');
    box.replaceChildren(...blocks.map(b => b.block), h('div', { class: 'row' }, finish, counter));
    window.scrollTo(0, box.offsetTop - 80);

    function grade() {
      let right = 0;
      blocks.forEach(({ it, buttons, block }, n) => {
        const q = it.q, given = answers.has(n) ? answers.get(n) : undefined;
        const ok = given === q.answer;
        if (ok) right++;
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
          q.explanation, src(q.pages),
          list.length > 1 ? h('span', { class: 'src' }, unitLabel(it.l) + ' ' + it.l.number) : null));
      });
      save(); markStudy();
      const pct = Math.round(right / items.length * 100);
      const cheer = pct >= 90 ? 'أداء استثنائي! أنت جاهز 🏆' : pct >= 75 ? 'ممتاز! استمر على هذا المستوى 🔥'
        : pct >= 50 ? 'جيد، وتقدر تكون أفضل 💪' : 'بداية الطريق… راجع الملخص وارجع أقوى 🌱';
      const ring = h('div', { class: 'ring', style: '--p:0' }), num = h('div', { class: 'score' }, '0');
      ring.append(h('div', null, num));
      box.prepend(h('div', { class: 'card result' },
        ring,
        h('div', { class: 'cheer' }, cheer),
        h('div', { class: 'meta' }, `${right} من ${items.length} · الأسئلة الخاطئة محفوظة لتراجعها لاحقًا إن أردت.`),
        h('div', { class: 'row', style: 'margin-top:10px;justify-content:center' },
          h('button', { class: 'btn gold', onclick: () => quizSetup(box, list, label) }, 'اختبار جديد'))));
      countUp(num, pct, 1100, v => v + '%');
      if (calm) ring.style.setProperty('--p', pct);
      else {
        const t0 = performance.now();
        (function grow(t) { const k = Math.min(1, (t - t0) / 1100); ring.style.setProperty('--p', pct * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(grow); })(t0);
      }
      if (pct >= 80) setTimeout(confetti, 600);
      finish.remove(); counter.remove();
      window.scrollTo(0, box.offsetTop - 80);
    }
  }

  // ---------- البطاقات ----------
  function cardsSetup(box, list) {
    const all = allCards(list), due = dueCards(list);
    const fresh = all.filter(x => !P.c[cKey(x.l, x.i)]);
    box.replaceChildren(h('div', { class: 'card' },
      h('p', null, 'اقرأ الوجه الأول، وتذكّر الإجابة، ثم اضغط على البطاقة لقلبها.'),
      h('div', { class: 'row' },
        due.length ? h('button', { class: 'btn', onclick: () => cardsRun(box, shuffle(due), list) }, `المستحقة للمراجعة (${due.length})`) : null,
        fresh.length ? h('button', { class: due.length ? 'btn ghost' : 'btn', onclick: () => cardsRun(box, shuffle(fresh), list) }, `الجديدة (${fresh.length})`) : null,
        h('button', { class: 'btn ghost', onclick: () => cardsRun(box, shuffle(all), list) }, `كل البطاقات (${all.length})`),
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
          h('div', { class: 'cheer' }, good ? 'ذاكرة من ذهب! ✨' : 'أحسنت، أنهيت الجولة 👏'),
          h('div', { class: 'score' }, `${remembered} / ${total}`),
          h('p', { class: 'meta' }, 'تذكرتها من المحاولة الأولى. البطاقات التي نسيتها ستعود لك في موعدها.'),
          h('button', { class: 'btn gold', onclick: () => cardsSetup(box, list) }, 'جولة أخرى')));
        if (good) setTimeout(confetti, 300);
        return;
      }
      const it = queue.shift();
      let flipped = false;
      const face = h('div', { class: 'card flash', role: 'button', tabindex: '0' },
        h('div', { class: 'side' }, 'اضغط لقلب البطاقة'), h('div', null, it.c.front));
      const actions = h('div', { class: 'row' });
      const flip = () => {
        if (flipped) return;
        flipped = true;
        const show = () => {
          face.classList.add('backside');
          face.replaceChildren(h('div', { class: 'side' }, it.c.front), h('div', { class: 'back' }, it.c.back), h('div', null, src(it.c.pages)));
          face.classList.remove('turn');
          actions.append(
            h('button', { class: 'btn ghost', onclick: () => rate(it, false) }, 'لم أتذكرها'),
            h('button', { class: 'btn', onclick: () => rate(it, true) }, 'تذكرتها ✓'));
        };
        if (calm) return show();
        face.classList.add('turn');
        setTimeout(show, 250);
      };
      face.addEventListener('click', flip);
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
      h('p', { class: 'sub' }, 'اقتراحات اختيارية بناءً على إجاباتك السابقة. ذاكر ما تشاء.'),
      h('h2', null, 'أسئلة أخطأت فيها'),
      wrong.length ? qBox : h('p', { class: 'sub' }, 'لا توجد أسئلة خاطئة محفوظة.'),
      h('h2', null, 'بطاقات حان موعد مراجعتها'),
      due.length ? cBox : h('p', { class: 'sub' }, 'لا توجد بطاقات مستحقة الآن.'),
    );
    if (wrong.length) {
      qBox.append(h('div', { class: 'card' }, h('p', null, `${wrong.length} سؤالًا من وحدات مختلفة.`),
        h('button', { class: 'btn', onclick: () => quizRun(qBox, shuffle(wrong), lectures, 'المراجعة') }, 'ابدأ')));
    }
    if (due.length) {
      cBox.append(h('div', { class: 'card' }, h('p', null, `${due.length} بطاقة.`),
        h('button', { class: 'btn', onclick: () => cardsRun(cBox, shuffle(due), lectures) }, 'ابدأ')));
    }
  }

  // ---------- التنقل ----------
  // العناوين بصيغة بسيطة: #c-6102 · #l-6102-u2-quiz · #review
  function route() {
    const hash = decodeURIComponent(location.hash.slice(1));
    let m;
    if ((m = hash.match(/^c-(.+)$/))) return viewCourse(m[1]);
    if ((m = hash.match(/^l-(.+)-(summary|quiz|cards|discuss)$/))) return viewLecture(m[1], m[2]);
    if (hash === 'review') return viewReview();
    return viewHome();
  }
  window.addEventListener('hashchange', route);

  // ---------- الوضع الليلي والنهاري ----------
  const root = document.documentElement;
  try { const t = localStorage.getItem('emba-theme'); if (t) root.dataset.theme = t; } catch (e) { /* */ }
  document.getElementById('theme').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('emba-theme', root.dataset.theme); } catch (e) { /* */ }
  });

  // ---------- التواصل (من content/site.json) ----------
  const site = DATA.site || {};
  const contact = document.getElementById('contact');
  if (contact && site.whatsapp) {
    contact.append('لو وجدت خطأ، أو تحب تضيف ملخصًا أو أسئلة اختبار، تواصل معي على الواتساب: ',
      h('bdi', { dir: 'ltr', class: 'phone' }, site.whatsapp));
  } else if (contact) {
    contact.append('لو وجدت خطأ، أو تحب تضيف ملخصًا أو أسئلة اختبار، تواصل مع معدّ الموقع.');
  }

  const resetBtn = document.getElementById('reset');
  let resetArmed = false;
  resetBtn.addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      resetBtn.textContent = 'اضغط مرة أخرى للتأكيد: سيُمسح تقدمك';
      setTimeout(() => { resetArmed = false; resetBtn.textContent = 'مسح تقدمي'; }, 5000);
      return;
    }
    resetArmed = false;
    resetBtn.textContent = 'مسح تقدمي';
    try { localStorage.removeItem(KEY); localStorage.removeItem(DAYS_KEY); } catch (e) { /* */ }
    P = { q: {}, c: {} };
    route();
  });

  route();
})();
