// Motion that answers what the customer does. app.js owns the data; everything here still works without animation.
const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
const limit = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

// Sliding frame: the edge in front moves first and the rest runs after it.
function slideTo(marker, target, box) {
  if (!target) { marker.style.opacity = 0; return; }
  if (!target.offsetWidth) return;
  // Offsets, not the drawn rectangle: the pressed button is slightly smaller for a moment.
  const next = {left: target.offsetLeft, top: target.offsetTop};
  next.right = box.clientWidth - next.left - target.offsetWidth; next.bottom = box.clientHeight - next.top - target.offsetHeight;
  const last = marker.position, still = !last || marker.style.opacity === '0' || last.width !== box.clientWidth || reducedMotion.matches;
  const lead = '.2s cubic-bezier(.3,.7,.3,1)', trail = '.44s cubic-bezier(.3,1.25,.5,1) .08s';
  if (still) marker.style.transition = 'none';
  else {
    const right = next.left >= last.left, down = next.top >= last.top;
    marker.style.transition = `right ${right ? lead : trail},left ${right ? trail : lead},bottom ${down ? lead : trail},top ${down ? trail : lead},opacity .15s`;
  }
  for (const side in next) marker.style[side] = next[side] + 'px';
  marker.style.opacity = 1;
  marker.position = {...next, width: box.clientWidth};
}
const filterBar = $('.catalog .filters');
if (filterBar) {
  const frame = document.createElement('span'); frame.className = 'filter-frame'; frame.setAttribute('aria-hidden', 'true');
  filterBar.append(frame); filterBar.classList.add('has-frame');
  const move = () => slideTo(frame, filterBar.querySelector('button.selected'), filterBar);
  new MutationObserver(move).observe(filterBar, {subtree: true, attributes: true, attributeFilter: ['aria-pressed']});
  new ResizeObserver(move).observe(filterBar);
}
const menu = $('header nav');
if (menu) {
  const line = document.createElement('span'); line.className = 'nav-line'; line.setAttribute('aria-hidden', 'true');
  menu.append(line); menu.classList.add('has-line');
  const links = [...menu.querySelectorAll('a')], rest = () => slideTo(line, menu.querySelector('.active'), menu);
  links.forEach(link => { link.addEventListener('pointerenter', () => slideTo(line, link, menu)); link.addEventListener('focus', () => slideTo(line, link, menu)); });
  menu.addEventListener('pointerleave', rest); menu.addEventListener('focusout', rest);
  new ResizeObserver(rest).observe(menu); document.fonts?.ready.then(rest);
  new IntersectionObserver(([entry]) => {
    links.forEach(link => link.classList.toggle('active', link.hash === '#contato' === entry.isIntersecting));
    if (!menu.matches(':hover')) rest();
  }, {rootMargin: '-45% 0px -20% 0px'}).observe($('#contato'));
}

// Hold to confirm: letting go early brings everything back.
const holdTime = 750;
let hold = null;
function startHold(button) {
  if (hold || button.disabled) return;
  button.classList.add('holding');
  hold = {button, timer: setTimeout(() => { const done = hold.button; hold = null; done.classList.remove('holding'); done.classList.add('held'); removeCartItem(done); }, holdTime)};
}
function stopHold() {
  if (!hold) return;
  clearTimeout(hold.timer); hold.button.classList.remove('holding'); hold = null;
  toast('Segure o botão até encher para remover.');
}
let holdInput = 0;
document.addEventListener('pointerdown', e => { const button = e.target.closest('[data-remove]'); if (button && e.button === 0) { holdInput = Date.now(); startHold(button); } });
for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, stopHold);
document.addEventListener('pointermove', e => {
  if (!hold || e.pointerType === 'touch' && !e.isPrimary) return;
  const r = hold.button.getBoundingClientRect();
  if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) stopHold();
});
document.addEventListener('keydown', e => { if (!['Enter', ' '].includes(e.key)) return; const button = e.target.closest?.('[data-remove]'); if (!button) return; e.preventDefault(); holdInput = Date.now(); if (!e.repeat) startHold(button); });
document.addEventListener('keyup', e => { if (['Enter', ' '].includes(e.key)) stopHold(); });
document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-remove]')) e.preventDefault(); });
// Screen readers press without holding: their click arrives with no pointer or key before it.
document.addEventListener('click', e => { const button = e.target.closest('[data-remove]'); if (button && Date.now() - holdInput > 3000) removeCartItem(button); });

