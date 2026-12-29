// BriefReady guide bot
(() => {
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
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const style = document.createElement('style');

  style.textContent = `
    .bb {
      position:absolute;
      left:0;
      top:0;
      width:${W}px;
      height:${H}px;
      z-index:6;
    }

    .bb-bot {
      display:block;
      width:${W}px;
      height:${H}px;
      padding:0;
      border:0;
      background:none;
      cursor:pointer;
      transform-origin:50% 100%;
      transition:transform .12s;
    }

    .bb-bot svg {
      display:block;
      overflow:visible;
    }

    .bb-air .bb-bot {
      transform:scale(.9,1.12);
    }

    .bb-land .bb-bot {
      animation:bb-land .3s;
    }

    @keyframes bb-land {
      40% {transform:scale(1.2,.8)}
      70% {transform:scale(.95,1.06)}
    }

    /* Eyes follow cursor */
    .bb-pupil {
      transition:transform .08s ease-out;
    }

    /* Right hand: down normally, raised and waving on hover */
    .bb-wave-arm {
      transform-box:view-box;
      transform-origin:34px 23px;
      transform:rotate(0deg);
    }

    .bb-bot:hover .bb-wave-arm,
    .bb-bot:focus-visible .bb-wave-arm {
      animation:bb-wave .55s ease-in-out infinite;
    }

    @keyframes bb-wave {
      0% {
        transform:rotate(0deg);
      }
      25% {
        transform:rotate(-100deg);
      }
      50% {
        transform:rotate(-65deg);
      }
      75% {
        transform:rotate(-105deg);
      }
      100% {
        transform:rotate(-65deg);
      }
    }

    .bb-say {
      position:absolute;
      bottom:${H + 8}px;
      width:220px;
      background:#111827;
      color:#fff;
      border-radius:12px;
      padding:10px 12px;
      font-size:13px;
      line-height:1.45;
      box-shadow:0 6px 18px #0003;
    }

    .bb-below .bb-say {
      bottom:auto;
      top:${H + 8}px;
    }

    .bb-say div {
      display:flex;
      justify-content:space-between;
      margin-top:8px;
    }

    .bb-say button {
      border:0;
      border-radius:8px;
      padding:4px 10px;
      background:#374151;
      color:#fff;
      font-size:12px;
    }

    .bb-say .bb-next {
      background:#2864e8;
    }

    @media (prefers-reduced-motion:reduce) {
      .bb-land .bb-bot {animation:none}
      .bb-air .bb-bot {transform:none}
    }
  `;

  document.head.append(style);

  const bot = document.createElement('div');
  bot.className = 'bb';

  bot.innerHTML = `
    <div class="bb-say" role="status" hidden>
      <span></span>
      <div>
        <button type="button" class="bb-close">Hide</button>
        <button type="button" class="bb-next">Next</button>
      </div>
    </div>

    <button type="button" class="bb-bot" aria-label="Show or hide the guide">

      <svg width="40" height="46" viewBox="0 0 40 46" aria-hidden="true">

        <!-- Antenna -->
        <path d="M20 9V3" stroke="#111827" stroke-width="2"/>
        <circle cx="20" cy="3" r="3" fill="#f59e0b"/>

        <!-- Head -->
        <rect x="5" y="9" width="30" height="22" rx="9" fill="#2864e8"/>
        <rect x="9" y="13" width="22" height="13" rx="6" fill="#fff"/>

        <!-- Eyes -->
        <circle class="bb-pupil" cx="16" cy="19.5" r="2.6" fill="#111827"/>
        <circle class="bb-pupil" cx="24" cy="19.5" r="2.6" fill="#111827"/>

        <!-- Left arm -->
        <path d="M6 23L2 29"
          stroke="#1d4ed8"
          stroke-width="4"
          stroke-linecap="round"/>

        <circle cx="2" cy="30" r="2.5" fill="#f59e0b"/>

        <!-- Right arm: relaxed normally, waves on hover -->
        <g class="bb-wave-arm">
          <path d="M34 23 L36 29"
            stroke="#1d4ed8"
            stroke-width="4"
            stroke-linecap="round"/>
          <circle cx="36" cy="30" r="3" fill="#f59e0b"/>
        </g>

        <!-- Body -->
        <rect x="12" y="31" width="16" height="9" rx="4" fill="#1d4ed8"/>

        <!-- Legs -->
        <path d="M15 40v5M25 40v5"
          stroke="#111827"
          stroke-width="4"
          stroke-linecap="round"/>

      </svg>
    </button>
  `;

  document.body.append(bot);

  const say = bot.querySelector('.bb-say');
  const text = say.querySelector('span');
  const next = say.querySelector('.bb-next');
  const pupils = bot.querySelectorAll('.bb-pupil');
  const mascot = bot.querySelector('.bb-bot');

  // Eye tracking
  document.addEventListener('pointermove', e => {
    const rect = mascot.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height * 0.42;

    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;

    const angle = Math.atan2(dy, dx);

    const distance = Math.min(
      1.3,
      Math.hypot(dx, dy) / 100
    );

    const moveX = Math.cos(angle) * distance;
    const moveY = Math.sin(angle) * distance;

    pupils.forEach(pupil => {
      pupil.style.transform =
        `translate(${moveX}px, ${moveY}px)`;
    });
  });

  let current = null;
  let jump = null;
  let pos = null;
  let wanted = null;
  let wantedAt = 0;
  let held = null;
  let muted = false;

  const find = () =>
    STOPS.map(([selector, message]) => ({
      el: document.querySelector(selector),
      message
    })).filter(s => s.el && s.el.getClientRects().length);

  const headerBottom = () =>
    Math.max(
      0,
      document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0
    );

  function perch(el) {
    const r = el.getBoundingClientRect();

    const x = el.tagName === 'H2'
      ? r.left + r.width / 2 - W / 2
      : r.right - W - 4;

    return {
      x: Math.max(
        4,
        Math.min(x, document.documentElement.clientWidth - W - 4)
      ),
      y: r.top - H + 4
    };
  }

  function showMessage() {
    const stops = find();
    const i = stops.findIndex(s => s.el === current);

    if (i < 0) return;

    text.textContent = stops[i].message;

    next.textContent =
      i === stops.length - 1 ? 'Back to top' : 'Next';

    say.hidden = muted;

    const p = perch(current);
    const width = document.documentElement.clientWidth;

    say.style.left =
      `${Math.max(8, Math.min(p.x - 180, width - 228)) - p.x}px`;

    bot.classList.toggle(
      'bb-below',
      p.y - say.offsetHeight - 8 < headerBottom()
    );
  }

  mascot.onclick = () => {
    muted = !say.hidden;
    showMessage();
  };

  say.querySelector('.bb-close').onclick = () => {
    muted = true;
    say.hidden = true;
  };

  next.onclick = () => {
    const stops = find();
    const i = stops.findIndex(s => s.el === current);

    if (!stops.length || i < 0) return;

    held = stops[(i + 1) % stops.length].el;

    const top =
      held.getBoundingClientRect().top +
      scrollY -
      innerHeight * 0.45;

    scrollTo({
      top: Math.max(0, top),
      behavior: calm ? 'auto' : 'smooth'
    });
  };

  for (const type of ['wheel', 'touchstart', 'keydown', 'mousedown']) {
    addEventListener(type, e => {
      if (!bot.contains(e.target)) held = null;
    }, { passive: true });
  }

  function frame(now) {
    const stops = find();
    const header = headerBottom();

    const onScreen = stops.find(s => {
      const y = perch(s.el).y;
      return y >= header - 8 && y + H < innerHeight;
    });

    const choice =
      (held && held.getClientRects().length && held) ||
      onScreen?.el ||
      (current?.getClientRects().length ? current : stops[0]?.el);

    if (choice !== wanted) {
      wanted = choice;
      wantedAt = now;
    }

    if (
      wanted &&
      wanted !== current &&
      !jump &&
      (!current || now - wantedAt > 180)
    ) {
      current = wanted;
      say.hidden = true;

      if (pos) {
        jump = {
          from: { x: pos.x, y: pos.y - scrollY },
          start: now
        };

        jump.from.y = Math.max(
          -H,
          Math.min(jump.from.y, innerHeight)
        );

        bot.classList.remove('bb-land');
        bot.classList.add('bb-air');
      } else {
        pos = {
          x: perch(current).x,
          y: perch(current).y + scrollY
        };

        showMessage();
      }
    }

    if (current?.getClientRects().length) {
      const to = perch(current);

      let x = to.x;
      let y = to.y;

      if (jump) {
        const t = Math.min((now - jump.start) / JUMP_MS, 1);
        const ease = t * t * (3 - 2 * t);

        x = jump.from.x + (to.x - jump.from.x) * ease;

        y =
          jump.from.y +
          (to.y - jump.from.y) * ease -
          (calm ? 0 : Math.sin(Math.PI * t) * 110);

        if (t === 1) {
          jump = null;

          bot.classList.remove('bb-air');
          bot.classList.add('bb-land');

          showMessage();
        }
      }

      pos = {
        x,
        y: y + scrollY
      };

      bot.style.transform =
        `translate(${pos.x}px,${pos.y}px)`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();