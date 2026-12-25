"use strict";

const { dataset, fitThreshold, scoreResults } = require("../src/surveillance.js");
const { regimes } = require("../src/simulator.js");

const development = dataset(1001, 32);
const test = dataset(30001, 64);
const metrics = ["baseline", "score"];
const thresholds = Object.fromEntries(metrics.map(metric => [metric, fitThreshold(development, metric)]));
const evaluate = rows => ({
  windows: rows.length,
  positives: rows.filter(row => row.positive).length,
  ...Object.fromEntries(metrics.map(metric => [metric, scoreResults(rows, metric, thresholds[metric])]))
});
const report = {
  protocol: { developmentFirstSeed: 1001, testFirstSeed: 30001, regimeStride: 10000,
    developmentSessions: 96, testSessions: 192, falsePositiveBudget: 0.10 },
  thresholds,
  development: evaluate(development),
  test: evaluate(test),
  regimes: Object.fromEntries(Object.keys(regimes).map(regime => [regime,
    evaluate(test.filter(row => row.regime === regime))]))
};
const json = JSON.stringify(report, null, 2);
if (process.argv.includes("--browser")) {
  process.stdout.write(`window.OrderFlowBenchmark = ${json};\n`);
} else {
  process.stdout.write(json + "\n");
}
