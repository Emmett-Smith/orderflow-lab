(function (root) {
  "use strict";

  class Book {
    constructor() {
      this.bids = new Map();
      this.asks = new Map();
      this.active = new Map();
      this.events = [];
      this.nextId = 1;
    }

    levels(side) {
      const orders = side === "buy" ? this.bids : this.asks;
      return [...orders.keys()].sort(side === "buy" ? (a, b) => b - a : (a, b) => a - b);
    }

    depth(side, includeQueue = false) {
      const orders = side === "buy" ? this.bids : this.asks;
      return this.levels(side).map(price => ({
        price,
        qty: orders.get(price).reduce((sum, order) => sum + order.qty, 0),
        ...(includeQueue ? { queue: orders.get(price).map(({ id, qty }) => ({ id, qty })) } : {})
      }));
    }

    submit(side, price, qty, tick, market = false) {
      if (!["buy", "sell"].includes(side) || !Number.isInteger(price) ||
          price < 1 || price > 99 || !Number.isInteger(qty) || qty < 1) {
        throw new RangeError("Expected a side, a 1–99¢ limit and a positive whole quantity");
      }
      const own = side === "buy" ? this.bids : this.asks;
      const other = side === "buy" ? this.asks : this.bids;
      const opposite = side === "buy" ? "sell" : "buy";
      for (const level of this.levels(opposite)) {
        if (qty === 0 || (side === "buy" ? price < level : price > level)) break;
        const queue = other.get(level);
        while (qty > 0 && queue.length) {
          const resting = queue[0];
          const filled = Math.min(resting.qty, qty);
          this.events.push({ kind: "trade", tick, side, price: level, qty: filled });
          resting.qty -= filled;
          qty -= filled;
          if (resting.qty === 0) {
            this.active.delete(resting.id);
            queue.shift();
          }
        }
        if (queue.length === 0) other.delete(level);
      }
      if (market || qty === 0) return null;
      const id = this.nextId++;
      const order = { id, side, price, qty, tick };
      if (!own.has(price)) own.set(price, []);
      own.get(price).push(order);
      this.active.set(id, order);
      this.events.push({ ...order, kind: "add" });
      return id;
    }

    cancel(id, tick) {
      const order = this.active.get(id);
      if (!order) return false;
      const own = order.side === "buy" ? this.bids : this.asks;
      const queue = own.get(order.price);
      queue.splice(queue.indexOf(order), 1);
      if (!queue.length) own.delete(order.price);
      this.active.delete(id);
      this.events.push({ ...order, tick, age: tick - order.tick, kind: "cancel" });
      return true;
    }
  }

  if (typeof module === "object" && module.exports) module.exports = Book;
  else root.OrderFlowBook = Book;
})(globalThis);
