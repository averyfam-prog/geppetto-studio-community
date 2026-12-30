export function random(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

export function scatter(seed, count, low, high) {
  if (!Number.isInteger(count) || count < 0 || count > 100000) throw RangeError('Bad count');
  const next = random(seed);
  return Array.from({length: count}, () =>
    low.map((start, i) => start + next() * (high[i] - start)));
}

export function clock(update, replay) {
  const trace = [];
  let elapsed = 0;
  function step(keys) {
    const tick = trace.length;
    const input = replay ? replay[tick] : [...keys].sort();
    if (!input) return false;
    trace.push([...input]);
    update(1 / 60, new Set(input), tick);
    return true;
  }
  function advance(seconds, keys) {
    elapsed += seconds * 60;
    while (elapsed >= 1 - 1e-9) {
      // Sample relative input exactly once, including during catch-up.
      if (!step(typeof keys==='function'?keys():keys)) break;
      elapsed -= 1;
    }
  }
  return { step, advance, trace };
}
