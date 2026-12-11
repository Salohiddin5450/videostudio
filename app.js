/* Lite Room — photo and video grading in the browser (WebGL). */
(() => {
  'use strict';

  // ---------- Adjustment definitions ----------
  const hueTrack = 'linear-gradient(90deg,#f33,#fb3,#9e3,#3db,#36f,#c3f,#f33)';
  const GROUPS = [
    { name: 'Light', open: true, items: [
      { id: 'exposure', label: 'Exposure', min: -4, max: 4, step: 0.01, def: 0, track: 'linear-gradient(90deg,#111,#eee)' },
      { id: 'contrast', label: 'Contrast', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#777,#888 50%,#111 50%,#fff)' },
      { id: 'highlights', label: 'Highlights', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#666,#ddd)' },
      { id: 'shadows', label: 'Shadows', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#111,#777)' },
      { id: 'whites', label: 'Whites', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#aaa,#fff)' },
      { id: 'blacks', label: 'Blacks', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#000,#555)' },
    ]},
    { name: 'Color', open: true, items: [
      { id: 'temperature', label: 'Temperature', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#3d7bdc,#bbb,#e9a23b)' },
      { id: 'tint', label: 'Tint', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#4fb84a,#bbb,#d54fc4)' },
      { id: 'vibrance', label: 'Vibrance', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#8a8a8a,#c08a6a,#d65a8a)' },
      { id: 'saturation', label: 'Saturation', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#888,#e33,#fc3,#3c6,#39f)' },
    ]},
    { name: 'Split toning', items: [
      { id: 'shHue', label: 'Shadow hue', min: 0, max: 360, def: 210, track: hueTrack, neutral: true },
      { id: 'shAmt', label: 'Shadow amount', min: 0, max: 100, def: 0 },
      { id: 'hiHue', label: 'Highlight hue', min: 0, max: 360, def: 40, track: hueTrack, neutral: true },
      { id: 'hiAmt', label: 'Highlight amount', min: 0, max: 100, def: 0 },
    ]},
    { name: 'Detail', items: [
      { id: 'sharpen', label: 'Sharpen', min: 0, max: 100, def: 0 },
      { id: 'clarity', label: 'Clarity', min: -100, max: 100, def: 0 },
    ]},
    { name: 'Effects', items: [
      { id: 'fade', label: 'Fade', min: 0, max: 100, def: 0, track: 'linear-gradient(90deg,#000,#333)' },
      { id: 'vignette', label: 'Vignette', min: -100, max: 100, def: 0, track: 'linear-gradient(90deg,#000,#888,#fff)' },
      { id: 'grain', label: 'Grain', min: 0, max: 100, def: 0 },
    ]},
  ];
  const DEFS = {};
  GROUPS.forEach(g => g.items.forEach(it => { DEFS[it.id] = it; }));
  const defaults = () => Object.fromEntries(Object.values(DEFS).map(d => [d.id, d.def]));

  const PRESETS = [
    { name: 'Clean', s: {} },
    { name: 'Golden hour', s: { exposure: 0.15, temperature: 38, tint: 6, vibrance: 22, highlights: -25, shadows: 18, hiHue: 38, hiAmt: 22 } },
    { name: 'Cool matte', s: { temperature: -22, contrast: -18, fade: 45, saturation: -15, shHue: 205, shAmt: 30, blacks: 10 } },
    { name: 'Punchy', s: { contrast: 35, vibrance: 40, clarity: 30, sharpen: 25, highlights: -20, shadows: 15, whites: 10, blacks: -10 } },
    { name: 'Teal and amber', s: { shHue: 190, shAmt: 55, hiHue: 32, hiAmt: 40, contrast: 18, saturation: -8, vibrance: 15 } },
    { name: 'Silver mono', s: { saturation: -100, contrast: 30, clarity: 25, grain: 22, vignette: -25 } },
    { name: 'Faded print', s: { fade: 60, contrast: -10, temperature: 15, saturation: -20, grain: 30, hiHue: 50, hiAmt: 15 } },
    { name: 'Night city', s: { exposure: -0.2, temperature: -35, tint: 18, contrast: 25, vibrance: 30, shHue: 235, shAmt: 35, vignette: -35 } },
    { name: 'Bright and airy', s: { exposure: 0.45, contrast: -20, highlights: -30, shadows: 35, temperature: 8, vibrance: -10, fade: 20 } },
  ];

  // ---------- State ----------
  let state = defaults();
  let history = [JSON.stringify(state)];
  let hIndex = 0;
  let previewing = null; // state saved while hovering a preset
  let compare = 'off';
  let splitX = 0.5;
  let holdingBefore = false;
  let media = null; // { kind: 'image'|'video', el, w, h, name }

  const $ = s => document.querySelector(s);
  const canvas = $('#gl');
  const stage = $('#stage');
  const frame = $('#frame');

  // ---------- WebGL ----------
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  if (!gl) { document.body.innerHTML = '<p style="padding:2em">Lite Room needs WebGL, which this browser has turned off.</p>'; return; }
  const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  const VS = `attribute vec2 p; varying vec2 v_uv;
    void main(){ v_uv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;
  const FS = `precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_tex; uniform vec2 u_texel; uniform float u_aspect;
    uniform float u_split, u_seed;
    uniform float u_exposure,u_contrast,u_highlights,u_shadows,u_whites,u_blacks;
    uniform float u_temperature,u_tint,u_vibrance,u_saturation;
    uniform float u_shHue,u_shAmt,u_hiHue,u_hiAmt,u_sharpen,u_clarity,u_fade,u_vignette,u_grain;
    const vec3 LW = vec3(0.2126,0.7152,0.0722);
    float luma(vec3 c){ return dot(c,LW); }
    vec3 tx(vec2 uv){ return texture2D(u_tex, uv).rgb; }
    vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv = v_uv;
      vec3 c = tx(uv);
      if (uv.x < u_split) { gl_FragColor = vec4(c,1.); return; }
      if (u_sharpen > 0.) {
        vec3 b = (tx(uv+vec2(u_texel.x,0.))+tx(uv-vec2(u_texel.x,0.))+tx(uv+vec2(0.,u_texel.y))+tx(uv-vec2(0.,u_texel.y)))*0.25;
        c += (c-b)*u_sharpen*1.6;
      }
      if (u_clarity != 0.) {
        vec2 r = u_texel*10.;
        vec3 b = tx(uv+vec2(r.x,0.))+tx(uv-vec2(r.x,0.))+tx(uv+vec2(0.,r.y))+tx(uv-vec2(0.,r.y))
               + tx(uv+r*0.7)+tx(uv-r*0.7)+tx(uv+vec2(r.x,-r.y)*0.7)+tx(uv+vec2(-r.x,r.y)*0.7);
        b *= 0.125;
        float l = luma(c);
        float mid = 1. - pow(abs(l*2.-1.), 2.);
        c += (c-b)*u_clarity*1.2*mid;
      }
      vec3 lin = pow(max(c,0.), vec3(2.2)) * exp2(u_exposure);
      vec3 wb = vec3(1.+0.3*u_temperature+0.1*u_tint, 1.-0.25*u_tint, 1.-0.3*u_temperature+0.1*u_tint);
      lin *= wb / luma(wb);
      c = pow(max(lin,0.), vec3(1./2.2));
      float bp = -u_blacks*0.12, wp = 1.-u_whites*0.15;
      c = (c-bp)/(wp-bp);
      float l = luma(c);
      float sm = 1.-smoothstep(0.,0.55,l), hm = smoothstep(0.45,1.,l);
      c += u_shadows*0.28*sm + u_highlights*0.3*hm*(u_highlights<0.?min(l,1.):1.);
      c = clamp(c,0.,1.);
      if (u_contrast > 0.) c = mix(c, c*c*(3.-2.*c), u_contrast);
      else c = (c-0.5)*(1.+u_contrast*0.7)+0.5;
      l = luma(c);
      float sat = max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
      c = mix(vec3(l), c, 1.+u_vibrance*(1.-sat)*(u_vibrance>0.?1.2:1.));
      c = mix(vec3(l), c, 1.+u_saturation);
      l = clamp(luma(c),0.,1.);
      c += (hue(u_shHue)-0.5)*u_shAmt*0.35*(1.-l)*(1.-l);
      c += (hue(u_hiHue)-0.5)*u_hiAmt*0.3*l*l;
      c = mix(c, c*0.84+0.1, u_fade);
      vec2 d = (uv-0.5)*vec2(u_aspect,1.);
      float rr = length(d)/length(vec2(u_aspect,1.)*0.5);
      float f = smoothstep(0.35,1.05,rr);
      if (u_vignette < 0.) c *= 1.+u_vignette*f; else c = mix(c, vec3(1.), u_vignette*f*0.8);
      if (u_grain > 0.) {
        float n = hash(floor(uv/u_texel/1.5)*1.37+u_seed) - 0.5;
        float lg = clamp(luma(c),0.,1.);
        c += n*u_grain*0.16*(1.-abs(lg*2.-1.)*0.6);
      }
      gl_FragColor = vec4(clamp(c,0.,1.),1.);
    }`;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(ap);
  gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ['u_texel','u_aspect','u_split','u_seed', ...Object.keys(DEFS).map(k => 'u_' + k)].forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
   [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));

  function upload(src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); }

  function uniformValue(id, v) {
    if (id === 'exposure') return v;
    if (id === 'shHue' || id === 'hiHue') return v / 360;
    return v / 100;
  }

  let seed = 1.7;
  function render() {
    if (!media) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.u_texel, 1 / canvas.width, 1 / canvas.height);
    gl.uniform1f(U.u_aspect, canvas.width / canvas.height);
    const split = (holdingBefore || compare === 'before') ? 2 : compare === 'split' ? splitX : -1;
    gl.uniform1f(U.u_split, split);
    gl.uniform1f(U.u_seed, seed);
    for (const id in DEFS) gl.uniform1f(U['u_' + id], uniformValue(id, state[id]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    scheduleHisto();
  }

  // ---------- Histogram ----------
  const hc = $('#histo'), hx = hc.getContext('2d');
  const probe = document.createElement('canvas'); probe.width = 160; probe.height = 100;
  const px = probe.getContext('2d', { willReadFrequently: true });
  let histoPending = false, lastHisto = 0;
  function scheduleHisto() {
    if (histoPending) return;
    histoPending = true;
    const wait = Math.max(0, 90 - (performance.now() - lastHisto));
    setTimeout(() => requestAnimationFrame(drawHisto), wait);
  }
  function drawHisto() {
    histoPending = false; lastHisto = performance.now();
    px.drawImage(canvas, 0, 0, probe.width, probe.height);
    const d = px.getImageData(0, 0, probe.width, probe.height).data;
    const r = new Uint32Array(256), g = new Uint32Array(256), b = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) { r[d[i]]++; g[d[i + 1]]++; b[d[i + 2]]++; }
    let max = 1;
    for (let i = 2; i < 254; i++) max = Math.max(max, r[i], g[i], b[i]);
    hx.clearRect(0, 0, 256, 96);
    hx.globalCompositeOperation = 'lighter';
    [[r, 'rgba(230,70,70,.75)'], [g, 'rgba(80,200,90,.75)'], [b, 'rgba(70,120,240,.8)']].forEach(([arr, col]) => {
      hx.fillStyle = col; hx.beginPath(); hx.moveTo(0, 96);
      for (let i = 0; i < 256; i++) hx.lineTo(i, 96 - Math.min(1, arr[i] / max) * 92);
      hx.lineTo(255, 96); hx.closePath(); hx.fill();
    });
    hx.globalCompositeOperation = 'source-over';
  }

  // ---------- Controls ----------
  const groupsEl = $('#groups');
  const rows = {};
  function fmt(id, v) {
    const d = DEFS[id];
    if (id === 'exposure') return (v > 0 ? '+' : '') + v.toFixed(2);
    if (d.neutral) return Math.round(v) + '°';
    return (v > 0 && d.min < 0 ? '+' : '') + Math.round(v);
  }
  GROUPS.forEach(g => {
    const det = document.createElement('details');
    det.className = 'group'; det.open = !!g.open;
    det.innerHTML = `<summary>${g.name}</summary><div class="group-body"></div>`;
    const body = det.querySelector('.group-body');
    g.items.forEach(d => {
      const row = document.createElement('div');
      row.className = 'row';
      const sid = 's-' + d.id;
      row.innerHTML = `<label for="${sid}">${d.label}</label><input class="num" aria-label="${d.label} value" value="">
        <input class="slide" id="${sid}" type="range" min="${d.min}" max="${d.max}" step="${d.step || 1}" value="${d.def}">`;
      const slide = row.querySelector('.slide'), num = row.querySelector('.num');
      if (d.track) slide.style.setProperty('--track', d.track);
      slide.addEventListener('input', () => set(d.id, +slide.value));
      slide.addEventListener('change', commit);
      slide.addEventListener('dblclick', () => { set(d.id, d.def); commit(); });
      row.querySelector('label').addEventListener('dblclick', () => { set(d.id, d.def); commit(); });
      num.addEventListener('change', () => {
        const v = parseFloat(num.value);
        if (Number.isFinite(v)) set(d.id, Math.min(d.max, Math.max(d.min, v)));
        sync(d.id); commit();
      });
      num.addEventListener('keydown', e => { if (e.key === 'Enter') num.blur(); });
      rows[d.id] = { row, slide, num };
      body.appendChild(row);
    });
    groupsEl.appendChild(det);
  });
  function sync(id) {
    const r = rows[id], v = state[id], d = DEFS[id];
    r.slide.value = v;
    if (document.activeElement !== r.num) r.num.value = fmt(id, v);
    const changed = d.neutral ? false : v !== d.def;
    r.row.classList.toggle('changed', changed);
  }
  function syncAll() { for (const id in DEFS) sync(id); markPreset(); render(); }
  function set(id, v) { state[id] = v; sync(id); markPreset(); render(); }

  // ---------- History ----------
  function commit() {
    const snap = JSON.stringify(state);
    if (snap === history[hIndex]) return;
    history = history.slice(0, hIndex + 1); history.push(snap); hIndex = history.length - 1;
    if (history.length > 200) { history.shift(); hIndex--; }
    updateUndo();
  }
  function go(delta) {
    const i = hIndex + delta;
    if (i < 0 || i >= history.length) return;
    hIndex = i; state = JSON.parse(history[i]); syncAll(); updateUndo();
  }
  function updateUndo() { $('#undo').disabled = hIndex === 0; $('#redo').disabled = hIndex === history.length - 1; }
  $('#undo').onclick = () => go(-1);
  $('#redo').onclick = () => go(1);
  $('#reset').onclick = () => { state = defaults(); syncAll(); commit(); toast('Reset all adjustments'); };

  // ---------- Presets ----------
  const swatchFor = s => {
    const st = { ...defaults(), ...s };
    const t = st.temperature / 100, sat = 1 + st.saturation / 100;
    const base = (r, g, b) => {
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      const m = v => Math.round(Math.max(0, Math.min(255, l + (v - l) * sat)));
      return `rgb(${m(r)},${m(g)},${m(b)})`;
    };
    const a = base(70 + 60 * t, 90, 120 - 60 * t), b = base(230 + 25 * t, 190, 140 - 60 * t);
    return `linear-gradient(135deg, ${a}, ${b})`;
  };
  function userPresets() { try { return JSON.parse(localStorage.getItem('literoom.presets') || '[]'); } catch { return []; } }
  function saveUserPresets(list) { localStorage.setItem('literoom.presets', JSON.stringify(list)); }
  function presetButton(p, list, onDelete) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'preset';
    b.innerHTML = `<span class="swatch" style="background:${swatchFor(p.s)}"></span><span></span>`;
    b.lastChild.textContent = p.name;
    b.dataset.state = JSON.stringify({ ...defaults(), ...p.s });
    b.addEventListener('mouseenter', () => { if (!media) return; previewing = previewing || { ...state }; state = JSON.parse(b.dataset.state); syncAll(); });
    b.addEventListener('mouseleave', () => { if (previewing) { state = previewing; previewing = null; syncAll(); } });
    b.addEventListener('click', () => { previewing = null; state = JSON.parse(b.dataset.state); syncAll(); commit(); toast(`Applied ${p.name}`); });
    li.appendChild(b);
    if (onDelete) {
      const del = document.createElement('button');
      del.className = 'del'; del.textContent = '×'; del.setAttribute('aria-label', `Delete ${p.name}`);
      del.onclick = onDelete; li.appendChild(del);
    }
    list.appendChild(li);
  }
  function buildPresets() {
    const l = $('#preset-list'); l.innerHTML = '';
    PRESETS.forEach(p => presetButton(p, l));
    const u = $('#user-presets'); u.innerHTML = '';
    const mine = userPresets();
    if (!mine.length) u.innerHTML = '<li class="empty-note">Presets you save appear here.</li>';
    mine.forEach((p, i) => presetButton(p, u, () => { const m = userPresets(); m.splice(i, 1); saveUserPresets(m); buildPresets(); }));
    markPreset();
  }
  function markPreset() {
    const cur = JSON.stringify(state);
    document.querySelectorAll('.preset').forEach(b => b.classList.toggle('is-on', !previewing && b.dataset.state === cur));
  }
  $('#save-preset').onclick = () => {
    const name = prompt('Name this preset', 'My look');
    if (!name) return;
    const d = defaults(), s = {};
    for (const k in state) if (state[k] !== d[k]) s[k] = state[k];
    const m = userPresets(); m.push({ name: name.slice(0, 40), s }); saveUserPresets(m); buildPresets();
    toast(`Saved preset ${name}`);
  };

  // ---------- Compare ----------
  const splitEl = $('#split');
  document.querySelectorAll('[data-compare]').forEach(b => b.addEventListener('click', () => setCompare(b.dataset.compare)));
  function setCompare(m) {
    compare = m;
    document.querySelectorAll('[data-compare]').forEach(b => b.classList.toggle('is-on', b.dataset.compare === m));
    splitEl.hidden = m !== 'split';
    placeSplit(); render();
  }
  function placeSplit() { splitEl.style.left = (splitX * 100) + '%'; }
  splitEl.addEventListener('pointerdown', e => {
    splitEl.setPointerCapture(e.pointerId);
    const move = ev => {
      const r = frame.getBoundingClientRect();
      splitX = Math.min(0.98, Math.max(0.02, (ev.clientX - r.left) / r.width));
      placeSplit(); render();
    };
    const up = () => { splitEl.removeEventListener('pointermove', move); splitEl.removeEventListener('pointerup', up); };
    splitEl.addEventListener('pointermove', move); splitEl.addEventListener('pointerup', up);
  });

  // ---------- Keyboard ----------
  window.addEventListener('keydown', e => {
    if (e.target.matches('input.num')) return;
    if (e.key === '\\' && !holdingBefore) { holdingBefore = true; render(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); go(e.shiftKey ? 1 : -1); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); go(1); }
    if (e.key === ' ' && media?.kind === 'video' && !e.target.closest('button,input')) { e.preventDefault(); togglePlay(); }
  });
  window.addEventListener('keyup', e => { if (e.key === '\\') { holdingBefore = false; render(); } });

  // ---------- Layout ----------
  function fit() {
    if (!media) return;
    const r = stage.getBoundingClientRect();
    const pad = 28, bottom = media.kind === 'video' ? 52 : 0;
    const s = Math.min((r.width - pad * 2) / canvas.width, (r.height - bottom - pad * 2) / canvas.height);
    frame.style.width = Math.max(1, Math.floor(canvas.width * s)) + 'px';
    frame.style.height = Math.max(1, Math.floor(canvas.height * s)) + 'px';
  }
  new ResizeObserver(fit).observe(stage);

  // ---------- Loading media ----------
  function sizeFor(w, h) {
    const lim = Math.min(maxTex, 4096);
    const k = Math.min(1, lim / Math.max(w, h));
    return [Math.round(w * k), Math.round(h * k)];
  }
  function stopVideo() {
    if (media?.kind === 'video') { media.el.pause(); URL.revokeObjectURL(media.el.src); }
  }
  function useImage(src, name) {
    stopVideo();
    const [w, h] = sizeFor(src.naturalWidth || src.width, src.naturalHeight || src.height);
    let s = src;
    if (w !== (src.naturalWidth || src.width)) { s = document.createElement('canvas'); s.width = w; s.height = h; s.getContext('2d').drawImage(src, 0, 0, w, h); }
    canvas.width = w; canvas.height = h;
    upload(s);
    media = { kind: 'image', el: s, w, h, name };
    afterLoad();
  }
  function useVideo(file) {
    stopVideo();
    const v = document.createElement('video');
    v.src = URL.createObjectURL(file); v.playsInline = true; v.loop = true; v.preload = 'auto';
    v.addEventListener('loadeddata', () => {
      const [w, h] = sizeFor(v.videoWidth, v.videoHeight);
      canvas.width = w; canvas.height = h;
      media = { kind: 'video', el: v, w, h, name: file.name };
      upload(v); afterLoad(); updateTime();
    }, { once: true });
    v.addEventListener('error', () => toast('This video format cannot be played in this browser. Try MP4 or WebM.'), { once: true });
    v.addEventListener('timeupdate', updateTime);
    v.addEventListener('play', () => { $('#play').innerHTML = '&#10073;&#10073;'; $('#play').setAttribute('aria-label', 'Pause'); frameLoop(); });
    v.addEventListener('pause', () => { $('#play').innerHTML = '&#9654;'; $('#play').setAttribute('aria-label', 'Play'); });
    v.addEventListener('seeked', () => { upload(v); render(); });
  }
  function afterLoad() {
    const isVideo = media.kind === 'video';
    $('#transport').hidden = !isVideo;
    stage.classList.toggle('has-video', isVideo);
    $('#export').textContent = isVideo ? 'Export video' : 'Export photo';
    $('#meta').textContent = `${media.w} × ${media.h} px${isVideo ? ', ' + fmtTime(media.el.duration) : ''}, ${media.name}`;
    fit(); render();
  }
  function openFile(file) {
    if (!file) return;
    if (file.type.startsWith('video/')) return useVideo(file);
    if (!file.type.startsWith('image/')) return toast('Open a photo (JPEG, PNG, WebP) or a video (MP4, WebM).');
    const img = new Image();
    img.onload = () => { useImage(img, file.name); URL.revokeObjectURL(img.src); };
    img.onerror = () => toast('This image could not be read. Try JPEG, PNG or WebP.');
    img.src = URL.createObjectURL(file);
  }
  $('#file').addEventListener('change', e => { openFile(e.target.files[0]); e.target.value = ''; });
  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(t => window.addEventListener(t, e => { e.preventDefault(); drop.hidden = false; }));
  ['dragleave', 'drop'].forEach(t => window.addEventListener(t, e => { e.preventDefault(); if (t === 'drop' || !e.relatedTarget) drop.hidden = true; }));
  window.addEventListener('drop', e => openFile(e.dataTransfer.files[0]));

  // ---------- Video ----------
  function fmtTime(t) { if (!Number.isFinite(t)) return '0:00'; const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }
  function updateTime() {
    if (media?.kind !== 'video') return;
    const v = media.el;
    $('#time').textContent = `${fmtTime(v.currentTime)} / ${fmtTime(v.duration)}`;
    if (!scrubbing) $('#scrub').value = v.duration ? (v.currentTime / v.duration) * 1000 : 0;
  }
  let scrubbing = false;
  $('#scrub').addEventListener('input', e => { scrubbing = true; if (media?.kind === 'video') media.el.currentTime = (e.target.value / 1000) * media.el.duration; });
  $('#scrub').addEventListener('change', () => { scrubbing = false; });
  function togglePlay() { if (media?.kind !== 'video') return; media.el.paused ? media.el.play() : media.el.pause(); }
  $('#play').onclick = togglePlay;
  function frameLoop() {
    if (media?.kind !== 'video') return;
    const v = media.el;
    const tick = () => {
      if (media?.el !== v || v.paused) return;
      upload(v); seed = (seed + 0.618) % 10; render();
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    };
    tick();
  }

  // ---------- Export ----------
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const baseName = () => (media?.name || 'lite-room').replace(/\.[^.]+$/, '');
  function exportFrame(suffix) {
    const prev = compare, hold = holdingBefore;
    compare = 'off'; holdingBefore = false; render();
    canvas.toBlob(b => { download(b, `${baseName()}${suffix}.jpg`); toast('Exported ' + `${baseName()}${suffix}.jpg`); }, 'image/jpeg', 0.94);
    compare = prev; holdingBefore = hold; render();
  }
  $('#snapshot').onclick = () => exportFrame(`-frame-${Math.floor(media.el.currentTime * 1000)}ms`);

  let audioRoute = null;
  async function exportVideo() {
    const v = media.el;
    if (!window.MediaRecorder || !canvas.captureStream) return toast('This browser cannot record video. Try Chrome, Edge or Firefox.');
    const types = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const type = types.find(t => MediaRecorder.isTypeSupported(t));
    const stream = canvas.captureStream(30);
    try {
      if (!audioRoute) {
        const ac = new AudioContext();
        const src = ac.createMediaElementSource(v);
        const dest = ac.createMediaStreamDestination();
        src.connect(dest); src.connect(ac.destination);
        audioRoute = { ac, dest };
      }
      await audioRoute.ac.resume();
      audioRoute.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    } catch { /* no audio track; export picture only */ }
    const btn = $('#export');
    btn.disabled = true;
    const prevCompare = compare; setCompare('off');
    v.pause(); v.loop = false; v.currentTime = 0;
    await new Promise(r => v.addEventListener('seeked', r, { once: true }));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
    const chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const progress = () => { if (rec.state === 'recording') { btn.textContent = `Exporting ${Math.round((v.currentTime / v.duration) * 100)}%`; requestAnimationFrame(progress); } };
    rec.onstop = () => {
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      download(new Blob(chunks, { type }), `${baseName()}-graded.${ext}`);
      btn.disabled = false; btn.textContent = 'Export video'; v.loop = true; setCompare(prevCompare);
      toast(`Exported ${baseName()}-graded.${ext}`);
    };
    v.addEventListener('ended', () => rec.stop(), { once: true });
    rec.start(250); progress();
    await v.play();
  }
  $('#export').onclick = () => {
    if (!media) return toast('Open a photo or video first.');
    media.kind === 'video' ? exportVideo() : exportFrame('-edit');
  };

  // ---------- Toast ----------
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }

  // ---------- Sample image (drawn, so it works offline) ----------
  function sample() {
    const W = 1800, H = 1200, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const sky = x.createLinearGradient(0, 0, 0, H * 0.62);
    sky.addColorStop(0, '#2c4f86'); sky.addColorStop(0.55, '#d98b62'); sky.addColorStop(1, '#f6cf8a');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    const sun = x.createRadialGradient(W * 0.68, H * 0.5, 10, W * 0.68, H * 0.5, 420);
    sun.addColorStop(0, 'rgba(255,248,220,1)'); sun.addColorStop(0.08, 'rgba(255,236,180,.95)'); sun.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = sun; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { // clouds
      x.fillStyle = `rgba(255,${200 + rnd() * 40 | 0},${170 + rnd() * 40 | 0},${0.12 + rnd() * 0.18})`;
      const cx = rnd() * W, cy = 80 + rnd() * 380;
      for (let j = 0; j < 7; j++) { x.beginPath(); x.ellipse(cx + j * 60 - 180, cy + rnd() * 20, 120 + rnd() * 80, 18 + rnd() * 14, 0, 0, 7); x.fill(); }
    }
    const ridge = (base, amp, col, rough) => {
      x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
      let y = base;
      for (let px = 0; px <= W; px += 12) { y += (rnd() - 0.5) * rough; y += (base - y) * 0.04; x.lineTo(px, y - Math.sin(px / 300 + amp) * amp); }
      x.lineTo(W, H); x.fill();
    };
    ridge(H * 0.5, 40, '#8a6f8f', 26);
    ridge(H * 0.56, 30, '#5d4c6e', 22);
    ridge(H * 0.62, 18, '#33354f', 14);
    const lake = x.createLinearGradient(0, H * 0.66, 0, H);
    lake.addColorStop(0, '#e3a476'); lake.addColorStop(0.4, '#7c6683'); lake.addColorStop(1, '#1e2638');
    x.fillStyle = lake; x.fillRect(0, H * 0.66, W, H * 0.34);
    for (let i = 0; i < 140; i++) { // glints on water
      x.fillStyle = `rgba(255,230,180,${rnd() * 0.5})`;
      x.fillRect(W * 0.68 - 160 + rnd() * 320, H * 0.67 + rnd() * 260, 20 + rnd() * 70, 2);
    }
    x.fillStyle = '#141a24'; // shoreline with pines
    x.beginPath(); x.moveTo(0, H); x.lineTo(0, H * 0.8);
    for (let px = 0; px < W * 0.42; px += 8) x.lineTo(px, H * 0.8 + Math.sin(px / 90) * 8 + px * 0.12);
    x.lineTo(W * 0.42, H); x.fill();
    for (let i = 0; i < 26; i++) {
      const tx = rnd() * W * 0.38, ty = H * 0.8 + tx * 0.12, th = 80 + rnd() * 170;
      x.beginPath(); x.moveTo(tx, ty - th); x.lineTo(tx - th * 0.22, ty + 4); x.lineTo(tx + th * 0.22, ty + 4); x.fill();
    }
    useImage(c, 'Lakeside sample');
    toast('Loaded the sample photo. Open your own photo or video any time.');
  }
  $('#sample').onclick = sample;

  // ---------- Start ----------
  buildPresets(); syncAll(); updateUndo(); sample();
})();
