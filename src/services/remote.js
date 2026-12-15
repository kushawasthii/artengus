// Arrow navigation for a directional pad. Native fields and media controls keep their keys.
export function directionalNavigation(event) {
  const direction = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[
    event.key
  ];
  if (
    !direction ||
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return;
  const from = document.activeElement;
  if (from?.closest('input,textarea,select,video,[contenteditable],.native,.hero-carousel-controls'))
    return;
  const root = document.querySelector('dialog[open],.player-overlay,.modal-overlay') || document;
  const options = [
    ...root.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"],summary,input,select'),
  ].filter(
    (el) =>
      el !== from &&
      !el.closest('[inert],[hidden]') &&
      el.getClientRects().length &&
      el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false,
  );
  let best = null,
    cost = Infinity;
  const [dx, dy] = direction;
  const origin = from.getBoundingClientRect();
  for (const el of options) {
    const box = el.getBoundingClientRect();
    const x = box.left + box.width / 2,
      y = box.top + box.height / 2;
    if (from === document.body) {
      if (x > 0 && x < innerWidth && y > 0 && y < innerHeight) {
        best = el;
        break;
      }
      continue;
    }
    const along = dx * (x - origin.left - origin.width / 2) + dy * (y - origin.top - origin.height / 2);
    if (along <= 2) continue;
    const across = dx
      ? Math.abs(y - origin.top - origin.height / 2)
      : Math.abs(x - origin.left - origin.width / 2);
    const score = along + across * 3;
    if (score < cost) {
      best = el;
      cost = score;
    }
  }
  if (best) {
    event.preventDefault();
    best.focus({ preventScroll: true });
    best.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }
}
