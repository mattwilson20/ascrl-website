/* Shared presentation helpers. Official exported points and ranks remain authoritative. */
(() => {
  'use strict';
  const key = e => e.date + '|' + e.track;
  const cancelled = e => e.cancelled === true || /cancelled|canceled/i.test(e.status || '');
  const completed = data => data.events.filter(e => e.results.length && !cancelled(e)).sort((a,b) => a.date.localeCompare(b.date));
  const eventId = e => 'race-' + e.date + '-' + e.track.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const normalize = name => String(name).normalize('NFKC').replace(/^#\d+\s+/, '').trim().toLowerCase();
  const unique = (rows, getKey) => {
    const map = new Map();
    for (const row of rows) { const id = getKey(row); if (id) map.set(id, map.has(id) ? null : row); }
    return map;
  };
  function snapshot(data, drivers, sha) {
    const names = unique(Object.entries(drivers).map(([id,d]) => ({id, name:d.display_name})), d => normalize(d.name));
    return {schema_version:1, season:data.season, source_commit:sha,
      completed:completed(data).map(({date,track}) => ({date,track})),
      standings:data.standings.map(r => ({driver:r.driver, driver_id:names.get(normalize(r.driver))?.id || null, rank:r.rank}))};
  }
  function matches(prior, current) {
    const expected = completed(current).slice(0,-1).map(key).sort();
    return prior?.schema_version === 1 && prior.season === current.season && expected.length > 0 &&
      Array.isArray(prior.standings) && Array.isArray(prior.completed) &&
      JSON.stringify(prior.completed.map(key).sort()) === JSON.stringify(expected);
  }
  function compare(current, prior, drivers) {
    const identities = unique(Object.entries(drivers).map(([id,d]) => ({id,name:d.display_name})), d => normalize(d.name));
    const oldIds = unique(prior.standings, r => r.driver_id);
    const oldNames = unique(prior.standings, r => normalize(r.driver));
    return new Map(current.standings.map(row => {
      const id = identities.get(normalize(row.driver))?.id;
      const named = oldNames.get(normalize(row.driver));
      // Never match a name reused by a different known identity.
      const old = (id && oldIds.get(id)) || (named && (!id || !named.driver_id || named.driver_id === id) ? named : null);
      return [row.driver, old && Number.isFinite(old.rank) ? old.rank - row.rank : null];
    }));
  }
  async function json(url) {
    const r = await fetch(url, {cache:'no-store', signal:AbortSignal.timeout(7000)});
    if (!r.ok) throw Error('Comparison unavailable');
    return r.json();
  }
  let comparisonPromise;
  async function loadComparison(data) {
    if (comparisonPromise) return comparisonPromise;
    comparisonPromise = (async () => {
      if (completed(data).length < 2) return null;
      const cacheKey = 'ascrl-preseason-comparison-v1';
      let prior;
      try { prior = JSON.parse(localStorage.getItem(cacheKey)); } catch (_) { /* Private browsing. */ }
      if (!matches(prior,data)) {
        try { prior = await json('preseason-comparison.json'); } catch (_) { prior = null; }
      }
      if (!matches(prior,data)) {
        // Future bot exports: locate the preceding official table, without re-scoring races.
        const repo = 'https://api.github.com/repos/mattwilson20/ascrl-website';
        const raw = 'https://raw.githubusercontent.com/mattwilson20/ascrl-website/';
        const commits = await json(repo + '/commits?path=preseason.json&per_page=20');
        for (const commit of commits.slice(0,12)) {
          const old = await json(raw + commit.sha + '/preseason.json');
          if (old.schema_version !== 2 || !Array.isArray(old.events) || !Array.isArray(old.standings)) continue;
          const candidate = snapshot(old, {}, commit.sha);
          if (matches(candidate,data)) {
            prior = snapshot(old, await json(raw + commit.sha + '/drivers.json'), commit.sha);
            break;
          }
        }
      }
      if (!matches(prior,data)) return null;
      try { localStorage.setItem(cacheKey,JSON.stringify(prior)); } catch (_) { /* Storage is optional. */ }
      const drivers = await json('drivers.json');
      return {movement:compare(data,prior,drivers), after:prior.completed.slice().sort((a,b) => a.date.localeCompare(b.date)).at(-1)};
    })().catch(() => null);
    return comparisonPromise;
  }
  function movementCell(name) {
    const span = document.createElement('span');
    span.className = 'rank-change'; span.dataset.movementDriver = name;
    span.textContent = '—'; span.setAttribute('aria-label','Position comparison unavailable');
    return span;
  }
  async function applyMovement(data, root, note) {
    const comparison = await loadComparison(data);
    if (note) note.textContent = comparison ? 'Position change since ' + comparison.after.track + ' · ' + comparison.after.date + '. Behind = points to the leader.' : 'Behind = points to the leader. Position comparison is not available.';
    if (!comparison) return;
    for (const cell of root.querySelectorAll('[data-movement-driver]')) {
      const n = comparison.movement.get(cell.dataset.movementDriver);
      cell.className = 'rank-change' + (n > 0 ? ' up' : n < 0 ? ' down' : '');
      cell.textContent = n == null ? '—' : n > 0 ? '↑ ' + n : n < 0 ? '↓ ' + Math.abs(n) : '–';
      cell.setAttribute('aria-label', n == null ? 'No comparable previous rank' : n === 0 ? 'Position unchanged' : (n > 0 ? 'Up ' : 'Down ') + Math.abs(n) + ' position' + (Math.abs(n) === 1 ? '' : 's'));
    }
  }
  const series = e => e.series || window.ASCRL_SEASON?.preseason.find(x => x.date === e.date && x.track === e.track)?.series || 'Preseason';
  // All dates in this announced preseason are in Eastern Standard Time (UTC−05:00).
  // Do not guess a time for a future/unannounced season or an unmatched calendar entry.
  const greenFlag = e => window.ASCRL_SEASON?.preseason.some(x => x.date === e.date && x.track === e.track) ? new Date(e.date + 'T21:15:00-05:00') : null;
  const gap = (leader, row) => Number.isFinite(leader.points) && Number.isFinite(row.points) ? Math.max(0,leader.points-row.points) : '—';
  window.ASCRL_PRESEASON = {key, cancelled, completed, eventId, normalize, snapshot, matches, compare, loadComparison, movementCell, applyMovement, series, greenFlag, gap};
})();
