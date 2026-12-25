(function (root) {
  "use strict";

  function draw(canvas, frames, cursor, alerts, releases) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const start = Math.max(0, cursor - 83);
    const end = Math.max(65, cursor);
    const visible = frames.slice(start, cursor + 1);
    const prices = visible.flatMap(frame => [...frame.bids.slice(0, 6), ...frame.asks.slice(0, 6)].map(level => level.price));
    const grid = 5;
    const low = Math.max(0, Math.floor((Math.min(...prices, 90) - 1) / grid) * grid);
    const high = Math.min(100, Math.ceil((Math.max(...prices, 10) + 1) / grid) * grid);
    const x0 = 11, x1 = width - 45, y0 = 14, y1 = height - 29;
    const cellW = (x1 - x0) / (end - start + 1);
    const y = price => y1 - ((price - low) * (y1 - y0)) / (high - low);
    const x = tick => x0 + (tick - start + 0.5) * cellW;
    ctx.font = "10px monospace";
    ctx.textBaseline = "middle";

    for (let price = low; price <= high; price += grid) {
      const at = y(price);
      ctx.fillStyle = "#26303c";
      ctx.fillRect(x0, at, x1 - x0, 1);
      ctx.fillStyle = "#acb6c4";
      ctx.fillText(price + "¢", x1 + 7, at);
    }

    for (const frame of visible) {
      for (const [levels, color] of [[frame.bids, "130,224,180"], [frame.asks, "242,164,105"]]) {
        for (const { price, qty } of levels.slice(0, 7)) {
          ctx.fillStyle = `rgba(${color},${Math.min(.78, .1 + qty / 230)})`;
          ctx.fillRect(x(frame.tick) - cellW / 2, y(price + .42), Math.max(1, cellW - .25), y(price - .42) - y(price + .42));
        }
      }
    }

    for (const window of alerts.filter(window => window.end >= start && window.end <= cursor)) {
      const left = x(Math.max(window.start, start)) - cellW / 2;
      ctx.fillStyle = "#f2ad7218";
      ctx.fillRect(left, y0, x(window.end) + cellW / 2 - left, y1 - y0);
      ctx.fillStyle = "#f2ad72";
      ctx.fillRect(x(window.end) - 2, y0, 4, 7);
    }

    for (const release of releases.filter(release => release.tick >= start && release.tick <= cursor)) {
      ctx.strokeStyle = "#99a5ef70";
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(x(release.tick), y0);
      ctx.lineTo(x(release.tick), y1);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = "#f4f5ef";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let penDown = false;
    for (const frame of visible) {
      if (frame.mid === null) {
        penDown = false;
        continue;
      }
      if (penDown) ctx.lineTo(x(frame.tick), y(frame.mid));
      else ctx.moveTo(x(frame.tick), y(frame.mid));
      penDown = true;
    }
    ctx.stroke();
    const latest = frames[cursor].mid;
    if (latest !== null) {
      ctx.fillStyle = "#f4f5ef";
      ctx.beginPath();
      ctx.arc(x(cursor), y(latest), 3, 0, Math.PI * 2);
      ctx.fill();
    }

    const interval = width < 450 ? 24 : 12;
    for (let tick = Math.ceil(start / interval) * interval; tick <= end; tick += interval) {
      ctx.fillStyle = "#acb6c4";
      ctx.textAlign = tick === 0 ? "left" : "center";
      ctx.fillText(stamp(tick), x(tick), height - 13);
    }
    ctx.textAlign = "left";
  }

  function stamp(tick) {
    const minute = Math.floor(tick / 60).toString().padStart(2, "0");
    return minute + ":" + (tick % 60).toString().padStart(2, "0");
  }

  root.OrderFlowChart = { draw, stamp };
})(globalThis);
