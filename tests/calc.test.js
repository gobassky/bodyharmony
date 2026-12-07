// Run: node --test tests/     (no dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
let B; try { B = require('../pwa/calc.js'); } catch (e) { B = require('../calc.js'); }

const S = B.SAMPLE;   // female, 28y, 160cm, 54kg, bust 86, underbust 70, waist 68, hip 94, shoulder 37, bi-iliac 28, foot 23.5
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b} (tol ${tol})`);

test('sample profile: formulas', () => {
  const r = B.compute(S);
  assert.equal(r.bmi.value, 21.1);
  assert.equal(r.bmi.who, 'Normal');
  assert.equal(r.bmi.asian, 'Healthy');
  assert.equal(r.bmr, 1239);
  assert.equal(r.lbm, 41.0);
  assert.equal(r.whr.value, 0.72);
  assert.equal(r.whtr.value, 0.43);
  assert.equal(r.curv, 1.32);
  assert.equal(r.andro, 0.76);
  assert.equal(r.tanner, 83);               // 3*37 - 28
  assert.equal(r.shape.name, 'Pear');
  assert.deepEqual(r.ideal, { bust: 94, waist: 0.7 * 94, hip: 94 });
});

test('sample profile: size lookups', () => {
  const r = B.compute(S);
  assert.equal(r.clothing.jp.label, '11R / M');
  assert.equal(r.clothing.cn.label, '160/84A');
  assert.equal(r.clothing.cn.alt, '160/88A');       // 86 sits between 84 and 88
  assert.equal(r.clothing.us.label, '4');
  assert.equal(r.bra.jp, '70C');
  assert.equal(r.bra.cn, '70C');
  assert.equal(r.bra.us, '32C');
  assert.equal(r.shoes.jp, '23.5');
  assert.equal(r.shoes.cn, '235');
  assert.equal(r.shoes.us, '6.5');
  assert.equal(r.panties.jp, 'M');
  assert.equal(r.panties.us, 'M');
  assert.equal(r.panties.cn, 'L');
});

test('BMI bands: WHO and Asian boundaries', () => {
  const who = [[18.4, 'Underweight'], [18.5, 'Normal'], [24.9, 'Normal'], [25, 'Overweight'], [29.9, 'Overweight'], [30, 'Obese I'], [35, 'Obese II'], [40, 'Obese III']];
  who.forEach(([b, c]) => assert.equal(B.bmiWho(b), c, 'WHO ' + b));
  const asia = [[18.4, 'Underweight'], [18.5, 'Healthy'], [22.9, 'Healthy'], [23, 'Overweight'], [27.4, 'Overweight'], [27.5, 'Obese']];
  asia.forEach(([b, c]) => assert.equal(B.bmiAsian(b), c, 'Asian ' + b));
  // classification uses the 1-dp value that is displayed (22.96 shows 23.0 -> Overweight)
  assert.equal(B.bmiAsian(22.96), 'Overweight');
  near(B.bmi(70, 175), 22.857, 0.001);
});

test('BMR and LBM spot checks (women)', () => {
  assert.equal(B.bmr(54, 160, 28), 1239);
  near(B.bmr(70, 170, 40), 10 * 70 + 6.25 * 170 - 200 - 161, 1e-9);
  near(B.lbm(54, 160), 40.988, 0.001);
  near(B.lbm(60, 165), 0.252 * 60 + 0.473 * 165 - 48.3, 1e-9);
});

test('ratio notes at thresholds', () => {
  const w = B.compute({ ...S, waist: 80, hip: 94 });          // 0.851 -> shown 0.85 -> flagged
  assert.equal(w.whr.value, 0.85);
  assert.equal(w.whr.note, 'At or above WHO 0.85');
  assert.equal(B.compute(S).whr.note, 'Below WHO 0.85');
  assert.equal(B.compute({ ...S, waist: 80 }).whtr.value, 0.5);
  assert.match(B.compute({ ...S, waist: 80 }).whtr.note, /At or above NICE 0.5/);
  assert.match(B.compute({ ...S, waist: 100, hip: 110 }).whtr.note, /0\.6/);
});

test('Tanner is null until both bone widths are given', () => {
  assert.equal(B.compute(S).tanner, 83);
  const p = { ...S }; delete p.biiliac;
  assert.equal(B.compute(p).tanner, null);
  const q = { ...S }; delete q.shoulder;
  assert.equal(B.compute(q).tanner, null);
});

test('body shape rules', () => {
  assert.equal(B.shape(92, 64, 94).name, 'Hourglass');
  assert.equal(B.shape(86, 68, 94).name, 'Pear');
  assert.equal(B.shape(98, 70, 88).name, 'Inverted triangle');
  assert.equal(B.shape(90, 80, 92).name, 'Rectangle');
  assert.equal(B.shape(88, 88, 94).name, 'Apple');
});

test('JP clothing (JIS L 4005:2023)', () => {
  assert.equal(B.jpClothing(80, 62, 89, 158).number, '7R');
  assert.equal(B.jpClothing(83, 64, 91, 158).number, '9R');
  assert.equal(B.jpClothing(89, 70, 95, 158).number, '13R');
  assert.equal(B.jpClothing(70, 56, 80, 158).letter, 'SS');
  assert.equal(B.jpClothing(86, 68, 94, 158).letter, 'M');
  assert.equal(B.jpClothing(92, 76, 98, 158).letter, 'L');
  assert.equal(B.jpClothing(86, 68, 94, 170).heightOk, false);
  assert.equal(B.jpClothing(86, 68, 94, 158).heightOk, true);
});

test('CN clothing (GB/T 1335.2-2008)', () => {
  assert.equal(B.cnClothing(84, 66, 160).label, '160/84A');
  assert.equal(B.cnClothing(88, 72, 165).label, '165/88A');
  assert.equal(B.cnClothing(84, 62, 160).label, '160/84Y');      // 22 cm drop
  assert.equal(B.cnClothing(88, 77, 160).label, '160/88B');      // 11 cm drop
  assert.equal(B.cnClothing(92, 86, 160).label, '160/92C');      // 6 cm drop
  assert.equal(B.cnClothing(84, 66, 162).label.slice(0, 3), '160');
  assert.equal(B.cnClothing(84, 66, 100).label.slice(0, 3), '145');   // clamped
  assert.equal(B.cnClothing(84, 66, 220).label.slice(0, 3), '175');   // clamped
  assert.equal(B.cnClothing(84, 66, 160).alt, null);                  // exactly on size
});

test('US clothing (ASTM D5585-11e1 body measurements)', () => {
  // each table row, used as a body, maps back to itself
  const rows = [['2', 33, 26.875, 35.125], ['6', 35.25, 28.5, 37.5], ['10', 37.25, 30.5, 39.5], ['14', 40.375, 34, 42.5]];
  rows.forEach(([sz, b, w, h]) => assert.equal(B.usClothing(b * 2.54, w * 2.54, h * 2.54).size, sz));
  assert.equal(B.usClothing(86, 68, 94).size, '4');
  assert.equal(B.usClothing(50, 40, 50).size, null);            // far outside the chart
});

test('bra sizing (JIS L 4006 / ISO)', () => {
  assert.equal(B.bra(75, 65).jp, '65A');        // example from the JIS description: A65
  assert.equal(B.bra(86, 70).us, '32C');
  assert.equal(B.bra(82.5, 70).jp, '70B');
  assert.equal(B.bra(90, 70).jp, '70E');
  assert.equal(B.bra(90, 70).us, '32DD');
  assert.equal(B.bra(92.5, 70).us, '32DDD');
  assert.equal(B.bra(95, 70).us, '32G');
  assert.equal(B.bra(90, 75).us, '34C');
  assert.equal(B.bra(79, 72).band, 70);          // 72 is within 67.5-72.5
  assert.equal(B.bra(85, 73).band, 75);
  assert.equal(B.bra(77, 70).cup, 'AA');         // 7 cm drop
  assert.ok(B.bra(74, 70).note);                  // smaller than AA flagged
  assert.ok(B.bra(120, 70).note);                 // beyond G flagged
  assert.equal(B.bra(100, 85).usBand, 38);
});

test('panties by hip', () => {
  assert.deepEqual([B.panties(82).jp, B.panties(82).us, B.panties(82).cn], ['SS', 'XS', 'S']);
  assert.deepEqual([B.panties(94).jp, B.panties(94).us, B.panties(94).cn], ['M', 'M', 'L']);
  assert.deepEqual([B.panties(101).jp, B.panties(101).us, B.panties(101).cn], ['LL', 'XL', '2XL']);
  assert.ok(B.panties(70).note);
  assert.ok(B.panties(120).note);
});

test('shoes (JP cm, CN Mondopoint, US women\'s ISO 19407)', () => {
  const t = [[21.5, '21.5', '215', '4.5'], [22, '22.0', '220', '5.0'], [23, '23.0', '230', '6.0'], [23.5, '23.5', '235', '6.5'], [24, '24.0', '240', '7.0'], [25, '25.0', '250', '8.0'], [26, '26.0', '260', '9.0'], [28, '28.0', '280', '11.0']];
  t.forEach(([cm, jp, cn, us]) => { const s = B.shoes(cm); assert.deepEqual([s.jp, s.cn, s.us], [jp, cn, us], 'foot ' + cm); });
  assert.equal(B.shoes(23.6).jp, '24.0');          // rounds up to next half cm
  assert.equal(B.shoes(23.53).cn, '235');          // within 0.3 mm tolerance
  assert.equal(B.shoes(23.56).cn, '240');
  assert.ok(B.shoes(20).note && B.shoes(30).note);
});

test('input parsing and validation', () => {
  assert.equal(B.parseNum('23,5'), 23.5);
  assert.equal(B.parseNum(' 160 '), 160);
  assert.equal(B.parseNum('.5'), 0.5);
  ['', 'abc', '12abc', '-3', '1e3', '1.2.3', null, undefined, '  '].forEach(x => assert.ok(isNaN(B.parseNum(x)), String(x)));
  // ranges (metric)
  assert.equal(B.validateField('height', '160', 'metric').value, 160);
  assert.equal(B.validateField('height', '119', 'metric').ok, false);
  assert.equal(B.validateField('height', '221', 'metric').ok, false);
  assert.equal(B.validateField('age', '17', 'metric').ok, false);
  assert.equal(B.validateField('age', '28.4', 'metric').value, 28);
  assert.equal(B.validateField('weight', '29', 'metric').ok, false);
  assert.equal(B.validateField('foot', '40', 'metric').ok, false);
  assert.equal(B.validateField('height', 'abc', 'metric').error, 'Enter a number');
  // required vs optional empty
  assert.equal(B.validateField('height', '', 'metric').ok, false);
  assert.equal(B.validateField('height', '', 'metric').empty, true);
  assert.equal(B.validateField('shoulder', '', 'metric').ok, true);
  assert.equal(B.validateField('shoulder', '', 'metric').value, null);
  // ranges apply in imperial too, and messages show imperial ranges
  assert.equal(B.validateField('height', '63', 'imperial').ok, true);
  assert.equal(B.validateField('height', '40', 'imperial').ok, false);
  assert.match(B.validateField('height', '40', 'imperial').error, /in/);
  assert.equal(B.validateField('weight', '119', 'imperial').ok, true);
  assert.equal(B.validateField('weight', '20', 'imperial').ok, false);
  assert.equal(B.validateField('age', '28', 'imperial').value, 28);   // age is never converted
  assert.match(B.rangeText('height', 'imperial'), /^47–87 in$/);
});

test('cross-field validation', () => {
  assert.deepEqual(B.crossErrors({ bust: 86, underbust: 70 }), {});
  assert.ok(B.crossErrors({ bust: 70, underbust: 70 }).bust);
  assert.ok(B.crossErrors({ bust: 60, underbust: 80 }).bust);
  assert.ok(B.crossErrors({ bust: 130, underbust: 70 }).underbust);
  assert.ok(B.crossErrors({ shoulder: 30, biiliac: 45 }).biiliac);
  assert.deepEqual(B.crossErrors({}), {});
});

test('imperial round-trips (canonical metric preserved)', () => {
  ['height', 'weight', 'bust', 'underbust', 'waist', 'hip', 'shoulder', 'biiliac', 'foot'].forEach(k => {
    const f = B.FIELDS[k];
    for (let v = f.min; v <= f.max; v += (f.max - f.min) / 37) {
      // display at 1 dp (what the user sees), parse it back as the user would type it
      const shown = B.displayValue(k, v, 'imperial');
      const back = B.validateField(k, shown, 'imperial');
      const tol = f.kind === 'weight' ? 0.05 * 0.4536 + 1e-6 : (k === 'foot' ? 0.005 : 0.05) * 2.54 + 1e-6;     // half a display step
      if (back.ok) near(back.value, v, tol);
      else assert.ok(v - f.min < 0.2 || f.max - v < 0.2, `${k} ${v} -> ${shown}: ${back.error}`);  // only at the extreme bounds
    }
  });
  // exact conversions
  near(B.U.inToCm(B.U.cmToIn(160)), 160, 1e-9);
  near(B.U.lbToKg(B.U.kgToLb(54)), 54, 1e-9);
  assert.equal(B.displayValue('height', 160, 'imperial'), '63');
  assert.equal(B.displayValue('weight', 54, 'imperial'), '119');
  assert.equal(B.displayValue('foot', 23.5, 'imperial'), '9.25');
  assert.equal(B.displayValue('foot', 23.5, 'metric'), '23.5');
  assert.equal(B.displayValue('age', 28, 'imperial'), '28');
  assert.equal(B.displayValue('height', null, 'metric'), '');
  assert.deepEqual(B.U.feetInches(160), { ft: 5, in: 3 });
  assert.deepEqual(B.U.feetInches(182.9), { ft: 6, in: 0 });
});

test('imperial entry gives the same results as metric (within rounding)', () => {
  // type the sample into imperial fields, convert, compute: sizes and indices must not change
  const typed = {};
  Object.keys(S).forEach(k => {
    const shown = B.displayValue(k, S[k], 'imperial');
    const r = B.validateField(k, shown, 'imperial'); assert.ok(r.ok, k + ' ' + shown);
    typed[k] = r.value;
  });
  const a = B.compute(S), b = B.compute(typed);
  assert.equal(b.bmi.value, a.bmi.value);
  assert.equal(b.whr.value, a.whr.value);
  assert.equal(b.curv, a.curv);
  assert.equal(b.clothing.jp.label, a.clothing.jp.label);
  assert.equal(b.clothing.cn.label.slice(0, 3), a.clothing.cn.label.slice(0, 3));
  assert.equal(b.bra.us, a.bra.us);
  assert.equal(b.shoes.jp, a.shoes.jp);
});

test('missing data is handled', () => {
  assert.deepEqual(B.compute({}).missingCore.sort(), B.CORE.slice().sort());
  assert.equal(B.compute({}).bra, null);
  assert.equal(B.compute({}).shoes, null);
  const p = { ...S }; delete p.underbust; delete p.foot;
  const r = B.compute(p);
  assert.equal(r.bra, null); assert.equal(r.shoes, null); assert.equal(r.bmr, 1239);
});

test('silhouette geometry: shoulders fixed, ideal bust = hip, waist 70% of hip', () => {
  const hwC = B.halfWidths(S, S), hwI = B.halfWidths(S, B.ideal(S));
  assert.equal(hwC.shoulder, hwI.shoulder);
  near(hwI.bust, hwI.hip, 1e-9);
  near(hwI.waist / hwI.hip, 0.70, 1e-9);
  assert.ok(hwC.hip > hwC.waist);
  const path = B.silhouettePath(hwC);
  assert.match(path, /^M [\d.]+,[\d.]+ /);
  assert.match(path, / C /);
  assert.match(path, / Z$/);
  assert.equal((path.match(/\bC\b/g) || []).length >= 8, true);  // cubics, not a polyline of many L
  assert.equal((path.match(/\bL\b/g) || []).length, 0);
  // fallback shoulder (0.23 x height) when missing
  const p = { ...S }; delete p.shoulder;
  assert.ok(isFinite(B.halfWidths(p, p).bust));
  // all x coordinates (anchors and handles) stay inside the 200-wide viewBox even for wide bodies
  const big = { ...S, hip: 170, bust: 160, waist: 150 };
  const xs = B.silhouettePath(B.halfWidths(big, big)).match(/-?[\d.]+(?=,)/g).map(Number);
  assert.ok(xs.length > 8 && Math.min(...xs) >= 0 && Math.max(...xs) <= 200, xs.slice(0, 4) + '…');
  // path still goes through the measured stations (bust, waist, hip) on both sides
  function atY(d, y) {
    // sample cubic segments; we only need to confirm the path string includes the hip/waist/bust x at those y
    return d;
  }
  const hw = B.halfWidths(S, S);
  const d = B.silhouettePath(hw);
  // anchors are written as the last pair of each C, or we can check the known station coordinates appear
  [[138, hw.bust], [178, hw.waist], [228, hw.hip]].forEach(([y, w]) => {
    const xL = (100 - w).toFixed(1), xR = (100 + w).toFixed(1), ys = Number(y).toFixed(1);
    assert.ok(d.includes(xL + ',' + ys), 'left ' + y);
    assert.ok(d.includes(xR + ',' + ys), 'right ' + y);
  });
});
