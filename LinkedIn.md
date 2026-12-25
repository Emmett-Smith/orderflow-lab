# LinkedIn Projects draft

**Title** · Orderflow Lab — Synthetic Prediction Exchange and Surveillance Replay

**Dates** · December 2026

**Project link** · [Orderflow Lab](https://github.com/Emmett-Smith/orderflow-lab) (private portfolio repository)

**Description**

- Built a browser simulator for a binary prediction market, with a price-time priority book, liquidity heatmap, and paper execution against displayed depth.
- Benchmarked a contextual surveillance heuristic against a fast-cancellation baseline on 2,880 held-out synthetic windows.
- Caught 52 of 464 injected windows versus 43 for the baseline, with 243 false alerts versus 264. Low recall limits the current detector to a synthetic demonstration.

**Skills** · Market microstructure, event-driven simulation, JavaScript, model evaluation, data visualization.

**Media**

- [Exchange replay](screenshots/exchange.png). A filled YES order sits beside the depth heatmap and evidence from a flagged window.
- [Held-out results](screenshots/benchmark.png). The results compare precision, recall, and false alerts across three liquidity regimes.

**One-line explanation** · I built a small prediction exchange and tested whether context helps distinguish injected order-book disturbances from ordinary cancellations.

**Interview prep** · Explain price-time priority, why a distinct seed is a weaker test than a new data source, and what evidence a reviewer would need to infer intent.
