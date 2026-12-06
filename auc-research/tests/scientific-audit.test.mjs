import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS, createEmptyRecord, derivePatient, parseTime, statUtils,
} from '../public/engine.js';

// Independent reference: numerical integration of concentration and cumulative
// exposure, with all infusion discontinuities split into separate intervals.
// This intentionally does not reuse the engine's superposition/AUC formulas.
const infusionHistory = [
  { start: 0, end: 2, mg: 1500 },
  { start: 12, end: 13, mg: 1000 },
  { start: 24, end: 25, mg: 1000 },
  { start: 36, end: 37, mg: 1000 },
];

function integrate(until, cl = 4, volume = 50, history = infusionHistory) {
  let concentration = 0;
  let auc = 0;
  const breakpoints = [...new Set([0, until, ...history.flatMap(d => [d.start, d.end])])]
    .filter(t => t >= 0 && t <= until).sort((a, b) => a - b);
  for (let segment = 1; segment < breakpoints.length; segment += 1) {
    const from = breakpoints[segment - 1];
    const to = breakpoints[segment];
    const middle = (from + to) / 2;
    const rate = history.filter(d => d.start <= middle && d.end > middle)
      .reduce((sum, d) => sum + d.mg / (d.end - d.start), 0);
    const steps = Math.ceil((to - from) / 0.005);
    const h = (to - from) / steps;
    const derivative = c => rate / volume - cl * c / volume;
    for (let step = 0; step < steps; step += 1) {
      const k1 = derivative(concentration);
      const c2 = concentration + h * k1 / 2;
      const k2 = derivative(c2);
      const c3 = concentration + h * k2 / 2;
      const k3 = derivative(c3);
      const c4 = concentration + h * k3;
      const k4 = derivative(c4);
      auc += h * (concentration + 2 * c2 + 2 * c3 + c4) / 6;
      concentration += h * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
    }
  }
  return { concentration, auc };
}

function atHour(hour) {
  const epoch = Date.UTC(2025, 2, 1, 0, 0, 0);
  // Return a naive local input. It represents Vietnam wall time, not UTC.
  return new Date(epoch + hour * 3600000).toISOString().slice(0, 19);
}

function validRecord({ cl = 4, volume = 50, history = infusionHistory } = {}) {
  const record = createEmptyRecord('AUC-AUDIT-01');
  Object.assign(record, { status: 'reviewed', reviewedBy: 'Kiểm thử độc lập' });
  Object.assign(record.patient, {
    age: 50, sex: 'male', weightKg: 70, heightCm: 170,
    weightSource: 'measured', icuAdmission: atHour(-24),
    infection: 'Dữ liệu tổng hợp kiểm thử', mrsa: 'unknown',
    ventilation: 'no', vasopressors: 'no', nephrotoxins: [],
  });
  Object.assign(record.eligibility, {
    adultIcu: 'yes', icuAtTdm: 'yes', firstEpisode: 'yes',
    intermittent: 'yes', priorVancomycin7d: 'no',
    dialysis: 'no', crrt: 'no', ecmo: 'no', plasmaExchange: 'no',
    pregnant: 'no', majorBurn: 'no', majorAmputation: 'no',
    doseChangedBeforeTdm: 'no', missedOrDelayed: 'no',
  });
  Object.assign(record.regimen, {
    maintenanceDoseMg: 1000, intervalH: 12, loadingDocumented: 'yes',
    historyComplete: 'yes', historyCompleteThrough: atHour(48),
  });
  record.doses = history.map((d, index) => ({
    sequence: index + 1, amountMg: d.mg, start: atHour(d.start),
    end: atHour(d.end), timeSource: 'actual', note: '',
  }));
  record.creatinines = [
    { time: atHour(-1), value: 1, unit: 'mg/dL' },
    { time: atHour(34), value: 1, unit: 'mg/dL' },
  ];
  Object.assign(record.tdm, {
    doseSequence: 3, peakTime: atHour(26),
    peakMgL: integrate(26, cl, volume, history).concentration,
    troughTime: atHour(35.5), troughMgL: integrate(35.5, cl, volume, history).concentration,
    nextDoseStart: atHour(36), assay: 'Synthetic numeric integration', lloq: 0.01, uloq: 1000,
  });
  return record;
}

