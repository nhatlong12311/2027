/** Reproducible selection and transparent denominators for the protocol's 10% audit. */
const yes = value => value === 'yes';
export function selectAuditSample(records, seed = 2027, selectedAt = new Date().toISOString()) {
  const universeIds = [...new Set(records.filter(r => r.status !== 'archived').map(r => r.id))].sort();
  let s = Number(seed) >>> 0;
  const random = () => { s += 0x6D2B79F5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pool = [...universeIds];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return { ids: pool.slice(0, Math.ceil(pool.length * .1)).sort(), seed: Number(seed) >>> 0, selectedAt, universeIds, method: 'Fisher–Yates, Mulberry32; 10% làm tròn lên; không chọn theo kết quả' };
}

export function summarizeQuality(records, settings = {}) {
  const active = records.filter(r => r.status !== 'archived');
  const selection = settings.auditSelection || {};
  const byId = new Map(active.map(r => [r.id, r]));
  const selectedIds = selection.ids || [];
  const selected = selectedIds.map(id => byId.get(id)).filter(Boolean);
  const independent = r => {
    const q = r.quality || {};
    return !!q.collector && !!q.independentReviewer && q.collector.trim() !== q.independentReviewer.trim() && !!q.independentReviewedAt && ['yes', 'no'].includes(q.discrepancyDetected);
  };
  const reviewed = selected.filter(independent);
  const discrepancies = reviewed.filter(r => yes(r.quality.discrepancyDetected));
  const resolved = discrepancies.filter(r => yes(r.quality.resolutionCompleted) && !!r.quality.discrepancyResolution?.trim());
  const currentIds = active.map(r => r.id).sort();
  const sameUniverse = Array.isArray(selection.universeIds) && JSON.stringify([...selection.universeIds].sort()) === JSON.stringify(currentIds);
  return {
    universe: active.length, required: Math.ceil(active.length * .1), selected: selected.length, reviewed: reviewed.length,
    discrepancyCount: discrepancies.length, resolvedCount: resolved.length,
    discrepancyPercent: reviewed.length ? 100 * discrepancies.length / reviewed.length : null,
    missingSelectedIds: selectedIds.filter(id => !byId.has(id)), selectionCurrent: sameUniverse,
    complete: sameUniverse && selected.length >= Math.ceil(active.length * .1) && active.length > 0 && reviewed.length === selected.length && discrepancies.length === resolved.length,
    rows: selectedIds.map(id => { const r = byId.get(id), q = r?.quality || {}; return { id, present: !!r, collector: q.collector || '', reviewer: q.independentReviewer || '', reviewedAt: q.independentReviewedAt || '', independent: r ? independent(r) : false, discrepancy: q.discrepancyDetected || '', fields: q.discrepancyFields || '', resolution: q.discrepancyResolution || '', resolved: yes(q.resolutionCompleted) }; }),
    note: 'Tỷ lệ sai lệch tính trên hồ sơ được đối chiếu độc lập; ít nhất một trường sai được tính là một hồ sơ sai. Không suy ra sai lệch bằng 0 khi chưa đối chiếu.'
  };
}
