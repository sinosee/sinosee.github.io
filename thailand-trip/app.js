(function () {
  const CATEGORIES = [
    { id: "food", label: "美食飲品", emoji: "🥭" },
    { id: "transport", label: "交通出行", emoji: "🛺" },
    { id: "shopping", label: "購物手信", emoji: "🛍️" },
    { id: "spa", label: "按摩水療", emoji: "💆" },
    { id: "tickets", label: "景點門票", emoji: "🎟️" },
    { id: "hotel", label: "住宿酒店", emoji: "🏨" },
    { id: "other", label: "其他", emoji: "✨" },
  ];
  const PAYMENTS = [
    { id: "cash", label: "現金", emoji: "💵" },
    { id: "card", label: "信用卡", emoji: "💳" },
    { id: "ewallet", label: "電子支付", emoji: "📱" },
  ];
  const LAST_PAYMENT_KEY = "thailand-trip-last-payment";
  const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  const state = {
    tab: "ledger",
    expenses: [],
    settings: { rate: 4.32, budgetHKD: 0 },
    objectUrls: [],
    sheet: {
      open: false,
      editingId: null,
      currency: "THB",
      category: "food",
      payment: "cash",
      photos: [],
      isShared: false,
    },
    lightbox: null,
    lightboxUrl: "",
    calc: {
      open: false,
      mode: "standalone",
      currency: "THB",
      engine: null,
    },
    share: {
      open: false,
      size: "story",
      blob: null,
      url: "",
    },
  };

  const els = {
    app: document.getElementById("app"),
    main: document.getElementById("main"),
    fab: document.getElementById("fab-add"),
    sheet: document.getElementById("expense-sheet"),
    backdrop: document.getElementById("sheet-backdrop"),
    form: document.getElementById("expense-form"),
    sheetTitle: document.getElementById("sheet-title"),
    amount: document.getElementById("amount-input"),
    convertHint: document.getElementById("convert-hint"),
    categoryChips: document.getElementById("category-chips"),
    paymentChips: document.getElementById("payment-chips"),
    paymentHint: document.getElementById("payment-hint"),
    datetime: document.getElementById("datetime-input"),
    title: document.getElementById("title-input"),
    note: document.getElementById("note-input"),
    cameraInput: document.getElementById("camera-input"),
    libraryInput: document.getElementById("library-input"),
    previews: document.getElementById("photo-previews"),
    saveBtn: document.getElementById("btn-save"),
    cancelBtn: document.getElementById("btn-cancel"),
    deleteBtn: document.getElementById("btn-delete"),
    lightbox: document.getElementById("lightbox"),
    lightboxImage: document.getElementById("lightbox-image"),
    lightboxTitle: document.getElementById("lightbox-title"),
    lightboxAmount: document.getElementById("lightbox-amount"),
    lightboxDate: document.getElementById("lightbox-date"),
    lightboxNote: document.getElementById("lightbox-note"),
    toast: document.getElementById("toast"),
    confirmBackdrop: document.getElementById("confirm-backdrop"),
    confirmTitle: document.getElementById("confirm-title"),
    confirmMessage: document.getElementById("confirm-message"),
    confirmOk: document.getElementById("confirm-ok"),
    confirmCancel: document.getElementById("confirm-cancel"),
    calcSheet: document.getElementById("calc-sheet"),
    calcBackdrop: document.getElementById("calc-backdrop"),
    calcExpression: document.getElementById("calc-expression"),
    calcResult: document.getElementById("calc-result"),
    calcConvert: document.getElementById("calc-convert"),
    calcCurrencyLabel: document.getElementById("calc-currency-label"),
    calcDirectLog: document.getElementById("calc-direct-log"),
    calcApply: document.getElementById("calc-apply"),
    shareSheet: document.getElementById("share-sheet"),
    shareBackdrop: document.getElementById("share-backdrop"),
    sharePreview: document.getElementById("share-preview"),
  };

  function uid() {
    return "exp_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function rate() {
    const n = Number(state.settings.rate);
    return n > 0 ? n : 4.32;
  }

  function thbToHkd(thb) {
    return Number(thb || 0) / rate();
  }

  function hkdToThb(hkd) {
    return Number(hkd || 0) * rate();
  }

  function money(n, digits) {
    return Number(n || 0).toLocaleString("en-HK", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  }

  function formatTHB(n) {
    return "฿" + money(n, 2);
  }

  function formatHKD(n) {
    return "HK$" + money(n, 2);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function categoryOf(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
  }

  function knownPayment(id) {
    return PAYMENTS.find((p) => p.id === id) || null;
  }

  function paymentOf(id) {
    return knownPayment(id) || { id: "", label: "未揀", emoji: "❔" };
  }

  function lastUsedPayment() {
    try {
      const saved = localStorage.getItem(LAST_PAYMENT_KEY);
      return knownPayment(saved) ? saved : "cash";
    } catch (err) {
      return "cash";
    }
  }

  function rememberPayment(id) {
    if (!knownPayment(id)) return;
    try {
      localStorage.setItem(LAST_PAYMENT_KEY, id);
    } catch (err) {
      /* ignore quota / private mode */
    }
  }

  function paymentTotals(list) {
    const buckets = {
      cash: { thb: 0, hkd: 0 },
      card: { thb: 0, hkd: 0 },
      ewallet: { thb: 0, hkd: 0 },
      unset: { thb: 0, hkd: 0 },
    };
    list.forEach((row) => {
      const key = knownPayment(row.payment) ? row.payment : "unset";
      buckets[key].thb += Number(row.amountTHB || 0);
      buckets[key].hkd += Number(row.amountHKD || 0);
    });
    return buckets;
  }

  function parseLocalInput(value) {
    if (!value) return new Date();
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }

  function toDatetimeLocal(date) {
    const d = date instanceof Date ? date : new Date(date);
    const pad = (n) => String(n).padStart(2, "0");
    return (
      d.getFullYear() +
      "-" +
      pad(d.getMonth() + 1) +
      "-" +
      pad(d.getDate()) +
      "T" +
      pad(d.getHours()) +
      ":" +
      pad(d.getMinutes())
    );
  }

  function dayKey(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function todayKey() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function formatDayLabel(key) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const prefix = key === todayKey() ? "今日 · " : "";
    return prefix + m + "月" + d + "日 " + WEEKDAYS[date.getDay()];
  }

  function formatShortDate(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, "0");
    return d.getMonth() + 1 + "月" + d.getDate() + "日 " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function formatLongDate(iso) {
    const d = new Date(iso);
    return (
      d.getFullYear() +
      "年" +
      (d.getMonth() + 1) +
      "月" +
      d.getDate() +
      "日 " +
      WEEKDAYS[d.getDay()] +
      " " +
      String(d.getHours()).padStart(2, "0") +
      ":" +
      String(d.getMinutes()).padStart(2, "0")
    );
  }

  function expenseTitle(expense) {
    return expense.title || categoryOf(expense.category).label;
  }

  function totals(list) {
    return list.reduce(
      (acc, row) => {
        acc.thb += Number(row.amountTHB || 0);
        acc.hkd += Number(row.amountHKD || 0);
        return acc;
      },
      { thb: 0, hkd: 0 }
    );
  }

  function revokeUrls(urls) {
    (urls || []).forEach((url) => URL.revokeObjectURL(url));
  }

  function blobUrl(blob) {
    const url = URL.createObjectURL(blob);
    state.objectUrls.push(url);
    return url;
  }

  function photoBytes(photo) {
    if (!photo || photo.bytes == null) return null;
    if (photo.bytes instanceof ArrayBuffer) return photo.bytes.byteLength ? photo.bytes : null;
    if (ArrayBuffer.isView(photo.bytes) && photo.bytes.byteLength) {
      return photo.bytes.buffer.slice(photo.bytes.byteOffset, photo.bytes.byteOffset + photo.bytes.byteLength);
    }
    return null;
  }

  function photoBlob(photo) {
    if (!photo || photo.broken) return null;
    const bytes = photoBytes(photo);
    if (bytes) return new Blob([bytes], { type: photo.mime || "image/jpeg" });
    if (photo.blob instanceof Blob && photo.blob.size > 0) return photo.blob;
    return null;
  }

  function photoIsBroken(photo) {
    return Boolean(photo) && !photoBlob(photo);
  }

  async function materializePhoto(photo) {
    const stored = {
      id: (photo && photo.id) || uid(),
      mime: (photo && photo.mime) || (photo && photo.blob && photo.blob.type) || "image/jpeg",
      width: (photo && photo.width) || 0,
      height: (photo && photo.height) || 0,
    };
    if (photo && (photo.source === "camera" || photo.source === "library")) stored.source = photo.source;
    if (photo && photo.savedToPhotos) stored.savedToPhotos = true;
    const existing = photoBytes(photo);
    if (existing) {
      stored.bytes = existing.slice(0);
      return stored;
    }
    const blob = photo && photo.blob instanceof Blob ? photo.blob : null;
    if (blob) {
      try {
        const buf = await blob.arrayBuffer();
        if (buf && buf.byteLength > 0) {
          stored.bytes = buf;
          stored.mime = stored.mime || blob.type || "image/jpeg";
          return stored;
        }
      } catch (err) {
        /* WebKit can throw when an IndexedDB Blob has gone stale */
      }
    }
    stored.broken = true;
    return stored;
  }

  async function materializePhotos(photos) {
    const out = [];
    for (const photo of photos || []) out.push(await materializePhoto(photo));
    return out;
  }

  async function migrateExpensePhotos(rows) {
    const next = [];
    for (const row of rows || []) {
      const photos = row.photos || [];
      if (!photos.length) {
        next.push(row);
        continue;
      }
      let changed = false;
      const stored = [];
      for (const photo of photos) {
        if (photoBytes(photo) && !(photo.blob instanceof Blob)) {
          stored.push(photo);
          continue;
        }
        stored.push(await materializePhoto(photo));
        changed = true;
      }
      if (changed) {
        const updated = { ...row, photos: stored };
        await TripDB.saveExpense(updated);
        next.push(updated);
      } else {
        next.push(row);
      }
    }
    return next;
  }

  function brokenPhotoHtml(className) {
    return `<div class="${className} photo-broken">相片搵唔到，可以重新加返</div>`;
  }

  function photoSourceLabel(photo) {
    if (photo && photo.source === "camera") return "📸 App 影";
    if (photo && photo.source === "library") return "🖼️ 相簿";
    return "未知";
  }

  function photoBadgeHtml(photo) {
    const unknown = !photo || (photo.source !== "camera" && photo.source !== "library");
    const saved = photo && photo.source === "camera" && photo.savedToPhotos ? `<span class="photo-saved">已存相簿</span>` : "";
    return `<span class="photo-source${unknown ? " is-unknown" : ""}">${photoSourceLabel(photo)}</span>${saved}`;
  }

  function showToast(message) {
    els.toast.hidden = false;
    els.toast.textContent = message;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.hidden = true;
    }, 1800);
  }

  function confirmDialog(title, message) {
    return new Promise((resolve) => {
      els.confirmTitle.textContent = title;
      els.confirmMessage.textContent = message;
      els.confirmBackdrop.hidden = false;
      const finish = (ok) => {
        els.confirmBackdrop.hidden = true;
        els.confirmOk.onclick = null;
        els.confirmCancel.onclick = null;
        resolve(ok);
      };
      els.confirmOk.onclick = () => finish(true);
      els.confirmCancel.onclick = () => finish(false);
    });
  }

  async function compressImage(file) {
    const bitmap = await loadBitmap(file);
    const max = 1200;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, width, height);
    if (bitmap.close) bitmap.close();
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((out) => (out ? resolve(out) : reject(new Error("相片壓縮失敗"))), "image/jpeg", 0.75);
    });
    const bytes = await blob.arrayBuffer();
    return { id: uid(), bytes, mime: "image/jpeg", width, height, originalFile: file };
  }

  function loadBitmap(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file).catch(() => loadHtmlImage(file));
    }
    return loadHtmlImage(file);
  }

  function loadHtmlImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("未能讀取相片"));
      };
      img.src = url;
    });
  }

  function renderChips() {
    els.categoryChips.innerHTML = CATEGORIES.map(
      (c) =>
        `<button type="button" class="chip${state.sheet.category === c.id ? " is-active" : ""}" data-category="${c.id}">${c.label}</button>`
    ).join("");
    els.paymentChips.innerHTML = PAYMENTS.map(
      (p) =>
        `<button type="button" class="chip${state.sheet.payment === p.id ? " is-active" : ""}" data-payment="${p.id}"><span class="pay-emoji" aria-hidden="true">${p.emoji}</span>${p.label}</button>`
    ).join("");
    if (els.paymentHint) els.paymentHint.hidden = Boolean(knownPayment(state.sheet.payment));
  }

  function currentEnteredAmount() {
    const raw = String(els.amount.value || "").replace(/,/g, "").trim();
    const n = Number(raw);
    return Number.isFinite(n) ? n : 0;
  }

  function convertedAmounts() {
    const entered = currentEnteredAmount();
    if (state.sheet.currency === "HKD") {
      return { thb: hkdToThb(entered), hkd: entered };
    }
    return { thb: entered, hkd: thbToHkd(entered) };
  }

  function roundMoney(n) {
    return Math.round(Number(n || 0) * 100) / 100;
  }

  function isSharedExpense(row) {
    return Boolean(row && row.isShared);
  }

  function originalAmounts(row) {
    if (isSharedExpense(row)) {
      const divisor = Number(row.splitDivisor) > 0 ? Number(row.splitDivisor) : 2;
      return {
        thb: Number(row.originalAmountTHB) > 0 ? Number(row.originalAmountTHB) : Number(row.amountTHB || 0) * divisor,
        hkd: Number(row.originalAmountHKD) > 0 ? Number(row.originalAmountHKD) : Number(row.amountHKD || 0) * divisor,
      };
    }
    return { thb: Number(row.amountTHB || 0), hkd: Number(row.amountHKD || 0) };
  }

  function shareAmounts() {
    const full = convertedAmounts();
    const divisor = state.sheet.isShared ? 2 : 1;
    return {
      fullTHB: full.thb,
      fullHKD: full.hkd,
      thb: full.thb / divisor,
      hkd: full.hkd / divisor,
    };
  }

  function updateConvertHint() {
    const share = shareAmounts();
    if (state.sheet.isShared) {
      els.convertHint.innerHTML =
        "<span>全單 " +
        formatTHB(share.fullTHB) +
        "</span><span>你嗰份 " +
        formatTHB(share.thb) +
        " · 約 " +
        formatHKD(share.hkd) +
        "</span>";
    } else if (state.sheet.currency === "HKD") {
      els.convertHint.textContent = "約 " + formatTHB(share.fullTHB);
    } else {
      els.convertHint.textContent = "約 " + formatHKD(share.fullHKD);
    }
    document.querySelectorAll(".currency-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.currency === state.sheet.currency);
    });
    const sharedInput = document.getElementById("shared-input");
    if (sharedInput) sharedInput.checked = Boolean(state.sheet.isShared);
  }

  function renderPreviews() {
    els.previews.innerHTML = state.sheet.photos
      .map((photo, index) => {
        const blob = photoBlob(photo);
        const media = blob
          ? `<img src="${blobUrl(blob)}" alt="相片 ${index + 1}">`
          : brokenPhotoHtml("preview-broken");
        const saveBtn = blob
          ? `<button type="button" class="preview-save" data-save-photo="${index}">存入相簿</button>`
          : "";
        return `<div class="preview">${media}<div class="photo-badges">${photoBadgeHtml(photo)}</div><button type="button" class="preview-remove" data-remove-photo="${index}" aria-label="移除相片">×</button>${saveBtn}</div>`;
      })
      .join("");
  }

  function renderLedger() {
    const all = totals(state.expenses);
    const todayRows = state.expenses.filter((row) => dayKey(row.datetime) === todayKey());
    const today = totals(todayRows);
    const paySums = paymentTotals(state.expenses);
    const groups = [];
    const map = new Map();
    state.expenses.forEach((row) => {
      const key = dayKey(row.datetime);
      if (!map.has(key)) {
        const group = { key, rows: [] };
        map.set(key, group);
        groups.push(group);
      }
      map.get(key).rows.push(row);
    });

    const listHtml = groups.length
      ? groups
          .map((group) => {
            const dayTotal = totals(group.rows);
            const cards = group.rows
              .map((row) => {
                const cat = categoryOf(row.category);
                const photos = row.photos || [];
                const firstPhoto = photos[0] || null;
                const first = firstPhoto ? photoBlob(firstPhoto) : null;
                const thumb = first
                  ? `<img class="thumb" src="${blobUrl(first)}" alt="" data-photo-expense="${row.id}" data-photo-index="0">`
                  : firstPhoto
                    ? brokenPhotoHtml("thumb")
                    : `<div class="thumb-fallback" aria-hidden="true">${cat.emoji}</div>`;
                const minis =
                  photos.length > 1
                    ? `<div class="mini-thumbs">${photos
                        .slice(0, 3)
                        .map((p, i) => {
                          const blob = photoBlob(p);
                          return blob
                            ? `<img src="${blobUrl(blob)}" alt="" data-photo-expense="${row.id}" data-photo-index="${i}">`
                            : `<span class="mini-broken" aria-hidden="true">!</span>`;
                        })
                        .join("")}</div>`
                    : "";
                const shared = isSharedExpense(row);
                const original = originalAmounts(row);
                const pay = paymentOf(row.payment);
                const payBadge = `<span class="pay-badge${knownPayment(row.payment) ? "" : " is-unset"}">${pay.emoji} ${escapeHtml(pay.label)}</span>`;
                return `<div class="expense-card" data-edit="${row.id}" role="button" tabindex="0">
                  ${thumb}
                  <div class="expense-copy">
                    <h3>${escapeHtml(expenseTitle(row))}</h3>
                    <p>${escapeHtml(formatShortDate(row.datetime))} ${payBadge}${shared ? ' <span class="share-badge">公數 ÷2</span>' : ""}</p>
                    ${minis}
                  </div>
                  <div class="expense-amt">
                    <strong>${formatTHB(row.amountTHB)}</strong>
                    <span>${formatHKD(row.amountHKD)}</span>
                    ${shared ? `<span class="orig-amt">原價 ${formatTHB(original.thb)}</span>` : ""}
                  </div>
                </div>`;
              })
              .join("");
            return `<section class="day-group">
              <div class="day-head"><strong>${escapeHtml(formatDayLabel(group.key))}</strong><span>${formatTHB(dayTotal.thb)} · ${formatHKD(dayTotal.hkd)}</span></div>
              ${cards}
            </section>`;
          })
          .join("")
      : `<div class="empty">未有記帳，撳右下角「新增記帳」開始記低泰國花費。</div>`;

    els.main.innerHTML = `
      <section class="summary-card">
        <button type="button" class="summary-share" id="btn-share-summary">分享</button>
        <p class="summary-label">總使費</p>
        <p class="summary-thb">${formatTHB(all.thb)}</p>
        <p class="summary-hkd">約 ${formatHKD(all.hkd)}</p>
        <div class="summary-pay" aria-label="付款方法小計">
          ${PAYMENTS.map((pay) => {
            const sum = paySums[pay.id];
            return `<div class="summary-pay-tile"><span>${pay.emoji} ${pay.label}</span><strong>${formatTHB(sum.thb)}</strong><em>≈${formatHKD(sum.hkd)}</em></div>`;
          }).join("")}
        </div>
        ${
          paySums.unset.thb > 0
            ? `<p class="summary-unassigned"><strong>未揀付款方法 ${formatTHB(paySums.unset.thb)}</strong><small>撳入記帳就可以補揀現金、信用卡或電子支付。</small></p>`
            : ""
        }
        <div class="summary-pills">
          <div class="summary-pill"><span>今日使費</span><strong>${formatTHB(today.thb)}</strong></div>
          <div class="summary-pill"><span>1 港紙兌泰銖</span><strong>${money(rate(), 2)}</strong></div>
        </div>
      </section>
      <div class="section-head"><h2>記帳紀錄</h2><span class="count">${state.expenses.length} 筆</span></div>
      ${listHtml}
    `;
  }

  function renderStats() {
    const all = totals(state.expenses);
    const byCat = CATEGORIES.map((cat) => {
      const rows = state.expenses.filter((row) => row.category === cat.id);
      const sum = totals(rows);
      return { ...cat, ...sum, count: rows.length };
    }).filter((row) => row.count > 0);
    const max = Math.max(1, ...byCat.map((row) => row.thb));
    const budget = Number(state.settings.budgetHKD || 0);
    const budgetPct = budget > 0 ? Math.min(100, (all.hkd / budget) * 100) : 0;
    const bars = byCat.length
      ? byCat
          .map(
            (row) => `<div class="bar-row">
              <div class="bar-meta"><span>${row.emoji} ${row.label} · ${row.count} 筆</span><span>${formatTHB(row.thb)}</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${(row.thb / max) * 100}%"></div></div>
            </div>`
          )
          .join("")
      : `<p class="hint">未有分類資料，先新增幾筆記帳。</p>`;

    els.main.innerHTML = `
      <section class="summary-card">
        <button type="button" class="summary-share" id="btn-share-stats">分享</button>
        <p class="summary-label">旅程總使費</p>
        <p class="summary-thb">${formatTHB(all.thb)}</p>
        <p class="summary-hkd">約 ${formatHKD(all.hkd)}</p>
      </section>
      <section class="stats-card">
        <h2>分類統計</h2>
        ${bars}
      </section>
      <section class="stats-card budget-box">
        <h2>預算進度</h2>
        ${
          budget > 0
            ? `<p>已用 ${formatHKD(all.hkd)} / 預算 ${formatHKD(budget)}</p>
               <div class="bar-track budget-track"><div class="bar-fill" style="width:${budgetPct}%"></div></div>
               <p class="hint">${budgetPct >= 100 ? "已經超出預算，使費要留神呀。" : "仲剩 " + formatHKD(Math.max(0, budget - all.hkd))}</p>`
            : `<p class="hint">未設定預算。可以去「設定」輸入港紙預算。</p>`
        }
      </section>
    `;
  }

  function allPhotos() {
    const items = [];
    state.expenses.forEach((expense) => {
      (expense.photos || []).forEach((photo, index) => {
        items.push({ expense, photo, index });
      });
    });
    return items;
  }

  function renderPhotos() {
    const items = allPhotos();
    const grid = items.length
      ? `<div class="photo-grid">${items
          .map((item) => {
            const blob = photoBlob(item.photo);
            return blob
              ? `<button type="button" data-photo-expense="${item.expense.id}" data-photo-index="${item.index}"><img src="${blobUrl(blob)}" alt="${escapeHtml(expenseTitle(item.expense))}"><span class="photo-badges">${photoBadgeHtml(item.photo)}</span></button>`
              : `<button type="button" class="photo-broken-tile" data-edit="${item.expense.id}">${brokenPhotoHtml("photo-broken-fill")}<span class="photo-badges">${photoBadgeHtml(item.photo)}</span></button>`;
          })
          .join("")}</div>`
      : `<div class="empty">未有相片。新增記帳時可以即刻影相或揀相簿相。</div>`;
    els.main.innerHTML = `
      <div class="section-head"><h2>相片牆</h2><span class="count">${items.length} 張</span></div>
      ${grid}
    `;
  }

  function renderSettings() {
    els.main.innerHTML = `
      <section class="settings-card">
        <h2>匯率</h2>
        <label><span>1 港紙兌泰銖</span><input id="rate-input" type="number" min="0.01" step="0.01" value="${escapeHtml(rate())}"></label>
        <p class="hint">預設 4.32。換算公式：港紙 = 泰銖 ÷ 匯率。</p>
        <button type="button" class="btn-primary" id="save-rate">儲存匯率</button>
      </section>
      <section class="settings-card">
        <h2>預算</h2>
        <label><span>全程預算（港紙）</span><input id="budget-input" type="number" min="0" step="1" value="${escapeHtml(state.settings.budgetHKD || "")}" placeholder="例如 3000"></label>
        <button type="button" class="btn-primary" id="save-budget">儲存預算</button>
      </section>
      <section class="settings-card">
        <h2>分享</h2>
        <p class="hint">產生一張泰國風使費圖，可以分享俾朋友，或者長按儲存到相簿。</p>
        <button type="button" class="btn-primary" id="share-from-settings">分享旅程使費</button>
      </section>
      <section class="settings-card">
        <h2>備份</h2>
        <div class="btn-row">
          <button type="button" class="btn-soft" id="export-csv">匯出 CSV</button>
          <button type="button" class="btn-soft" id="export-json">匯出 JSON 備份</button>
          <button type="button" class="btn-soft" id="import-json">匯入 JSON 備份</button>
        </div>
        <input id="import-file" class="sr-only" type="file" accept="application/json,.json">
        <p class="hint">資料只儲存在呢部手機，唔使登入。換機前請先匯出 JSON 備份，入面包含相片。</p>
      </section>
      <section class="settings-card">
        <h2>加入主畫面</h2>
        <p class="hint">用 iPhone Safari 打開呢頁，撳分享，再揀「加入主畫面」，就可以好似 App 咁用，冇網絡都得。</p>
      </section>
    `;
  }

  function render() {
    const staleUrls = state.objectUrls;
    state.objectUrls = [];
    els.app.dataset.tab = state.tab;
    document.querySelectorAll(".tab").forEach((tab) => {
      const active = tab.dataset.tab === state.tab;
      tab.classList.toggle("is-active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    if (state.tab === "ledger") renderLedger();
    else if (state.tab === "stats") renderStats();
    else if (state.tab === "photos") renderPhotos();
    else renderSettings();
    if (state.sheet.open) renderPreviews();
    revokeUrls(staleUrls);
  }

  async function reload() {
    state.settings = await TripDB.getSettings();
    state.expenses = await migrateExpensePhotos(await TripDB.listExpenses());
    render();
  }

  function openSheet(expense, prefill) {
    state.sheet.open = true;
    state.sheet.editingId = expense ? expense.id : null;
    state.sheet.currency = expense ? "THB" : prefill && prefill.currency === "HKD" ? "HKD" : "THB";
    state.sheet.category = expense ? expense.category : "food";
    state.sheet.payment = expense ? (knownPayment(expense.payment) ? expense.payment : "") : lastUsedPayment();
    state.sheet.photos = expense ? (expense.photos || []).map((p) => ({ ...p })) : [];
    state.sheet.isShared = expense ? isSharedExpense(expense) : false;
    els.sheetTitle.textContent = expense ? "編輯記帳" : "新增記帳";
    els.saveBtn.textContent = expense ? "儲存修改" : "儲存記帳";
    els.deleteBtn.hidden = !expense;
    if (expense) els.amount.value = String(originalAmounts(expense).thb);
    else if (prefill && Number(prefill.amount) > 0) els.amount.value = String(prefill.amount);
    else els.amount.value = "";
    els.datetime.value = toDatetimeLocal(expense ? expense.datetime : new Date());
    els.title.value = expense ? expense.title || "" : "";
    els.note.value = expense ? expense.note || "" : "";
    renderChips();
    updateConvertHint();
    renderPreviews();
    els.sheet.hidden = false;
    els.backdrop.hidden = false;
    document.body.classList.add("sheet-open");
    setTimeout(() => els.amount.focus(), 50);
  }

  function closeSheet() {
    state.sheet.open = false;
    state.sheet.photos = [];
    state.sheet.isShared = false;
    els.sheet.hidden = true;
    els.backdrop.hidden = true;
    document.body.classList.remove("sheet-open");
    els.cameraInput.value = "";
    els.libraryInput.value = "";
  }

  function albumTipOnce() {
    try {
      if (localStorage.getItem("thailand-trip-album-tip") === "1") return;
      localStorage.setItem("thailand-trip-album-tip", "1");
    } catch (err) {
      if (albumTipOnce._shown) return;
      albumTipOnce._shown = true;
    }
    showToast("想喜相簿留底？撳『存入相簿』");
  }

  function albumFileName(type) {
    const d = parseLocalInput(els.datetime.value);
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    const ext = type && type.includes("png") ? "png" : type && (type.includes("heic") || type.includes("heif")) ? "heic" : "jpg";
    return "thailand-trip-" + stamp + "." + ext;
  }

  async function albumShareFile(photo) {
    if (photo && photo.originalFile instanceof File) {
      const type = photo.originalFile.type || "image/jpeg";
      return new File([photo.originalFile], albumFileName(type), { type });
    }
    const blob = photoBlob(photo);
    if (!blob) return null;
    return new File([blob], albumFileName("image/jpeg"), { type: "image/jpeg" });
  }

  function closeAlbumFallback() {
    const box = document.getElementById("album-fallback");
    const img = document.getElementById("album-fallback-image");
    if (box) box.hidden = true;
    if (img) {
      if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
      img.removeAttribute("src");
      img.dataset.url = "";
    }
  }

  function openAlbumFallback(file) {
    const box = document.getElementById("album-fallback");
    const img = document.getElementById("album-fallback-image");
    if (!box || !img) return;
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    const url = URL.createObjectURL(file);
    img.dataset.url = url;
    img.src = url;
    box.hidden = false;
  }

  async function markPhotoSavedToAlbum(photo) {
    if (!photo) return;
    photo.savedToPhotos = true;
    const expenseId = (state.lightbox && state.lightbox.expenseId) || state.sheet.editingId;
    if (expenseId) {
      const expense = state.expenses.find((row) => row.id === expenseId);
      const stored = expense && (expense.photos || []).find((item) => item.id === photo.id);
      if (stored) {
        stored.savedToPhotos = true;
        await TripDB.saveExpense({ ...expense, photos: await materializePhotos(expense.photos) });
        state.expenses = await TripDB.listExpenses();
      }
    }
    if (state.sheet.open) renderPreviews();
    if (state.lightbox) {
      const sourceEl = document.getElementById("lightbox-source");
      if (sourceEl) sourceEl.innerHTML = photoBadgeHtml(photo);
    } else if (!state.sheet.open) {
      render();
    }
  }

  async function savePhotoToAlbum(photo) {
    const file = await albumShareFile(photo);
    if (!file) {
      showToast("相片搵唔到，可以重新加返");
      return;
    }
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        await markPhotoSavedToAlbum(photo);
      } catch (err) {
        if (err && err.name === "AbortError") return;
        openAlbumFallback(file);
      }
      return;
    }
    openAlbumFallback(file);
  }

  async function addFiles(fileList, fromCamera) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    try {
      let added = 0;
      for (const file of files) {
        if (!file.type.startsWith("image/") && file.type !== "") continue;
        const photo = await compressImage(file);
        photo.source = fromCamera ? "camera" : "library";
        state.sheet.photos.push(photo);
        added += 1;
      }
      render();
      if (fromCamera && added) albumTipOnce();
    } catch (err) {
      showToast(err.message || "相片處理失敗");
    }
  }

  async function saveExpense(event) {
    event.preventDefault();
    const share = shareAmounts();
    if (!(share.fullTHB > 0)) {
      showToast("請先輸入金額");
      els.amount.focus();
      return;
    }
    const existing = state.sheet.editingId ? state.expenses.find((row) => row.id === state.sheet.editingId) : null;
    const record = {
      id: existing ? existing.id : uid(),
      title: els.title.value.trim(),
      note: els.note.value.trim(),
      category: state.sheet.category,
      payment: knownPayment(state.sheet.payment) ? state.sheet.payment : existing ? "" : lastUsedPayment(),
      amountTHB: roundMoney(share.thb),
      amountHKD: roundMoney(share.hkd),
      isShared: Boolean(state.sheet.isShared),
      splitDivisor: state.sheet.isShared ? 2 : 1,
      originalAmountTHB: roundMoney(share.fullTHB),
      originalAmountHKD: roundMoney(share.fullHKD),
      rate: rate(),
      datetime: parseLocalInput(els.datetime.value).toISOString(),
      photos: await materializePhotos(state.sheet.photos),
      createdAt: existing ? existing.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    try {
      await TripDB.saveExpense(record);
      rememberPayment(record.payment);
      closeSheet();
      await reload();
      showToast(existing ? "已更新記帳" : "已新增記帳");
    } catch (err) {
      showToast("儲存失敗，可能係儲存空間不足");
    }
  }

  async function deleteCurrent() {
    if (!state.sheet.editingId) return;
    const ok = await confirmDialog("刪除記帳", "確定刪除呢筆記帳同相關相片？");
    if (!ok) return;
    await TripDB.deleteExpense(state.sheet.editingId);
    closeSheet();
    await reload();
    showToast("已刪除記帳");
  }

  function openLightbox(expenseId, photoIndex) {
    const expense = state.expenses.find((row) => row.id === expenseId);
    if (!expense) return;
    const photo = (expense.photos || [])[photoIndex];
    const blob = photoBlob(photo);
    if (!blob) {
      showToast("相片搵唔到，可以重新加返");
      openSheet(expense);
      return;
    }
    if (state.lightboxUrl) URL.revokeObjectURL(state.lightboxUrl);
    state.lightbox = { expenseId, photoIndex };
    state.lightboxUrl = URL.createObjectURL(blob);
    els.lightboxImage.src = state.lightboxUrl;
    els.lightboxTitle.textContent = expenseTitle(expense);
    const pay = paymentOf(expense.payment);
    const payText = pay.emoji + " " + pay.label;
    els.lightboxAmount.textContent = isSharedExpense(expense)
      ? formatTHB(expense.amountTHB) + " · " + formatHKD(expense.amountHKD) + " · " + payText + " · 公數 ÷2 · 原價 " + formatTHB(originalAmounts(expense).thb)
      : formatTHB(expense.amountTHB) + " · " + formatHKD(expense.amountHKD) + " · " + payText;
    els.lightboxDate.textContent = formatLongDate(expense.datetime);
    els.lightboxNote.textContent = expense.note || "冇備註";
    const sourceEl = document.getElementById("lightbox-source");
    if (sourceEl) sourceEl.innerHTML = photoBadgeHtml(photo);
    els.lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
  }

  function closeLightbox() {
    state.lightbox = null;
    els.lightbox.hidden = true;
    els.lightboxImage.removeAttribute("src");
    if (state.lightboxUrl) URL.revokeObjectURL(state.lightboxUrl);
    state.lightboxUrl = "";
    document.body.classList.remove("lightbox-open");
  }

  function downloadFile(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csvEscape(value) {
    const text = String(value ?? "");
    if (/[",\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function exportCsv() {
    const header = ["日期時間", "標題", "分類", "付款方式", "泰銖", "港紙", "公數", "原價泰銖", "匯率", "備註", "相片數量"];
    const lines = [header.join(",")];
    state.expenses
      .slice()
      .reverse()
      .forEach((row) => {
        lines.push(
          [
            formatLongDate(row.datetime),
            expenseTitle(row),
            categoryOf(row.category).label,
            knownPayment(row.payment) ? paymentOf(row.payment).label : "未揀付款方法",
            row.amountTHB,
            row.amountHKD,
            isSharedExpense(row) ? "公數 ÷2" : "",
            isSharedExpense(row) ? originalAmounts(row).thb : row.amountTHB,
            row.rate,
            row.note || "",
            (row.photos || []).length,
          ]
            .map(csvEscape)
            .join(",")
        );
      });
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    downloadFile("thailand-trip-ledger.csv", blob);
    showToast("已匯出 CSV");
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function dataUrlToBlob(dataUrl) {
    const res = await fetch(dataUrl);
    return res.blob();
  }

  async function exportJson() {
    const expenses = [];
    for (const row of state.expenses) {
      const photos = [];
      for (const photo of row.photos || []) {
        const blob = photoBlob(photo);
        photos.push({
          id: photo.id,
          mime: photo.mime || "image/jpeg",
          width: photo.width || 0,
          height: photo.height || 0,
          dataUrl: blob ? await blobToDataUrl(blob) : "",
          source: photo.source === "camera" || photo.source === "library" ? photo.source : "",
          savedToPhotos: Boolean(photo.savedToPhotos),
        });
      }
      expenses.push({ ...row, photos });
    }
    const payload = {
      app: "thailand-trip-ledger",
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: state.settings,
      expenses,
    };
    downloadFile("thailand-trip-backup.json", new Blob([JSON.stringify(payload)], { type: "application/json" }));
    showToast("已匯出 JSON 備份");
  }

  async function importJsonFile(file) {
    const text = await file.text();
    const payload = JSON.parse(text);
    if (!payload || !Array.isArray(payload.expenses)) throw new Error("備份格式不正確");
    const ok = await confirmDialog("匯入備份", "匯入會取代而家手機入面嘅記帳，確定繼續？");
    if (!ok) return;
    const expenses = [];
    for (const row of payload.expenses) {
      const photos = [];
      for (const photo of row.photos || []) {
        const blob = photo.dataUrl ? await dataUrlToBlob(photo.dataUrl) : photo.blob;
        photos.push(await materializePhoto({ ...photo, blob }));
      }
      const imported = { ...row, photos };
      if (!knownPayment(imported.payment)) imported.payment = "";
      expenses.push(imported);
    }
    await TripDB.replaceAll(expenses, payload.settings || {});
    await reload();
    showToast("已匯入備份");
  }

  function formatShareDay(iso) {
    const d = new Date(iso);
    return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日";
  }

  function inclusiveDayCount(firstIso, lastIso) {
    const a = new Date(dayKey(firstIso) + "T00:00:00");
    const b = new Date(dayKey(lastIso) + "T00:00:00");
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  }

  function buildShareData() {
    const rows = state.expenses.slice().sort((a, b) => String(a.datetime).localeCompare(String(b.datetime)));
    const all = totals(state.expenses);
    const paySums = paymentTotals(state.expenses);
    const first = rows[0];
    const last = rows[rows.length - 1];
    const days = first && last ? inclusiveDayCount(first.datetime, last.datetime) : 1;
    const categories = CATEGORIES.map((cat) => {
      const sum = totals(state.expenses.filter((row) => row.category === cat.id));
      return {
        ...cat,
        thbValue: sum.thb,
        thb: formatTHB(sum.thb),
        pct: all.thb > 0 ? Math.round((sum.thb / all.thb) * 100) + "%" : "0%",
        color: (TripShare.CAT_COLORS && TripShare.CAT_COLORS[cat.id]) || "#e8b56a",
      };
    })
      .filter((row) => row.thbValue > 0)
      .sort((a, b) => b.thbValue - a.thbValue);
    const top = state.expenses
      .slice()
      .sort((a, b) => Number(b.amountTHB || 0) - Number(a.amountTHB || 0))
      .slice(0, 3)
      .map((row) => ({
        title: expenseTitle(row),
        thb: formatTHB(row.amountTHB),
      }));
    return {
      title: "泰國旅行記帳",
      dateRange: first && last ? formatShareDay(first.datetime) + " – " + formatShareDay(last.datetime) : "未有日期",
      totalTHB: formatTHB(all.thb),
      totalHKD: formatHKD(all.hkd),
      payments: PAYMENTS.map((pay) => ({
        label: pay.label,
        emoji: pay.emoji,
        thb: formatTHB(paySums[pay.id].thb),
        hkd: formatHKD(paySums[pay.id].hkd),
      })),
      unsetTHB: paySums.unset.thb > 0 ? formatTHB(paySums.unset.thb) : "",
      categories: categories.length ? categories : [{ label: "未有分類", emoji: "✨", thb: formatTHB(0), pct: "0%", color: "#e8b56a", thbValue: 0 }],
      countLabel: state.expenses.length + " 筆",
      dailyAvgTHB: formatTHB(all.thb / days),
      top: top.length ? top : [{ title: "未有記帳", thb: formatTHB(0) }],
      mascotUrl: "./assets/mascot.png",
    };
  }

  function revokeShareUrl() {
    if (state.share.url) URL.revokeObjectURL(state.share.url);
    state.share.url = "";
    state.share.blob = null;
  }

  async function renderSharePreview() {
    const data = buildShareData();
    const rendered = await TripShare.renderShareCard(data, state.share.size);
    revokeShareUrl();
    state.share.blob = rendered.blob;
    state.share.url = URL.createObjectURL(rendered.blob);
    els.sharePreview.src = state.share.url;
    document.querySelectorAll("[data-share-size]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.shareSize === state.share.size);
    });
  }

  async function openShareSheet() {
    if (!state.expenses.length) {
      showToast("未有記帳可以分享");
      return;
    }
    state.share.open = true;
    state.share.size = "story";
    els.shareSheet.hidden = false;
    els.shareBackdrop.hidden = false;
    document.body.classList.add("share-open");
    try {
      await renderSharePreview();
    } catch (err) {
      showToast(err.message || "未能產生分享圖片");
    }
  }

  function closeShareSheet() {
    state.share.open = false;
    els.shareSheet.hidden = true;
    els.shareBackdrop.hidden = true;
    document.body.classList.remove("share-open");
    els.sharePreview.removeAttribute("src");
    revokeShareUrl();
  }

  function shareFileName() {
    return state.share.size === "square" ? "thailand-trip-summary-square.png" : "thailand-trip-summary-story.png";
  }

  async function shareNative() {
    if (!state.share.blob) {
      showToast("分享圖未準備好");
      return;
    }
    const file = new File([state.share.blob], shareFileName(), { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      try {
        await navigator.share({ files: [file], title: "泰國旅行記帳" });
      } catch (err) {
        if (err && err.name === "AbortError") return;
        showToast("未能打開分享選單，可以長按圖片儲存");
      }
      return;
    }
    showToast("呢部裝置未支援直接分享，請長按圖片儲存到相簿");
  }

  function saveShareImage() {
    if (!state.share.blob || !state.share.url) {
      showToast("分享圖未準備好");
      return;
    }
    const a = document.createElement("a");
    a.href = state.share.url;
    a.download = shareFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast("如果未自動下載，請長按圖片儲存到相簿");
  }

  function calcAmount() {
    const value = TripCalc.currentValue(state.calc.engine);
    return value === null ? null : value;
  }

  function renderCalculator() {
    const engine = state.calc.engine;
    const value = calcAmount();
    els.calcExpression.textContent = engine.error || TripCalc.expressionText(engine);
    if (value === null) {
      els.calcResult.textContent = "錯誤";
      els.calcConvert.textContent = "請撳 C 重新計";
    } else if (state.calc.currency === "HKD") {
      els.calcResult.textContent = formatHKD(value);
      els.calcConvert.textContent = "約 " + formatTHB(hkdToThb(value));
    } else {
      els.calcResult.textContent = formatTHB(value);
      els.calcConvert.textContent = "約 " + formatHKD(thbToHkd(value));
    }
    els.calcCurrencyLabel.textContent = state.calc.currency === "HKD" ? "而家用緊港紙計" : "而家用緊泰銖計";
    const inline = state.calc.mode === "inline";
    els.calcDirectLog.hidden = inline;
    els.calcApply.hidden = !inline;
  }

  function openCalculator(mode) {
    state.calc.open = true;
    state.calc.mode = mode;
    state.calc.currency = mode === "inline" ? state.sheet.currency : "THB";
    state.calc.engine = TripCalc.createEngine();
    if (mode === "inline") TripCalc.seedEngine(state.calc.engine, currentEnteredAmount());
    renderCalculator();
    els.calcSheet.hidden = false;
    els.calcBackdrop.hidden = false;
    document.body.classList.add("calc-open");
  }

  function closeCalculator() {
    state.calc.open = false;
    els.calcSheet.hidden = true;
    els.calcBackdrop.hidden = true;
    document.body.classList.remove("calc-open");
  }

  function handleCalcKey(key) {
    const engine = state.calc.engine;
    if (key === "C") TripCalc.clearEngine(engine);
    else if (key === "back") TripCalc.inputBackspace(engine);
    else if (key === "%") TripCalc.inputPercent(engine);
    else if (key === "=") TripCalc.inputEquals(engine);
    else if (key === ".") TripCalc.inputDot(engine);
    else if (key === "+" || key === "−" || key === "×" || key === "÷") TripCalc.inputOp(engine, key);
    else TripCalc.inputDigit(engine, key);
    renderCalculator();
  }

  function toggleCalcCurrency() {
    const value = calcAmount();
    if (value === null) return;
    const nextCurrency = state.calc.currency === "THB" ? "HKD" : "THB";
    const converted = nextCurrency === "HKD" ? thbToHkd(value) : hkdToThb(value);
    state.calc.currency = nextCurrency;
    TripCalc.seedEngine(state.calc.engine, Math.round(converted * 100) / 100);
    renderCalculator();
  }

  function applyCalculatorAmount() {
    const value = calcAmount();
    if (!(value > 0)) {
      showToast("請先計出金額");
      return null;
    }
    return Math.round(value * 100) / 100;
  }

  function bind() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.tab = tab.dataset.tab;
        els.toast.hidden = true;
        render();
      });
    });
    els.fab.addEventListener("click", () => openSheet(null));
    document.getElementById("btn-open-calc").addEventListener("click", () => openCalculator("standalone"));
    document.getElementById("btn-inline-calc").addEventListener("click", () => openCalculator("inline"));
    document.getElementById("calc-close").addEventListener("click", closeCalculator);
    els.calcBackdrop.addEventListener("click", closeCalculator);
    document.getElementById("calc-keys").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-calc]");
      if (!btn) return;
      handleCalcKey(btn.dataset.calc);
    });
    document.getElementById("calc-currency-toggle").addEventListener("click", toggleCalcCurrency);
    els.calcDirectLog.addEventListener("click", () => {
      const amount = applyCalculatorAmount();
      if (amount === null) return;
      const currency = state.calc.currency;
      closeCalculator();
      openSheet(null, { amount, currency });
    });
    els.calcApply.addEventListener("click", () => {
      const amount = applyCalculatorAmount();
      if (amount === null) return;
      if (state.calc.currency !== state.sheet.currency) {
        const converted = state.sheet.currency === "HKD" ? thbToHkd(amount) : hkdToThb(amount);
        els.amount.value = String(Math.round(converted * 100) / 100);
      } else {
        els.amount.value = String(amount);
      }
      updateConvertHint();
      closeCalculator();
    });
    els.cancelBtn.addEventListener("click", closeSheet);
    els.backdrop.addEventListener("click", closeSheet);
    els.form.addEventListener("submit", saveExpense);
    els.deleteBtn.addEventListener("click", deleteCurrent);
    els.amount.addEventListener("input", updateConvertHint);
    document.getElementById("shared-input").addEventListener("change", (event) => {
      state.sheet.isShared = Boolean(event.target.checked);
      updateConvertHint();
    });
    document.querySelectorAll(".currency-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = btn.dataset.currency;
        if (next === state.sheet.currency) return;
        const { thb, hkd } = convertedAmounts();
        state.sheet.currency = next;
        els.amount.value = next === "HKD" ? (hkd ? String(Math.round(hkd * 100) / 100) : "") : thb ? String(Math.round(thb * 100) / 100) : "";
        updateConvertHint();
      });
    });
    els.categoryChips.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-category]");
      if (!btn) return;
      state.sheet.category = btn.dataset.category;
      renderChips();
    });
    els.paymentChips.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-payment]");
      if (!btn) return;
      state.sheet.payment = btn.dataset.payment;
      renderChips();
    });
    document.getElementById("btn-camera").addEventListener("click", () => els.cameraInput.click());
    document.getElementById("btn-library").addEventListener("click", () => els.libraryInput.click());
    els.cameraInput.addEventListener("change", () => addFiles(els.cameraInput.files, true));
    els.libraryInput.addEventListener("change", () => addFiles(els.libraryInput.files, false));
    els.previews.addEventListener("click", (event) => {
      const saveBtn = event.target.closest("[data-save-photo]");
      if (saveBtn) {
        savePhotoToAlbum(state.sheet.photos[Number(saveBtn.dataset.savePhoto)]);
        return;
      }
      const btn = event.target.closest("[data-remove-photo]");
      if (!btn) return;
      state.sheet.photos.splice(Number(btn.dataset.removePhoto), 1);
      render();
    });
    document.getElementById("lightbox-save").addEventListener("click", () => {
      if (!state.lightbox) return;
      const expense = state.expenses.find((row) => row.id === state.lightbox.expenseId);
      const photo = expense && (expense.photos || [])[state.lightbox.photoIndex];
      savePhotoToAlbum(photo);
    });
    document.getElementById("album-fallback-close").addEventListener("click", closeAlbumFallback);
    document.getElementById("album-fallback").addEventListener("click", (event) => {
      if (event.target.id === "album-fallback") closeAlbumFallback();
    });
    els.main.addEventListener("click", async (event) => {
      const photoBtn = event.target.closest("[data-photo-expense]");
      if (photoBtn) {
        event.preventDefault();
        event.stopPropagation();
        openLightbox(photoBtn.dataset.photoExpense, Number(photoBtn.dataset.photoIndex));
        return;
      }
      const card = event.target.closest("[data-edit]");
      if (card) {
        const expense = state.expenses.find((row) => row.id === card.dataset.edit);
        if (expense) openSheet(expense);
        return;
      }
      if (event.target.id === "save-rate") {
        const input = document.getElementById("rate-input");
        const next = Number(input.value);
        if (!(next > 0)) {
          showToast("請輸入有效匯率");
          return;
        }
        state.settings = await TripDB.saveSettings({ rate: next });
        render();
        showToast("已儲存匯率");
      }
      if (event.target.id === "save-budget") {
        const input = document.getElementById("budget-input");
        const next = Math.max(0, Number(input.value) || 0);
        state.settings = await TripDB.saveSettings({ budgetHKD: next });
        render();
        showToast("已儲存預算");
      }
      if (event.target.id === "export-csv") exportCsv();
      if (event.target.id === "export-json") exportJson();
      if (event.target.id === "import-json") document.getElementById("import-file").click();
      if (event.target.id === "btn-share-summary" || event.target.id === "btn-share-stats" || event.target.id === "share-from-settings") {
        openShareSheet();
      }
    });
    els.main.addEventListener("change", async (event) => {
      if (event.target.id === "import-file" && event.target.files[0]) {
        try {
          await importJsonFile(event.target.files[0]);
        } catch (err) {
          showToast(err.message || "匯入失敗");
        }
        event.target.value = "";
      }
    });
    document.getElementById("share-close").addEventListener("click", closeShareSheet);
    els.shareBackdrop.addEventListener("click", closeShareSheet);
    document.querySelectorAll("[data-share-size]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (state.share.size === btn.dataset.shareSize) return;
        state.share.size = btn.dataset.shareSize;
        try {
          await renderSharePreview();
        } catch (err) {
          showToast(err.message || "未能產生分享圖片");
        }
      });
    });
    document.getElementById("share-native").addEventListener("click", shareNative);
    document.getElementById("share-save").addEventListener("click", saveShareImage);
    document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
    els.lightbox.addEventListener("click", (event) => {
      if (event.target === els.lightbox) closeLightbox();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!document.getElementById("album-fallback").hidden) closeAlbumFallback();
        else if (!els.lightbox.hidden) closeLightbox();
        else if (state.share.open) closeShareSheet();
        else if (state.calc.open) closeCalculator();
        else if (state.sheet.open) closeSheet();
      }
    });
  }

  async function registerPwa() {
    if (!("serviceWorker" in navigator)) return;
    try {
      await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    } catch (err) {
      console.warn("service worker registration failed", err);
    }
  }

  bind();
  renderChips();
  reload().catch((err) => {
    console.error(err);
    showToast("未能讀取本機記帳資料");
  });
  registerPwa();
})();
