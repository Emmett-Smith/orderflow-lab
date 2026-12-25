(function (root) {
  "use strict";
  class Paper {
    constructor() {
      this.cash = 10000;
      this.startingCash = this.cash;
      this.positions = { yes: 0, no: 0 };
      this.fills = [];
      this.used = new Map();
      this.settled = false;
    }

    remaining(order) {
      return Math.max(0, order.qty - (this.used.get(order.id) || 0));
    }

    order(frame, outcome, action, qty) {
      if (this.settled || !["yes", "no"].includes(outcome) ||
          !["buy", "sell"].includes(action) || !Number.isInteger(qty) || qty < 1) {
        return null;
      }
      const isBuy = action === "buy";
      const isYes = outcome === "yes";
      const side = isBuy === isYes ? "asks" : "bids";
      let total = 0;
      let filled = 0;
      let left = isBuy ? qty : Math.min(qty, this.positions[outcome]);

      for (const level of frame[side]) {
        if (left === 0) break;
        const price = isYes ? level.price : 100 - level.price;
        for (const order of level.queue) {
          const maxAffordable = isBuy ? Math.floor((this.cash - total) / price) : left;
          const size = Math.min(left, this.remaining(order), maxAffordable);
          if (size <= 0) continue;
          this.used.set(order.id, (this.used.get(order.id) || 0) + size);
          filled += size;
          left -= size;
          total += price * size;
        }
      }
      if (!filled) return null;
      this.cash += isBuy ? -total : total;
      this.positions[outcome] += isBuy ? filled : -filled;
      const fill = { tick: frame.tick, outcome, action, qty: filled, requested: qty, total };
      this.fills.unshift(fill);
      return fill;
    }

    mark(frame) {
      let liquidation = this.cash;
      for (const outcome of ["yes", "no"]) {
        let remaining = this.positions[outcome];
        const side = outcome === "yes" ? "bids" : "asks";
        for (const { price, queue } of frame[side]) {
          const available = Math.min(remaining, queue.reduce((sum, order) => sum + this.remaining(order), 0));
          liquidation += available * (outcome === "yes" ? price : 100 - price);
          remaining -= available;
          if (!remaining) break;
        }
      }
      return liquidation;
    }

    settle(yes) {
      if (this.settled) return false;
      this.cash += 100 * this.positions[yes ? "yes" : "no"];
      this.positions = { yes: 0, no: 0 };
      this.settled = true;
      return true;
    }
  }

  if (typeof module === "object" && module.exports) module.exports = Paper;
  else root.OrderFlowPaper = Paper;
})(globalThis);