function close(actual, expected, tolerance = 1e-7) {
  assert.equal(typeof actual, 'number', `Expected a numeric result, received ${actual}`);
  assert.ok(Number.isFinite(actual), `Expected finite result, received ${actual}`);
  assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)),
    `${actual} differs from independent reference ${expected}`);
}

test('independent ODE reference recovers CL and V with a loading dose before steady state', () => {
  const result = derivePatient(validRecord(), DEFAULT_SETTINGS);
  assert.equal(result.eligibleMain, true, JSON.stringify(result.issues));
  close(result.pk.cl, 4);
  close(result.pk.vd, 50);
  close(result.pk.ke, 0.08);
  close(result.pk.aucSs, 500);
});

test('early reconstructed exposure agrees with independent ODE integration', () => {
  const result = derivePatient(validRecord(), DEFAULT_SETTINGS);
  close(result.pk.auc024, integrate(24).auc);
  close(result.pk.auc2448, integrate(48).auc - integrate(24).auc);
});

test('simultaneously doubling doses and measured concentrations preserves inferred PK', () => {
  const original = validRecord();
  const doubled = structuredClone(original);
  doubled.doses.forEach(d => { d.amountMg *= 2; });
  doubled.regimen.maintenanceDoseMg *= 2;
  doubled.tdm.peakMgL *= 2;
  doubled.tdm.troughMgL *= 2;
  const a = derivePatient(original, DEFAULT_SETTINGS);
  const b = derivePatient(doubled, DEFAULT_SETTINGS);
  close(b.pk.cl, a.pk.cl);
  close(b.pk.vd, a.pk.vd);
  close(b.pk.aucSs, 2 * a.pk.aucSs);
  close(b.pk.aucTdm, 2 * a.pk.aucTdm);
});

test('µmol/L and mg/dL creatinine inputs produce equivalent renal estimates', () => {
  const mg = validRecord();
  const umol = structuredClone(mg);
  umol.creatinines.forEach(s => { s.value *= 88.4; s.unit = 'umol/L'; });
  const a = derivePatient(mg, DEFAULT_SETTINGS);
  const b = derivePatient(umol, DEFAULT_SETTINGS);
  close(b.renal.crcl, a.renal.crcl);
  for (const key of ['rodvold', 'llopis', 'goti']) {
    close(b.predictions[key].auc, a.predictions[key].auc);
  }
});

test('naive datetimes use Vietnam wall time, while explicit offsets preserve the instant', () => {
  const expected = Date.parse('2025-03-01T00:00:00+07:00');
  assert.equal(parseTime('2025-03-01T00:00:00'), expected);
  assert.equal(parseTime('2025-02-28T17:00:00Z'), expected);
  assert.equal(parseTime('2025-03-01T00:00:00+07:00'), expected);
});

test('missing actual history confirmation does not manufacture a future 24–48 hour AUC', () => {
  const record = validRecord();
  record.regimen.historyCompleteThrough = atHour(35.5);
  record.doses = record.doses.slice(0, 3);
  const result = derivePatient(record, DEFAULT_SETTINGS);
  close(result.pk.auc024, integrate(24).auc);
  assert.equal(result.pk.auc2448, null);
});

test('an unknown exclusion response cannot silently mean absent', () => {
  const record = validRecord();
  record.eligibility.priorVancomycin7d = '';
  const result = derivePatient(record, DEFAULT_SETTINGS);
  assert.equal(result.eligibleMain, false);
  assert.equal(result.eligibleSensitivity, false);
});

test('missing peritreatment creatinine is not automatically stable renal function', () => {
  const record = validRecord();
  record.creatinines = record.creatinines.slice(0, 1);
  const result = derivePatient(record, DEFAULT_SETTINGS);
  assert.equal(result.eligibleMain, false);
  assert.notEqual(result.renal.stable, true);
});

test('dialysis and ECMO remain excluded in the expanded sensitivity population', () => {
  for (const field of ['dialysis', 'crrt', 'ecmo']) {
    const record = validRecord();
    record.eligibility[field] = 'yes';
    const result = derivePatient(record, DEFAULT_SETTINGS);
    assert.equal(result.eligibleMain, false, field);
    assert.equal(result.eligibleSensitivity, false, field);
  }
});

