/* VEX — المتجر: السلة والصفحات */

(function () {
  const CART_KEY = 'vex_cart_v1';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));

  const money = (n) => `${Number(n || 0).toLocaleString('en-US')} EGP`;
  const VIEW_LABELS = ['FRONT', 'BACK', 'DETAIL', 'SIDE'];

  const SB = 'https://jgrvjvuqtzoxandkcznx.supabase.co';
  const KEY = 'sb_publishable_85fW_UpaLa6QFu5SvVJlAw_yMPEorj2';

  async function rpc(fn, args) {
    const res = await fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {})
    });
    if (!res.ok) {
      const err = new Error('Something went wrong. Try again.');
      err.status = res.status;
      err.fields = {};
      throw err;
    }
    return res.json();
  }

  let shopCache = null;
  async function shopData(allowClosed) {
    if (!shopCache) shopCache = rpc('shop_data');
    const data = await shopCache;
    if (data.closed && !allowClosed) {
      location.replace('/');
      return new Promise(() => {});
    }
    return data;
  }

  /* same shape the old server API returned */
  async function api(path, options = {}) {
    if (path === '/api/shop') return shopData(false);
    if (path === '/api/shop?open') return shopData(true);
    if (path.indexOf('/api/shop/product/') === 0) {
      const slug = decodeURIComponent(path.slice('/api/shop/product/'.length));
      const data = await shopData(false);
      const product = data.products.find((p) => p.slug === slug);
      if (!product) {
        const err = new Error('Product not found');
        err.status = 404;
        throw err;
      }
      return { product, settings: data.settings };
    }
    if (path === '/api/shop/orders') {
      const r = await rpc('place_order', { p: options.body });
      if (!r || !r.ok) {
        const err = new Error((r && r.error) || 'Check the highlighted fields.');
        err.fields = (r && r.errors) || {};
        throw err;
      }
      return r;
    }
    if (path.indexOf('/api/shop/order/') === 0) {
      const code = decodeURIComponent(path.slice('/api/shop/order/'.length));
      const o = await rpc('get_order', { c: code });
      if (!o) {
        const err = new Error('Order not found');
        err.status = 404;
        throw err;
      }
      return { order: o };
    }
    throw new Error('Unknown request');
  }

  /* --------------------------------- السلة -------------------------------- */

  function readCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((it) => it && it.slug && it.size)
        .map((it) => ({ slug: String(it.slug), size: String(it.size).toUpperCase(), qty: Math.max(1, Math.min(10, Number(it.qty) || 1)) }));
    } catch (e) {
      return [];
    }
  }

  function writeCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    paintCount();
  }

  function addToCart(slug, size, qty) {
    const items = readCart();
    const found = items.find((it) => it.slug === slug && it.size === size);
    if (found) found.qty = Math.min(10, found.qty + qty);
    else items.push({ slug, size, qty });
    writeCart(items);
  }

  function setQty(slug, size, qty) {
    let items = readCart();
    if (qty <= 0) items = items.filter((it) => !(it.slug === slug && it.size === size));
    else items = items.map((it) => (it.slug === slug && it.size === size ? { ...it, qty: Math.min(10, qty) } : it));
    writeCart(items);
  }

  function paintCount() {
    const n = readCart().reduce((s, it) => s + it.qty, 0);
    $$('[data-cart-count]').forEach((el) => {
      el.textContent = n;
      el.hidden = n === 0;
    });
  }

  let toastTimer = null;
  function toast(message) {
    let el = $('[data-toast]');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      el.setAttribute('data-toast', '');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.dataset.show = 'true';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.dataset.show = 'false'), 2400);
  }

  /* -------------------------------- الهيدر -------------------------------- */

  function paintChrome(cfg) {
    if (!cfg) return;
    if (cfg.brand_name) $$('[data-brand]').forEach((el) => (el.textContent = cfg.brand_name));
    if (cfg.lockup_line) $$('[data-lockup]').forEach((el) => (el.textContent = cfg.lockup_line));
    if (cfg.accent_color) document.documentElement.style.setProperty('--accent', cfg.accent_color);
    if (cfg.instagram_url) $$('[data-ig]').forEach((el) => (el.href = cfg.instagram_url));
    if (cfg.brand_sub) $$('[data-sub]').forEach((el) => (el.textContent = cfg.brand_sub));
    paintCount();
  }

  /* ------------------------------- صفحة المتجر --------------------------- */

  function cardHtml(p) {
    return `<a class="card" href="/product/?slug=${esc(p.slug)}" data-card>
      <span class="card__media">
        <img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">
        ${p.subtitle ? `<span class="card__tag">${esc(p.subtitle)}</span>` : ''}
        <span class="card__pill">Choose size</span>
      </span>
      <span class="card__body">
        <span class="card__name">${esc(p.name)}</span>
        <span class="card__price">${money(p.price_egp)}</span>
      </span>
    </a>`;
  }

  /* the pill only shows while you are touching the piece */
  function armCards(root) {
    $$('[data-card]', root).forEach((card) => {
      let t = null;
      card.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') card.dataset.reveal = 'true';
      });
      card.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse') {
          clearTimeout(t);
          delete card.dataset.reveal;
        }
      });
      card.addEventListener(
        'pointerdown',
        (e) => {
          if (e.pointerType === 'mouse') return;
          card.dataset.reveal = 'true';
          clearTimeout(t);
          t = setTimeout(() => delete card.dataset.reveal, 1800);
        },
        { passive: true }
      );
      card.addEventListener('focus', () => {
        card.dataset.reveal = 'true';
      });
      card.addEventListener('blur', () => {
        if (!card.matches(':hover')) delete card.dataset.reveal;
      });
    });
  }

  async function initShop() {
    const data = await api('/api/shop');
    paintChrome(data.settings);
    $('#intro') && ($('#intro').textContent = data.settings.intro || '');
    $('#note') && ($('#note').textContent = data.settings.note || '');

    const grid = $('[data-grid]');
    grid.innerHTML = data.products.length
      ? data.products.map(cardHtml).join('')
      : '<p class="muted">Nothing in the drop yet.</p>';
    armCards(grid);

    const p0 = data.products[0];
    if (p0) {
      const sideText = $('[data-side-text]');
      if (sideText && p0.description) sideText.textContent = p0.description;
      const sideSizes = $('[data-side-sizes]');
      if (sideSizes && p0.sizes && p0.sizes.length) sideSizes.textContent = `Sizes ${p0.sizes.join(' / ')}`;
      const sidePrice = $('[data-side-price]');
      if (sidePrice) sidePrice.textContent = `${money(p0.price_egp)} — cash on delivery`;
    }

    const countLine = $('[data-count-line]');
    if (countLine) {
      const n = data.products.length;
      countLine.textContent = n === 1 ? 'One piece in the drop' : `${n} pieces in the drop`;
    }

    if (!data.settings.orders_open) {
      const bar = $('[data-closed]');
      if (bar) {
        bar.textContent = data.settings.orders_closed_note || 'Orders are paused right now.';
        bar.hidden = false;
      }
    }
  }

  /* ------------------------------ صفحة المنتج ---------------------------- */

  async function initProduct() {
    const slug = new URLSearchParams(location.search).get('slug') || '';
    let data;
    try {
      data = await api('/api/shop/product/' + encodeURIComponent(slug));
    } catch (e) {
      document.body.innerHTML = '<div class="wrap" style="padding:80px 0"><h1 class="page-title">NOT FOUND</h1><p class="muted">This piece is not available.</p><p style="margin-top:24px"><a class="btn" href="/shop">Back to shop</a></p></div>';
      return;
    }

    const p = data.product;
    paintChrome(data.settings);
    document.title = `${p.name} — VEX`;

    $('[data-name]').textContent = p.name;
    $('[data-price]').textContent = money(p.price_egp);
    $('[data-desc]').textContent = p.description || '';
    $('[data-eyebrow]').textContent = p.subtitle || data.settings.intro || '';
    $('[data-note]').textContent = data.settings.note || '';

    const main = $('[data-main]');
    main.src = p.images[0] || '';
    main.alt = p.name;

    $('[data-thumbs]').innerHTML = p.images
      .map(
        (src, i) =>
          `<button class="thumb" type="button" data-src="${esc(src)}" data-label="${VIEW_LABELS[i] || 'VIEW'}" aria-current="${
            i === 0
          }"><img src="${esc(src)}" alt=""><span class="thumb__label">${VIEW_LABELS[i] || 'VIEW'}</span></button>`
      )
      .join('');

    const viewTag = $('[data-view]');
    if (viewTag) viewTag.textContent = VIEW_LABELS[0] || 'VIEW';

    $$('[data-thumbs] .thumb').forEach((btn) => {
      btn.addEventListener('click', () => {
        main.src = btn.dataset.src;
        if (viewTag) viewTag.textContent = btn.dataset.label;
        $$('[data-thumbs] .thumb').forEach((b) => b.setAttribute('aria-current', String(b === btn)));
      });
    });

    const addBtn = $('[data-add]');
    if (addBtn) addBtn.textContent = `Add to cart — ${money(p.price_egp)}`;

    $('[data-details]').innerHTML = (p.details || []).map((d) => `<li>${esc(d)}</li>`).join('');

    const sizesEl = $('[data-sizes]');
    sizesEl.innerHTML = p.sizes
      .map((s) => `<button class="size" type="button" data-size="${esc(s)}" aria-pressed="false">${esc(s)}</button>`)
      .join('');

    let size = '';
    $$('[data-size]', sizesEl).forEach((btn) => {
      btn.addEventListener('click', () => {
        size = btn.dataset.size;
        $$('[data-size]', sizesEl).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        $('[data-size-hint]').textContent = size;
        $('[data-size-error]').textContent = '';
      });
    });

    let qty = 1;
    $('[data-minus]').addEventListener('click', () => {
      qty = Math.max(1, qty - 1);
      $('[data-qty]').textContent = qty;
    });
    $('[data-plus]').addEventListener('click', () => {
      qty = Math.min(10, qty + 1);
      $('[data-qty]').textContent = qty;
    });

    const add = () => {
      if (!size) {
        $('[data-size-error]').textContent = 'Pick a size first';
        sizesEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      addToCart(p.slug, size, qty);
      toast('Added to cart');
    };

    $('[data-add]').addEventListener('click', add);
    $('[data-buy]').addEventListener('click', () => {
      if (!size) {
        $('[data-size-error]').textContent = 'Pick a size first';
        sizesEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return;
      }
      addToCart(p.slug, size, qty);
      location.href = '/checkout/';
    });

    if (!data.settings.orders_open) {
      const note = $('[data-closed]');
      if (note) {
        note.textContent = data.settings.orders_closed_note || '';
        note.hidden = false;
      }
    }
  }

  /* -------------------------------- السلة --------------------------------- */

  async function cartWithProducts() {
    const data = await api('/api/shop');
    const bySlug = Object.fromEntries(data.products.map((p) => [p.slug, p]));
    const lines = readCart()
      .map((it) => {
        const p = bySlug[it.slug];
        if (!p || !p.sizes.includes(it.size)) return null;
        return { ...it, product: p, line_total: p.price_egp * it.qty };
      })
      .filter(Boolean);
    return { settings: data.settings, lines, governorates: data.governorates, payments: data.payments };
  }

  async function initCart() {
    const { settings, lines } = await cartWithProducts();
    paintChrome(settings);

    const wrap = $('[data-lines]');
    const empty = $('[data-empty]');
    const side = $('[data-side]');

    if (!lines.length) {
      wrap.innerHTML = '';
      empty.hidden = false;
      side.hidden = true;
      return;
    }

    empty.hidden = true;
    side.hidden = false;

    wrap.innerHTML = lines
      .map(
        (l) => `<div class="line">
          <a href="/product/?slug=${esc(l.product.slug)}"><img class="line__img" src="${esc(l.product.image_url)}" alt="${esc(l.product.name)}"></a>
          <div class="line__body">
            <a class="line__name" href="/product/?slug=${esc(l.product.slug)}">${esc(l.product.name)}</a>
            <p class="line__meta">Size ${esc(l.size)}</p>
            <div class="line__qty">
              <button type="button" data-dec="${esc(l.slug)}|${esc(l.size)}" aria-label="Less">−</button>
              <span>${l.qty}</span>
              <button type="button" data-inc="${esc(l.slug)}|${esc(l.size)}" aria-label="More">+</button>
            </div>
          </div>
          <div class="line__right">
            <span class="line__price">${money(l.line_total)}</span>
            <button class="line__remove" type="button" data-del="${esc(l.slug)}|${esc(l.size)}">Remove</button>
          </div>
        </div>`
      )
      .join('');

    const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
    const count = lines.reduce((s, l) => s + l.qty, 0);
    $('[data-subtotal]').textContent = money(subtotal);
    $('[data-total]').textContent = money(subtotal);
    $('[data-count]').textContent = String(count);
    $('[data-shipping]').textContent = 'On WhatsApp';
    $('[data-note]').textContent = settings.note || '';

    $$('[data-inc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [slug, size] = btn.dataset.inc.split('|');
        const current = readCart().find((it) => it.slug === slug && it.size === size);
        setQty(slug, size, (current ? current.qty : 1) + 1);
        initCart();
      });
    });
    $$('[data-dec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [slug, size] = btn.dataset.dec.split('|');
        const current = readCart().find((it) => it.slug === slug && it.size === size);
        setQty(slug, size, (current ? current.qty : 1) - 1);
        initCart();
      });
    });
    $$('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [slug, size] = btn.dataset.del.split('|');
        setQty(slug, size, 0);
        initCart();
      });
    });
  }

  /* ------------------------------- الشيك أوت ------------------------------ */

  async function initCheckout() {
    const { settings, lines, governorates } = await cartWithProducts();
    paintChrome(settings);

    if (!lines.length) {
      location.replace('/cart/');
      return;
    }

    const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
    $('[data-total]').textContent = money(subtotal);
    $('[data-subtotal]').textContent = money(subtotal);
    $('[data-count]').textContent = String(lines.reduce((s, l) => s + l.qty, 0));
    $('[data-note]').textContent = settings.note || '';

    $('[data-mini]').innerHTML = lines
      .map(
        (l) => `<div class="mini__item">
          <img class="mini__img" src="${esc(l.product.image_url)}" alt="">
          <div>
            <div class="mini__name">${esc(l.product.name)}</div>
            <div class="mini__meta">Size ${esc(l.size)} · Qty ${l.qty}</div>
          </div>
          <div class="mini__price">${money(l.line_total)}</div>
        </div>`
      )
      .join('');

    const gov = $('[data-governorate]');
    gov.innerHTML =
      '<option value="">Choose governorate</option>' +
      governorates.map((g) => `<option value="${esc(g.key)}">${esc(g.en)}</option>`).join('');

    const notes = settings.payment_notes || {};
    $$('[data-pay]').forEach((input) => {
      const desc = input.closest('.pay__opt').querySelector('.pay__desc');
      if (desc) desc.textContent = notes[input.value] || '';
    });

    if (!settings.orders_open) {
      $('[data-closed]').textContent = settings.orders_closed_note || 'Orders are paused right now.';
      $('[data-closed]').hidden = false;
      $('[data-place]').disabled = true;
    }

    const form = $('[data-form]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('[data-place]');
      const msg = $('[data-form-msg]');
      msg.hidden = true;
      $$('.field').forEach((f) => f.removeAttribute('data-invalid'));
      $$('.field__error').forEach((f) => (f.textContent = ''));

      const fd = new FormData(form);
      const payload = {
        name: fd.get('name'),
        phone: fd.get('phone'),
        governorate: fd.get('governorate'),
        address: fd.get('address'),
        notes: fd.get('notes'),
        payment: fd.get('payment'),
        items: lines.map((l) => ({ slug: l.slug, size: l.size, qty: l.qty }))
      };

      btn.disabled = true;
      btn.textContent = 'Placing order…';

      try {
        const res = await api('/api/shop/orders', { method: 'POST', body: payload });
        localStorage.removeItem(CART_KEY);
        location.href = '/order/?code=' + encodeURIComponent(res.code);
      } catch (err) {
        const fields = err.fields || {};
        const names = Object.keys(fields);
        if (names.length) {
          for (const key of names) {
            const field = form.querySelector(`[name="${key}"]`)?.closest('.field');
            if (field) {
              field.setAttribute('data-invalid', 'true');
              const hint = field.querySelector('.field__error');
              if (hint) hint.textContent = fields[key];
            }
          }
          const first = form.querySelector('.field[data-invalid="true"]');
          if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } else {
          msg.textContent = err.message;
          msg.hidden = false;
        }
        btn.disabled = false;
        btn.textContent = 'Place order';
      }
    });
  }

  /* ------------------------------- التأكيد -------------------------------- */

  async function initOrder() {
    const code = new URLSearchParams(location.search).get('code') || '';
    let data;
    try {
      data = await api('/api/shop/order/' + encodeURIComponent(code));
    } catch (e) {
      $('[data-done]').innerHTML =
        '<h1 class="page-title">ORDER NOT FOUND</h1><p class="muted" style="margin-top:14px">Check the code, or message us on Instagram.</p><p style="margin-top:24px"><a class="btn" href="/shop">Back to shop</a></p>';
      return;
    }

    const o = data.order;
    $('[data-code]').textContent = o.code;
    $$('[data-code-2]').forEach((el) => (el.textContent = o.code));
    $('[data-name]').textContent = o.customer_name;
    $('[data-phone]').textContent = o.phone_display;
    $('[data-gov]').textContent = o.governorate;
    $('[data-address]').textContent = o.address;
    $('[data-payment]').textContent = o.payment.toUpperCase();
    $('[data-total]').textContent = money(o.total_egp);
    $('[data-items]').innerHTML = o.items
      .map(
        (it) => `<div class="done__row"><span>${esc(it.name)} · ${esc(it.size)} × ${it.qty}</span><b>${money(it.price_egp * it.qty)}</b></div>`
      )
      .join('');
    document.title = `${o.code} — VEX`;

    try {
      const site = await api('/api/shop?open');
      paintChrome(site.settings);
    } catch (e) {
      /* الهيدر بيفضل زي ما هو */
    }
  }

  /* --------------------------------- boot -------------------------------- */

  /* ------------------------------ بوابة الدخول --------------------------- */

  function initGate() {
    const gate = $('[data-gate]');
    const store = $('[data-store]');
    if (!gate || !store) return;

    const unlock = () => document.body.classList.remove('splash-lock');

    if (sessionStorage.getItem('vex_entered') === '1') {
      gate.hidden = true;
      store.hidden = false;
      store.dataset.enter = 'true';
      unlock();
      return;
    }

    store.hidden = false;
    const btn = $('[data-enter]');
    let leaving = false;

    btn.addEventListener('click', () => {
      if (leaving) return;
      leaving = true;
      sessionStorage.setItem('vex_entered', '1');
      window.scrollTo(0, 0);
      unlock();
      gate.dataset.leaving = 'true';
      setTimeout(() => { store.dataset.enter = 'true'; }, 60);
      setTimeout(() => { gate.hidden = true; }, 460);
    });
  }

  paintCount();

  const page = document.body.dataset.page;
  if (page === 'shop') initGate();

  const boot = { shop: initShop, product: initProduct, cart: initCart, checkout: initCheckout, order: initOrder }[page];
  if (boot) {
    boot()
      .catch((err) => {
        console.error(err);
      })
      .then(() => {
        document.documentElement.style.visibility = '';
      });
  }
})();
