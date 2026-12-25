(function () {
  "use strict";

  const { makeTape, regimes } = window.OrderFlowSimulator;
  const { inspect } = window.OrderFlowSurveillance;
  const { draw, stamp } = window.OrderFlowChart;
  const benchmark = window.OrderFlowBenchmark;
  const $ = id => document.getElementById(id);
  const dollars = cents => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
  const cents = value => value === null || value === undefined ? "—" : value + "¢";
  const percent = value => (value * 100).toFixed(1) + "%";
  const tradeButtons = [...document.querySelectorAll("[data-trade]")];
  let tape, windows, paper, cursor, furthest, focused;
  let timer = null;

  const text = (id, value) => { $(id).textContent = value; };
  const lastTick = () => tape.frames.length - 1;
  const ready = () => cursor === furthest && !paper.settled;
  const flags = () => windows.filter(row => row.end <= cursor && row.score > benchmark.thresholds.score);

  function setPlaying(active) {
    if (timer !== null) clearInterval(timer);
    timer = null;
    if (active && cursor < lastTick()) {
      const speed = Number($("speed").value);
      timer = setInterval(() => moveTo(cursor + 1), 1000 / speed);
    }
    $("play").innerHTML = timer === null ? "▶ <span>Play</span>" : "❚❚ <span>Pause</span>";
    $("play").setAttribute("aria-label", timer === null ? "Play replay" : "Pause replay");
  }

  function moveTo(position, windowIndex = null) {
    cursor = Math.max(0, Math.min(lastTick(), position));
    furthest = Math.max(furthest, cursor);
    focused = windowIndex;
    if (cursor === lastTick()) {
      setPlaying(false);
      if (paper.settle(tape.resolvedYes)) {
        text("tradeNotice", "Contract resolved " + (tape.resolvedYes ? "YES" : "NO") + ". The paper ledger is settled.");
      }
    }
    render();
  }

  function load(preview = false) {
    if (!$("seed").reportValidity()) return;
    if (!$("seed").value) $("seed").value = 461;
    setPlaying(false);
    tape = makeTape(Number($("seed").value), $("regime").value);
    windows = inspect(tape);
    paper = new window.OrderFlowPaper();
    cursor = furthest = preview ? 59 : 0;
    focused = null;
    $("seek").max = lastTick();
    text("tradeNotice", "Starting cash is $100.00.");
    render();
  }

  function renderBook(id, levels, allLevels, side) {
    const max = Math.max(1, ...allLevels.map(level => level.qty));
    const rows = levels.map(level => `<tr class="${side}-row"><td>${side === "bid" ? "Bid" : "Ask"}</td>` +
      `<td>${cents(level.price)}</td><td style="--depth:${100 * level.qty / max}%">${level.qty}</td></tr>`);
    while (rows.length < 6) rows.push('<tr><td>—</td><td>—</td><td>—</td></tr>');
    $(id).innerHTML = rows.join("");
  }

  function renderEvidence(flagged) {
    const completed = windows.filter(window => window.end <= cursor);
    const reveal = $("reveal").checked;
    const choices = reveal ? completed : flagged;
    const current = completed.find(window => window.index === focused) ?? flagged.at(-1) ?? completed.at(-1);
    $("alerts").replaceChildren(...choices.map(window => {
      const button = document.createElement("button");
      const flag = window.score > benchmark.thresholds.score;
      const label = tape.labels.includes(window.index);
      button.type = "button";
      button.classList.toggle("flag", flag);
      button.setAttribute("aria-pressed", String(current === window));
      button.textContent = stamp(window.end) + (reveal ? (label ? " · Injected" : " · Control") : " · Alert");
      button.addEventListener("click", () => {
        setPlaying(false);
        moveTo(window.end, window.index);
        $("alerts").querySelector('[aria-pressed="true"]')?.focus();
      });
      return button;
    }));
    if (!current) {
      $("evidence").innerHTML = "<p>The first window closes at 00:11. Play or step forward to inspect its evidence.</p>";
      return;
    }
    const alert = current.score > benchmark.thresholds.score;
    const label = reveal ? (tape.labels.includes(current.index) ? "Injected pattern" : "Control window") : "";
    const cells = [
      ["Fast-cancel share", percent(current.baseline)],
      ["Near-touch withdrawal", percent(current.share)],
      ["Price levels pulled", current.breadth],
      ["Aggressive volume", current.traded],
      ["Midpoint reversal", cents(current.reversion)],
      ["Public release", current.hadNews ? "Yes" : "No"]
    ];
    $("evidence").innerHTML = `<p><strong>${alert ? "Review flagged" : "Below alert threshold"}</strong> · ${stamp(current.start)}–${stamp(current.end)}` +
      ` · Context score ${current.score.toFixed(2)} / cutoff ${benchmark.thresholds.score.toFixed(2)}${label ? " · " + label : ""}</p>` +
      "<dl>" + cells.map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join("") + "</dl>";
  }

  function renderTape(frames) {
    const prints = frames.slice(-10).flatMap(frame => frame.prints);
    const publicEvents = [...prints, ...tape.releases.filter(release => release.tick <= cursor)]
      .sort((a, b) => b.tick - a.tick).slice(0, 7);
    $("prints").innerHTML = publicEvents.map(event => {
      const content = event.headline || `${event.side === "buy" ? "Buy" : "Sell"} ${event.qty} @ ${cents(event.price)}`;
      const tone = event.headline || event.side === "sell" ? "attention" : "positive";
      return `<li><time>${stamp(event.tick)}</time><span class="${tone}">${content}</span></li>`;
    }).join("") || "<li>No prints yet</li>";
  }

  function render() {
    const frame = tape.frames[cursor];
    const flagged = flags();
    const bid = frame.bids[0]?.price;
    const ask = frame.asks[0]?.price;
    const seen = tape.frames.slice(0, cursor + 1);
    const volume = seen.reduce((sum, point) => sum + point.prints.reduce((qty, trade) => qty + trade.qty, 0), 0);
    text("mid", cents(frame.mid));
    text("bidAsk", cents(bid) + " / " + cents(ask));
    text("lastTrade", cents(frame.lastTrade));
    text("volume", volume.toLocaleString("en-US"));
    text("alertCount", flagged.length + " / " + windows.filter(row => row.end <= cursor).length);
    text("timestamp", stamp(cursor) + " / " + stamp(lastTick()));
    $("seek").value = cursor;
    $("seek").setAttribute("aria-valuetext", stamp(cursor));
    $("step").disabled = cursor === lastTick();
    $("play").disabled = cursor === lastTick();

    const asks = frame.asks.slice(0, 6);
    const bids = frame.bids.slice(0, 6);
    renderBook("asks", [...asks].reverse(), [...asks, ...bids], "ask");
    renderBook("bids", bids, [...asks, ...bids], "bid");
    text("spread", bid !== undefined && ask !== undefined ? ` Spread  ${cents(ask - bid)} ` : "One-sided book");
    draw($("chart"), tape.frames, cursor, flagged, tape.releases);

    text("cash", dollars(paper.cash));
    const ledgerFrame = tape.frames[furthest];
    const pnl = paper.mark(ledgerFrame) - paper.startingCash;
    text("pnl", (pnl > 0 ? "+" : "") + dollars(pnl));
    $("pnl").className = pnl > 0 ? "positive" : pnl < 0 ? "attention" : "";
    text("yesPosition", paper.positions.yes);
    text("noPosition", paper.positions.no);
    text("ticketStatus", paper.settled ? "Settled " + (tape.resolvedYes ? "YES" : "NO") :
      ready() ? "Walk the displayed book" : "Replay only · resume at " + stamp(furthest));
    for (const button of tradeButtons) {
      const [action, outcome] = button.dataset.trade.split(" ");
      button.disabled = !ready() || (action === "sell" && !paper.positions[outcome]);
    }
    $("fills").innerHTML = paper.fills.slice(0, 3).map(fill =>
      `<div>${stamp(fill.tick)} · ${fill.action.toUpperCase()} ${fill.qty} ${fill.outcome.toUpperCase()} · ${dollars(fill.total)}</div>`
    ).join("");
    renderEvidence(flagged);
    renderTape(seen);
  }

  function tab(showBenchmark) {
    $("replayPane").hidden = showBenchmark;
    $("benchmarkPane").hidden = !showBenchmark;
    $("replayTab").setAttribute("aria-pressed", String(!showBenchmark));
    $("benchmarkTab").setAttribute("aria-pressed", String(showBenchmark));
    if (showBenchmark) setPlaying(false);
    else render();
  }

  function renderBenchmark() {
    const rows = [["All regimes", benchmark.test], ...Object.entries(benchmark.regimes).map(([key, row]) => [regimes[key].title, row])];
    const compare = (row, key) => percent(row.baseline[key]) + " → " + percent(row.score[key]);
    $("benchRows").innerHTML = rows.map(([name, row]) =>
      `<tr><th scope="row">${name}</th><td>${row.windows.toLocaleString("en-US")}</td><td>${compare(row, "precision")}</td><td>${compare(row, "recall")}</td><td>${row.baseline.fp} → ${row.score.fp}</td></tr>`
    ).join("");
    const test = benchmark.test;
    const cards = [
      ["Held-out windows", test.windows.toLocaleString("en-US")],
      ["Detector precision", percent(test.score.precision)],
      ["Detector recall", percent(test.score.recall)],
      ["False-positive rate", percent(test.score.falsePositiveRate)]
    ];
    $("benchCards").innerHTML = cards.map(([name, value]) => `<div><span>${name}</span><strong>${value}</strong></div>`).join("");
    text("benchAP", compare(test, "averagePrecision"));
  }

  $("play").addEventListener("click", () => setPlaying(timer === null));
  $("step").addEventListener("click", () => { setPlaying(false); moveTo(cursor + 1); });
  $("speed").addEventListener("change", () => { if (timer !== null) setPlaying(true); });
  $("seek").addEventListener("input", () => { setPlaying(false); moveTo(Number($("seek").value)); });
  $("reset").addEventListener("click", () => load());
  $("regime").addEventListener("change", () => load());
  $("seed").addEventListener("keydown", event => { if (event.key === "Enter") load(); });
  $("reveal").addEventListener("change", () => renderEvidence(flags()));
  $("replayTab").addEventListener("click", () => tab(false));
  $("benchmarkTab").addEventListener("click", () => tab(true));
  for (const button of tradeButtons) {
    button.addEventListener("click", () => {
      if (!ready() || !$("qty").value || !$("qty").reportValidity()) return;
      const [action, outcome] = button.dataset.trade.split(" ");
      const fill = paper.order(tape.frames[cursor], outcome, action, Number($("qty").value));
      text("tradeNotice", fill ? `${action === "buy" ? "Bought" : "Sold"} ${fill.qty}/${fill.requested} ${outcome.toUpperCase()} at ${(fill.total / fill.qty).toFixed(1)}¢ avg.` :
        "No fill at the available depth, cash or inventory.");
      render();
    });
  }
  new ResizeObserver(() => {
    if (tape && !$("replayPane").hidden) draw($("chart"), tape.frames, cursor, flags(), tape.releases);
  }).observe($("chart"));

  window.render_game_to_text = () => JSON.stringify({
    cursor, furthest, cash: paper.cash, positions: paper.positions, settled: paper.settled,
    regime: tape.regime, seed: tape.seed, flags: flags().map(window => window.end), tab: $("benchmarkPane").hidden ? "exchange" : "benchmark"
  });

  renderBenchmark();
  load(true);
})();
