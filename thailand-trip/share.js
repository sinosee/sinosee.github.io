(function (global) {
  const CAT_COLORS = {
    food: "#fff4d2",
    transport: "#ffe08a",
    shopping: "#ffd0a3",
    spa: "#fff1dc",
    tickets: "#f3c27a",
    hotel: "#7a3d16",
    other: "#c96516",
  };

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function fillRound(ctx, x, y, w, h, r, fill) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, h, r);
    ctx.fill();
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function ensureFonts() {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    if (document.fonts && document.fonts.load) {
      await Promise.all([
        document.fonts.load("400 64px Huninn"),
        document.fonts.load("700 48px Nunito"),
        document.fonts.load("800 96px Nunito"),
      ]);
    }
  }

  function drawBackground(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#f7c15a");
    g.addColorStop(0.45, "#f0a03a");
    g.addColorStop(1, "#e07d2c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.arc(w - 80, 70, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    ctx.beginPath();
    ctx.arc(90, h - 60, 160, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawDonut(ctx, cx, cy, radius, thickness, slices) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius + thickness / 2 + 10, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 247, 232, 0.92)";
    ctx.fill();
    const total = slices.reduce((sum, row) => sum + Number(row.thbValue || 0), 0) || 1;
    let start = -Math.PI / 2;
    slices.forEach((row) => {
      const value = Number(row.thbValue || 0);
      if (!(value > 0)) return;
      const sweep = (value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius + thickness / 2, start, start + sweep);
      ctx.closePath();
      ctx.fillStyle = row.color;
      ctx.fill();
      start += sweep;
    });
    ctx.beginPath();
    ctx.arc(cx, cy, radius - thickness / 2, 0, Math.PI * 2);
    ctx.fillStyle = "#fff7e8";
    ctx.fill();
  }

  function drawStory(ctx, data, mascot) {
    const w = 1080;
    const h = 1920;
    drawBackground(ctx, w, h);

    if (mascot) {
      ctx.save();
      roundRect(ctx, 72, 78, 132, 132, 36);
      ctx.clip();
      ctx.drawImage(mascot, 72, 78, 132, 132);
      ctx.restore();
    }

    ctx.fillStyle = "#fff";
    ctx.font = "400 54px Huninn, sans-serif";
    ctx.fillText(data.title, 228, 132);
    ctx.font = "400 32px Huninn, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText(data.dateRange, 228, 182);

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "400 34px Huninn, sans-serif";
    ctx.fillText("總使費", 72, 280);
    ctx.fillStyle = "#fff";
    ctx.font = "800 108px Nunito, Huninn, sans-serif";
    ctx.fillText(data.totalTHB, 72, 392);
    ctx.font = "400 40px Huninn, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillText("約 " + data.totalHKD, 72, 452);

    const payW = 292;
    data.payments.forEach((pay, i) => {
      const x = 72 + i * (payW + 18);
      fillRound(ctx, x, 492, payW, 168, 32, "rgba(255,255,255,0.2)");
      ctx.fillStyle = "#fff";
      ctx.font = "400 30px Huninn, sans-serif";
      ctx.fillText(pay.emoji + " " + pay.label, x + 24, 548);
      ctx.font = "800 36px Nunito, Huninn, sans-serif";
      ctx.fillText(pay.thb, x + 24, 598);
      ctx.font = "400 24px Huninn, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillText("≈" + pay.hkd, x + 24, 636);
    });

    let y = 688;
    if (data.unsetTHB) {
      fillRound(ctx, 72, y, 936, 64, 22, "rgba(255,255,255,0.16)");
      ctx.fillStyle = "#fff";
      ctx.font = "400 28px Huninn, sans-serif";
      ctx.fillText("未揀付款方法  " + data.unsetTHB, 96, y + 42);
      y += 84;
    }

    fillRound(ctx, 72, y, 452, 120, 28, "rgba(255,255,255,0.2)");
    fillRound(ctx, 556, y, 452, 120, 28, "rgba(255,255,255,0.2)");
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "400 28px Huninn, sans-serif";
    ctx.fillText("記帳筆數", 100, y + 46);
    ctx.fillText("每日平均", 584, y + 46);
    ctx.fillStyle = "#fff";
    ctx.font = "800 40px Nunito, Huninn, sans-serif";
    ctx.fillText(data.countLabel, 100, y + 96);
    ctx.fillText(data.dailyAvgTHB, 584, y + 96);
    y += 156;

    fillRound(ctx, 72, y, 936, 520, 36, "rgba(255,255,255,0.16)");
    ctx.fillStyle = "#fff";
    ctx.font = "400 36px Huninn, sans-serif";
    ctx.fillText("分類統計", 108, y + 58);
    drawDonut(ctx, 250, y + 290, 118, 42, data.categories);
    ctx.fillStyle = "#7a3d16";
    ctx.font = "800 28px Nunito, Huninn, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(data.categories.length + " 類", 250, y + 300);
    ctx.textAlign = "left";

    data.categories.slice(0, 7).forEach((cat, i) => {
      const rowY = y + 108 + i * 54;
      ctx.fillStyle = cat.color;
      ctx.beginPath();
      ctx.arc(430, rowY - 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "400 28px Huninn, sans-serif";
      ctx.fillText(cat.emoji + " " + cat.label, 454, rowY);
      ctx.font = "700 26px Nunito, Huninn, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(cat.thb + "  " + cat.pct, 972, rowY);
      ctx.textAlign = "left";
    });
    y += 552;

    fillRound(ctx, 72, y, 936, 280, 36, "rgba(255,255,255,0.16)");
    ctx.fillStyle = "#fff";
    ctx.font = "400 36px Huninn, sans-serif";
    ctx.fillText("最大三筆", 108, y + 58);
    data.top.forEach((row, i) => {
      const rowY = y + 118 + i * 52;
      ctx.font = "400 30px Huninn, sans-serif";
      ctx.fillText(i + 1 + ".  " + row.title, 108, rowY);
      ctx.font = "800 30px Nunito, Huninn, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(row.thb, 972, rowY);
      ctx.textAlign = "left";
    });

    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = "400 26px Huninn, sans-serif";
    ctx.fillText("泰銖 · 港紙 · 泰國旅行記帳", 72, 1860);
  }

  function drawSquare(ctx, data, mascot) {
    const w = 1080;
    drawBackground(ctx, w, w);

    if (mascot) {
      ctx.save();
      roundRect(ctx, 56, 48, 96, 96, 28);
      ctx.clip();
      ctx.drawImage(mascot, 56, 48, 96, 96);
      ctx.restore();
    }

    ctx.fillStyle = "#fff";
    ctx.font = "400 44px Huninn, sans-serif";
    ctx.fillText(data.title, 172, 92);
    ctx.font = "400 26px Huninn, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillText(data.dateRange, 172, 132);

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "400 28px Huninn, sans-serif";
    ctx.fillText("總使費", 56, 196);
    ctx.fillStyle = "#fff";
    ctx.font = "800 78px Nunito, Huninn, sans-serif";
    ctx.fillText(data.totalTHB, 56, 276);
    ctx.font = "400 30px Huninn, sans-serif";
    ctx.fillText("約 " + data.totalHKD, 56, 322);

    const payW = 308;
    data.payments.forEach((pay, i) => {
      const x = 56 + i * (payW + 16);
      fillRound(ctx, x, 350, payW, 128, 26, "rgba(255,255,255,0.2)");
      ctx.fillStyle = "#fff";
      ctx.font = "400 26px Huninn, sans-serif";
      ctx.fillText(pay.emoji + " " + pay.label, x + 20, 394);
      ctx.font = "800 30px Nunito, Huninn, sans-serif";
      ctx.fillText(pay.thb, x + 20, 434);
      ctx.font = "400 22px Huninn, sans-serif";
      ctx.fillText("≈" + pay.hkd, x + 20, 462);
    });

    let y = 494;
    if (data.unsetTHB) {
      fillRound(ctx, 56, y, 968, 48, 18, "rgba(255,255,255,0.16)");
      ctx.fillStyle = "#fff";
      ctx.font = "400 24px Huninn, sans-serif";
      ctx.fillText("未揀付款方法  " + data.unsetTHB, 80, y + 32);
      y += 60;
    }

    fillRound(ctx, 56, y, 470, 84, 24, "rgba(255,255,255,0.2)");
    fillRound(ctx, 554, y, 470, 84, 24, "rgba(255,255,255,0.2)");
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "400 22px Huninn, sans-serif";
    ctx.fillText("記帳筆數", 80, y + 32);
    ctx.fillText("每日平均", 578, y + 32);
    ctx.fillStyle = "#fff";
    ctx.font = "800 30px Nunito, Huninn, sans-serif";
    ctx.fillText(data.countLabel, 80, y + 66);
    ctx.fillText(data.dailyAvgTHB, 578, y + 66);
    y += 100;

    const catH = data.unsetTHB ? 318 : 360;
    fillRound(ctx, 56, y, 968, catH, 30, "rgba(255,255,255,0.16)");
    ctx.fillStyle = "#fff";
    ctx.font = "400 28px Huninn, sans-serif";
    ctx.fillText("分類統計", 84, y + 42);
    drawDonut(ctx, 196, y + catH / 2 + 10, 78, 30, data.categories);
    ctx.fillStyle = "#7a3d16";
    ctx.font = "800 22px Nunito, Huninn, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(data.categories.length + " 類", 196, y + catH / 2 + 18);
    ctx.textAlign = "left";
    data.categories.slice(0, 7).forEach((cat, i) => {
      const rowY = y + 78 + i * 38;
      ctx.fillStyle = cat.color;
      ctx.beginPath();
      ctx.arc(360, rowY - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "400 22px Huninn, sans-serif";
      ctx.fillText(cat.emoji + " " + cat.label, 380, rowY);
      ctx.font = "700 20px Nunito, Huninn, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(cat.thb + "  " + cat.pct, 992, rowY);
      ctx.textAlign = "left";
    });
    y += catH + 16;

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.font = "400 22px Huninn, sans-serif";
    const topLine = data.top
      .slice(0, 3)
      .map((row, i) => i + 1 + ". " + row.title + " " + row.thb)
      .join("    ");
    ctx.fillText(topLine || "未有最大使費", 56, Math.min(1048, y + 28));
  }

  async function renderShareCard(data, size) {
    await ensureFonts();
    const mascot = await loadImage(data.mascotUrl || "./assets/mascot.png");
    const canvas = document.createElement("canvas");
    const square = size === "square";
    canvas.width = 1080;
    canvas.height = square ? 1080 : 1920;
    const ctx = canvas.getContext("2d");
    ctx.textBaseline = "alphabetic";
    if (square) drawSquare(ctx, data, mascot);
    else drawStory(ctx, data, mascot);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((out) => (out ? resolve(out) : reject(new Error("未能產生分享圖片"))), "image/png");
    });
    return { canvas, blob };
  }

  global.TripShare = {
    CAT_COLORS,
    renderShareCard,
  };
})(window);
