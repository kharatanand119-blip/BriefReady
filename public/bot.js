// BriefReady guide bot. Add to index.html before </body>:  <script src="/bot.js" defer></script>
(() => {
  // Stops in page order: [element, message]. Stops that are not on screen yet are skipped.
  const STOPS = [
    ['.hero-primary', 'Hi, I’m Briefy! I’ll show you around. Press Next, or just scroll.'],
    ['#request', 'Paste a client email or rough idea in this box.'],
    ['#analyze', 'Then press here to analyse it.'],
    ['#copyBrief', 'Your brief is ready. Copy it here.'],
    ['[data-tab="questions"]', 'Open this to see what to ask your client.'],
    ['#how-it-works h2', 'Here is how it works, in three steps.'],
    ['#features h2', 'These labels keep facts and guesses apart.'],
    ['#example .example-head a', 'This example shows a messy email turned into a brief.'],
    ['.site-footer div a', 'That’s the tour! Press here to start your own brief.']
  ];
  const W = 40, H = 46, JUMP_MS = 750;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // gentle glide, no bounce
  const style = document.createElement('style');
  style.textContent = `
    .bb{position:absolute;left:0;top:0;width:${W}px;height:${H}px;z-index:6}
    .bb-bot{display:block;width:${W}px;height:${H}px;padding:0;border:0;background:none;cursor:pointer;transform-origin:50% 100%;transition:transform .12s}
    .bb-bot svg{display:block;overflow:visible}
    .bb-air .bb-bot{transform:scale(.9,1.12)}
    .bb-land .bb-bot{animation:bb-land .3s}
    @keyframes bb-land{40%{transform:scale(1.2,.8)}70%{transform:scale(.95,1.06)}}
    .bb-say{position:absolute;bottom:${H + 8}px;width:220px;background:#111827;color:#fff;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.45;box-shadow:0 6px 18px #0003}
    .bb-below .bb-say{bottom:auto;top:${H + 8}px}
    .bb-say div{display:flex;justify-content:space-between;margin-top:8px}
    .bb-say button{border:0;border-radius:8px;padding:4px 10px;background:#374151;color:#fff;font-size:12px}
    .bb-say .bb-next{background:#2864e8}
    @media (prefers-reduced-motion:reduce){.bb-land .bb-bot{animation:none}.bb-air .bb-bot{transform:none}}`;
  document.head.append(style);

  const bot = document.createElement('div');
  bot.className = 'bb';
  bot.innerHTML = `<div class="bb-say" role="status" hidden><span></span><div><button type="button" class="bb-close">Hide</button><button type="button" class="bb-next">Next</button></div></div>
    <button type="button" class="bb-bot" aria-label="Show or hide the guide"><svg width="40" height="46" viewBox="0 0 40 46" aria-hidden="true">
    <path d="M20 9V3" stroke="#111827" stroke-width="2"/><circle cx="20" cy="3" r="3" fill="#f59e0b"/>
    <rect x="5" y="9" width="30" height="22" rx="9" fill="#2864e8"/><rect x="9" y="13" width="22" height="13" rx="6" fill="#fff"/>
    <circle cx="16" cy="19.5" r="2.6" fill="#111827"/><circle cx="24" cy="19.5" r="2.6" fill="#111827"/>
    <rect x="12" y="31" width="16" height="9" rx="4" fill="#1d4ed8"/>
    <path d="M15 40v5M25 40v5" stroke="#111827" stroke-width="4" stroke-linecap="round"/></svg></button>`;
  document.body.append(bot);
  const say = bot.querySelector('.bb-say'), text = say.querySelector('span'), next = say.querySelector('.bb-next');

  let current = null, jump = null, pos = null, wanted = null, wantedAt = 0, held = null, muted = false;
  const find = () => STOPS.map(([selector, message]) => ({ el: document.querySelector(selector), message }))
    .filter(s => s.el && s.el.getClientRects().length);
  const headerBottom = () => Math.max(0, document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0);

  // Where the bot sits on an element, in viewport coordinates.
  function perch(el) {
    const r = el.getBoundingClientRect();
    const x = el.tagName === 'H2' ? r.left + r.width / 2 - W / 2 : r.right - W - 4;
    return { x: Math.max(4, Math.min(x, document.documentElement.clientWidth - W - 4)), y: r.top - H + 4 };
  }
  function showMessage() {
    const stops = find(), i = stops.findIndex(s => s.el === current);
    if (i < 0) return;
    text.textContent = stops[i].message;
    next.textContent = i === stops.length - 1 ? 'Back to top' : 'Next';
    say.hidden = muted;
    const p = perch(current), width = document.documentElement.clientWidth;
    say.style.left = `${Math.max(8, Math.min(p.x - 180, width - 228)) - p.x}px`;
    bot.classList.toggle('bb-below', p.y - say.offsetHeight - 8 < headerBottom());
  }
  bot.querySelector('.bb-bot').onclick = () => { muted = !say.hidden; showMessage(); };
  say.querySelector('.bb-close').onclick = () => { muted = true; say.hidden = true; };
  next.onclick = () => {
    const stops = find(), i = stops.findIndex(s => s.el === current);
    held = stops[(i + 1) % stops.length].el; // stay on this stop until the visitor scrolls
    const top = held.getBoundingClientRect().top + scrollY - innerHeight * 0.45;
    scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
  };
  for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) {
    addEventListener(type, e => { if (!bot.contains(e.target)) held = null; }, { passive: true });
  }

  function frame(now) {
    const stops = find(), header = headerBottom();
    // First stop that is fully on screen; if none is, stay where we are.
    const onScreen = stops.find(s => { const y = perch(s.el).y; return y >= header - 8 && y + H < innerHeight; });
    const choice = (held && held.getClientRects().length && held) || onScreen?.el
      || (current?.getClientRects().length ? current : stops[0]?.el);
    if (choice !== wanted) { wanted = choice; wantedAt = now; }

    // Wait a moment so fast scrolling does not make the bot flicker between stops.
    if (wanted && wanted !== current && !jump && (!current || now - wantedAt > 180)) {
      current = wanted;
      say.hidden = true;
      if (pos) {
        jump = { from: { x: pos.x, y: pos.y - scrollY }, start: now };
        // If the old seat is far off screen, leap in from just past the edge.
        jump.from.y = Math.max(-H, Math.min(jump.from.y, innerHeight));
        bot.classList.remove('bb-land');
        bot.classList.add('bb-air');
      } else {
        pos = { x: perch(current).x, y: perch(current).y + scrollY };
        showMessage();
      }
    }

    if (current?.getClientRects().length) {
      const to = perch(current);
      let x = to.x, y = to.y;
      if (jump) {
        const t = Math.min((now - jump.start) / JUMP_MS, 1);
        const ease = t * t * (3 - 2 * t);
        x = jump.from.x + (to.x - jump.from.x) * ease;
        y = jump.from.y + (to.y - jump.from.y) * ease - (calm ? 0 : Math.sin(Math.PI * t) * 110);
        if (t === 1) {
          jump = null;
          bot.classList.remove('bb-air');
          bot.classList.add('bb-land');
          showMessage();
        }
      }
      // Page coordinates: the browser scrolls the bot together with its button.
      pos = { x, y: y + scrollY };  
      bot.style.transform = `translate(${pos.x}px,${pos.y}px)`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();