test('postdose creatinine never replaces the baseline for a priori prediction', () => {
  const record = validRecord();
  record.creatinines[1].value = 3;
  const baseline = derivePatient(validRecord(), DEFAULT_SETTINGS);
  const changed = derivePatient(record, DEFAULT_SETTINGS);
  close(changed.renal.crcl, baseline.renal.crcl);
  for (const key of ['rodvold', 'llopis', 'goti']) {
    close(changed.predictions[key].auc, baseline.predictions[key].auc);
  }
  assert.equal(changed.eligibleMain, false);
});

test('TDM normalization uses the actual interval while steady-state AUC keeps the prescribed interval', () => {
  const delayed = infusionHistory.map((dose, index) => index === 3
    ? { ...dose, start: 37, end: 38 } : { ...dose });
  const record = validRecord({ history: delayed });
  record.tdm.troughTime = atHour(36.5);
  record.tdm.troughMgL = integrate(36.5, 4, 50, delayed).concentration;
  record.tdm.nextDoseStart = atHour(37);
  const result = derivePatient(record, DEFAULT_SETTINGS);
  close(result.pk.cl, 4);
  close(result.dosing.dailyDoseMg, 2000);
  close(result.pk.aucSs, 500);
  const atEnd = integrate(25, 4, 50, delayed);
  const atNext = integrate(37, 4, 50, delayed);
  const intervalApproximation = (atEnd.concentration + atNext.concentration) / 2
    + atNext.auc - atEnd.auc;
  close(result.pk.aucTdm, intervalApproximation * 24 / 13);
});

test('a first-dose pair is not silently added to the protocol sensitivity population', () => {
  const record = validRecord();
  Object.assign(record.tdm, {
    doseSequence: 1, peakTime: atHour(3), troughTime: atHour(11.5),
    peakMgL: integrate(3).concentration, troughMgL: integrate(11.5).concentration,
    nextDoseStart: atHour(12),
  });
  record.creatinines[1].time = atHour(10);
  const result = derivePatient(record, DEFAULT_SETTINGS);
  assert.equal(result.eligibleMain, false);
  assert.equal(result.eligibleSensitivity, false);
});

test('out-of-order dose numbering cannot disguise a second-dose pair as dose three', () => {
  const record = validRecord();
  record.doses[1].sequence = 3;
  record.doses[2].sequence = 2;
  record.doses = record.doses.slice(0, 3);
  record.regimen.historyCompleteThrough = atHour(24);
  Object.assign(record.tdm, {
    peakTime: atHour(14), troughTime: atHour(23.5), nextDoseStart: atHour(24),
    peakMgL: integrate(14).concentration, troughMgL: integrate(23.5).concentration,
  });
  record.creatinines[1].time = atHour(22);
  const result = derivePatient(record, DEFAULT_SETTINGS);
  assert.equal(result.eligibleMain, false);
  assert.equal(result.eligibleSensitivity, false);
});

test('one baseline SCr within 24 hours of an early TDM does not establish stability', () => {
  const shortHistory = [
    { start: 0, end: 1, mg: 1500 },
    { start: 6, end: 6.5, mg: 1000 },
    { start: 12, end: 12.5, mg: 1000 },
    { start: 18, end: 18.5, mg: 1000 },
  ];
  const record = validRecord({ history: shortHistory });
  record.regimen.intervalH = 6;
  record.regimen.historyCompleteThrough = atHour(24);
  record.creatinines = record.creatinines.slice(0, 1);
  Object.assign(record.tdm, {
    peakTime: atHour(13.5), troughTime: atHour(17.75), nextDoseStart: atHour(18),
    peakMgL: integrate(13.5, 4, 50, shortHistory).concentration,
    troughMgL: integrate(17.75, 4, 50, shortHistory).concentration,
  });
  const result = derivePatient(record, DEFAULT_SETTINGS);
  assert.notEqual(result.renal.stable, true);
  assert.equal(result.eligibleMain, false);
});

test('a pharmacokinetic outlier produces a review flag without automatic exclusion', () => {
  const result = derivePatient(validRecord({ cl: 0.5, volume: 7 }), DEFAULT_SETTINGS);
  assert.equal(result.eligibleMain, true, JSON.stringify(result.exclusionReasons));
  close(result.pk.vd, 7);
  assert.ok(result.issues.some(issue => issue.severity === 'warning' && issue.field === 'pk.vd'));
});