// Magnet: with a mouse, the button leans towards the pointer. One light loop moves it and stops when it arrives;
// positions are measured once per scroll or resize, never while the mouse moves.
const magnets = [...document.querySelectorAll('.whatsapp-fixed,.hero-cta,#quote-toggle')].map(button => ({button, x: 0, y: 0, toX: 0, toY: 0}));
let magnetFrame = 0, magnetTime = 0, magnetsMeasured = false;
const forgetMagnets = () => { magnetsMeasured = false; };
function measureMagnets() {
  for (const magnet of magnets) {
    const r = magnet.button.getBoundingClientRect();
    magnet.width = r.width; magnet.height = r.height; magnet.midX = r.left - magnet.x + r.width / 2; magnet.midY = r.top - magnet.y + r.height / 2;
  }
  magnetsMeasured = true;
}
function moveMagnets(now) {
  const step = 1 - Math.exp(-Math.min(now - magnetTime, 50) / 65); magnetTime = now;
  let moving = false;
  for (const magnet of magnets) {
    if (magnet.x === magnet.toX && magnet.y === magnet.toY) continue;
    magnet.x += (magnet.toX - magnet.x) * step; magnet.y += (magnet.toY - magnet.y) * step;
    if (Math.abs(magnet.toX - magnet.x) + Math.abs(magnet.toY - magnet.y) < .15) { magnet.x = magnet.toX; magnet.y = magnet.toY; } else moving = true;
    magnet.button.style.translate = magnet.x || magnet.y ? `${magnet.x.toFixed(2)}px ${magnet.y.toFixed(2)}px` : '';
  }
  magnetFrame = moving ? requestAnimationFrame(moveMagnets) : 0;
}
if (finePointer.matches && !reducedMotion.matches) {
  document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!magnetsMeasured) measureMagnets();
    let changed = false;
    for (const magnet of magnets) {
      const x = e.clientX - magnet.midX, y = e.clientY - magnet.midY, reach = 60, most = 14;
      const near = magnet.width && !magnet.button.classList.contains('dragging') && Math.abs(x) < magnet.width / 2 + reach && Math.abs(y) < magnet.height / 2 + reach;
      const toX = near ? limit(x * .3, -most, most) : 0, toY = near ? limit(y * .3, -most, most) : 0;
      if (toX !== magnet.toX || toY !== magnet.toY) { magnet.toX = toX; magnet.toY = toY; changed = true; }
    }
    if (changed && !magnetFrame) { magnetTime = performance.now(); magnetFrame = requestAnimationFrame(moveMagnets); }
  }, {passive: true});
  for (const type of ['scroll', 'resize', 'transitionend', 'click']) window.addEventListener(type, forgetMagnets, {passive: true, capture: true});
}

// Loading that turns into content: the shine only shows for photos that really take a moment.
const seenPhotos = new Set();
const photoWatcher = new IntersectionObserver(entries => entries.forEach(({isIntersecting, target: image}) => {
  if (!isIntersecting) return;
  photoWatcher.unobserve(image);
  if (image.complete || seenPhotos.has(image.src)) { seenPhotos.add(image.src); return; }
  const box = image.closest('.product-photo'); box.classList.add('loading');
  const started = performance.now();
  const reveal = () => { seenPhotos.add(image.src); box.classList.remove('loading'); if (performance.now() - started > 90) { box.classList.add('revealed'); setTimeout(() => box.classList.remove('revealed'), 750); } };
  image.addEventListener('load', reveal, {once: true}); image.addEventListener('error', reveal, {once: true});
}));
const watchPhotos = root => root.querySelectorAll('.product-photo img').forEach(image => photoWatcher.observe(image));
document.querySelectorAll('#products,#details-content,main').forEach(root => { watchPhotos(root); if (root.tagName !== 'MAIN') new MutationObserver(() => watchPhotos(root)).observe(root, {childList: true}); });

// Windows and menus are born from the button that was pressed.
let lastPress = null;
document.addEventListener('click', e => { lastPress = e.target.closest('button,a'); }, {capture: true});
function growFrom(panel, button) {
  if (reducedMotion.matches || !button?.isConnected) return;
  const from = button.getBoundingClientRect(), to = panel.getBoundingClientRect();
  if (!from.width || !to.width) return;
  panel.style.transformOrigin = `${from.left + from.width / 2 - to.left}px ${from.top + from.height / 2 - to.top}px`;
  panel.animate([{opacity: 0, scale: '.12'}, {opacity: 1, offset: .35}, {opacity: 1, scale: '1'}], {duration: 340, easing: 'cubic-bezier(.2,.9,.25,1.04)'});
}
for (const dialog of [details, cartDialog]) new MutationObserver(() => { if (dialog.open) { dialog.classList.add('grows'); growFrom(dialog, lastPress); } }).observe(dialog, {attributes: true, attributeFilter: ['open']});
const menuButton = $('#menu-toggle'), menuPanel = $('#menu-panel');
if (menuButton) {
  const setMenu = open => {
    if (open === !menuPanel.hidden) return;
    menuButton.setAttribute('aria-expanded', String(open)); menuButton.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    if (open) { menuPanel.hidden = false; growFrom(menuPanel, menuButton); return; }
    if (reducedMotion.matches) { menuPanel.hidden = true; return; }
    menuPanel.animate([{opacity: 1, scale: '1'}, {opacity: 0, scale: '.12'}], {duration: 170, easing: 'cubic-bezier(.5,0,.9,.4)'}).finished.catch(() => {}).then(() => { if (menuButton.getAttribute('aria-expanded') === 'false') menuPanel.hidden = true; });
  };
  menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => { if (!e.target.closest('#menu-toggle') && (!e.target.closest('#menu-panel') || e.target.closest('a'))) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menuPanel.hidden) { setMenu(false); menuButton.focus(); } });
}

