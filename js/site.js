/* VEX — coming soon page */

(function () {
  const SB_URL = 'https://jgrvjvuqtzoxandkcznx.supabase.co';
  const SB_KEY = 'sb_publishable_85fW_UpaLa6QFu5SvVJlAw_yMPEorj2';
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const LABELS = { days: 'DAYS', hours: 'HRS', minutes: 'MIN', seconds: 'SEC' };

  const state = { site: null, target: 0, offset: 0, timer: null };

  function t(key) {
    const value = state.site && state.site.text ? state.site.text[key] : '';
    return value || '';
  }

  function applyText() {
    $$('[data-i18n]').forEach((el) => {
      const value = t(el.dataset.i18n);
      if (value) el.textContent = value;
    });

    const phoneInput = $('[name="phone"]');
    if (phoneInput) {
      const ph = t('signup_placeholder');
      if (ph) phoneInput.placeholder = ph;
    }

    $$('[data-label]').forEach((el) => {
      const label = LABELS[el.dataset.label];
      if (label) el.textContent = label;
    });

    document.title = `${state.site.brand_name} — ${t('hero_word')}`;
  }

  function applyContent() {
    const s = state.site;

    if (s.accent_color) document.documentElement.style.setProperty('--accent', s.accent_color);

    $$('[data-brand]').forEach((el) => (el.textContent = s.brand_name || 'VEX'));
    $$('[data-lockup]').forEach((el) => (el.textContent = s.lockup_line || ''));

    if (s.logo_url) {
      const img = $('[data-logo]');
      img.src = s.logo_url;
      img.hidden = false;
      $$('[data-brand]').forEach((el) => (el.hidden = true));
    }

    const ig = $('[data-ig]');
    if (ig && s.instagram_url) ig.href = s.instagram_url;

    const wa = $('[data-wa]');
    if (wa) {
      if (s.whatsapp_number) {
        const digits = String(s.whatsapp_number).replace(/[^\d]/g, '');
        wa.href = `https://wa.me/${digits}?text=${encodeURIComponent('VEX — when does it open?')}`;
        wa.hidden = false;
      } else {
        wa.hidden = true;
      }
    }

    // background images
    const urls = [s.hero_image_url, s.hero_image_2_url].filter(Boolean);
    const slides = $$('[data-slide]');
    slides.forEach((el, i) => {
      if (urls[i]) el.style.backgroundImage = `url("${urls[i]}")`;
    });

    if (urls.length > 1) {
      let active = 0;
      slides[0].dataset.on = 'true';
      setInterval(() => {
        slides[active].dataset.on = 'false';
        active = (active + 1) % urls.length;
        slides[active].dataset.on = 'true';
      }, 9000);
    } else if (urls.length === 1) {
      slides[0].dataset.on = 'true';
    }

    applyText();
  }

  /* ------------------------------ countdown ------------------------------ */

  const pad = (n) => String(Math.max(0, n)).padStart(2, '0');

  function tick() {
    const left = state.target - (Date.now() + state.offset);

    const note = $('[data-live-note]');
    if (note) {
      note.hidden = left > 0;
      note.textContent = 'Opening any moment.';
    }
    if (left <= 0) {
      ['[data-days]', '[data-hours]', '[data-minutes]', '[data-seconds]'].forEach((sel) => {
        const el = $(sel);
        if (el) el.textContent = '00';
      });
      return;
    }

    const total = Math.floor(left / 1000);
    const set = (sel, value) => {
      const el = $(sel);
      if (el) el.textContent = pad(value);
    };
    set('[data-days]', Math.floor(total / 86400));
    set('[data-hours]', Math.floor((total % 86400) / 3600));
    set('[data-minutes]', Math.floor((total % 3600) / 60));
    set('[data-seconds]', total % 60);
  }

  function startCountdown() {
    state.target = Date.parse(state.site.launch_at);
    state.offset = Date.parse(state.site.server_now) - Date.now();
    if (!Number.isFinite(state.target)) return;

    const stamp = $('[data-stamp-date]');
    if (stamp) {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', year: '2-digit' }).formatToParts(new Date(state.target));
      const g = (k) => (parts.find((p) => p.type === k) || {}).value;
      stamp.textContent = `${g('day')}.${g('month')}.${g('year')}`;
    }

    tick();
    if (!state.timer) state.timer = setInterval(tick, 1000);
  }

  /* -------------------------------- signup ------------------------------- */

  function normalizePhone(raw) {
    let p = String(raw || '').replace(/[^\d]/g, '');
    if (p.startsWith('0020')) p = p.slice(2);
    if (/^01[0125]\d{8}$/.test(p)) return '+20' + p.slice(1);
    if (/^20\d{10}$/.test(p)) return '+' + p;
    if (p.length >= 9 && p.length <= 15) return '+' + p;
    return null;
  }

  function setupForm() {
    const form = $('[data-signup]');
    if (!form) return;
    const input = form.querySelector('[name="phone"]');
    const msg = form.querySelector('[data-msg]');
    const btn = form.querySelector('[data-submit]');
    const title = form.querySelector('[data-signup-title]');

    if (!state.site.signups_open) {
      form.dataset.state = 'done';
      if (title) title.textContent = t('signups_closed_note');
      return;
    }

    input.addEventListener('input', () => {
      if (msg) msg.textContent = '';
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const phone = normalizePhone(input.value);
      if (!phone) {
        if (msg) msg.textContent = 'Enter a valid WhatsApp number, e.g. 01012345678';
        input.focus();
        return;
      }

      btn.disabled = true;
      if (msg) msg.textContent = '';

      try {
        const res = await fetch(SB_URL + '/rest/v1/signups', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Prefer: 'return=minimal' },
          body: JSON.stringify({ phone, lang: 'en', source: 'site' })
        });
        if (!res.ok && res.status !== 409) {
          if (msg) msg.textContent = 'Something went wrong. Try again.';
          btn.disabled = false;
          return;
        }

        form.dataset.state = 'done';
        if (title) title.textContent = t('signup_success');
      } catch (err) {
        if (msg) msg.textContent = 'No connection. Try again.';
        btn.disabled = false;
      }
    });
  }

  /* --------------------------------- boot -------------------------------- */

  state.site = {"brand_name": "VEX", "brand_sub_ar": "القاهرة", "brand_sub_en": "CAIRO", "accent_color": "#EDEAE4", "hero_image_url": "/img/hero-hoodies.webp", "hero_image_2_url": "/img/hero-sheet.webp", "logo_url": "", "lockup_line": "PROPERTY OF VEX ©", "instagram_url": "https://www.instagram.com/vex_eg1", "whatsapp_number": "", "launch_at": "2026-12-09T00:00:00+02:00", "signups_open": true, "text": {"brand_sub": "CAIRO", "eyebrow": "DROP 01 — LIMITED RUN", "hero_word": "SOON", "live_word": "LIVE", "tagline": "Made in Cairo. Limited run. Never restocked.", "countdown_label": "UNTIL WE OPEN", "signup_title": "Leave your number. Know before everyone.", "signup_button": "Notify me", "signup_placeholder": "01xxxxxxxxx", "signup_hint": "One message at launch. Nothing else.", "signup_success": "You are in. You will know first.", "signups_closed_note": "Signups are closed. Follow us on Instagram.", "footer_text": "© 2026 VEX — Cairo"}};
  state.site.server_now = new Date().toISOString();
  applyContent();
  startCountdown();
  setupForm();

  /* the launch date comes from the admin setting; the baked date above is the fallback */
  fetch(SB_URL + '/rest/v1/rpc/shop_state', {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
    body: '{}'
  })
    .then((r) => r.json())
    .then((s) => {
      if (!s || !Number.isFinite(Date.parse(s.launch_at))) return;
      state.site.launch_at = s.launch_at;
      if (Number.isFinite(Date.parse(s.now))) state.site.server_now = s.now;
      startCountdown();
    })
    .catch(() => {});
})();
