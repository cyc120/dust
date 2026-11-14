const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const INTERACTIVE = 'button,a,input,select,textarea,label,[role="button"],.home-hotspot,.home-caption,.home-overlay,.pause-screen,.chapter-menu,.memories,.arrival,.rotate-hint,qoder-sites-badge';

// Floating stick: press anywhere in the control area and the base appears under
// the finger. Past the rim the base trails the finger, so the stick never stays
// anchored to one fixed spot.
export function initFloatingStick({ pad, joystick, knob, stage, stick, playable }) {
  if (!pad || !joystick || !knob || !stage || !stick) return { reset() {}, zone: () => null };
  let pointerId = null;
  let radius = 52;
  let limit = 29;
  let base = { x: 0, y: 0 };
  let offset = { x: 0, y: 0 };
  let last = { x: 0, y: 0 };
  let deck = null;

  const place = () => {
    joystick.style.transform = `translate3d(${base.x - radius}px, ${base.y - radius}px, 0)`;
    knob.style.transform = `translate(${offset.x}px, ${offset.y}px)`;
  };
  const reset = () => {
    const id = pointerId;
    pointerId = null;
    if (id !== null) {
      try {
        if (deck?.hasPointerCapture(id)) deck.releasePointerCapture(id);
        else joystick.releasePointerCapture(id);
      } catch {}
    }
    stick.active = false;
    stick.id = null;
    stick.x = 0; stick.y = 0; stick.mag = 0;
    joystick.classList.remove('engaged');
    knob.style.transform = '';
  };
  const zone = () => {
    const bounds = stage.getBoundingClientRect();
    const width = window.innerWidth, height = window.innerHeight;
    if (width > height && height <= 560) return { left: 0, top: 0, right: width * .5, bottom: height };
    return { left: 0, top: Math.max(0, bounds.bottom), right: width, bottom: height };
  };
  // A real element under the touch area keeps the browser from reading a drag
  // as a page scroll (which fires pointercancel) while the stage keeps its own
  // tap and drag handling above it. Visibility stays in CSS so the deck is
  // already there on the first press after the intro unlocks the controls.
  const syncDeck = () => {
    if (!deck || !deck.isConnected) {
      deck = document.createElement('div');
      deck.className = 'stick-deck';
      deck.setAttribute('aria-hidden', 'true');
      document.body.appendChild(deck);
    }
    const area = zone();
    const width = Math.max(0, Math.round(area.right - area.left));
    const height = Math.max(0, Math.round(area.bottom - area.top));
    deck.style.left = `${area.left}px`;
    deck.style.top = `${area.top}px`;
    deck.style.width = `${width}px`;
    deck.style.height = `${height}px`;
  };
  const start = event => {
    if (pointerId !== null || event.isPrimary === false) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    syncDeck();
    if (!playable() || !pad.getClientRects().length) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest(INTERACTIVE)) return;
    const area = zone();
    if (event.clientX < area.left || event.clientX > area.right) return;
    if (event.clientY < area.top || event.clientY > area.bottom) return;
    const box = joystick.getBoundingClientRect();
    if (!box.width) return;
    radius = box.width / 2;
    limit = box.width * .28;
    base = {
      x: clamp(event.clientX, radius + 4, window.innerWidth - radius - 4),
      y: clamp(event.clientY, radius + 4, window.innerHeight - radius - 4),
    };
    offset = { x: 0, y: 0 };
    last = { x: event.clientX, y: event.clientY };
    pointerId = event.pointerId;
    stick.active = true;
    stick.id = event.pointerId;
    stick.x = 0; stick.y = 0; stick.mag = 0;
    joystick.classList.add('engaged');
    place();
    try { deck.setPointerCapture(event.pointerId); } catch {}
    event.preventDefault();
    event.stopPropagation();
  };
  const move = event => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    let x = offset.x + event.clientX - last.x;
    let y = offset.y + event.clientY - last.y;
    last = { x: event.clientX, y: event.clientY };
    const distance = Math.hypot(x, y);
    const magnitude = Math.min(1, distance / limit);
    if (distance > limit) {
      const pull = (distance - limit) / distance;
      base.x = clamp(base.x + x * pull, radius + 4, window.innerWidth - radius - 4);
      base.y = clamp(base.y + y * pull, radius + 4, window.innerHeight - radius - 4);
      x *= limit / distance;
      y *= limit / distance;
    }
    offset = { x, y };
    stick.x = x / limit;
    stick.y = y / limit;
    stick.mag = magnitude;
    place();
    event.preventDefault();
  };
  const end = event => {
    if (pointerId === null) return;
    if (event.pointerId !== pointerId) return;
    reset();
  };
  window.addEventListener('pointerdown', start, { capture: true, passive: false });
  window.addEventListener('pointermove', move, { capture: true, passive: false });
  window.addEventListener('pointerup', end, { capture: true });
  window.addEventListener('pointercancel', end, { capture: true });
  window.addEventListener('lostpointercapture', end, { capture: true });
  window.addEventListener('blur', reset);
  syncDeck();
  window.addEventListener('resize', syncDeck, { passive: true });
  window.addEventListener('orientationchange', syncDeck, { passive: true });
  window.addEventListener('scroll', syncDeck, { passive: true });
  window.visualViewport?.addEventListener('resize', syncDeck, { passive: true });
  window.visualViewport?.addEventListener('scroll', syncDeck, { passive: true });
  const coarse = window.matchMedia?.('(hover:none) and (pointer:coarse)');
  if (coarse?.addEventListener) coarse.addEventListener('change', syncDeck);
  else coarse?.addListener?.(syncDeck);
  window.__dustStick = {
    snapshot: () => ({
      active: pointerId !== null, x: stick.x, y: stick.y, mag: stick.mag, base: { ...base },
      zone: zone(),
      deck: deck ? { display: getComputedStyle(deck).display, left: deck.style.left, top: deck.style.top, width: deck.style.width, height: deck.style.height } : null,
    }),
  };
  return { reset, zone };
}