// Search that opens: the magnifier slides and becomes a field.
const quickSearch = $('#quick-search');
if (quickSearch) {
  const field = quickSearch.querySelector('input'), lens = quickSearch.querySelector('button');
  const setSearch = open => { quickSearch.classList.toggle('open', open); $('header').classList.toggle('searching', open); lens.setAttribute('aria-label', open ? 'Buscar' : 'Abrir busca'); field.tabIndex = open ? 0 : -1; };
  setSearch(false);
  quickSearch.addEventListener('submit', e => {
    if (!quickSearch.classList.contains('open')) { e.preventDefault(); setSearch(true); if (onCatalog) field.value = query; field.focus({preventScroll: true}); return; }
    if (!field.value.trim()) { e.preventDefault(); field.focus({preventScroll: true}); return; }
    if (!onCatalog) return;
    e.preventDefault(); if (query !== field.value) { searchFor(field.value); $('#search').value = field.value; }
    field.blur(); goToResults();
    // Closing changes the header, and the browser would cut the scroll halfway: close once it arrives.
    const close = () => { clearTimeout(wait); document.removeEventListener('scrollend', close); setSearch(false); }, wait = setTimeout(close, 1100);
    document.addEventListener('scrollend', close);
  });
  field.addEventListener('input', () => { if (onCatalog) { searchFor(field.value); $('#search').value = field.value; } });
  document.addEventListener('pointerdown', e => { if (quickSearch.classList.contains('open') && !quickSearch.contains(e.target)) setSearch(false); });
  quickSearch.addEventListener('focusout', e => { if (e.relatedTarget && !quickSearch.contains(e.relatedTarget)) setSearch(false); });
  field.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); setSearch(false); lens.focus(); } });
}

// Balloon with weight: drag the WhatsApp button out of the way; it leans with the speed and settles on a side.
const balloon = $('.whatsapp-fixed');
if (balloon) {
  let drag = null, moved = false, side = 'right', height = null;
  balloon.draggable = false;
  // Without this the browser may start dragging the link that was under the balloon.
  balloon.addEventListener('mousedown', e => e.preventDefault());
  const settle = () => {
    if (height === null) return;
    const small = innerWidth <= 760, edge = small ? 12 : 24, busy = small && side === 'left' && !$('#quote-access').hidden;
    height = limit(height, busy ? 78 : 16, innerHeight - balloon.offsetHeight - 90);
    balloon.style.bottom = height + 'px'; balloon.style.right = (side === 'right' ? edge : document.documentElement.clientWidth - balloon.offsetWidth - edge) + 'px';
  };
  balloon.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    const r = balloon.getBoundingClientRect(); moved = false;
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, last: e.clientX, time: e.timeStamp, tilt: 0};
  });
  window.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!moved) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; moved = true; balloon.setPointerCapture(drag.id); balloon.classList.add('dragging'); }
    const speed = (e.clientX - drag.last) / Math.max(e.timeStamp - drag.time, 1);
    drag.tilt += (limit(speed * 26, -32, 32) - drag.tilt) * .35; drag.last = e.clientX; drag.time = e.timeStamp;
    clearTimeout(drag.calm); drag.calm = setTimeout(() => { balloon.style.rotate = '0deg'; if (drag) drag.tilt = 0; }, 70);
    balloon.style.right = document.documentElement.clientWidth - (e.clientX - drag.dx) - balloon.offsetWidth + 'px';
    balloon.style.bottom = innerHeight - (e.clientY - drag.dy) - balloon.offsetHeight + 'px';
    balloon.style.rotate = (reducedMotion.matches ? 0 : drag.tilt) + 'deg';
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    clearTimeout(drag.calm); drag = null;
    if (!moved) return;
    const r = balloon.getBoundingClientRect(); side = r.left + r.width / 2 < innerWidth / 2 ? 'left' : 'right'; height = innerHeight - r.bottom;
    balloon.classList.remove('dragging'); balloon.style.rotate = '0deg'; settle(); setTimeout(() => { moved = false; }, 0);
  };
  window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);
  balloon.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } });
  window.addEventListener('resize', settle);
  new MutationObserver(settle).observe($('#quote-access'), {attributes: true, attributeFilter: ['hidden']});
}
