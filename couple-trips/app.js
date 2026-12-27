(function () {
  const TABS = [
    { id: "photos", label: "📸 拍立得日記" },
    { id: "highlights", label: "🗺️ 行程亮點" },
    { id: "reflect", label: "💌 難忘小結" },
    { id: "stamps", label: "🎫 印章・票根" },
  ];
  const HIGHLIGHT_TYPES = [
    { id: "hotel", label: "住宿酒店" },
    { id: "spot", label: "必記打卡位" },
    { id: "food", label: "心水美食" },
    { id: "day", label: "每日小記" },
  ];
  const REFLECT_PROMPTS = [
    { id: "funny", label: "最搞笑一幕" },
    { id: "food", label: "最好食嘅嘢" },
    { id: "nextTime", label: "下次再去要補返嘅地方" },
    { id: "message", label: "想同對方講嘅一句話" },
  ];
  const COLORS = [
    { id: "blush", label: "淡粉" },
    { id: "sakura", label: "櫻粉" },
    { id: "peach", label: "蜜桃" },
    { id: "lilac", label: "淡紫" },
    { id: "mint", label: "薄荷" },
  ];
  const STAMPS = [
    { id: "boba", label: "珍珠奶茶" },
    { id: "sakura", label: "東京櫻花" },
    { id: "koala", label: "樹熊" },
    { id: "heart", label: "愛心" },
  ];

  const state = {
    settings: { ...CoupleDB.DEFAULT_SETTINGS },
    trips: [],
    photos: [],
    highlights: [],
    reflections: {},
    view: "cover",
    tripId: null,
    tab: "photos",
    reorder: false,
    objectUrls: [],
    pendingPhotoKind: "polaroid",
    lightboxId: null,
    confirm: null,
  };

  const els = {
    app: document.getElementById("app"),
    camera: document.getElementById("camera-input"),
    library: document.getElementById("library-input"),
    importInput: document.getElementById("import-input"),
    sheet: document.getElementById("sheet"),
    settings: document.getElementById("settings-sheet"),
    backdrop: document.getElementById("sheet-backdrop"),
    confirm: document.getElementById("confirm"),
    confirmBackdrop: document.getElementById("confirm-backdrop"),
    lightbox: document.getElementById("lightbox"),
    toast: document.getElementById("toast"),
  };

  function uid(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function passengerLine() {
    return `${state.settings.passenger1 || "Sze Ching"} ♥ ${state.settings.passenger2 || "King Hang"}`;
  }

  function parseDate(value) {
    const [y, m, d] = String(value || "").split("-").map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  function dayCount(start, end) {
    const a = parseDate(start);
    const b = parseDate(end);
    if (!a || !b) return 0;
    return Math.round((b - a) / 86400000) + 1;
  }

  function formatDate(value) {
    if (!value) return "";
    return String(value).replace(/-/g, ".");
  }

  function formatRange(trip) {
    return `${formatDate(trip.startDate)} — ${formatDate(trip.endDate)}`;
  }

  function sortedTrips() {
    const rows = state.trips.slice();
    if (state.settings.sortMode === "newest") {
      return rows.sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
    }
    if (state.settings.sortMode === "custom") {
      return rows.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    }
    return rows.sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
  }

  function currentTrip() {
    return state.trips.find((trip) => trip.id === state.tripId) || null;
  }

  function tripPhotos(tripId, kind) {
    return state.photos.filter((photo) => photo.tripId === tripId && (!kind || photo.kind === kind));
  }

  function tripHighlights(tripId) {
    return state.highlights.filter((row) => row.tripId === tripId);
  }

  function revokeUrls() {
    state.objectUrls.forEach((url) => URL.revokeObjectURL(url));
    state.objectUrls = [];
  }

  function photoUrl(photo) {
    if (!photo || !photo.blob) return "";
    const url = URL.createObjectURL(photo.blob);
    state.objectUrls.push(url);
    return url;
  }

  function toast(message) {
    els.toast.hidden = false;
    els.toast.textContent = message;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => {
      els.toast.hidden = true;
    }, 1800);
  }

  function headerMascots() {
    if (state.settings.mascot === "all") return CoupleArt.trio();
    return `<div class="solo-mascot">${CoupleArt.mascot(state.settings.mascot)}</div>`;
  }

  function peekMascot(index) {
    const kinds = ["bunny", "kitten", "puppy"];
    const kind = state.settings.mascot === "all" ? kinds[index % 3] : state.settings.mascot;
    return `<div class="peek">${CoupleArt.mascot(kind)}</div>`;
  }

  function parseRoute() {
    const hash = (location.hash || "#/").replace(/^#/, "");
    const parts = hash.split("/").filter(Boolean);
    if (parts[0] === "trip" && parts[1]) {
      state.view = "trip";
      state.tripId = decodeURIComponent(parts[1]);
      state.tab = TABS.some((tab) => tab.id === parts[2]) ? parts[2] : "photos";
    } else {
      state.view = "cover";
      state.tripId = null;
    }
  }

  function go(hash) {
    location.hash = hash;
  }

  async function reloadData() {
    const [settings, trips, photos, highlights] = await Promise.all([
      CoupleDB.getSettings(),
      CoupleDB.listTrips(),
      CoupleDB.listPhotos(),
      CoupleDB.listHighlights(),
    ]);
    state.settings = settings;
    state.trips = trips;
    state.photos = photos;
    state.highlights = highlights;
    const reflections = {};
    for (const trip of trips) {
      reflections[trip.id] = await CoupleDB.getReflection(trip.id);
    }
    state.reflections = reflections;
  }

  function renderCover() {
    const trips = sortedTrips();
    const sortLabel = state.settings.sortMode === "newest" ? "由新到舊" : state.settings.sortMode === "custom" ? "自訂次序" : "由舊到新";
    els.app.innerHTML = `
      <section class="hero-banner">
        ${CoupleArt.cover()}
        <div class="hero-overlay">
          <div class="brand">
            <h1>情侶旅行機票簿</h1>
            <p>${escapeHtml(passengerLine())} 的甜蜜回憶</p>
          </div>
          <button type="button" class="icon-btn" data-action="open-settings" aria-label="設定">⚙</button>
        </div>
      </section>
      ${state.settings.mascot === "all" ? "" : headerMascots()}
      <div class="toolbar">
        <button type="button" class="chip-btn" data-action="toggle-sort">${escapeHtml(sortLabel)}</button>
        <button type="button" class="chip-btn ${state.reorder ? "is-active" : ""}" data-action="toggle-reorder">${state.reorder ? "完成調動" : "調動次序"}</button>
      </div>
      <div class="pass-list">
        ${trips.length ? trips.map((trip, index) => renderPass(trip, index)).join("") : `
          <div class="empty-card">
            <div class="solo-mascot">${CoupleArt.bunny()}</div>
            <p>未有機票，撳下面新增第一段旅程。</p>
          </div>
        `}
      </div>
      <button type="button" class="primary-btn add-pass" data-action="add-trip">＋ 新增機票</button>
    `;
  }

  function renderPass(trip, index) {
    const photos = tripPhotos(trip.id, "polaroid").length;
    const memories = tripHighlights(trip.id).length;
    const days = dayCount(trip.startDate, trip.endDate);
    return `
      <article class="pass tone-${escapeHtml(trip.color || "blush")}">
        ${peekMascot(index)}
        <button type="button" class="pass-open" data-action="open-trip" data-id="${escapeHtml(trip.id)}">
          <div class="pass-inner">
            <div class="pass-kicker"><span>BOARDING PASS</span><span>${escapeHtml(trip.airline || "")}</span></div>
            <div class="pass-city">
              <h2>${escapeHtml(trip.cityZh)} <small>${escapeHtml(trip.cityEn)}</small></h2>
              <span class="day-badge">${days} 天</span>
            </div>
            <div class="route"><span class="latin">${escapeHtml(trip.origin)}</span>${CoupleArt.plane()}<span class="latin">${escapeHtml(trip.dest)}</span></div>
            <div class="pass-meta">
              <div>${escapeHtml(formatRange(trip))}</div>
              <div><strong class="latin">${escapeHtml(trip.outboundFlight || "—")} / ${escapeHtml(trip.returnFlight || "—")}</strong></div>
              ${trip.extraFlights ? `<div>${escapeHtml(trip.extraFlights)}</div>` : ""}
              <div class="passenger-line">${escapeHtml(passengerLine())}</div>
              <div class="preview-line">📷 ${photos} 張拍立得 · 🗺️ ${memories} 個亮點</div>
            </div>
          </div>
          <div class="perf-wrap"><div class="perf"></div></div>
          <div class="stub">
            <div>
              ${CoupleArt.barcode(trip.id + trip.outboundFlight)}
              <div class="stub-code">${escapeHtml((trip.origin || "") + (trip.dest || "") + (trip.outboundFlight || ""))}</div>
            </div>
            <div class="mini-stamp">${CoupleArt.stamp(trip.stampKind, formatDate(trip.startDate), trip.stampLabel)}</div>
          </div>
        </button>
        <div class="pass-actions">
          <button type="button" class="ghost-btn" data-action="edit-trip" data-id="${escapeHtml(trip.id)}">編輯</button>
          <button type="button" class="danger-btn" data-action="delete-trip" data-id="${escapeHtml(trip.id)}">刪除</button>
          ${state.reorder ? `
            <button type="button" class="chip-btn" data-action="move-trip" data-id="${escapeHtml(trip.id)}" data-dir="-1">上移</button>
            <button type="button" class="chip-btn" data-action="move-trip" data-id="${escapeHtml(trip.id)}" data-dir="1">下移</button>
          ` : ""}
        </div>
      </article>
    `;
  }

  function renderTrip() {
    const trip = currentTrip();
    if (!trip) {
      go("#/");
      return;
    }
    const days = dayCount(trip.startDate, trip.endDate);
    els.app.innerHTML = `
      <div class="trip-head">
        <button type="button" class="icon-btn" data-action="back-cover" aria-label="返回">←</button>
        <h1>${escapeHtml(trip.cityZh)} <span class="latin">${escapeHtml(trip.cityEn)}</span></h1>
        <button type="button" class="ghost-btn" data-action="edit-trip" data-id="${escapeHtml(trip.id)}">編輯</button>
      </div>
      <section class="banner">
        ${headerMascots()}
        <div class="route"><span class="latin">${escapeHtml(trip.origin)}</span>${CoupleArt.plane()}<span class="latin">${escapeHtml(trip.dest)}</span></div>
        <p class="note-line">${escapeHtml(formatRange(trip))} · ${days} 天 · ${escapeHtml(trip.airline || "")}</p>
        <p class="note-line latin">${escapeHtml(trip.outboundFlight || "")} / ${escapeHtml(trip.returnFlight || "")}${trip.extraFlights ? " · " + escapeHtml(trip.extraFlights) : ""}</p>
        <p class="passenger-line">${escapeHtml(passengerLine())}</p>
      </section>
      <nav class="tabs" aria-label="回憶分頁">
        ${TABS.map((tab) => `<button type="button" class="tab ${state.tab === tab.id ? "is-active" : ""}" data-action="set-tab" data-tab="${tab.id}">${tab.label}</button>`).join("")}
      </nav>
      <div id="tab-panel">${renderTab(trip)}</div>
    `;
  }

  function renderTab(trip) {
    if (state.tab === "highlights") return renderHighlights(trip);
    if (state.tab === "reflect") return renderReflect(trip);
    if (state.tab === "stamps") return renderStamps(trip);
    return renderPhotos(trip);
  }

  function renderPhotos(trip) {
    const photos = tripPhotos(trip.id, "polaroid");
    return `
      <div class="section-actions">
        <button type="button" class="primary-btn" data-action="pick-camera" data-kind="polaroid">即刻影相</button>
        <button type="button" class="ghost-btn" data-action="pick-library" data-kind="polaroid">揀相簿相</button>
      </div>
      ${photos.length ? `<div class="polaroid-grid">${photos.map(renderPolaroid).join("")}</div>` : `
        <div class="empty-card">
          <div class="solo-mascot">${CoupleArt.kitten()}</div>
          <p>未有拍立得，影低今日最甜的一幕。</p>
        </div>
      `}
    `;
  }

  function renderPolaroid(photo) {
    return `
      <figure class="polaroid">
        <button type="button" data-action="open-lightbox" data-id="${escapeHtml(photo.id)}" style="border:0;padding:0;background:transparent;width:100%">
          <img src="${photoUrl(photo)}" alt="${escapeHtml(photo.caption || "拍立得")}">
        </button>
        <figcaption>
          ${photo.dayTag ? `<span class="tag">${escapeHtml(photo.dayTag)}</span>` : ""}
          ${photo.location ? `<div class="muted">${escapeHtml(photo.location)}</div>` : ""}
          <div class="hand">${escapeHtml(photo.caption || "未寫低心情")}</div>
        </figcaption>
      </figure>
    `;
  }

  function renderHighlights(trip) {
    const rows = tripHighlights(trip.id);
    return `
      <div class="section-actions">
        <button type="button" class="primary-btn" data-action="add-highlight">＋ 新增亮點</button>
      </div>
      ${rows.length ? `<div class="highlight-list">${rows.map(renderHighlight).join("")}</div>` : `
        <div class="empty-card">
          <div class="solo-mascot">${CoupleArt.puppy()}</div>
          <p>寫低酒店、打卡位同心水美食。</p>
        </div>
      `}
    `;
  }

  function renderHighlight(row) {
    const type = HIGHLIGHT_TYPES.find((item) => item.id === row.type);
    return `
      <article class="highlight-card">
        <h3>${escapeHtml(type ? type.label : "亮點")}${row.dayTag ? " · " + escapeHtml(row.dayTag) : ""}</h3>
        <strong>${escapeHtml(row.title || "")}</strong>
        <p class="muted">${escapeHtml(row.body || "")}</p>
        <div class="pass-actions" style="padding:8px 0 0">
          <button type="button" class="ghost-btn" data-action="edit-highlight" data-id="${escapeHtml(row.id)}">編輯</button>
          <button type="button" class="danger-btn" data-action="delete-highlight" data-id="${escapeHtml(row.id)}">刪除</button>
        </div>
      </article>
    `;
  }

  function renderReflect(trip) {
    const row = state.reflections[trip.id] || { happiness: 0 };
    return `
      <div class="reflect-list">
        ${REFLECT_PROMPTS.map((prompt) => `
          <article class="reflect-card">
            <h3>${escapeHtml(prompt.label)}</h3>
            <textarea data-reflect="${prompt.id}" placeholder="慢慢寫低...">${escapeHtml(row[prompt.id] || "")}</textarea>
          </article>
        `).join("")}
        <article class="reflect-card">
          <h3>開心指數</h3>
          <div class="hearts">
            ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${(row.happiness || 0) >= n ? "is-on" : ""}" data-action="set-heart" data-n="${n}" aria-label="${n} 分">${(row.happiness || 0) >= n ? "♥" : "♡"}</button>`).join("")}
          </div>
        </article>
      </div>
    `;
  }

  function renderStamps(trip) {
    const stubs = tripPhotos(trip.id, "stub");
    return `
      <div class="stamp-hero">${CoupleArt.stamp(trip.stampKind, formatDate(trip.startDate), trip.stampLabel)}</div>
      <p class="note-line" style="text-align:center">${escapeHtml(trip.cityZh)} · ${escapeHtml(formatRange(trip))}</p>
      <div class="section-actions">
        <button type="button" class="primary-btn" data-action="pick-camera" data-kind="stub">影低票根</button>
        <button type="button" class="ghost-btn" data-action="pick-library" data-kind="stub">揀票根相</button>
      </div>
      ${stubs.length ? `<div class="stub-grid">${stubs.map(renderStub).join("")}</div>` : `
        <div class="empty-card">
          <div class="solo-mascot">${CoupleArt.bunny()}</div>
          <p>收藏門票、車飛同登機證。</p>
        </div>
      `}
    `;
  }

  function renderStub(photo) {
    return `
      <figure class="stub-card">
        <button type="button" data-action="open-lightbox" data-id="${escapeHtml(photo.id)}" style="border:0;padding:0;background:transparent;width:100%">
          <img src="${photoUrl(photo)}" alt="${escapeHtml(photo.title || "票根")}">
        </button>
        <figcaption>
          <div class="hand">${escapeHtml(photo.title || "票根")}</div>
          <div class="muted">${escapeHtml(photo.caption || "")}</div>
        </figcaption>
      </figure>
    `;
  }

  function render() {
    revokeUrls();
    parseRoute();
    if (state.view === "trip") renderTrip();
    else renderCover();
  }

  function closeSheets() {
    els.sheet.hidden = true;
    els.settings.hidden = true;
    els.backdrop.hidden = true;
    els.sheet.innerHTML = "";
    els.settings.innerHTML = "";
  }

  function openSheet(html) {
    els.sheet.innerHTML = `<div class="sheet-handle"></div>${html}`;
    els.sheet.hidden = false;
    els.backdrop.hidden = false;
  }

  function tripForm(trip) {
    const isNew = !trip;
    const data = trip || {
      cityZh: "",
      cityEn: "",
      startDate: "",
      endDate: "",
      origin: "HKG",
      dest: "",
      airline: "",
      outboundFlight: "",
      returnFlight: "",
      extraFlights: "",
      stampKind: "heart",
      stampLabel: "甜蜜旅行",
      color: "blush",
    };
    openSheet(`
      <h2>${isNew ? "新增機票" : "編輯機票"}</h2>
      <form id="trip-form">
        <input type="hidden" name="recordId" value="${escapeHtml(data.id || "")}">
        <div class="row-2">
          <div class="field"><label>城市（中文）</label><input name="cityZh" required value="${escapeHtml(data.cityZh)}"></div>
          <div class="field"><label>City</label><input name="cityEn" value="${escapeHtml(data.cityEn)}"></div>
        </div>
        <div class="row-2">
          <div class="field"><label>出發機場</label><input name="origin" maxlength="4" value="${escapeHtml(data.origin)}"></div>
          <div class="field"><label>到達機場</label><input name="dest" maxlength="4" value="${escapeHtml(data.dest)}"></div>
        </div>
        <div class="row-2">
          <div class="field"><label>出發日期</label><input type="date" name="startDate" required value="${escapeHtml(data.startDate)}"></div>
          <div class="field"><label>回程日期</label><input type="date" name="endDate" required value="${escapeHtml(data.endDate)}"></div>
        </div>
        <div class="field"><label>航空公司</label><input name="airline" value="${escapeHtml(data.airline)}"></div>
        <div class="row-2">
          <div class="field"><label>去程航班</label><input name="outboundFlight" value="${escapeHtml(data.outboundFlight)}"></div>
          <div class="field"><label>回程航班</label><input name="returnFlight" value="${escapeHtml(data.returnFlight)}"></div>
        </div>
        <div class="field"><label>其他航班備註</label><input name="extraFlights" value="${escapeHtml(data.extraFlights)}" placeholder="例如內陸航班"></div>
        <div class="row-2">
          <div class="field"><label>印章</label>
            <select name="stampKind">${STAMPS.map((item) => `<option value="${item.id}" ${data.stampKind === item.id ? "selected" : ""}>${item.label}</option>`).join("")}</select>
          </div>
          <div class="field"><label>印章文字</label><input name="stampLabel" value="${escapeHtml(data.stampLabel)}"></div>
        </div>
        <div class="field"><label>機票顏色</label>
          <select name="color">${COLORS.map((item) => `<option value="${item.id}" ${data.color === item.id ? "selected" : ""}>${item.label}</option>`).join("")}</select>
        </div>
        <div class="sheet-actions">
          <button type="button" class="ghost-btn" data-action="close-sheet">取消</button>
          <button type="submit" class="primary-btn">儲存機票</button>
        </div>
      </form>
    `);
  }

  function photoForm(photo, fileMeta) {
    const isStub = (photo && photo.kind === "stub") || state.pendingPhotoKind === "stub";
    openSheet(`
      <h2>${photo ? "編輯回憶" : isStub ? "新增票根" : "新增拍立得"}</h2>
      <form id="photo-form">
        <input type="hidden" name="recordId" value="${escapeHtml(photo ? photo.id : "")}">
        ${isStub ? `<div class="field"><label>票根標題</label><input name="title" value="${escapeHtml(photo ? photo.title : "")}" placeholder="例如：淺草寺門票"></div>` : `
          <div class="row-2">
            <div class="field"><label>日子</label><input name="dayTag" value="${escapeHtml(photo ? photo.dayTag : "")}" placeholder="Day 1"></div>
            <div class="field"><label>地點</label><input name="location" value="${escapeHtml(photo ? photo.location : "")}"></div>
          </div>
        `}
        <div class="field"><label>${isStub ? "備註" : "手寫心情"}</label><textarea name="caption">${escapeHtml(photo ? photo.caption : "")}</textarea></div>
        <div class="sheet-actions">
          <button type="button" class="ghost-btn" data-action="close-sheet">取消</button>
          <button type="submit" class="primary-btn">儲存</button>
        </div>
      </form>
    `);
    els.sheet._pendingPhoto = fileMeta || null;
    els.sheet._editPhoto = photo || null;
  }

  function highlightForm(row) {
    const data = row || { type: "spot", title: "", body: "", dayTag: "" };
    openSheet(`
      <h2>${row ? "編輯亮點" : "新增亮點"}</h2>
      <form id="highlight-form">
        <input type="hidden" name="recordId" value="${escapeHtml(data.id || "")}">
        <div class="field"><label>類型</label>
          <select name="type">${HIGHLIGHT_TYPES.map((item) => `<option value="${item.id}" ${data.type === item.id ? "selected" : ""}>${item.label}</option>`).join("")}</select>
        </div>
        <div class="field"><label>日子（可留空）</label><input name="dayTag" value="${escapeHtml(data.dayTag)}" placeholder="Day 2"></div>
        <div class="field"><label>標題</label><input name="title" required value="${escapeHtml(data.title)}"></div>
        <div class="field"><label>內容</label><textarea name="body">${escapeHtml(data.body)}</textarea></div>
        <div class="sheet-actions">
          <button type="button" class="ghost-btn" data-action="close-sheet">取消</button>
          <button type="submit" class="primary-btn">儲存亮點</button>
        </div>
      </form>
    `);
  }

  function openSettings() {
    els.settings.innerHTML = `
      <div class="sheet-handle"></div>
      <h2>設定</h2>
      <form id="settings-form">
        <div class="row-2">
          <div class="field"><label>乘客一</label><input name="passenger1" value="${escapeHtml(state.settings.passenger1)}"></div>
          <div class="field"><label>乘客二</label><input name="passenger2" value="${escapeHtml(state.settings.passenger2)}"></div>
        </div>
        <div class="field"><label>吉祥物</label>
          <div class="mascot-picks">
            ${[["all", "全部"], ["bunny", "兔仔"], ["kitten", "貓仔"], ["puppy", "狗仔"]].map(([id, label]) => `
              <button type="button" class="${state.settings.mascot === id ? "is-active" : ""}" data-action="pick-mascot" data-mascot="${id}">
                ${id === "all" ? CoupleArt.bunny() : CoupleArt.mascot(id)}
                <div>${label}</div>
              </button>
            `).join("")}
          </div>
          <input type="hidden" name="mascot" value="${escapeHtml(state.settings.mascot)}">
        </div>
        <div class="sheet-actions">
          <button type="button" class="ghost-btn" data-action="export-backup">匯出 JSON 備份</button>
          <button type="button" class="ghost-btn" data-action="import-backup">匯入 JSON 還原</button>
        </div>
        <div class="sheet-actions">
          <button type="button" class="ghost-btn" data-action="close-sheet">關閉</button>
          <button type="submit" class="primary-btn">儲存設定</button>
        </div>
      </form>
    `;
    els.settings.hidden = false;
    els.backdrop.hidden = false;
  }

  function askConfirm(title, message, onOk) {
    state.confirm = onOk;
    els.confirm.innerHTML = `
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <div class="confirm-actions">
        <button type="button" class="ghost-btn" data-action="confirm-cancel">取消</button>
        <button type="button" class="danger-btn" data-action="confirm-ok">確定</button>
      </div>
    `;
    els.confirm.hidden = false;
    els.confirmBackdrop.hidden = false;
  }

  function closeConfirm() {
    state.confirm = null;
    els.confirm.hidden = true;
    els.confirmBackdrop.hidden = true;
  }

  function openLightbox(id) {
    const photo = state.photos.find((row) => row.id === id);
    if (!photo) return;
    state.lightboxId = id;
    els.lightbox.hidden = false;
    els.lightbox.innerHTML = `
      <img src="${photoUrl(photo)}" alt="${escapeHtml(photo.caption || photo.title || "相片")}">
      <div class="lightbox-bar">
        <button type="button" class="ghost-btn" data-action="edit-photo" data-id="${escapeHtml(id)}">編輯</button>
        <button type="button" class="danger-btn" data-action="delete-photo" data-id="${escapeHtml(id)}">刪除</button>
        <button type="button" class="primary-btn" data-action="close-lightbox">關閉</button>
      </div>
    `;
  }

  function closeLightbox() {
    state.lightboxId = null;
    els.lightbox.hidden = true;
    els.lightbox.innerHTML = "";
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
    return { blob, mime: "image/jpeg", width, height };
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
        reject(new Error("相片讀取失敗"));
      };
      img.src = url;
    });
  }

  async function handlePickedFile(file) {
    if (!file || !state.tripId) return;
    try {
      const compressed = await compressImage(file);
      photoForm(null, compressed);
    } catch (err) {
      toast(err.message || "相片處理失敗");
    }
  }

  async function saveReflectionField(tripId, field, value) {
    const current = await CoupleDB.getReflection(tripId);
    current[field] = value;
    await CoupleDB.saveReflection(current);
    state.reflections[tripId] = current;
  }

  async function moveTrip(id, dir) {
    const rows = sortedTrips();
    const index = rows.findIndex((trip) => trip.id === id);
    const next = index + Number(dir);
    if (index < 0 || next < 0 || next >= rows.length) return;
    const swap = rows[index];
    rows[index] = rows[next];
    rows[next] = swap;
    for (let i = 0; i < rows.length; i += 1) {
      rows[i].sortOrder = i;
      await CoupleDB.saveTrip(rows[i]);
    }
    await CoupleDB.saveSettings({ sortMode: "custom" });
    await reloadData();
    render();
  }

  async function exportBackup() {
    const payload = await CoupleDB.exportBackup();
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "couple-trips-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    toast("已匯出備份");
  }

  function bind() {
    window.addEventListener("hashchange", render);

    document.body.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      if (action === "open-settings") openSettings();
      if (action === "close-sheet") closeSheets();
      if (action === "add-trip") tripForm(null);
      if (action === "edit-trip") tripForm(state.trips.find((trip) => trip.id === id));
      if (action === "open-trip") go("#/trip/" + encodeURIComponent(id) + "/photos");
      if (action === "back-cover") go("#/");
      if (action === "set-tab") go("#/trip/" + encodeURIComponent(state.tripId) + "/" + btn.dataset.tab);
      if (action === "toggle-sort") {
        const next = state.settings.sortMode === "oldest" ? "newest" : "oldest";
        await CoupleDB.saveSettings({ sortMode: next });
        await reloadData();
        render();
      }
      if (action === "toggle-reorder") {
        state.reorder = !state.reorder;
        render();
      }
      if (action === "move-trip") await moveTrip(id, btn.dataset.dir);
      if (action === "delete-trip") {
        askConfirm("刪除機票", "確定刪除呢張機票？入面嘅相片同回憶都會一齊刪除。", async () => {
          await CoupleDB.deleteTrip(id);
          await reloadData();
          go("#/");
          render();
        });
      }
      if (action === "pick-camera" || action === "pick-library") {
        state.pendingPhotoKind = btn.dataset.kind || "polaroid";
        (action === "pick-camera" ? els.camera : els.library).click();
      }
      if (action === "open-lightbox") openLightbox(id);
      if (action === "close-lightbox") closeLightbox();
      if (action === "edit-photo") {
        const photo = state.photos.find((row) => row.id === id);
        closeLightbox();
        if (photo) photoForm(photo);
      }
      if (action === "delete-photo") {
        askConfirm("刪除相片", "確定刪除呢張回憶相片？", async () => {
          await CoupleDB.deletePhoto(id);
          closeLightbox();
          await reloadData();
          render();
        });
      }
      if (action === "add-highlight") highlightForm(null);
      if (action === "edit-highlight") highlightForm(state.highlights.find((row) => row.id === id));
      if (action === "delete-highlight") {
        askConfirm("刪除亮點", "確定刪除呢個行程亮點？", async () => {
          await CoupleDB.deleteHighlight(id);
          await reloadData();
          render();
        });
      }
      if (action === "set-heart") {
        await saveReflectionField(state.tripId, "happiness", Number(btn.dataset.n));
        render();
      }
      if (action === "pick-mascot") {
        const form = document.getElementById("settings-form");
        if (form) form.mascot.value = btn.dataset.mascot;
        els.settings.querySelectorAll("[data-action='pick-mascot']").forEach((node) => {
          node.classList.toggle("is-active", node.dataset.mascot === btn.dataset.mascot);
        });
      }
      if (action === "export-backup") await exportBackup();
      if (action === "import-backup") els.importInput.click();
      if (action === "confirm-cancel") closeConfirm();
      if (action === "confirm-ok") {
        const fn = state.confirm;
        closeConfirm();
        if (fn) await fn();
      }
    });

    els.backdrop.addEventListener("click", closeSheets);
    els.confirmBackdrop.addEventListener("click", closeConfirm);

    document.body.addEventListener("submit", async (event) => {
      const form = event.target;
      const formId = form.getAttribute("id");
      if (formId === "trip-form") {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const now = new Date().toISOString();
        const existing = data.recordId ? state.trips.find((trip) => trip.id === data.recordId) : null;
        const trip = {
          ...(existing || {}),
          id: data.recordId || uid("trip"),
          cityZh: data.cityZh.trim(),
          cityEn: data.cityEn.trim(),
          origin: data.origin.trim().toUpperCase(),
          dest: data.dest.trim().toUpperCase(),
          startDate: data.startDate,
          endDate: data.endDate,
          airline: data.airline.trim(),
          outboundFlight: data.outboundFlight.trim().toUpperCase(),
          returnFlight: data.returnFlight.trim().toUpperCase(),
          extraFlights: data.extraFlights.trim(),
          stampKind: data.stampKind,
          stampLabel: data.stampLabel.trim(),
          color: data.color,
          sortOrder: existing ? existing.sortOrder : state.trips.length,
          createdAt: existing ? existing.createdAt : now,
          updatedAt: now,
        };
        await CoupleDB.saveTrip(trip);
        closeSheets();
        await reloadData();
        render();
        toast("機票已儲存");
      }
      if (formId === "photo-form") {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const pending = els.sheet._pendingPhoto;
        const editing = els.sheet._editPhoto;
        if (editing) {
          editing.dayTag = data.dayTag || "";
          editing.location = data.location || "";
          editing.caption = data.caption || "";
          editing.title = data.title || editing.title || "";
          await CoupleDB.savePhoto(editing);
        } else if (pending) {
          await CoupleDB.savePhoto({
            id: uid("photo"),
            tripId: state.tripId,
            kind: state.pendingPhotoKind,
            blob: pending.blob,
            mime: pending.mime,
            width: pending.width,
            height: pending.height,
            dayTag: data.dayTag || "",
            location: data.location || "",
            caption: data.caption || "",
            title: data.title || "",
            createdAt: new Date().toISOString(),
          });
        }
        closeSheets();
        await reloadData();
        render();
        toast("回憶已儲存");
      }
      if (formId === "highlight-form") {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        const existing = data.recordId ? state.highlights.find((row) => row.id === data.recordId) : null;
        await CoupleDB.saveHighlight({
          id: data.recordId || uid("hl"),
          tripId: state.tripId,
          type: data.type,
          title: data.title.trim(),
          body: data.body.trim(),
          dayTag: data.dayTag.trim(),
          createdAt: existing ? existing.createdAt : new Date().toISOString(),
        });
        closeSheets();
        await reloadData();
        render();
      }
      if (formId === "settings-form") {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form).entries());
        await CoupleDB.saveSettings({
          passenger1: data.passenger1.trim() || "Sze Ching",
          passenger2: data.passenger2.trim() || "King Hang",
          mascot: data.mascot || "all",
        });
        closeSheets();
        await reloadData();
        render();
        toast("設定已儲存");
      }
    });

    document.body.addEventListener("change", async (event) => {
      const area = event.target.closest("[data-reflect]");
      if (area && state.tripId) {
        await saveReflectionField(state.tripId, area.dataset.reflect, area.value);
        toast("小結已儲存");
      }
    });

    els.camera.addEventListener("change", () => {
      const file = els.camera.files && els.camera.files[0];
      els.camera.value = "";
      handlePickedFile(file);
    });
    els.library.addEventListener("change", () => {
      const file = els.library.files && els.library.files[0];
      els.library.value = "";
      handlePickedFile(file);
    });
    els.importInput.addEventListener("change", async () => {
      const file = els.importInput.files && els.importInput.files[0];
      els.importInput.value = "";
      if (!file) return;
      try {
        const payload = JSON.parse(await file.text());
        askConfirm("匯入備份", "匯入會取代而家全部機票同回憶，確定繼續？", async () => {
          await CoupleDB.importBackup(payload);
          closeSheets();
          await reloadData();
          go("#/");
          render();
          toast("已還原備份");
        });
      } catch (err) {
        toast("備份檔讀取失敗");
      }
    });
  }

  async function init() {
    bind();
    await CoupleDB.ensureSeed();
    await reloadData();
    if (!location.hash) location.hash = "#/";
    render();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  init().catch((err) => {
    els.app.innerHTML = `<div class="empty-card"><p>載入失敗：${escapeHtml(err.message || err)}</p></div>`;
  });
})();
