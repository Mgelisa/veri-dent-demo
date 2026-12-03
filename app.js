/* VERI DENT — UI layer (language, booking, motion). 3D lives in scenes.js */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const body = document.body;
  let lang = 'ka';
  try { if (localStorage.getItem('vd-lang') === 'en') lang = 'en'; } catch (e) {}

  /* ---------------- preloader ---------------- */
  const start = performance.now();
  const ready = () => {
    const wait = Math.max(0, 1000 - (performance.now() - start));
    setTimeout(() => {
      body.classList.remove('is-loading');
      setTimeout(() => body.classList.add('is-ready'), reduce ? 0 : 380);
    }, reduce ? 0 : wait);
  };
  if (document.readyState === 'complete') ready(); else window.addEventListener('load', ready, { once: true });
  setTimeout(() => body.classList.contains('is-loading') && ready(), 2600);

  /* ---------------- i18n ---------------- */
  const KA = { days: ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'], short: ['კვი', 'ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ'], months: ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'] };
  const EN = { days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  const L = () => (lang === 'en' ? EN : KA);
  const t = (ka, en) => (lang === 'en' ? en : ka);

  function applyLang() {
    document.documentElement.lang = lang;
    $$('[data-en]').forEach(el => {
      if (el.dataset.ka === undefined) el.dataset.ka = el.textContent;
      el.textContent = lang === 'en' ? el.dataset.en : el.dataset.ka;
    });
    $$('.lang__opt').forEach(o => o.classList.toggle('is-on', o.dataset.lang === lang));
    renderHours(); renderOpen(); renderDays(); renderSummary();
    $('.cursor__label') && ($('.cursor__label').textContent = '');
    window.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }
  $('.lang').addEventListener('click', () => {
    lang = lang === 'ka' ? 'en' : 'ka';
    try { localStorage.setItem('vd-lang', lang); } catch (e) {}
    applyLang();
  });

  /* ---------------- hours + open now (Asia/Tbilisi) ---------------- */
  const HOURS = { 1: [10, 21], 2: [10, 21], 3: [10, 21], 4: [10, 21], 5: [10, 21], 6: [10, 21], 0: null };
  function tbilisiNow() {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tbilisi', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
    const get = k => parts.find(p => p.type === k).value;
    const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    return { day: wd, mins: (parseInt(get('hour'), 10) % 24) * 60 + parseInt(get('minute'), 10) };
  }
  function renderOpen() {
    const pill = $('[data-open-pill]'); if (!pill) return;
    const { day, mins } = tbilisiNow();
    const h = HOURS[day];
    const open = h && mins >= h[0] * 60 && mins < h[1] * 60;
    pill.classList.toggle('is-open', !!open); pill.classList.toggle('is-closed', !open);
    let txt;
    if (open) txt = t('ახლა ღიაა · 21:00-მდე', 'Open now · until 21:00');
    else {
      let d = day, first = true;
      if (h && mins < h[0] * 60) { txt = t('დახურულია · გაიხსნება 10:00-ზე', 'Closed · opens at 10:00'); }
      else {
        do { d = (d + 1) % 7; } while (!HOURS[d]);
        const name = d === (day + 1) % 7 ? t('ხვალ', 'tomorrow') : L().days[d];
        txt = t(`დახურულია · გაიხსნება ${name} 10:00-ზე`, `Closed · opens ${name} 10:00`);
        first = false;
      }
    }
    $('.open-pill__txt', pill).textContent = txt;
  }
  function renderHours() {
    const ul = $('[data-hours]'); if (!ul) return;
    const { day } = tbilisiNow();
    ul.innerHTML = '';
    [1, 2, 3, 4, 5, 6, 0].forEach(d => {
      const li = document.createElement('li');
      if (d === day) li.className = 'is-today';
      const a = document.createElement('span'); a.textContent = L().days[d];
      const b = document.createElement('span'); b.textContent = HOURS[d] ? '10:00 – 21:00' : t('დახურულია', 'Closed');
      li.append(a, b); ul.append(li);
    });
  }
  setInterval(renderOpen, 60000);

  /* ---------------- header / progress / nav ---------------- */
  const header = $('.site-header');
  const bar = $('.progress span');
  let lastY = scrollY;
  const sections = $$('main section[id]');
  const navLinks = $$('.nav a');
  function onScroll() {
    const y = scrollY;
    header.classList.toggle('is-scrolled', y > 20);
    header.classList.toggle('is-hidden', y > innerHeight * .9 && y > lastY + 4 && !$('.lightbox:not([hidden])'));
    if (y < lastY - 4) header.classList.remove('is-hidden');
    lastY = y;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    let cur = null;
    sections.forEach(s => { if (s.getBoundingClientRect().top < innerHeight * .4) cur = s.id; });
    navLinks.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === '#' + cur));
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- reveal ---------------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const sibs = [...e.target.parentElement.children].filter(c => c.classList.contains('reveal'));
      e.target.style.transitionDelay = (reduce ? 0 : Math.min(sibs.indexOf(e.target), 5) * 0.08) + 's';
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------------- marquee (velocity reactive) ---------------- */
  const track = $('.marquee__track');
  if (track) {
    track.innerHTML += track.innerHTML;
    let x = 0, vel = 0, prevY = scrollY;
    const tick = () => {
      const dy = scrollY - prevY; prevY = scrollY;
      vel += (Math.min(Math.abs(dy), 80) * .06 - vel) * .1;
      if (!reduce) {
        x -= 0.6 + vel * 2.4;
        const half = track.scrollWidth / 2;
        if (-x >= half) x += half;
        track.style.transform = `translate3d(${x}px,0,0)`;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------------- cursor + magnetic + tilt (fine pointers) ---------------- */
  if (fine && !reduce) {
    const cur = $('.cursor'), label = $('.cursor__label');
    let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
    (function loop() { cx += (mx - cx) * .2; cy += (my - cy) * .2; cur.style.transform = `translate3d(${cx}px,${cy}px,0)`; requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', e => {
      const shot = e.target.closest('[data-full]');
      const cta = e.target.closest('[data-cursor]');
      const frame = e.target.closest('iframe, canvas');
      cur.classList.toggle('is-hidden', !!frame);
      if (shot) { cur.classList.add('is-big'); label.textContent = t('ნახვა', 'View'); }
      else if (cta) { cur.classList.add('is-big'); label.textContent = t('ჩაწერა', 'Book'); }
      else { cur.classList.remove('is-big'); label.textContent = ''; }
    });

    $$('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px, ${(e.clientY - r.top - r.height / 2) * .3}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });

    $$('.tilt').forEach(el => {
      let tx = 0, ty = 0, rx = 0, ry = 0, raf = 0, hovering = false;
      const step = () => {
        rx += (tx - rx) * .12; ry += (ty - ry) * .12;
        el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
        if (hovering || Math.abs(rx) + Math.abs(ry) > .02) raf = requestAnimationFrame(step);
        else { el.style.transform = ''; raf = 0; }
      };
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        tx = (.5 - py) * 8; ty = (px - .5) * 10;
        el.style.setProperty('--gx', px * 100 + '%'); el.style.setProperty('--gy', py * 100 + '%');
        hovering = true; if (!raf) raf = requestAnimationFrame(step);
      });
      el.addEventListener('pointerleave', () => { hovering = false; tx = ty = 0; if (!raf) raf = requestAnimationFrame(step); });
    });
  }

  /* ---------------- treatments (3D smile tabs) ---------------- */
  const treats = $$('.treat');
  const SERVICE_FOR = { whitening: 'გათეთრება', filling: 'დაბჟენა', gums: 'ღრძილები', implant: 'იმპლანტაცია', braces: 'ბრეკეტები', crown: 'გვირგვინი/პროთეზი', extraction: 'ამოღება' };
  let currentAct = 'whitening';
  function selectTreat(btn, focus) {
    treats.forEach(b => { const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    currentAct = btn.dataset.act;
    $$('.treat-info').forEach(a => a.classList.toggle('is-active', a.dataset.info === currentAct));
    if (focus) btn.focus();
    if (innerWidth <= 1180) btn.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
    window.dispatchEvent(new CustomEvent('treatment', { detail: currentAct }));
  }
  treats.forEach((b, i) => {
    b.addEventListener('click', () => selectTreat(b));
    b.addEventListener('keydown', e => {
      const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (dir) { e.preventDefault(); selectTreat(treats[(i + dir + treats.length) % treats.length], true); }
    });
  });
  $('.replay').addEventListener('click', () => window.dispatchEvent(new CustomEvent('treatment', { detail: currentAct })));
  $('[data-book-from-treatment]').addEventListener('click', () => {
    const val = SERVICE_FOR[currentAct];
    const chip = $$('[data-group="service"] .chip').find(c => c.dataset.val.startsWith(val));
    if (chip) pick(chip);
  });

  /* ---------------- booking ---------------- */
  const form = $('.booker');
  const state = { service: null, day: null, time: null };
  function pick(chip) {
    const group = chip.parentElement.dataset.group;
    $$('.chip', chip.parentElement).forEach(c => c.classList.toggle('is-on', c === chip));
    chip.setAttribute('aria-pressed', 'true');
    $$('.chip', chip.parentElement).filter(c => c !== chip).forEach(c => c.setAttribute('aria-pressed', 'false'));
    state[group] = chip.dataset.val;
    renderSummary();
  }
  form.addEventListener('click', e => { const c = e.target.closest('.chip'); if (c && !c.disabled) pick(c); });

  function renderDays() {
    const wrap = $('[data-group="day"]'); if (!wrap) return;
    wrap.innerHTML = '';
    const now = new Date();
    const { day: today, mins } = tbilisiNow();
    for (let i = 0, made = 0; made < 7; i++) {
      const d = new Date(now.getTime() + i * 864e5);
      const wd = (today + i) % 7;
      if (i === 0 && (!HOURS[wd] || mins > 20 * 60)) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip';
      const iso = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      const nm = i === 0 ? t('დღეს', 'Today') : i === 1 ? t('ხვალ', 'Tomorrow') : L().short[wd];
      b.dataset.val = iso;
      b.dataset.label = `${i < 2 ? nm : L().days[wd]}, ${d.getDate()} ${L().months[d.getMonth()]}`;
      b.innerHTML = `${nm}<small>${d.getDate()} ${L().months[d.getMonth()]}</small>`;
      if (!HOURS[wd]) { b.disabled = true; b.title = t('კვირას დაკეტილია', 'Closed on Sundays'); }
      if (state.day === iso) b.classList.add('is-on');
      wrap.append(b); made++;
    }
  }
  function label(group) {
    if (!state[group]) return null;
    if (group === 'day') { const c = $(`[data-group="day"] .chip[data-val="${state.day}"]`); return c ? c.dataset.label : null; }
    if (group === 'service') { const [ka, en] = state.service.split('|'); return t(ka, en); }
    return state[group];
  }
  function renderSummary() {
    const box = $('.booker__summary'); if (!box) return;
    const s = label('service'), d = label('day'), tm = label('time');
    if (!s && !d && !tm) { box.textContent = t('აირჩიე სერვისი, დღე და დრო.', 'Choose a treatment, a day and a time.'); return; }
    box.innerHTML = '';
    const parts = [s, d, tm].filter(Boolean);
    const strong = document.createElement('strong'); strong.textContent = parts.join(' · ');
    box.append(document.createTextNode(t('შენი მოთხოვნა: ', 'Your request: ')), strong);
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#bk-name').value.trim();
    if (!state.service || !state.day || !state.time || !name) {
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      toast(t('შეავსე ოთხივე ველი 🙂', 'Please fill in all four steps 🙂'));
      if (!name) $('#bk-name').focus();
      return;
    }
    const msg = t(
      `გამარჯობა! მინდა ჩავეწერო ვიზიტზე.\nსახელი: ${name}\nსერვისი: ${label('service')}\nდღე: ${label('day')}\nდრო: ${state.time}`,
      `Hello! I'd like to book a visit.\nName: ${name}\nTreatment: ${label('service')}\nDay: ${label('day')}\nTime: ${state.time}`
    );
    window.open('https://wa.me/995599137172?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });

  /* ---------------- copy + toast ---------------- */
  const toastEl = $('.toast'); let toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-on'), 2200); }
  $$('.copy').forEach(b => b.addEventListener('click', async () => {
    const txt = lang === 'en' && b.dataset.copy.startsWith('ეროს') ? '81 Eros Manjgaladze St / 17 Khevsureti St, Tbilisi 0180' : b.dataset.copy;
    try { await navigator.clipboard.writeText(txt); toast(t('დაკოპირდა ✓', 'Copied ✓')); }
    catch (e) { toast(txt); }
  }));

  /* ---------------- lightbox ---------------- */
  const lb = $('.lightbox'), lbImg = $('img', lb); let lastFocus;
  $$('[data-full]').forEach(f => {
    f.tabIndex = 0; f.setAttribute('role', 'button');
    const open = () => { lastFocus = document.activeElement; lbImg.src = f.dataset.full; lbImg.alt = $('img', f).alt; lb.hidden = false; $('.lightbox__close').focus(); };
    f.addEventListener('click', open);
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });
  const close = () => { lb.hidden = true; lastFocus && lastFocus.focus(); };
  lb.addEventListener('click', e => { if (e.target !== lbImg) close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) close(); });

  /* ---------------- misc ---------------- */
  $$('[data-year]').forEach(s => (s.textContent = new Date().getFullYear()));
  applyLang();
})();
