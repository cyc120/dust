// Keep touch targets apart without moving their corresponding story objects.
// The fine leader points back to the real object when its button has to move.
const cache = new WeakMap();
const SVG = 'http://www.w3.org/2000/svg';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const intersects = (a, b) => a.left < b.right + 5 && a.right > b.left - 5
  && a.top < b.bottom + 5 && a.bottom > b.top - 5;

export function positionHotspots(container, canvas, targets, nodes) {
  if (!targets.length) {
    container.querySelectorAll('.ch3-hotspot-lines,.ch3-anchor-pin').forEach(n => n.remove());
    cache.delete(container);
    return;
  }
  const width = container.clientWidth, height = container.clientHeight;
  if (!width || !height) return;
  const signature = `${width}:${height}:` + targets.map(t => `${t.id}:${t.x}:${t.y}`).join('|');
  const first = nodes.get(targets[0].id);
  const previous = cache.get(container);
  if (previous?.signature === signature && previous.first === first) return;
  cache.set(container, { signature, first });
  container.querySelectorAll('.ch3-hotspot-lines,.ch3-anchor-pin').forEach(n => n.remove());
  const svg = document.createElementNS(SVG, 'svg');
  svg.classList.add('ch3-hotspot-lines');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  container.prepend(svg);
  const occupied = [];
  for (const target of targets) {
    const button = nodes.get(target.id);
    if (!button) continue;
    const label = button.querySelector('span');
    const labelWidth = Math.min(width < 520 ? 116 : 170, Math.max(52, label?.getBoundingClientRect().width || 78));
    const half = Math.max(22, labelWidth / 2);
    const ax = target.x / 768 * width, ay = target.y / 432 * height;
    const minY = Math.min(45, Math.max(23, height * .19));
    const maxY = Math.max(minY, height - 48);
    const box = (x, y) => ({ left: x - half, right: x + half, top: y - 22, bottom: y + 43 });
    const candidates = [[0, 0]];
    for (let ring = 1; ring <= 5; ring++) {
      const dx = (labelWidth + 12) * ring, dy = 74 * ring;
      candidates.push([dx, 0], [-dx, 0], [0, -dy], [0, dy], [dx, -dy], [-dx, -dy], [dx, dy], [-dx, dy]);
    }
    // A grid fallback gives densely clustered objects an unambiguous target.
    for (let y = minY; y <= maxY; y += 74) {
      for (let x = half + 6; x <= width - half - 6; x += labelWidth + 12) candidates.push([x - ax, y - ay]);
    }
    let placed = null;
    for (const [dx, dy] of candidates) {
      const x = clamp(ax + dx, half + 5, width - half - 5);
      const y = clamp(ay + dy, minY, maxY);
      const bounds = box(x, y);
      if (!occupied.some(other => intersects(bounds, other))) { placed = { x, y, bounds }; break; }
    }
    placed ??= { x: clamp(ax, 27, width - 27), y: clamp(ay, minY, maxY) };
    occupied.push(placed.bounds || box(placed.x, placed.y));
    button.style.left = `${placed.x}px`;
    button.style.top = `${placed.y}px`;
    button.dataset.anchorX = String(target.x);
    button.dataset.anchorY = String(target.y);
    const moved = Math.hypot(placed.x - ax, placed.y - ay) > 9;
    button.classList.toggle('displaced', moved);
    if (moved) {
      const line = document.createElementNS(SVG, 'line');
      line.setAttribute('x1', String(ax)); line.setAttribute('y1', String(ay));
      line.setAttribute('x2', String(placed.x)); line.setAttribute('y2', String(placed.y));
      svg.append(line);
      const pin = document.createElement('i');
      pin.className = 'ch3-anchor-pin'; pin.setAttribute('aria-hidden', 'true');
      pin.style.left = `${ax}px`; pin.style.top = `${ay}px`;
      container.append(pin);
    }
  }
}