// Frozen distribution references from SciPy 1.17.0 (two-sided t survival,
// chi-square survival, and tie-corrected Kruskal-Wallis). No runtime dependency.
test('distribution helpers reproduce independent SciPy survival probabilities, including small tails', () => {
  const tReferences = [
    [0, 3, 1], [1, 7, 0.3506166628202074],
    [2.5, 113, 0.013854883204784913], [8, 20, 1.165662827148851e-7],
    [20, 200, 1.3357767058387848e-49],
  ];
  const chiReferences = [
    [0, 2, 1], [1, 1, 0.31731050786291115], [6.5, 2, 0.03877420783172202],
    [15, 6, 0.020256715056664387], [40, 4, 4.328422607120966e-8],
  ];
  for (const [value, df, expected] of tReferences) {
    const actual = statUtils.tP(value, df);
    assert.ok(actual > 0 && Math.abs(Math.log(actual / expected)) < 1e-9,
      `t survival (${value}, ${df}): ${actual} versus ${expected}`);
  }
  for (const [value, df, expected] of chiReferences) {
    const actual = statUtils.chiP(value, df);
    assert.ok(actual > 0 && Math.abs(Math.log(actual / expected)) < 1e-9,
      `chi-square survival (${value}, ${df}): ${actual} versus ${expected}`);
  }
});

test('Kruskal-Wallis agrees with SciPy for tied observations in three groups', () => {
  const result = statUtils.kw([[1, 2, 2, 4, 8], [2, 3, 3, 5, 7], [1, 6, 8, 9, 10]]);
  close(result.statistic, 2.8151898734177228, 1e-10);
  close(result.p, 0.24473116987053126, 1e-10);
});

test('linear weighted kappa agrees with an independently evaluated rational reference', () => {
  const matrix = [[12, 2, 1], [3, 15, 4], [1, 2, 10]];
  // Independently evaluated with Python Fraction: observed 17/20, expected
  // agreement 73/125, giving kappa = 133/208 exactly.
  close(statUtils.weightedKappa(matrix), 133 / 208, 1e-12);
});

function syntheticRegressionRecords() {
  return Array.from({ length: 120 }, (_, i) => {
    const dose = 30 + 10 * Math.sin(i * 0.7) + i % 5;
    const crcl = 40 + (i * 23 % 150);
    const firstDose = 10 + (i * 7 % 25);
    const time = 24 + (i * 11 % 48);
    const pressor = i % 3 === 0 ? 1 : 0;
    const ventilation = i % 4 < 2 ? 1 : 0;
    const logAuc = Math.log(500) + 0.2 * Math.log(dose / 40)
      - 0.3 * Math.log(crcl / 100) + 0.007 * (firstDose - 20)
      + 0.002 * (time - 36) + 0.07 * pressor - 0.04 * ventilation
      + 0.03 * Math.sin(1.9 * i) + 0.02 * Math.cos(0.31 * i);
    return {
      id: `AUC-REG-AUDIT-${i}`, pk: { aucTdm: Math.exp(logAuc) },
      dosing: { dailyDoseMgKg: dose, firstDoseMgKg: firstDose, timeToTdmH: time },
      renal: { crcl }, patient: {
        vasopressors: pressor ? 'yes' : 'no', ventilation: ventilation ? 'yes' : 'no',
      },
    };
  });
}

test('OLS estimates and HC3 standard errors agree with independent QR-based NumPy/SciPy calculation', () => {
  // Reference beta is solved with QR + scipy.linalg.solve_triangular; leverage
  // is rowSum(Q²), and HC3 uses the QR pseudoinverse. This avoids reproducing
  // the engine's normal-equation inverse and standardized-design implementation.
  const result = statUtils.regression(syntheticRegressionRecords());
  assert.equal(result.status, 'estimated', result.reason);
  const beta = [0.2023902236415405, -0.30034288873279746, 0.007062268390216017,
    0.0020158761790680852, 0.06725291371600088, -0.0384958300627822];
  const standardErrors = [0.010306727745132605, 0.005891994569701614,
    0.00034273030669363253, 0.00018363088690525567,
    0.005228369573060556, 0.004958901214868807];
  const critical = 1.981180359414661;
  result.coefficients.forEach((coefficient, index) => {
    close(coefficient.beta, beta[index], 1e-9);
    close(coefficient.se, standardErrors[index], 1e-9);
    close(coefficient.ciBeta[0], beta[index] - critical * standardErrors[index], 1e-9);
    close(coefficient.ciBeta[1], beta[index] + critical * standardErrors[index], 1e-9);
    close(coefficient.effectPercent, 100 * Math.expm1(beta[index] * coefficient.change), 1e-9);
  });
  close(result.intercept, 6.637540375454352, 1e-9);
  close(result.r2, 0.9707124284372078, 1e-9);
  close(result.diagnostics.maxLeverage, 0.10696525842400227, 1e-9);
});

