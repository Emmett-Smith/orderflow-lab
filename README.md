# Orderflow Lab

**[Open it in your browser](https://emmett-smith.github.io/orderflow-lab/)**. Nothing to install.

An offline prediction-market simulator with a price-time priority order book, a live depth heatmap, paper trades, and a surveillance desk. Replay a fictional weather contract and see why a liquidity alert may deserve review.

![Exchange replay with a filled paper order, depth heatmap, and surveillance evidence](screenshots/exchange.png)

## Play the demo

Open [index.html](index.html) in a current browser. The demo runs from disk with no install, login, data download, or network connection. It opens on a paused example at 00:59.

- Press **Play**, step one second, or scrub the timeline. **Reset** starts a fresh session. Choose **Thin book** or **News shock** to change the quoting and announcement behavior. Change the seed and press **Enter** or **Reset** to replay a different tape.
- Buy or sell YES and NO with $100 in paper cash. Orders fill against available price levels. Rewind to inspect an alert and resume at the furthest point you've visited to trade again. The winning side pays $1 per contract at the end.
- Open a highlighted window in the **Surveillance desk** to see the cancellation share, depth withdrawal, printed volume, and public announcement context. Use **Reveal labels** to check whether the simulator injected the designated pattern. You can step forward to 02:59 to see all 15 windows.
- Open **Benchmark** for the held-out comparison.

## What the replay models

1. A seeded generator produces limit orders, cancellations, marketable orders and public announcements. The matching engine consumes the best price first, in arrival order at each price. It stores individual resting orders and emits public-style trades.
2. A separate paper account walks the displayed queue. NO uses the complementary YES prices. Within one run a resting order's ID cannot be used for the same units twice. Fills have no effect on the recorded tape. If the tape also fills an order later, the paper account conservatively subtracts prior paper consumption from the remaining displayed size. Liquidation P&L values uncovered inventory at zero. The model excludes fees, latency, and live market impact.
3. The surveillance heuristic scores 12-second windows after each one closes. A cancellation-only baseline uses the fraction of cancelled volume withdrawn within four seconds. The contextual score adds near-touch size, number of levels, recent aggression, midpoint reversion and a public-release adjustment. It reads market events and public announcements through the current window only. The experiment's labels are generated separately and are used for evaluation.

The simulator is inspired by public [CFTC guidance on disruptive practices](https://www.cftc.gov/LawRegulation/FederalRegister/FinalRules/2013-12365.html) and [Kalshi's description of prohibited conduct](https://kalshi.com/market-integrity/prohibited-trading). Actual intent requires evidence beyond this event pattern. This project's contract, orders, trade prints, news, and labels are synthetic.

## Held-out synthetic results

The experiment used 96 development tapes to choose each cutoff at a 10% false-positive budget, then evaluated 192 tapes generated from separate seeds over the same three regimes. The positive label indicates an injected scenario, and a window keeps that label even if its injected orders are filled before they can be cancelled. Ordinary refreshes and repricing can produce similar signals.

| Rule | Precision | Recall | False alerts | False-positive rate | Average precision |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fast cancellation share | 14.0% (43/307) | 9.3% (43/464) | 264 | 10.9% | 17.7% |
| Contextual score | 17.6% (52/295) | 11.2% (52/464) | 243 | 10.1% | 18.3% |

The contextual rule caught nine more injected windows on 2,880 held-out windows, while missing 412 of the 464 positives. It caught fewer patterns in the news-heavy regime (15 vs. 20), while raising fewer false alerts there (67 vs. 113). The dataset's synthetic positive prevalence is 16.1%, so even the contextual rule's average precision of 18.3% is only modestly above that reference. The comparison is descriptive and uses one generator, with no claim of live surveillance accuracy.

![Held-out results for 192 synthetic tapes](screenshots/benchmark.png)

## Reproduce

Use Node.js 20 or later. No dependencies need installing.

```bash
npm test
npm run benchmark
node scripts/benchmark.js --browser > src/benchmark-data.js
```

The tests cover FIFO execution, repeatability, causal windows, nonreusable paper liquidity, binary complements, cash caps, settlement, and agreement between the benchmark generator and the browser report. Browser playthrough verified a 62¢ YES buy, a read-only rewind, settlement, reset, and both tabs at a 390 px width. The project was built with AI assistance.

## Interview discussion

- **Why price-time priority?** It makes fills reproducible and explains how a large order can consume several price levels. In a real market we'd also need venue-specific rules and trustworthy queue data.
- **How did you avoid using future information?** Each score is produced once its 12-second window closes. The detector takes no ground-truth labels and a regression test verifies that sending a longer future tape leaves prior scores unchanged.
- **Why did you compare against fast cancels?** It's easy to compute and catch cases with heavy cancellations, but ordinary repricing can trigger it. The contextual rule's modest improvement and news-regime miss rate show how much ambiguity remains.
- **What would you need for a deployment claim?** Independently labeled market events from a different source, tests on unseen venues or regime changes, and a review process with a measured tolerance for false alerts.
