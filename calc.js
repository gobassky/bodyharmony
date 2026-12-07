/* Body Harmony: pure calculation module (no DOM). Works in the browser (window.BH) and in node (module.exports).
   Canonical units are metric: cm, kg, years. Imperial is display/input only.
   Sources for every formula and chart are listed in about.html and PLAN.md. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BH = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- helpers ---------- */
  function round(x, d) { var m = Math.pow(10, d || 0); return Math.round(x * m + 1e-9 * Math.sign(x)) / m; }
  function fix(x, d) { return round(x, d).toFixed(d); }

  /* ---------- units ---------- */
  var CM_PER_IN = 2.54, KG_PER_LB = 0.45359237;
  var U = {
    cmToIn: function (cm) { return cm / CM_PER_IN; },
    inToCm: function (i) { return i * CM_PER_IN; },
    kgToLb: function (kg) { return kg / KG_PER_LB; },
    lbToKg: function (lb) { return lb * KG_PER_LB; },
    feetInches: function (cm) {            // 160 -> { ft: 5, in: 3 } (nearest inch)
      var total = Math.round(cm / CM_PER_IN);
      return { ft: Math.floor(total / 12), in: total % 12 };
    }
  };

  /* ---------- fields, ranges, validation ---------- */
  // kind: length (cm / in), weight (kg / lb), years
  var FIELDS = {
    age:       { label: 'Age',            kind: 'years',  min: 18,  max: 100, required: true },
    height:    { label: 'Height',         kind: 'length', min: 120, max: 220, required: true },
    weight:    { label: 'Weight',         kind: 'weight', min: 30,  max: 250, required: true },
    bust:      { label: 'Bust',           kind: 'length', min: 60,  max: 160, required: true },
    underbust: { label: 'Underbust',      kind: 'length', min: 50,  max: 140, required: false },
    waist:     { label: 'Waist',          kind: 'length', min: 40,  max: 160, required: true },
    hip:       { label: 'Hip',            kind: 'length', min: 60,  max: 170, required: true },
    shoulder:  { label: 'Shoulder width', kind: 'length', min: 25,  max: 55,  required: false },
    biiliac:   { label: 'Bi-iliac width', kind: 'length', min: 18,  max: 45,  required: false },
    foot:      { label: 'Foot length',    kind: 'length', min: 18,  max: 32,  required: false }
  };
  var ORDER = ['age', 'height', 'weight', 'bust', 'underbust', 'waist', 'hip', 'shoulder', 'biiliac', 'foot'];

  // Strict number parse. Accepts "23.5" and "23,5"; rejects "", "abc", "12abc", "-3", "1e3".
  function parseNum(s) {
    if (typeof s === 'number') return isFinite(s) ? s : NaN;
    if (s == null) return NaN;
    s = String(s).trim().replace(',', '.');
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    return parseFloat(s);
  }

  function unitLabel(kind, units) {
    if (kind === 'years') return 'yrs';
    if (kind === 'weight') return units === 'imperial' ? 'lb' : 'kg';
    return units === 'imperial' ? 'in' : 'cm';
  }
  function toMetric(kind, v, units) {
    if (units !== 'imperial' || kind === 'years') return v;
    return kind === 'weight' ? U.lbToKg(v) : U.inToCm(v);
  }
  function fromMetric(kind, v, units) {
    if (units !== 'imperial' || kind === 'years') return v;
    return kind === 'weight' ? U.kgToLb(v) : U.cmToIn(v);
  }
  // Text to show in an input for a canonical value (age whole, metric 1 dp, imperial 1 dp).
  function displayValue(key, metricVal, units) {
    if (metricVal == null) return '';
    var f = FIELDS[key], v = fromMetric(f.kind, metricVal, units);
    if (f.kind === 'years') return String(Math.round(v));
    // foot length shows 2 dp in inches so rounding up to a shoe size survives a metric/imperial round trip
    return String(round(v, key === 'foot' && units === 'imperial' ? 2 : 1));
  }
  function rangeText(key, units) {
    var f = FIELDS[key];
    var lo = fromMetric(f.kind, f.min, units), hi = fromMetric(f.kind, f.max, units);
    var d = f.kind === 'years' ? 0 : 0;
    return round(lo, d) + '–' + round(hi, d) + ' ' + unitLabel(f.kind, units);
  }
  // Validate one raw input string (in display units). Returns { ok, empty, value (metric), error }.
  function validateField(key, raw, units) {
    var f = FIELDS[key];
    if (raw == null || String(raw).trim() === '') {
      return f.required ? { ok: false, empty: true, error: f.label + ' is needed' } : { ok: true, empty: true, value: null };
    }
    var n = parseNum(raw);
    if (isNaN(n)) return { ok: false, error: 'Enter a number' };
    var m = toMetric(f.kind, n, units);
    // tolerance so that e.g. exactly the imperial equivalent of a bound is accepted
    if (m < f.min - 1e-6 || m > f.max + 1e-6) return { ok: false, error: f.label + ' should be ' + rangeText(key, units) };
    if (f.kind === 'years') m = Math.round(m);
    return { ok: true, value: m };
  }
  // Cross-field checks on a metric profile. Returns { key: message }.
  function crossErrors(p) {
    var e = {};
    if (p.underbust != null && p.bust != null) {
      if (p.bust <= p.underbust) e.bust = 'Bust should be larger than underbust';
      else if (p.bust - p.underbust > 40) e.underbust = 'Underbust looks too small for this bust';
    }
    if (p.shoulder != null && p.biiliac != null && p.biiliac > p.shoulder + 10) e.biiliac = 'Bi-iliac is much wider than shoulders; check both';
    return e;
  }
  function missing(p, keys) { return keys.filter(function (k) { return p[k] == null; }); }
  var CORE = ['age', 'height', 'weight', 'bust', 'waist', 'hip'];

  /* ---------- BMI ---------- */
  function bmi(kg, cm) { var m = cm / 100; return kg / (m * m); }
  function bmiWho(b) {            // WHO 1995/2000: classify on the 1-dp value shown
    b = round(b, 1);
    if (b < 18.5) return 'Underweight';
    if (b < 25) return 'Normal';
    if (b < 30) return 'Overweight';
    if (b < 35) return 'Obese I';
    if (b < 40) return 'Obese II';
    return 'Obese III';
  }
  function bmiAsian(b) {          // WHO expert consultation, Singapore 2002; HPB-MOH
    b = round(b, 1);
    if (b < 18.5) return 'Underweight';
    if (b < 23) return 'Healthy';
    if (b < 27.5) return 'Overweight';
    return 'Obese';
  }

  /* ---------- BMR, LBM ---------- */
  function bmr(kg, cm, age) { return 10 * kg + 6.25 * cm - 5 * age - 161; }   // Mifflin-St Jeor, women
  function lbm(kg, cm) { return 0.252 * kg + 0.473 * cm - 48.3; }             // Boer 1984, women

  /* ---------- ratios and indices ---------- */
  function whr(waist, hip) { return waist / hip; }
  function whtr(waist, height) { return waist / height; }
  function curvaceous(bust, waist, hip) { return (bust + hip) / (2 * waist); }          // proposed
  function androgynyTape(bust, waist, hip) { return waist / Math.sqrt(bust * hip); }    // proposed
  function tanner(biacromial, biiliac) { return 3 * biacromial - biiliac; }             // Tanner 1951 (cm)

  function whrNote(v) { return round(v, 2) >= 0.85 ? 'At or above WHO 0.85' : 'Below WHO 0.85'; }
  function whtrNote(v) { v = round(v, 2); return v >= 0.6 ? 'NICE: further increased risk (0.6+)' : v >= 0.5 ? 'At or above NICE 0.5' : 'Below NICE 0.5'; }

  /* ---------- body shape (fashion convention; thresholds are ours) ---------- */
  function shape(bust, waist, hip) {
    var big = Math.max(bust, hip), small = Math.min(bust, hip);
    var close = Math.abs(bust - hip) / big <= 0.05;
    if (close && waist <= 0.75 * small) return { name: 'Hourglass', text: 'Bust and hips are balanced with a clearly defined waist' };
    if (hip >= 1.05 * bust && waist < 0.80 * hip) return { name: 'Pear', text: 'Hips wider than the bust, with a defined waist' };
    if (bust >= 1.05 * hip && waist < 0.80 * bust) return { name: 'Inverted triangle', text: 'Bust wider than the hips, with a defined waist' };
    if (close) return { name: 'Rectangle', text: 'Bust, waist and hips are close in size' };
    return { name: 'Apple', text: 'Fuller through the middle, with less waist definition' };
  }

  /* ---------- silhouette (SVG outline) ---------- */
  var SIL = { viewW: 200, viewH: 430, cx: 100 };
  // Ideal (aesthetic reference, approved by Hui): same height and shoulders, bust = hip, waist = 70% of hip.
  function ideal(p) { return { bust: p.hip, waist: 0.70 * p.hip, hip: p.hip }; }
  function halfWidths(p, m) {        // m = {bust,waist,hip} in cm. Shoulder half-width is fixed (44 units); the rest scale with it.
    var sh = p.shoulder != null ? p.shoulder : 0.23 * p.height;
    var k = 44 / (sh * 2.18);          // svg units per cm of circumference
    function w(c) { return Math.max(18, Math.min(88, c * k)); }
    return { shoulder: 44, bust: w(m.bust), waist: w(m.waist), hip: w(m.hip) };
  }
  function silhouettePath(hw) {
    /* Fashion-croquis outline: few stations and cubic Beziers with continuous
       tangents (G1). Bust, waist and hip use vertical tangents so those widths
       are reached cleanly; the shoulder tangent is sloped so the figure does
       not get a shelf. No mid-segment wiggles. */
    var cx = SIL.cx;
    // [y, half-width]: neck, neck base, shoulder, bust, waist, hip, mid-leg, ankle, foot
    var pts = [
      [60, 9.2],
      [84, 10.0],
      [114, hw.shoulder],
      [138, hw.bust],
      [178, hw.waist],
      [228, hw.hip],
      [312, Math.max(16, hw.hip * 0.50)],
      [408, 9.2],
      [422, 13.2]
    ];
    function side(sign) {
      var P = pts.map(function (p) { return { x: cx + sign * p[1], y: p[0] }; });
      var T = [], i, dy, tx;
      for (i = 0; i < P.length; i++) {
        if (i === 0) dy = P[1].y - P[0].y;
        else if (i === P.length - 1) dy = P[i].y - P[i - 1].y;
        else dy = (P[i + 1].y - P[i - 1].y) / 2;
        tx = 0;
        if (i === 1) tx = (P[2].x - P[1].x) * 0.5;          // start the shoulder slope from the neck
        if (i === 2) tx = (P[3].x - P[1].x) * 0.15;         // shoulder tip: mostly down, slight lean
        T.push({ x: tx, y: dy });
      }
      return { P: P, T: T };
    }
    function down(S) {
      var P = S.P, T = S.T, cmds = [], i;
      for (i = 0; i < P.length - 1; i++) {
        cmds.push(
          'C ' + (P[i].x + T[i].x / 3).toFixed(1) + ',' + (P[i].y + T[i].y / 3).toFixed(1) + ' ' +
          (P[i + 1].x - T[i + 1].x / 3).toFixed(1) + ',' + (P[i + 1].y - T[i + 1].y / 3).toFixed(1) + ' ' +
          P[i + 1].x.toFixed(1) + ',' + P[i + 1].y.toFixed(1)
        );
      }
      return cmds;
    }
    function up(S) {
      var P = S.P, T = S.T, cmds = [], i;
      for (i = P.length - 1; i > 0; i--) {
        cmds.push(
          'C ' + (P[i].x - T[i].x / 3).toFixed(1) + ',' + (P[i].y - T[i].y / 3).toFixed(1) + ' ' +
          (P[i - 1].x + T[i - 1].x / 3).toFixed(1) + ',' + (P[i - 1].y + T[i - 1].y / 3).toFixed(1) + ' ' +
          P[i - 1].x.toFixed(1) + ',' + P[i - 1].y.toFixed(1)
        );
      }
      return cmds;
    }
    var L = side(-1), R = side(1);
    var footY = L.P[L.P.length - 1].y + 4;
    var d = ['M ' + L.P[0].x.toFixed(1) + ',' + L.P[0].y.toFixed(1)];
    d = d.concat(down(L));
    d.push('C ' + L.P[L.P.length - 1].x.toFixed(1) + ',' + (footY + 2).toFixed(1) + ' ' +
      (cx - 4).toFixed(1) + ',' + footY.toFixed(1) + ' ' + cx.toFixed(1) + ',' + footY.toFixed(1));
    d.push('C ' + (cx + 4).toFixed(1) + ',' + footY.toFixed(1) + ' ' +
      R.P[R.P.length - 1].x.toFixed(1) + ',' + (footY + 2).toFixed(1) + ' ' +
      R.P[R.P.length - 1].x.toFixed(1) + ',' + R.P[R.P.length - 1].y.toFixed(1));
    d = d.concat(up(R));
    d.push('Z');
    return d.join(' ');
  }

  /* ---------- size charts ---------- */
  function nearestIndex(arr, v) {
    var bi = 0, bd = Infinity;
    for (var i = 0; i < arr.length; i++) { var d = Math.abs(arr[i] - v); if (d < bd - 1e-9) { bd = d; bi = i; } }
    return bi;
  }

  // JP: JIS L 4005:2023 (women), height 154-162 cm (R). Number size from bust (Table 7 / 3); letters from Table 15 ranges.
  var JP_R = [[3,74],[5,77],[7,80],[9,83],[11,86],[13,89],[15,92],[17,96],[19,100],[21,104],[23,108],[25,112],[27,116],[29,120],[31,124]];
  var JP_LETTER = [ // name, bust[lo,hi], hip[lo,hi], waist[lo,hi]
    ['SS', [65,73], [77,85], [52,58]], ['S', [72,80], [82,90], [58,64]], ['M', [79,87], [87,95], [64,70]],
    ['L', [86,94], [92,100], [69,77]], ['LL', [93,101], [97,105], [77,85]], ['3L', [100,108], [102,110], [85,93]],
    ['4L', [107,115], [107,115], [93,101]], ['5L', [114,122], [112,120], [101,109]], ['6L', [121,129], [117,125], [109,117]]
  ];
  function jpClothing(bust, waist, hip, height) {
    var ni = nearestIndex(JP_R.map(function (r) { return r[1]; }), bust);
    var best = null, bs = Infinity;
    JP_LETTER.forEach(function (L) {
      var s = 0;
      [bust, hip, waist].forEach(function (x, i) {
        var r = L[i + 1], c = (r[0] + r[1]) / 2, h = (r[1] - r[0]) / 2;
        s += Math.pow((x - c) / h, 2);
      });
      if (s < bs - 1e-9) { bs = s; best = L[0]; }
    });
    return { number: JP_R[ni][0] + 'R', letter: best, label: JP_R[ni][0] + 'R / ' + best, heightOk: height >= 154 && height <= 162 };
  }

  // CN: GB/T 1335.2-2008 (women). Label = height/bust + body type; height in 5 cm steps, bust in 4 cm steps.
  function cnBodyType(bust, waist) {
    var d = Math.round(bust - waist);
    return d >= 19 ? 'Y' : d >= 14 ? 'A' : d >= 9 ? 'B' : 'C';
  }
  function cnClothing(bust, waist, height) {
    var h = Math.max(145, Math.min(175, Math.round(height / 5) * 5));
    var lo = Math.floor(bust / 4) * 4, hi = lo + 4;           // tie (e.g. 86) -> lower size
    var chosen = (bust - lo) <= (hi - bust) ? lo : hi, other = chosen === lo ? hi : lo;
    var t = cnBodyType(bust, waist);
    var near = Math.abs(bust - other) <= 2.5;
    return { label: h + '/' + chosen + t, alt: near ? h + '/' + other + t : null, type: t };
  }

  // US: body measurements (inches) for misses 00-20, ASTM D5585-11e1 as tabulated on Wikipedia. size, bust, waistStraight, waistCurvy, hipStraight, hipCurvy.
  var US_TABLE = [
    ['00', 31.125, 25.375, 23.875, 33.25, 34], ['0', 31.75, 26.125, 24.625, 33.875, 34.625],
    ['2', 33, 26.875, 25.375, 35.125, 35.875], ['4', 34.125, 27.625, 26.125, 36.375, 37.125],
    ['6', 35.25, 28.5, 27, 37.5, 38.25], ['8', 36.25, 29.5, 28, 38.5, 39.25],
    ['10', 37.25, 30.5, 29, 39.5, 40.25], ['12', 38.75, 32.25, 30.75, 41, 41.75],
    ['14', 40.375, 34, 32.5, 42.5, 43.25], ['16', 42.125, 36, 34.5, 44.25, 45],
    ['18', 44, 38.25, 36.75, 46, 46.75], ['20', 46, 40.5, 39, 48, 48.75]
  ];
  function usClothing(bust, waist, hip) {
    var b = U.cmToIn(bust), w = U.cmToIn(waist), h = U.cmToIn(hip), best = null, bd = Infinity;
    US_TABLE.forEach(function (r) {
      [[r[2], r[4]], [r[3], r[5]]].forEach(function (wh) {
        var d = Math.pow(b - r[1], 2) + Math.pow(w - wh[0], 2) + Math.pow(h - wh[1], 2);
        if (d < bd) { bd = d; best = r[0]; }
      });
    });
    var inRange = Math.sqrt(bd) <= 3.5;
    return { size: inRange ? best : null, label: inRange ? best : '—' };
  }

  // Bra: JIS L 4006 / ISO. Band = underbust to nearest 5 cm; cup from (bust - underbust) in 2.5 cm steps from AA = 7.5.
  var CUPS = ['AA', 'A', 'B', 'C', 'D', 'E', 'F', 'G'];
  var US_CUP = { AA: 'AA', A: 'A', B: 'B', C: 'C', D: 'D', E: 'DD', F: 'DDD', G: 'G' };
  function bra(bust, underbust) {
    var band = Math.round(underbust / 5) * 5;
    var diff = bust - underbust;
    var idx = Math.round((diff - 7.5) / 2.5);
    var cup = idx < 0 ? 'AA' : idx > 7 ? 'G' : CUPS[idx];
    var note = null;
    if (idx < 0) note = 'Smaller than AA; try a bralette or check a brand chart';
    else if (idx > 7) note = 'Beyond G; check a specialist fitter or brand chart';
    if (band < 60 || band > 105) note = 'Band is outside the usual 60–105 range; check a brand chart';
    var usBand = (band / 5) * 2 + 4;
    return { band: band, cup: cup, diff: diff, jp: band + cup, cn: band + cup, us: usBand + US_CUP[cup], usBand: usBand, note: note };
  }

  // Panties by hip (cm). JP letters and US letters: Goyokikiya; CN: ChinaFit AI. Brands vary.
  var PANTY_JP = [['SS', 80, 85, 'XS'], ['S', 85, 90, 'S'], ['M', 90, 95, 'M'], ['L', 95, 100, 'L'], ['LL', 100, 105, 'XL'], ['3L', 105, 110, 'XXL']];
  var PANTY_CN = [['S', 84, 88], ['M', 88, 92], ['L', 92, 96], ['XL', 96, 100], ['2XL', 100, 106]];
  function pick(tbl, hip) {
    for (var i = 0; i < tbl.length; i++) if (hip >= tbl[i][1] && hip < tbl[i][2]) return tbl[i];
    return hip < tbl[0][1] ? tbl[0] : tbl[tbl.length - 1];
  }
  function panties(hip) {
    var jp = pick(PANTY_JP, hip), cn = pick(PANTY_CN, hip);
    var out = hip < 80 || hip >= 110;
    return { jp: jp[0], us: jp[3], cn: cn[0], note: out ? 'Hip is outside the chart; check a brand size guide' : null };
  }

  // Shoes: foot length (cm). JP = cm; CN = Mondopoint mm; US women's from ISO 19407:2023 (215 mm = US 4.5, +0.5 per 5 mm).
  function shoes(footCm) {
    var half = Math.ceil((footCm - 0.03) * 2) / 2;            // round UP to the next 0.5 cm (0.3 mm measuring tolerance)
    var mm = Math.round(half * 10);
    var us = 4.5 + (mm - 215) / 10;
    var note = (mm < 215 || mm > 280) ? 'Outside the ISO 19407 table (US 4.5–11); US size is extended' : null;
    return { jp: fix(half, 1), cn: String(mm), us: fix(us, 1).replace(/\.0$/, '.0'), mm: mm, note: note };
  }

  /* ---------- one call for the app and tests ---------- */
  function compute(p) {
    var r = { missingCore: missing(p, CORE) };
    if (r.missingCore.length === 0) {
      var b = bmi(p.weight, p.height);
      r.bmi = { value: round(b, 1), who: bmiWho(b), asian: bmiAsian(b) };
      r.bmr = Math.round(bmr(p.weight, p.height, p.age));
      r.lbm = round(lbm(p.weight, p.height), 1);
      r.whr = { value: round(whr(p.waist, p.hip), 2), note: whrNote(whr(p.waist, p.hip)) };
      r.whtr = { value: round(whtr(p.waist, p.height), 2), note: whtrNote(whtr(p.waist, p.height)) };
      r.curv = round(curvaceous(p.bust, p.waist, p.hip), 2);
      r.andro = round(androgynyTape(p.bust, p.waist, p.hip), 2);
      r.shape = shape(p.bust, p.waist, p.hip);
      r.tanner = (p.shoulder != null && p.biiliac != null) ? round(tanner(p.shoulder, p.biiliac), 0) : null;
      r.ideal = ideal(p);
      r.clothing = {
        us: usClothing(p.bust, p.waist, p.hip), jp: jpClothing(p.bust, p.waist, p.hip, p.height),
        cn: cnClothing(p.bust, p.waist, p.height)
      };
      r.panties = panties(p.hip);
    }
    r.bra = (p.bust != null && p.underbust != null) ? bra(p.bust, p.underbust) : null;
    r.shoes = p.foot != null ? shoes(p.foot) : null;
    return r;
  }

  return {
    round: round, fix: fix, U: U, FIELDS: FIELDS, ORDER: ORDER, CORE: CORE,
    parseNum: parseNum, unitLabel: unitLabel, toMetric: toMetric, fromMetric: fromMetric,
    displayValue: displayValue, rangeText: rangeText, validateField: validateField, crossErrors: crossErrors, missing: missing,
    bmi: bmi, bmiWho: bmiWho, bmiAsian: bmiAsian, bmr: bmr, lbm: lbm, whr: whr, whtr: whtr,
    curvaceous: curvaceous, androgynyTape: androgynyTape, tanner: tanner, shape: shape,
    ideal: ideal, halfWidths: halfWidths, silhouettePath: silhouettePath, SIL: SIL,
    jpClothing: jpClothing, cnClothing: cnClothing, usClothing: usClothing, bra: bra, panties: panties, shoes: shoes,
    compute: compute,
    SAMPLE: { age: 28, height: 160, weight: 54, bust: 86, underbust: 70, waist: 68, hip: 94, shoulder: 37, biiliac: 28, foot: 23.5 }
  };
});
