// Animatsion odamchalar (old tomondan ko'rinish) va sahna rekvizitlari.
// Hammasi deterministik: render(t) har kadrda CH.update(t) ni chaqiradi.
// Sahna JSON:  {"type":"char", "actors":[{x, look, s, keys:[{t, arms, to, wd, phone, prot, shake, face, drop, lean, tilt, wig}]}],
//               "props":[{type:'badge'|'text'|'arrow'|'sun'|'tripod'|'waves'|'preview', ...}]}
window.CH = (() => {
  const SK = '#f2c29b', DARK = '#1b1b1f', PANTS = '#3a4b80', SHOE = '#f4efe6';
  const UP = 92, FORE = 88, THIGH = 128, SHIN = 124, HIPY = 410, GROUND = 662;
  const SH = { A: [150, 230], B: [250, 230] }, HIP = { A: [183, HIPY], B: [217, HIPY] };
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const ups = [];
  let theme = { acc: '#ffb23f', acc2: '#ff5d3a' };

  function ik(S, T, a, b, pref, side) {
    const dx = T[0] - S[0], dy = T[1] - S[1];
    const d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 1, a + b - .5);
    const phi = Math.atan2(dy, dx), al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    const c = [phi + al, phi - al].map(u => ({ u, E: [S[0] + a * Math.cos(u), S[1] + a * Math.sin(u)] }));
    let k;
    if (pref === 'down') k = c[0].E[1] >= c[1].E[1] ? 0 : 1;
    else if (pref === 'up') k = c[0].E[1] <= c[1].E[1] ? 0 : 1;
    else k = side * c[0].E[0] >= side * c[1].E[0] ? 0 : 1;
    const { u, E } = c[k];
    let r = Math.atan2(T[1] - E[1], T[0] - E[0]) - u;
    while (r > Math.PI) r -= TAU; while (r < -Math.PI) r += TAU;
    return [u, r];
  }
  const normA = u => ((u % TAU) + TAU) % TAU;               // chap qo'l: tashqariga (180°) orqali aylansin
  const normB = u => Math.atan2(Math.sin(u), Math.cos(u));   // o'ng qo'l: 0° orqali

  // Qo'l holatlari: kaft nishonlari (tana koordinatalarida) + tirsak yo'nalishi
  const DOWN = { A: [[142, 404], 'out'], B: [[258, 404], 'out'] };
  const P = {
    down: {}, hold: { A: [[194, 296], 'down'], B: [[206, 296], 'down'] },
    high: { A: [[193, 158], 'down'], B: [[207, 158], 'down'] },
    above: { A: [[192, 34], 'down'], B: [[208, 34], 'down'] },
    low: { A: [[190, 352], 'out'], B: [[210, 352], 'out'] },
    one: { B: [[428, 212], 'out'] }, selfie: { B: [[345, 72], 'out'] },
    point: { B: [[432, 236], 'out'] }, wave: { B: [[318, 78], 'out'] },
    pose: { A: [[170, 378], 'out'], B: [[300, 92], 'out'] },
    hips: { A: [[170, 378], 'out'], B: [[230, 378], 'out'] },
    think: { A: [[205, 325], 'down'], B: [[212, 190], 'down'] },
    shrug: { A: [[72, 246], 'down'], B: [[328, 246], 'down'] },
    yay: { A: [[88, 70], 'out'], B: [[312, 70], 'out'] },
    wipe: { A: [[186, 300], 'down'], B: [[216, 322], 'down'] },
    reach: { A: 'down', B: [[300, 360], 'out'] },
    mic: { A: [[194, 290], 'down'], B: [[206, 290], 'down'] },
  };
  const ANG = {};
  for (const [n, p] of Object.entries(P)) {
    const a = p.A && p.A !== 'down' ? p.A : DOWN.A, b = p.B && p.B !== 'down' ? p.B : DOWN.B;
    const A = ik(SH.A, a[0], UP, FORE, a[1], -1), B = ik(SH.B, b[0], UP, FORE, b[1], 1);
    ANG[n] = [normA(A[0]), A[1], normB(B[0]), B[1]];
  }

  // keys -> raqamli trek: har kalit o'z vaqtidan boshlab qiymatga silliq o'tadi
  function track(keys, get, def, tr = .45) {
    const ks = keys.filter(k => get(k) !== undefined).map(k => ({ t: k.t, v: get(k), tr: k.tr || tr }));
    return t => { let v = def; for (const k of ks) { if (t < k.t) break; v = v + (k.v - v) * ease(clamp((t - k.t) / k.tr)); } return v; };
  }
  function disc(keys, get, def) {
    const ks = keys.filter(k => get(k) !== undefined);
    return t => { let v = def; for (const k of ks) { if (t < k.t) break; v = get(k); } return v; };
  }
  const col = c => c === 'acc' ? theme.acc : c === 'acc2' ? theme.acc2 : c;
  const LOOKS = {
    me: { shirt: 'acc', hair: 'short', cap: 'acc2' },
    model: { shirt: '#e9e4da', hair: 'long' },
    friend: { shirt: '#5b8cff', hair: 'short' },
  };
  const MOUTH = {
    smile: ['M178 164 Q200 186 222 164', 'none'], grin: ['M176 160 Q200 198 224 160 Z', DARK],
    wow: ['M200 158 a10 13 0 1 0 0.1 0', DARK], sad: ['M180 180 Q200 160 220 180', 'none'], flat: ['M184 172 L216 172', 'none'],
  };

  function actorSVG(id, a) {
    const L = Object.assign({}, LOOKS[a.look || 'me'], a.lookx || {});
    const shirt = col(L.shirt);
    const hairBack = L.hair === 'long' ? `<path d="M120 122 Q118 40 200 42 Q282 40 280 122 L292 318 Q200 340 108 318 Z" fill="#3b2416"/>` : '';
    const hairFront = L.hair === 'long'
      ? `<path d="M128 128 Q124 50 200 48 Q276 50 272 128 Q262 84 236 78 Q206 108 150 104 Q134 112 128 128Z" fill="#3b2416"/>`
      : `<path d="M128 120 Q126 52 200 50 Q276 52 272 120 Q258 92 230 90 Q214 104 186 96 Q160 92 140 112 Z" fill="#2a1c14"/>`;
    const cap = L.cap ? `<path d="M126 104 Q130 40 200 38 Q270 40 274 104 Q200 86 126 104Z" fill="${col(L.cap)}"/>
      <path d="M232 96 Q300 92 318 108 Q290 112 236 106Z" fill="${col(L.cap)}" opacity=".85"/><circle cx="200" cy="42" r="7" fill="${col(L.cap)}"/>` : '';
    const arm = s => `<line class="u${s}" stroke="${shirt}" stroke-width="30" stroke-linecap="round"/>
      <line class="f${s}" stroke="${shirt}" stroke-width="27" stroke-linecap="round"/><circle class="h${s}" r="16" fill="${SK}"/>`;
    return `<g id="${id}">
      <ellipse cx="200" cy="${GROUND + 12}" rx="120" ry="16" fill="#000" opacity=".35"/>
      <polyline class="lA" fill="none" stroke="${PANTS}" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline class="lB" fill="none" stroke="${PANTS}" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse class="sA" rx="32" ry="17" fill="${SHOE}"/><ellipse class="sB" rx="32" ry="17" fill="${SHOE}"/>
      <g class="torso">${hairBack}
        <path d="M136 222 Q200 192 264 222 L274 426 Q200 446 126 426Z" fill="${shirt}"/>
        <path d="M158 334 h84 l12 70 h-108z" fill="#000" opacity=".12"/>
        <path d="M150 220 Q200 252 250 220" stroke="#000" stroke-opacity=".18" fill="none" stroke-width="7"/>
        <line x1="186" y1="236" x2="184" y2="290" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>
        <line x1="214" y1="236" x2="216" y2="290" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>
        <g class="head">
          <rect x="184" y="178" width="32" height="36" fill="${SK}"/>
          <circle cx="129" cy="136" r="14" fill="${SK}"/><circle cx="271" cy="136" r="14" fill="${SK}"/>
          <circle cx="200" cy="128" r="72" fill="${SK}"/>${hairFront}${cap}
          <ellipse class="eA" cx="176" cy="134" rx="8" ry="11" fill="${DARK}"/><ellipse class="eB" cx="224" cy="134" rx="8" ry="11" fill="${DARK}"/>
          <circle cx="158" cy="160" r="11" fill="#ff6b6b" opacity=".35"/><circle cx="242" cy="160" r="11" fill="#ff6b6b" opacity=".35"/>
          <path class="mouth" stroke="${DARK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
        ${arm('A')}${arm('B')}
        <g class="phone">
          <g class="pb"><rect x="-31" y="-60" width="62" height="120" rx="13" fill="#1d1d23" stroke="#6a6a73" stroke-width="3"/>
            <rect x="-25" y="-54" width="34" height="34" rx="9" fill="#33333b"/>
            <circle cx="-16" cy="-45" r="6.5" fill="#0b0b0e" stroke="#888" stroke-width="2"/><circle cx="0" cy="-45" r="6.5" fill="#0b0b0e" stroke="#888" stroke-width="2"/>
            <circle cx="-16" cy="-29" r="6.5" fill="#0b0b0e" stroke="#888" stroke-width="2"/><circle cx="0" cy="-29" r="3.5" fill="#fff3b0"/></g>
          <g class="ps"><rect x="-31" y="-60" width="62" height="120" rx="13" fill="#111" stroke="#6a6a73" stroke-width="3"/>
            <rect x="-25" y="-53" width="50" height="106" rx="8" fill="${theme.acc}" opacity=".9"/>
            <circle cx="0" cy="36" r="9" fill="#ff3b30"/></g>
        </g>
      </g></g>`;
  }

  function mountActor(root, a, start) {
    const g = root.querySelector('#' + a.id), K = (a.keys || []).slice().sort((p, q) => p.t - q.t);
    const q = c => g.querySelector('.' + c);
    const el = { lA: q('lA'), lB: q('lB'), sA: q('sA'), sB: q('sB'), torso: q('torso'), head: q('head'), eA: q('eA'), eB: q('eB'),
      mouth: q('mouth'), uA: q('uA'), fA: q('fA'), hA: q('hA'), uB: q('uB'), fB: q('fB'), hB: q('hB'), phone: q('phone'), pb: q('pb'), ps: q('ps') };
    const first = ANG[K.find(k => k.arms)?.arms || 'down'] || ANG.down;
    const arm = K.map(k => Object.assign({}, k, { _a: k.arms ? ANG[k.arms] : undefined }));
    const tr = [0, 1, 2, 3].map(i => track(arm, k => k._a ? k._a[i] : undefined, first[i]));
    const swing = track(K, k => k.arms ? (k.arms === 'down' ? 1 : 0) : undefined, 1);
    const drop = track(K, k => k.drop, 0), lean = track(K, k => k.lean, 0), tilt = track(K, k => k.tilt, 0);
    const prot = track(K, k => k.prot, 0), shake = track(K, k => k.shake, 0), wig = track(K, k => k.wig, 0), wigA = track(K, k => k.wigA, 0);
    const op = track(K, k => k.op, a.op != null ? a.op : 1, .3);
    const phone = disc(K, k => k.phone, null), pface = disc(K, k => k.pface, 'back'), face = disc(K, k => k.face, 'smile');
    // yurish: {to, wd}
    let x = a.x; const moves = [];
    for (const k of K) if (k.to != null) { const wd = k.wd || Math.max(.5, Math.abs(k.to - x) / 300); moves.push({ t0: k.t, t1: k.t + wd, x0: x, x1: k.to, hz: k.hz || 2.2 }); x = k.to; }
    const s = a.s || 1.08, gy = a.y || 870;
    const setL = (e, x1, y1, x2, y2) => { e.setAttribute('x1', x1); e.setAttribute('y1', y1); e.setAttribute('x2', x2); e.setAttribute('y2', y2); };
    ups.push(T => {
      const t = T - start;
      let X = a.x, ph = 0, walking = false;
      for (const m of moves) {
        if (t >= m.t1) X = m.x1;
        else if (t >= m.t0) { const p = (t - m.t0) / (m.t1 - m.t0); X = m.x0 + (m.x1 - m.x0) * (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2); ph = (t - m.t0) * m.hz * TAU; walking = true; }
      }
      const sn = Math.sin(ph), lift = walking ? 36 : 0, bob = walking ? Math.abs(sn) * 7 : 0;
      const d = drop(t), hipY = HIPY + d - bob, spread = d * .35;
      g.setAttribute('transform', `translate(${X - 200 * s} ${gy - (GROUND + 12) * s}) scale(${s})`);
      g.style.opacity = op(t);
      for (const [S, side, lf] of [['A', -1, Math.max(0, sn) * lift], ['B', 1, Math.max(0, -sn) * lift]]) {
        const H = [HIP[S][0], hipY], F = [HIP[S][0] + side * (spread + 4), GROUND - lf];
        const [u, r] = ik(H, F, THIGH, SHIN, 'out', side);
        const Kx = H[0] + THIGH * Math.cos(u), Ky = H[1] + THIGH * Math.sin(u);
        el['l' + S].setAttribute('points', `${H[0]},${H[1]} ${Kx},${Ky} ${F[0]},${F[1]}`);
        el['s' + S].setAttribute('cx', F[0] + side * 10); el['s' + S].setAttribute('cy', F[1] + 10);
      }
      el.torso.setAttribute('transform', `translate(0 ${d - bob}) rotate(${lean(t)} 200 ${HIPY})`);
      el.head.setAttribute('transform', `rotate(${tilt(t)} 200 210)`);
      const bl = (t + (a.x % 7) * .37) % 3.3 > 3.15 ? 1.5 : 11;
      el.eA.setAttribute('ry', bl); el.eB.setAttribute('ry', bl);
      const m = MOUTH[face(t)] || MOUTH.smile; el.mouth.setAttribute('d', m[0]); el.mouth.setAttribute('fill', m[1]);
      const sw = walking ? swing(t) * .22 * sn : 0, w = wig(t) * .45 * Math.sin(t * TAU * 3.5), wa = wigA(t) * .45 * Math.sin(t * TAU * 3.5);
      const ang = [tr[0](t) + sw, tr[1](t) + wa, tr[2](t) + sw, tr[3](t) + w], hands = {};
      [['A', 0], ['B', 2]].forEach(([S, i]) => {
        const Sh = SH[S], u = ang[i], f = u + ang[i + 1];
        const E = [Sh[0] + UP * Math.cos(u), Sh[1] + UP * Math.sin(u)], Hn = [E[0] + FORE * Math.cos(f), E[1] + FORE * Math.sin(f)];
        setL(el['u' + S], Sh[0], Sh[1], E[0], E[1]); setL(el['f' + S], E[0], E[1], Hn[0], Hn[1]);
        el['h' + S].setAttribute('cx', Hn[0]); el['h' + S].setAttribute('cy', Hn[1]); hands[S] = Hn;
      });
      const p = phone(t);
      if (!p) el.phone.setAttribute('display', 'none');
      else {
        const H = p === 'both' ? [(hands.A[0] + hands.B[0]) / 2, (hands.A[1] + hands.B[1]) / 2 - 22] : [hands[p][0], hands[p][1] - 34];
        const sh = shake(t), jx = sh * (Math.sin(t * 41) + Math.sin(t * 67)) * 6, jy = sh * Math.sin(t * 53) * 6, jr = sh * Math.sin(t * 47) * 7;
        el.phone.setAttribute('display', 'inline');
        el.phone.setAttribute('transform', `translate(${H[0] + jx} ${H[1] + jy}) rotate(${prot(t) + jr})`);
        const scr = pface(t) === 'screen'; el.pb.setAttribute('display', scr ? 'none' : 'inline'); el.ps.setAttribute('display', scr ? 'inline' : 'none');
      }
    });
  }

  // "Kamera nima ko'ryapti" oynasi
  function previewSVG(id, p) {
    const { x, y, w, h } = p, cx = w / 2, cy = h / 2;
    return `<g id="${id}w" class="a pop" style="--d:${p.t || 0};transform-box:fill-box;transform-origin:center">
      <g transform="translate(${x - w / 2} ${y - h / 2})">
      <defs><clipPath id="${id}c"><rect width="${w}" height="${h}" rx="22"/></clipPath>
        <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3d7a"/><stop offset=".7" stop-color="${theme.acc2}"/></linearGradient>
        <filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur class="pblur" stdDeviation="0"/></filter></defs>
      <g clip-path="url(#${id}c)"><rect width="${w}" height="${h}" fill="#000"/>
        <g id="${id}" filter="url(#${id}f)">
          <rect x="${-w * .5}" y="${-h * .5}" width="${w * 2}" height="${h * 2}" fill="url(#${id}g)"/>
          <circle cx="${w * .74}" cy="${h * .3}" r="${Math.min(w, h) * .1}" fill="${theme.acc}"/>
          <path d="M${-w * .5} ${h * .72} L${w * .18} ${h * .38} L${w * .42} ${h * .6} L${w * .66} ${h * .42} L${w * 1.5} ${h * .76} V${h * 1.5} H${-w * .5}Z" fill="#17142a"/>
          <rect x="${-w * .5}" y="${h * .76}" width="${w * 2}" height="${h}" fill="#0f0d1c"/>
          <g transform="translate(${w * .4} ${h * .5}) scale(${h / 420})"><circle cx="0" cy="40" r="36" fill="${SK}"/>
            <path d="M-50 90 Q0 70 50 90 L56 230 H-56Z" fill="${theme.acc}"/><rect x="-44" y="225" width="36" height="110" rx="16" fill="${PANTS}"/><rect x="8" y="225" width="36" height="110" rx="16" fill="${PANTS}"/></g>
        </g>
        <rect class="pdark" width="${w}" height="${h}" fill="#000" opacity="0"/>
        <g class="psmudge" opacity="0" filter="url(#${id}f2)"><ellipse cx="${w * .35}" cy="${h * .4}" rx="${w * .3}" ry="${h * .22}" fill="#fff" opacity=".45"/><ellipse cx="${w * .7}" cy="${h * .62}" rx="${w * .25}" ry="${h * .2}" fill="#fff" opacity=".35"/></g>
        ${p.grid ? [1, 2].map(i => `<line x1="${w * i / 3}" y1="0" x2="${w * i / 3}" y2="${h}" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><line x1="0" y1="${h * i / 3}" x2="${w}" y2="${h * i / 3}" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`).join('') : ''}
      </g>
      <filter id="${id}f2"><feGaussianBlur stdDeviation="14"/></filter>
      <rect width="${w}" height="${h}" rx="22" fill="none" stroke="#f4efe6" stroke-width="6"/>
      <circle cx="30" cy="30" r="9" fill="#ff3b30"/><text x="46" y="40" font-family="M" font-weight="700" font-size="26" fill="#fff">REC</text>
      ${p.label ? `<text class="plabel" x="${cx}" y="${h + 54}" text-anchor="middle" font-family="M" font-weight="900" font-size="38" fill="#f4efe6">${p.label}</text>` : ''}
      </g></g>`;
  }
  function mountPreview(root, id, p, start) {
    const g = root.querySelector('#' + id), W = root.querySelector('#' + id + 'w');
    const blurEl = root.querySelector(`#${id}f .pblur`), dark = W.querySelector('.pdark'), sm = W.querySelector('.psmudge');
    const K = (p.keys || []).slice().sort((a, b) => a.t - b.t);
    const f = n => track(K, k => k[n], p[n] != null ? p[n] : (n === 'zoom' ? 1 : 0), .6);
    const blur = f('blur'), shake = f('shake'), zoom = f('zoom'), tilt = f('tilt'), dk = f('dark'), smg = f('smudge');
    const lab = disc(K, k => k.label, p.label), lc = disc(K, k => k.lc, '#f4efe6'), labEl = W.querySelector('.plabel');
    const cx = p.w * .4, cy = p.h * .5;
    ups.push(T => {
      const t = T - start, sh = shake(t);
      const jx = sh * (Math.sin(t * 37) + Math.sin(t * 59)) * 9, jy = sh * (Math.sin(t * 43) + Math.cos(t * 71)) * 8, jr = sh * Math.sin(t * 31) * 2.5;
      g.setAttribute('transform', `translate(${cx + jx} ${cy + jy}) rotate(${tilt(t) + jr}) scale(${zoom(t)}) translate(${-cx} ${-cy})`);
      blurEl.setAttribute('stdDeviation', blur(t)); dark.setAttribute('opacity', dk(t)); sm.setAttribute('opacity', smg(t));
      if (labEl) { labEl.textContent = lab(t); labEl.setAttribute('fill', lc(t)); }
    });
  }

  function propSVG(p, i, pre) {
    const d = p.t || 0;
    switch (p.type) {
      case 'badge': {
        const ok = p.kind === 'ok', w = (p.text || '').length * 31 + 120, c = ok ? '#30d158' : p.kind === 'info' ? theme.acc : '#ff453a';
        const ic = ok ? `<path d="M-12 1 L-3 10 L13 -8" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
          : p.kind === 'info' ? `<text y="12" text-anchor="middle" font-family="M" font-weight="900" font-size="34" fill="${c}">!</text>`
          : `<path d="M-9 -9 L9 9 M9 -9 L-9 9" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`;
        return `<g class="a pop" style="--d:${d};transform-box:fill-box;transform-origin:center"><g transform="translate(${p.x - w / 2} ${p.y})">
          <rect y="-40" width="${w}" height="80" rx="40" fill="${c}"/><g transform="translate(42 0)"><circle r="25" fill="#fff"/>${ic}</g>
          <text x="${(w + 60) / 2}" y="14" text-anchor="middle" font-family="M" font-weight="900" font-size="40" fill="${ok || p.kind !== 'info' ? '#fff' : '#111'}">${p.text || ''}</text></g></g>`;
      }
      case 'text': return `<text class="a ${p.anim || 'fade'}" style="--d:${d};transform-box:fill-box;transform-origin:center" x="${p.x}" y="${p.y}" text-anchor="middle" font-family="${p.font || 'M'}" font-weight="900" font-size="${p.size || 44}" fill="${col(p.color || '#f4efe6')}">${p.text}</text>`;
      case 'arrow': {
        const [x1, y1] = p.from, [x2, y2] = p.to, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, len = Math.hypot(x2 - x1, y2 - y1);
        const cx = mx - (y2 - y1) / len * (p.curve || 0), cy = my + (x2 - x1) / len * (p.curve || 0);
        const an = Math.atan2(y2 - cy, x2 - cx), hs = 30, c = col(p.color || 'acc');
        const hp = [[x2, y2], [x2 - hs * Math.cos(an - .5), y2 - hs * Math.sin(an - .5)], [x2 - hs * Math.cos(an + .5), y2 - hs * Math.sin(an + .5)]];
        return `<path class="a" style="--d:${d};animation-name:draw;animation-duration:.6s;stroke-dasharray:2200;stroke-dashoffset:2200" d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round" ${p.dash ? '' : ''}/>
          <polygon class="a fade" style="--d:${d + .5}" points="${hp.map(q => q.join(',')).join(' ')}" fill="${c}"/>`;
      }
      case 'sun': return `<g class="a pop" style="--d:${d};transform-box:fill-box;transform-origin:center">
          <circle cx="${p.x}" cy="${p.y}" r="${(p.r || 70) * 1.9}" fill="${theme.acc}" opacity=".15"/>
          <g class="a rays" style="--d:0;animation-duration:12s;transform-box:view-box;transform-origin:${p.x}px ${p.y}px">${Array.from({ length: 12 }, (_, k) => `<rect transform="rotate(${k * 30} ${p.x} ${p.y})" x="${p.x - 9}" y="${p.y - (p.r || 70) * 1.7}" width="18" height="${(p.r || 70) * .45}" rx="9" fill="${theme.acc}"/>`).join('')}</g>
          <circle cx="${p.x}" cy="${p.y}" r="${p.r || 70}" fill="${theme.acc}"/></g>`;
      case 'tripod': {
        const { x, y } = p, hh = p.h || 300;
        return `<g class="a up" style="--d:${d}"><line x1="${x}" y1="${y - hh}" x2="${x - 90}" y2="${y}" stroke="#8a8a93" stroke-width="10" stroke-linecap="round"/>
          <line x1="${x}" y1="${y - hh}" x2="${x + 90}" y2="${y}" stroke="#8a8a93" stroke-width="10" stroke-linecap="round"/>
          <line x1="${x}" y1="${y - hh}" x2="${x}" y2="${y}" stroke="#6a6a73" stroke-width="10" stroke-linecap="round"/>
          <rect x="${x - 26}" y="${y - hh - 22}" width="52" height="26" rx="6" fill="#55555e"/>
          <g transform="translate(${x} ${y - hh - 82})"><rect x="-34" y="-62" width="68" height="124" rx="13" fill="#111" stroke="#6a6a73" stroke-width="3"/>
          <rect x="-27" y="-55" width="54" height="110" rx="8" fill="${theme.acc}" opacity=".9"/><circle class="a blinkr" style="--d:0" cx="0" cy="36" r="10" fill="#ff3b30"/></g></g>`;
      }
      case 'waves': return `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot || 0})">${[0, 1, 2].map(k => `<path class="a wv" style="--d:${d + k * .25}" d="M${30 + k * 26} -${24 + k * 16} Q${50 + k * 30} 0 ${30 + k * 26} ${24 + k * 16}" fill="none" stroke="${col(p.color || 'acc')}" stroke-width="8" stroke-linecap="round"/>`).join('')}</g>`;
      case 'preview': return previewSVG(pre + 'pv' + i, p);
    }
    return '';
  }

  return {
    setTheme(th) { theme = th; },
    // Sahna ichiga 1080x800 lik SVG sahnani quradi va odamchalarni ro'yxatga oladi
    mount(el, s, start, idx) {
      const host = el.querySelector('.stagewrap'); if (!host) return;
      const pre = 's' + idx;
      const props = s.props || [], back = props.filter(p => p.layer === 'back' || p.type === 'sun' || p.type === 'tripod'), front = props.filter(p => !back.includes(p));
      const actors = (s.actors || []).map((a, i) => Object.assign({ id: `${pre}a${i}` }, a));
      host.innerHTML = `<svg class="stage" viewBox="0 0 1080 900" width="1080" height="900">
        <line x1="60" y1="882" x2="1020" y2="882" stroke="#f4efe6" stroke-opacity=".12" stroke-width="4" stroke-linecap="round"/>
        ${back.map(p => propSVG(p, props.indexOf(p), pre)).join('')}
        ${actors.map(a => actorSVG(a.id, a)).join('')}
        ${front.map(p => propSVG(p, props.indexOf(p), pre)).join('')}</svg>`;
      actors.forEach(a => mountActor(host, a, start));
      props.forEach((p, i) => { if (p.type === 'preview') mountPreview(host, pre + 'pv' + i, p, start); });
    },
    update(t) { for (const u of ups) u(t); },
  };
})();