test('multinomial coefficients and information-based uncertainty agree with an independent SciPy optimizer', () => {
  // Frozen reference: SciPy BFGS, maximum absolute likelihood gradient below
  // 2e-8, with a three-point numerical Hessian. This is independent of the
  // engine's Newton optimizer and analytic Hessian accumulation.
  let seed = 2027;
  const records = Array.from({ length: 420 }, (_, i) => {
    const dose = 30 + 10 * Math.sin(i * 0.7) + i % 5;
    const crcl = 40 + (i * 23 % 150);
    const firstDose = 10 + (i * 7 % 25);
    const time = 24 + (i * 11 % 48);
    const pressor = i % 3 === 0 ? 1 : 0;
    const ventilation = i % 4 < 2 ? 1 : 0;
    const under = 0.1 - 0.4 * Math.log(dose / 40) + 0.5 * Math.log(crcl / 100)
      - 0.01 * (firstDose - 20) + 0.003 * (time - 36)
      + 0.1 * pressor - 0.1 * ventilation;
    const over = -0.2 + 0.4 * Math.log(dose / 40) - 0.5 * Math.log(crcl / 100)
      + 0.01 * (firstDose - 20) - 0.001 * (time - 36)
      - 0.1 * pressor + 0.1 * ventilation;
    const denominator = 1 + Math.exp(under) + Math.exp(over);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const random = seed / 2 ** 32;
    const categoryTdm = random < 1 / denominator ? 'target'
      : random < (1 + Math.exp(under)) / denominator ? 'under' : 'over';
    return {
      id: `AUC-MNL-AUDIT-${i}`, categoryTdm,
      pk: { aucTdm: categoryTdm === 'target' ? 500 : categoryTdm === 'under' ? 300 : 700 },
      dosing: { dailyDoseMgKg: dose, firstDoseMgKg: firstDose, timeToTdmH: time },
      renal: { crcl }, patient: {
        vasopressors: pressor ? 'yes' : 'no', ventilation: ventilation ? 'yes' : 'no',
      },
    };
  });
  const result = statUtils.multinomial(records);
  assert.equal(result.status, 'estimated', result.reason);
  assert.deepEqual(result.groupCounts, [186, 133, 101]);
  const beta = [
    -0.08400909937884238, -0.10988907982888893, -0.007949331180630322,
    0.022459629160947608, 0.239479283359752, -0.18876427446956748,
    1.1582867255683003, -0.7690508148130566, -0.00073929211319631,
    0.017045086899737924, -0.023272368612716244, -0.14139522847718627,
  ];
  const se = [
    0.4939418459907951, 0.27695250054209036, 0.015959389969312194,
    0.008365825771017438, 0.2443373547029576, 0.2298671077847534,
    0.5919830380739612, 0.3135093395536455, 0.01862009135061104,
    0.009767459760232106, 0.290374242551296, 0.268577248381094,
  ];
  const changes = [Math.log(1.1), Math.log(1.1), 5, 12, 1, 1];
  result.coefficients.forEach((coefficient, index) => {
    const change = changes[index % 6];
    close(coefficient.beta, beta[index], 1e-6);
    close(coefficient.se, se[index], 1e-6);
    close(coefficient.or, Math.exp(beta[index] * change), 1e-6);
    close(coefficient.ci[0], Math.exp((beta[index] - 1.96 * se[index]) * change), 1e-6);
    close(coefficient.ci[1], Math.exp((beta[index] + 1.96 * se[index]) * change), 1e-6);
  });
});
