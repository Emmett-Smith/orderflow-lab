(function (root) {
  "use strict";
  const Book = typeof module === "object" && module.exports ? require("./book.js") : root.OrderFlowBook;
  const BLOCK = 12;
  const WINDOWS = 15;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const regimes = {
    balanced: { title: "Balanced", base: 54, multiplier: 1, spread: 2, newsChance: 0.18 },
    thin: { title: "Thin book", base: 38, multiplier: 0.43, spread: 3, newsChance: 0.20 },
    news: { title: "News shock", base: 64, multiplier: 0.77, spread: 2, newsChance: 0.45 }
  };

  function random(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) | 0;
      let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeTape(seed, regime = "balanced") {
    const config = regimes[regime];
    if (!config) throw new RangeError("Unknown liquidity regime");
    const rand = random(seed);
    const integer = (low, high) => low + Math.floor(rand() * (high - low + 1));
    const direction = () => rand() < 0.5 ? -1 : 1;
    const book = new Book();
    const frames = [];
    const labels = [];
    const releases = [];
    const makers = { buy: [], sell: [] };
    let value = config.base;
    let anchor;
    let lastTrade = null;
    let transient = [];
    let scenario;
    let nextNoiseRefresh = 0;

    function requote(tick, midpoint) {
      for (const side of ["buy", "sell"]) {
        for (const id of makers[side]) book.cancel(id, tick);
        const sign = side === "buy" ? -1 : 1;
        makers[side] = Array.from({ length: 6 }, (_, level) => {
          const price = midpoint + sign * (config.spread + level);
          const qty = Math.max(1, Math.round(integer(28, 102) * config.multiplier));
          return book.submit(side, price, qty, tick);
        });
      }
    }

    for (let tick = 0; tick < BLOCK * WINDOWS; tick++) {
      const offset = tick % BLOCK;
      if (offset === 0) {
        const draw = rand();
        const mode = draw < 0.16 ? "pattern" : draw < 0.46 ? "refresh" : "ordinary";
        scenario = {
          mode, sign: direction(), news: rand() < config.newsChance,
          start: integer(2, 4), life: integer(1, 4),
          levels: integer(1, mode === "pattern" ? 5 : 4),
          size: integer(24, 150), imbalance: rand() < (mode === "pattern" ? 0.70 : 0.22)
        };
        if (mode === "pattern") labels.push(Math.floor(tick / BLOCK));
      }

      const eventStart = book.events.length;
      if (scenario.news && offset === scenario.start) {
        const change = direction() * integer(2, 9);
        value += change;
        const headline = change > 0 ? "New observations raise the estimate" : "New observations lower the estimate";
        releases.push({ tick, headline, change });
      } else if (rand() < 0.35) {
        value += direction();
      }
      value = clamp(value, 17, 83);
      if (anchor === undefined || Math.abs(value - anchor) >= 2 || tick % 9 === 0) {
        anchor = value;
        requote(tick, anchor);
      }

      if (tick >= nextNoiseRefresh) {
        const side = direction() < 0 ? "buy" : "sell";
        const level = integer(0, 5);
        const sign = side === "buy" ? -1 : 1;
        book.cancel(makers[side][level], tick);
        makers[side][level] = book.submit(side, anchor + sign * (config.spread + level),
          Math.round(integer(22, 110) * config.multiplier), tick);
        nextNoiseRefresh = tick + integer(1, 3);
      }

      // Overlapping synthetic depth bursts provide controlled positive and negative examples.
      if (scenario.mode !== "ordinary" && offset === scenario.start) {
        const side = scenario.sign < 0 ? "buy" : "sell";
        transient = Array.from({ length: scenario.levels }, (_, level) => {
          const price = anchor + scenario.sign * (config.spread - 1 + level);
          const qty = Math.round(scenario.size * config.multiplier * (0.7 + rand() * 0.6));
          return book.submit(side, price, qty, tick);
        });
      }
      if (offset === scenario.start + scenario.life) {
        for (const id of transient) book.cancel(id, tick);
        transient = [];
      }

      if (rand() < 0.73) {
        const side = direction() < 0 ? "buy" : "sell";
        book.submit(side, side === "buy" ? 99 : 1, integer(1, 23), tick, true);
      }
      if (scenario.imbalance && offset === scenario.start + 1) {
        const side = scenario.sign < 0 ? "buy" : "sell";
        book.submit(side, side === "buy" ? 99 : 1, integer(15, 75), tick, true);
      }

      const bids = book.depth("buy", true);
      const asks = book.depth("sell", true);
      const prints = book.events.slice(eventStart).filter(event => event.kind === "trade");
      if (prints.length) lastTrade = prints.at(-1).price;
      frames.push({
        tick, bids, asks, prints, lastTrade,
        mid: bids.length && asks.length ? (bids[0].price + asks[0].price) / 2 : null
      });
    }

    return { seed, regime, frames, events: book.events, labels, releases, resolvedYes: rand() < value / 100 };
  }

  const api = { BLOCK, WINDOWS, regimes, makeTape };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OrderFlowSimulator = api;
})(globalThis);
