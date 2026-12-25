"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const Book = require("../src/book.js");
const { makeTape } = require("../src/simulator.js");
const { inspect, fitThreshold, scoreResults } = require("../src/surveillance.js");
const Paper = require("../src/paper.js");

test("crossing uses best price then FIFO, and cancellation removes only remaining depth", () => {
  const book = new Book();
  const first = book.submit("sell", 50, 12, 0);
  const second = book.submit("sell", 50, 8, 0);
  book.submit("sell", 51, 3, 0);
  book.submit("buy", 51, 14, 1);
  assert.equal(book.cancel(first, 1), false);
  assert.equal(book.active.get(second).qty, 6);
  assert.deepEqual(book.events.filter(event => event.kind === "trade").map(event => event.qty), [12, 2]);
  assert.equal(book.cancel(second, 2), true);
  assert.deepEqual(book.depth("sell"), [{ price: 51, qty: 3 }]);
  assert.equal(book.events.at(-1).age, 2);
});

test("a marketable order with no liquidity does not leave a phantom resting order", () => {
  const book = new Book();
  assert.equal(book.submit("buy", 99, 2, 0, true), null);
  assert.equal(book.depth("buy").length, 0);
  assert.throws(() => book.submit("buy", 100, 1, 0), RangeError);
});

test("seeded frames are repeatable and keep visible books uncrossed across regimes", () => {
  for (const regime of ["balanced", "thin", "news"]) {
    const tape = makeTape(461, regime);
    assert.deepEqual(tape, makeTape(461, regime));
    assert.equal(tape.frames.length, 180);
    assert.ok(tape.frames.every(frame => !frame.bids.length || !frame.asks.length ||
      frame.bids[0].price < frame.asks[0].price));
  }
});

test("a completed window never uses later events or the simulator's labels", () => {
  const tape = makeTape(461);
  const all = inspect(tape);
  const { frames, events, releases } = tape;
  const truncated = { frames: frames.slice(0, 60), events: events.filter(event => event.tick < 60),
    releases: releases.filter(release => release.tick < 60), labels: [0, 1, 2, 3, 4] };
  assert.deepEqual(inspect(truncated), all.slice(0, 5));
});

test("negative alert budget handles tied scores without silently exceeding the budget", () => {
  const rows = Array.from({ length: 10 }, () => ({ positive: false, score: 0.9 }));
  rows.push({ positive: true, score: 0.99 }, { positive: true, score: 1 });
  const threshold = fitThreshold(rows, "score");
  assert.equal(threshold, 0.9);
  assert.equal(scoreResults(rows, "score", threshold).fp, 0);
  assert.equal(scoreResults(rows, "score", threshold).averagePrecision, 1);
});

const level = (price, qty, id) => ({ price, qty, queue: [{ id, qty }] });
const frame = { tick: 42, asks: [level(51, 2, 1), level(55, 4, 2)], bids: [level(49, 6, 3)] };

test("YES fill walks the book and later paper orders cannot reuse consumed depth", () => {
  const paper = new Paper();
  assert.equal(paper.order(frame, "yes", "buy", 3).total, 157);
  const next = paper.order(frame, "yes", "buy", 6);
  assert.equal(next.total, 165);
  assert.equal(next.qty, 3);
  assert.equal(paper.order(frame, "yes", "buy", 1), null);
});

test("paper orders cannot reuse the same resting order one tick later", () => {
  const paper = new Paper();
  paper.order(frame, "yes", "buy", 5);
  const later = { ...frame, tick: 43, asks: [level(51, 2, 1), level(55, 2, 2), level(56, 4, 4)] };
  assert.equal(paper.order(later, "yes", "buy", 2).total, 112);
});

test("NO uses complementary YES quotes and selling cannot create a short position", () => {
  const paper = new Paper();
  assert.equal(paper.order(frame, "no", "buy", 2).total, 102);
  assert.equal(paper.order(frame, "no", "sell", 8).total, 98);
  assert.equal(paper.positions.no, 0);
  assert.equal(paper.order(frame, "no", "sell", 8), null);
});

test("shared underlying depth affects mark and settlement credits only once", () => {
  const paper = new Paper();
  paper.order(frame, "yes", "buy", 2);
  paper.order(frame, "no", "buy", 6);
  assert.equal(paper.mark(frame), paper.cash + 4 * 45);
  const cash = paper.cash;
  assert.equal(paper.settle(true), true);
  assert.equal(paper.cash, cash + 200);
  assert.equal(paper.settle(true), false);
  assert.equal(paper.order(frame, "yes", "buy", 2), null);
});

test("cash cap permits a partial fill without allowing a negative balance", () => {
  const paper = new Paper();
  paper.cash = 55;
  assert.equal(paper.order(frame, "yes", "buy", 3).qty, 1);
  assert.equal(paper.cash, 4);
});

test("browser data matches the reproducible benchmark", () => {
  global.window = {};
  require("../src/benchmark-data.js");
  const report = JSON.parse(execFileSync(process.execPath, ["scripts/benchmark.js"]));
  assert.deepEqual(global.window.OrderFlowBenchmark, report);
  assert.equal(report.test.windows, 2880);
});
