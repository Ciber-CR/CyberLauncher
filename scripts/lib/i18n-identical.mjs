/** Exact per-key, per-locale equality decisions; stale or blanket exceptions fail. */
export function auditIdenticalValues(referenceCode, catalogs, policy) {
  const problems = [];
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) return ['Expected an explicit equality policy.'];
  const reference = catalogs.get(referenceCode);
  if (!reference) return problems;
  for (const [code, catalog] of catalogs) {
    if (code === referenceCode) continue;
    const entries = policy[code];
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) { problems.push(`${code}: missing equality decisions`); continue; }
    for (const [key, value] of Object.entries(catalog)) {
      if (typeof value === 'string' && value === reference[key]) {
        const decision = entries[key];
        if (!decision || decision.value !== value || typeof decision.reason !== 'string' || !decision.reason.trim()) problems.push(`${code}.${key}: identical to reference without an exact reason`);
      }
    }
    for (const [key, decision] of Object.entries(entries)) {
      if (!decision || decision.value !== reference[key] || decision.value !== catalog[key]) problems.push(`${code}.${key}: stale equality decision`);
    }
  }
  for (const code of Object.keys(policy)) if (code === referenceCode || !catalogs.has(code)) problems.push(`${code}: equality decisions for an unregistered/non-target catalog`);
  return problems;
}
