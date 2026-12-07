/* Body Harmony app shell: views, storage, rendering. All client-side; data stays in localStorage. */
(function () {
  'use strict';
  var B = window.BH, $ = function (id) { return document.getElementById(id); };
  var KEY = 'bodyharmony.v1';
  var state = { units: 'metric', profile: {} };

  /* ---------- storage ---------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var s = JSON.parse(raw);
      if (s && (s.units === 'metric' || s.units === 'imperial')) state.units = s.units;
      if (s && s.profile && typeof s.profile === 'object') {
        B.ORDER.forEach(function (k) {
          var v = s.profile[k];
          if (typeof v === 'number' && isFinite(v)) state.profile[k] = v;
        });
      }
    } catch (e) { /* storage unavailable or corrupt: start empty */ }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ units: state.units, profile: state.profile })); } catch (e) { /* ignore */ }
  }

  /* ---------- formatting ---------- */
  var imp = function () { return state.units === 'imperial'; };
  function len(cm) {                       // length with unit
    var v = imp() ? B.U.cmToIn(cm) : cm;
    return B.round(v, 1) + ' ' + (imp() ? 'in' : 'cm');
  }
  function mass(kg) { var v = imp() ? B.U.kgToLb(kg) : kg; return B.round(v, 1) + ' ' + (imp() ? 'lb' : 'kg'); }
  function ftin(cm) { var f = B.U.feetInches(cm); return f.ft + '\u2032' + f.in + '\u2033'; }
  function fix(x, d) { return B.fix(x, d); }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  /* ---------- menu ---------- */
  var menuBtn = $('MenuButton'), scrim = $('menuScrim');
  function openMenu() { scrim.hidden = false; menuBtn.setAttribute('aria-expanded', 'true'); }
  function closeMenu() { scrim.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', function (e) { e.stopPropagation(); scrim.hidden ? openMenu() : closeMenu(); });
  scrim.addEventListener('click', function (e) { if (e.target === scrim || e.target.closest('[data-close]')) closeMenu(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  function syncUnitButtons() {
    $('unitMetric').setAttribute('aria-pressed', String(!imp()));
    $('unitImperial').setAttribute('aria-pressed', String(imp()));
  }
  function setUnits(u) {
    if (u === state.units) return;
    state.units = u; save(); syncUnitButtons(); render();     // canonical metric values are never rewritten
  }
  $('unitMetric').addEventListener('click', function () { setUnits('metric'); });
  $('unitImperial').addEventListener('click', function () { setUnits('imperial'); });
  $('loadSample').addEventListener('click', function () {
    state.profile = JSON.parse(JSON.stringify(B.SAMPLE)); save(); closeMenu(); render(); toast('Sample profile loaded');
  });
  $('clearData').addEventListener('click', function () {
    closeMenu();
    if (window.confirm('Clear all measurements stored on this device?')) {
      state.profile = {}; save(); render(); toast('Data cleared');
    }
  });

  /* ---------- router ---------- */
  var VIEWS = { home: 'Body Harmony', profile: 'Measurements', summary: 'Summary', silhouette: 'Silhouette', sizing: 'Styling & Sizing', about: 'Formulas & sources' };
  function current() { var h = (location.hash || '').replace('#', ''); return VIEWS[h] ? h : 'home'; }
  function render() {
    var v = current();
    Object.keys(VIEWS).forEach(function (k) { $('view-' + k).hidden = (k !== v); });
    $('backBtn').hidden = (v === 'home');
    var t = $('appTitle'); t.textContent = VIEWS[v]; t.className = v === 'home' ? '' : 'sub';
    document.title = v === 'home' ? 'Body Harmony' : VIEWS[v] + ' \u2014 Body Harmony';
    syncUnitButtons();
    var fn = { home: renderHome, profile: renderProfile, summary: renderSummary, silhouette: renderSilhouette, sizing: renderSizing }[v];
    if (fn) fn();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function () { closeMenu(); render(); });

  function emptyCard(extra) {
    return '<div class="empty"><p>' + (extra || 'Add your measurements to see this screen.') + '</p><a class="btn-3d primary" href="#profile">Add measurements</a></div>';
  }
  function needCore() { return B.missing(state.profile, B.CORE).length > 0; }

  /* ---------- home ---------- */
  function renderHome() {
    var p = state.profile, chip = $('homeChip');
    if (needCore()) {
      chip.innerHTML = '<div class="who"><b>Add your measurements</b>Takes about a minute. Stays on this device.</div><span class="chip-edit">Add</span>';
    } else {
      chip.innerHTML = '<div class="who"><b>' + Math.round(p.age) + ' years</b>' + len(p.height) + ' \u00b7 ' + mass(p.weight) + ' \u00b7 ' +
        B.round(imp() ? B.U.cmToIn(p.bust) : p.bust, 1) + ' / ' + B.round(imp() ? B.U.cmToIn(p.waist) : p.waist, 1) + ' / ' +
        B.round(imp() ? B.U.cmToIn(p.hip) : p.hip, 1) + (imp() ? ' in' : ' cm') + '</div><span class="chip-edit">Edit</span>';
    }
  }

  /* ---------- profile form ---------- */
  var HINTS = {
    age: 'Adults 18+', height: 'Without shoes', weight: '', foot: 'Heel to longest toe',
    bust: 'Fullest part', underbust: 'For bra size (optional)', waist: 'Narrowest part', hip: 'Fullest part',
    shoulder: 'Optional: outer tip to tip, straight', biiliac: 'Optional: hip bone to hip bone, straight (Tanner)'
  };
  var FORM_ORDER = ['age', 'height', 'weight', 'foot', 'bust', 'underbust', 'waist', 'hip', 'shoulder', 'biiliac'];
  function buildForm() {
    var form = $('profileForm'); form.innerHTML = '';
    FORM_ORDER.forEach(function (k) {
      var f = B.FIELDS[k], d = document.createElement('div');
      d.className = 'field'; d.id = 'f-' + k;
      var hint = HINTS[k];
      d.innerHTML = '<label for="in-' + k + '">' + f.label + '</label>' +
        '<div class="row"><input id="in-' + k + '" data-key="' + k + '" inputmode="' + (k === 'age' ? 'numeric' : 'decimal') + '" enterkeyhint="next" autocomplete="off" placeholder="\u2014">' +
        '<span class="unit" id="u-' + k + '"></span></div><div class="hint" id="h-' + k + '"></div><div class="err" id="e-' + k + '" hidden></div>';
      form.appendChild(d);
      d.querySelector('input').addEventListener('input', onInput);
      d.querySelector('input').addEventListener('blur', function () { revalidateAll(false); });
      d.dataset.hint = hint || '';
    });
  }
  function fillForm() {
    FORM_ORDER.forEach(function (k) {
      var f = B.FIELDS[k], input = $('in-' + k);
      if (document.activeElement !== input) input.value = B.displayValue(k, state.profile[k], state.units);
      $('u-' + k).textContent = B.unitLabel(f.kind, state.units);
      setHint(k);
      setError(k, null);
    });
  }
  function setHint(k) {
    var base = $('f-' + k).dataset.hint || '', extra = '';
    if (k === 'height' && imp() && state.profile.height != null) extra = ftin(state.profile.height);
    $('h-' + k).textContent = [base, extra].filter(Boolean).join(' \u00b7 ');
  }
  function setError(k, msg) {
    var e = $('e-' + k), f = $('f-' + k);
    if (msg) { e.textContent = msg; e.hidden = false; f.classList.add('bad'); }
    else { e.hidden = true; f.classList.remove('bad'); }
  }
  function onInput(ev) {
    var k = ev.target.dataset.key, r = B.validateField(k, ev.target.value, state.units);
    if (r.ok && !r.empty) { state.profile[k] = r.value; setError(k, null); }
    else {
      delete state.profile[k];                         // invalid or empty: treat as missing
      setError(k, r.empty || ev.target.value.trim() === '' ? null : r.error);
    }
    setHint(k); save(); applyCross();
  }
  function applyCross() {
    var ce = B.crossErrors(state.profile);
    ['bust', 'underbust', 'biiliac'].forEach(function (k) {
      if (ce[k]) setError(k, ce[k]);
      else if (!$('e-' + k).hidden && B.validateField(k, $('in-' + k).value, state.units).ok) setError(k, null);
    });
    return ce;
  }
  function revalidateAll(showRequired) {
    var okAll = true;
    FORM_ORDER.forEach(function (k) {
      var r = B.validateField(k, $('in-' + k).value, state.units);
      if (!r.ok && (!r.empty || showRequired)) { setError(k, r.error); okAll = false; }
    });
    var ce = applyCross(); if (Object.keys(ce).length) okAll = false;
    return okAll;
  }
  function renderProfile() { fillForm(); }
  $('saveBtn').addEventListener('click', function () {
    if (revalidateAll(true)) { save(); toast('Saved on this device'); location.hash = '#home'; }
    else toast('Please fix the highlighted fields');
  });

  /* ---------- summary ---------- */
  function metric(k, v, s, cls, wide) {
    return '<div class="metric' + (wide ? ' wide' : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (s || '') + '</div>';
  }
  function sub(text, cls) { return '<div class="s ' + (cls || '') + '">' + text + '</div>'; }
  function renderSummary() {
    var el = $('view-summary');
    if (needCore()) { el.innerHTML = emptyCard('Add age, height, weight, bust, waist and hip to see your summary.'); return; }
    var p = state.profile, r = B.compute(p);
    var lbmDisp = imp() ? B.round(B.U.kgToLb(r.lbm), 1) + '<span>lb</span>' : fix(r.lbm, 1) + '<span>kg</span>';
    var tanner = r.tanner == null
      ? metric('Androgyny score, Tanner', '\u2014', '<a class="s" href="#profile">Add shoulder and bi-iliac measurements</a>', '', true)
      : metric('Androgyny score, Tanner', r.tanner, sub('3 \u00d7 shoulder \u2212 bi-iliac, in cm. Adult women average about 78 (\u00b15), men about 93.', ''), '', true);
    el.innerHTML =
      '<div class="shape-banner"><div class="k">Body shape</div><div class="v">' + r.shape.name + '</div><div class="s">' + r.shape.text + '</div></div>' +
      '<div class="metrics">' +
      metric('BMI', fix(r.bmi.value, 1), sub('WHO ' + r.bmi.who + ' \u00b7 Asian ' + r.bmi.asian, r.bmi.who === 'Normal' && r.bmi.asian === 'Healthy' ? 'ok' : '')) +
      metric('BMR', r.bmr + '<span>kcal/day</span>', sub('Mifflin\u2013St Jeor')) +
      metric('Lean body mass', lbmDisp, sub('Boer estimate')) +
      metric('Waist\u2013hip', fix(r.whr.value, 2), sub(r.whr.note, r.whr.note.indexOf('Below') === 0 ? 'ok' : 'warn')) +
      metric('Waist\u2013height', fix(r.whtr.value, 2), sub(r.whtr.note, r.whtr.note.indexOf('Below') === 0 ? 'ok' : 'warn')) +
      metric('Curvaceous<span class="tag">Ours</span>', fix(r.curv, 2), sub('(bust + hip) \u00f7 (2 \u00d7 waist). 1.00 = straight column.')) +
      metric('Androgyny index, tape<span class="tag">Ours</span>', fix(r.andro, 2), sub('Waist \u00f7 \u221a(bust \u00d7 hip), from the tape measurements. Lower = more waist definition.'), '', true) +
      tanner + '</div>' +
      '<p class="note">Estimates only, from your measurements. Not a diagnosis. Tags mark definitions made up for this app; see Formulas &amp; sources.</p>';
  }

  /* ---------- silhouette ---------- */
  function svgFig(p, m, ideal) {
    var hw = B.halfWidths(p, m), d = B.silhouettePath(hw);
    var fill = ideal ? '#F6E3EA' : '#E6B7C1', stroke = ideal ? '#C17A8A' : '#A86373', dash = ideal ? ' stroke-dasharray="5 4"' : '';
    var pathFill = ideal ? 'rgba(193,122,138,0.12)' : fill;
    return '<svg viewBox="0 0 200 430" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + (ideal ? 'Ideal reference silhouette' : 'Current silhouette') + '">' +
      '<path d="' + d + '" fill="' + pathFill + '" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round"' + dash + '/>' +
      '<ellipse cx="100" cy="42" rx="20" ry="22" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.6"' + dash + '/></svg>';
  }
  function renderSilhouette() {
    var el = $('view-silhouette');
    if (needCore()) { el.innerHTML = emptyCard('Add your height, bust, waist and hip to draw your silhouette.'); return; }
    var p = state.profile, r = B.compute(p), id = r.ideal;
    var num = function (cm) { return B.round(imp() ? B.U.cmToIn(cm) : cm, 1); };
    el.innerHTML =
      '<div class="sil-head"><h2>Current vs Ideal</h2><p>Same height and shoulders. Ideal is an aesthetic reference, not a health target.</p></div>' +
      '<div class="sil-row">' +
      '<div class="fig"><div class="svgbox">' + svgFig(p, p, false) + '</div><div class="cap"><b>Current</b><span>Bust ' + num(p.bust) + ' \u00b7 waist ' + num(p.waist) + ' \u00b7 hip ' + num(p.hip) + '</span><span>Waist\u2013hip ' + fix(r.whr.value, 2) + '</span></div></div>' +
      '<div class="fig"><div class="svgbox">' + svgFig(p, id, true) + '</div><div class="cap"><b>Ideal</b><span>Bust ' + num(id.bust) + ' \u00b7 waist ' + num(id.waist) + ' \u00b7 hip ' + num(id.hip) + '</span><span>Waist\u2013hip 0.70</span></div></div>' +
      '</div>' +
      '<p class="note">Reference rule: bust equal to hip, waist 70% of hip, same shoulder width and height. ' + (p.shoulder == null ? 'Shoulder width not entered; using a typical proportion of your height. ' : '') + 'Units: ' + (imp() ? 'inches' : 'cm') + '.</p>';
  }

  /* ---------- sizing ---------- */
  function row(a, b, c) {
    return '<div class="size-row">' + [a, b, c].map(function (x) { return '<div><div class="lab">' + x[0] + '</div><div class="val">' + x[1] + '</div>' + (x[2] ? '<div class="sub">' + x[2] + '</div>' : '') + '</div>'; }).join('') + '</div>';
  }
  function card(title, rowHtml, why, warn) {
    return '<div class="size-card"><h3>' + title + '</h3>' + rowHtml + '<p class="why' + (warn ? ' warn' : '') + '">' + why + '</p></div>';
  }
  function renderSizing() {
    var el = $('view-sizing');
    if (needCore()) { el.innerHTML = emptyCard('Add your measurements to see suggested sizes.'); return; }
    var p = state.profile, r = B.compute(p), c = r.clothing, out = [];
    var jpWhy = c.jp.heightOk ? '' : ' JP chart is for height 154\u2013162 cm.';
    out.push(card('Clothing',
      row(['US', c.us.label, c.us.size ? 'misses, approx.' : 'outside chart'], ['JP', c.jp.label], ['CN', c.cn.label, c.cn.alt ? 'or ' + c.cn.alt : '']),
      'Bust ' + len(p.bust) + ', waist ' + len(p.waist) + ', hip ' + len(p.hip) + ', height ' + len(p.height) + '. US sizes vary by brand.' + jpWhy));
    if (r.bra) {
      out.push(card('Bra', row(['US', r.bra.us], ['JP', r.bra.jp], ['CN', r.bra.cn]),
        'Underbust ' + len(p.underbust) + ' (band ' + r.bra.band + '), ' + B.round(imp() ? B.U.cmToIn(r.bra.diff) : r.bra.diff, 1) + (imp() ? ' in' : ' cm') + ' bust drop. JIS L 4006 / ISO.' + (r.bra.note ? ' ' + r.bra.note + '.' : ''), !!r.bra.note));
    } else {
      out.push(card('Bra', row(['US', '\u2014'], ['JP', '\u2014'], ['CN', '\u2014']), '<a href="#profile">Add your underbust measurement</a> to see bra sizes.'));
    }
    out.push(card('Panties', row(['US', r.panties.us], ['JP', r.panties.jp], ['CN', r.panties.cn]),
      'Hip ' + len(p.hip) + ' against typical hip bands. Brands differ; Chinese retailers often advise sizing up.' + (r.panties.note ? ' ' + r.panties.note + '.' : ''), !!r.panties.note));
    if (r.shoes) {
      var footTxt = imp() ? B.round(B.U.cmToIn(p.foot), 2) + ' in' : B.round(p.foot, 1) + ' cm';
      out.push(card('Shoes', row(['US', r.shoes.us, 'women\u2019s'], ['JP', r.shoes.jp], ['CN', r.shoes.cn]),
        'Foot length ' + footTxt + ', rounded up to ' + r.shoes.jp + ' cm (Mondopoint ' + r.shoes.cn + '). US from ISO 19407:2023.' + (r.shoes.note ? ' ' + r.shoes.note + '.' : ''), !!r.shoes.note));
    } else {
      out.push(card('Shoes', row(['US', '\u2014'], ['JP', '\u2014'], ['CN', '\u2014']), '<a href="#profile">Add your foot length</a> to see shoe sizes.'));
    }
    el.innerHTML = '<div class="size-grid">' + out.join('') + '</div><p class="note">Body-measurement guides, not a promise a labelled garment will fit. See Formulas &amp; sources.</p>';
  }

  /* ---------- init ---------- */
  load(); buildForm(); render();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is optional */ });
  }
  window.__bh = { state: state, render: render };   // for tests
})();
