(function (root) {
  "use strict";
  const simulator = typeof module === "object" && module.exports ? require("./simulator.js") : root.OrderFlowSimulator;
  const { BLOCK, regimes, makeTape } = simulator;
  const addQty = (sum, event) => sum + event.qty;

  function inspect({ frames, events, releases }) {
    const windows = Array.from({ length: frames.length / BLOCK }, (_, index) => ({
      index, start: index * BLOCK, end: index * BLOCK + BLOCK - 1, events: []
    }));
    for (const event of events) windows[Math.floor(event.tick / BLOCK)].events.push(event);
    return windows.map(({ index, start, end, events }) => {
      const hadNews = releases.some(release => release.tick >= start && release.tick <= end);
      const cancelled = events.filter(event => event.kind === "cancel");
      const rapid = cancelled.filter(event => event.age <= 4);
      const rapidQty = rapid.reduce(addQty, 0);
      const cancelQty = cancelled.reduce(addQty, 0);
      const baseline = cancelQty ? rapidQty / cancelQty : 0;
      const sides = ["buy", "sell"].map(side => {
        const bursts = new Map();
        for (const event of rapid) {
          if (event.side !== side) continue;
          if (!bursts.has(event.tick)) bursts.set(event.tick, []);
          bursts.get(event.tick).push(event);
        }
        const candidates = [...bursts].map(([tick, orders]) => {
          const displayed = frames[Math.max(0, tick - 1)][side === "buy" ? "bids" : "asks"];
          const top = displayed.slice(0, 4);
          const pressureQty = top.reduce(addQty, 0);
          const near = orders.filter(order => top.some(level => level.price === order.price));
          const breadth = new Set(near.map(order => order.price)).size;
          const share = Math.min(1, near.reduce(addQty, 0) / Math.max(pressureQty, 1));
          const earliest = Math.min(...orders.map(order => order.tick - order.age));
          const traded = events.filter(event => event.kind === "trade" &&
            event.tick >= earliest && event.tick <= tick && event.side === side).reduce(addQty, 0);
          const peak = frames[Math.max(0, tick - 1)].mid;
          const after = frames[Math.min(tick + 1, end)].mid;
          const reversion = peak === null || after === null ? 0 :
            Math.max(0, (peak - after) * (side === "buy" ? 1 : -1));
          const score = 0.13 * baseline + 0.34 * share + 0.20 * Math.min(breadth / 4, 1) +
            0.18 * Math.min(traded / 40, 1) + 0.15 * Math.min(reversion / 2, 1) -
            (hadNews ? 0.09 : 0);
          return { tick, side, breadth, share, traded, reversion, score };
        });
        return candidates.sort((a, b) => b.score - a.score)[0];
      });
      const evidence = sides.filter(Boolean).sort((a, b) => b.score - a.score)[0] ||
        { tick: end, side: "—", breadth: 0, share: 0, traded: 0, reversion: 0, score: 0 };
      return { index, start, end, baseline, rapidQty, cancelQty, hadNews, ...evidence, score: Math.max(0, evidence.score) };
    });
  }

  function dataset(firstSeed, count) {
    return Object.keys(regimes).flatMap((regime, group) =>
      Array.from({ length: count }, (_, offset) => {
        const tape = makeTape(firstSeed + group * 10000 + offset, regime);
        return inspect(tape).map(window => ({ ...window, regime, positive: tape.labels.includes(window.index) }));
      }).flat()
    );
  }

  function fitThreshold(rows, metric, budget = 0.10) {
    const negatives = rows.filter(row => !row.positive).map(row => row[metric]).sort((a, b) => b - a);
    return negatives[Math.floor(negatives.length * budget)];
  }

  function scoreResults(rows, metric, threshold) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (const row of rows) {
      if (row[metric] > threshold) {
        if (row.positive) tp++;
        else fp++;
      } else if (row.positive) fn++;
      else tn++;
    }
    const ranked = [...rows].sort((a, b) => b[metric] - a[metric]);
    let previousTp = 0;
    let rankedTp = 0;
    let ap = 0;
    for (let i = 0; i < ranked.length; i++) {
      if (ranked[i].positive) rankedTp++;
      if (ranked[i + 1]?.[metric] === ranked[i][metric]) continue;
      ap += (rankedTp - previousTp) * (rankedTp / (i + 1));
      previousTp = rankedTp;
    }
    return {
      tp, fp, fn, tn,
      precision: tp / (tp + fp || 1),
      recall: tp / (tp + fn || 1),
      falsePositiveRate: fp / (fp + tn || 1),
      averagePrecision: ap / (tp + fn || 1)
    };
  }

  const api = { inspect, dataset, fitThreshold, scoreResults };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OrderFlowSurveillance = api;
})(globalThis);
