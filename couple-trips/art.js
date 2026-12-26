(function (global) {
  const STROKE = "#C9899A";
  const CREAM = "#FFF7F4";
  const EAR = "#FFD0DC";
  const BLUSH = "#F7B3C4";
  const INK = "#5A3B47";

  function svgWrap(inner, extra) {
    return `<svg class="mascot-svg" viewBox="0 0 120 120" aria-hidden="true" ${extra || ""}>${inner}</svg>`;
  }

  function bunny() {
    return svgWrap(`
      <ellipse cx="40" cy="30" rx="13" ry="28" fill="${CREAM}" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="80" cy="30" rx="13" ry="28" fill="${CREAM}" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="40" cy="32" rx="6.5" ry="18" fill="${EAR}"/>
      <ellipse cx="80" cy="32" rx="6.5" ry="18" fill="${EAR}"/>
      <circle cx="60" cy="74" r="33" fill="${CREAM}" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="38" cy="80" rx="8" ry="5.5" fill="${BLUSH}" opacity=".85"/>
      <ellipse cx="82" cy="80" rx="8" ry="5.5" fill="${BLUSH}" opacity=".85"/>
      <circle cx="48" cy="70" r="4.2" fill="${INK}"/>
      <circle cx="72" cy="70" r="4.2" fill="${INK}"/>
      <circle cx="49.4" cy="68.6" r="1.4" fill="#fff"/>
      <circle cx="73.4" cy="68.6" r="1.4" fill="#fff"/>
      <ellipse cx="60" cy="80" rx="4.2" ry="3.2" fill="#E87A90"/>
      <path d="M60 83.2c-3.4 3.6-8.2 3.4-8.2 3.4M60 83.2c3.4 3.6 8.2 3.4 8.2 3.4" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="60" cy="98" r="3" fill="#FFD6E2"/>
    `);
  }

  function kitten() {
    return svgWrap(`
      <path d="M30 50 L38 18 L54 42 Z" fill="${CREAM}" stroke="${STROKE}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M90 50 L82 18 L66 42 Z" fill="${CREAM}" stroke="${STROKE}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M36 44 L40 26 L50 42 Z" fill="${EAR}"/>
      <path d="M84 44 L80 26 L70 42 Z" fill="${EAR}"/>
      <circle cx="60" cy="72" r="33" fill="${CREAM}" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="38" cy="80" rx="8" ry="5.5" fill="${BLUSH}" opacity=".85"/>
      <ellipse cx="82" cy="80" rx="8" ry="5.5" fill="${BLUSH}" opacity=".85"/>
      <ellipse cx="48" cy="70" rx="4.4" ry="5.2" fill="${INK}"/>
      <ellipse cx="72" cy="70" rx="4.4" ry="5.2" fill="${INK}"/>
      <circle cx="49.5" cy="68.4" r="1.4" fill="#fff"/>
      <circle cx="73.5" cy="68.4" r="1.4" fill="#fff"/>
      <path d="M56 80.5 L60 84 L64 80.5" fill="#E87A90"/>
      <path d="M60 84c-3 3.2-7.4 3.2-7.4 3.2M60 84c3 3.2 7.4 3.2 7.4 3.2" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <path d="M28 74h14M28 80h13M92 74H78M92 80H79" stroke="${STROKE}" stroke-width="1.8" stroke-linecap="round"/>
    `);
  }

  function puppy() {
    return svgWrap(`
      <ellipse cx="28" cy="62" rx="14" ry="22" fill="#F3D2C4" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="92" cy="62" rx="14" ry="22" fill="#F3D2C4" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="28" cy="64" rx="7" ry="13" fill="#E8B8A8"/>
      <ellipse cx="92" cy="64" rx="7" ry="13" fill="#E8B8A8"/>
      <circle cx="60" cy="70" r="33" fill="${CREAM}" stroke="${STROKE}" stroke-width="3"/>
      <ellipse cx="60" cy="84" rx="16" ry="13" fill="#FFF1EA"/>
      <ellipse cx="38" cy="76" rx="8" ry="5.5" fill="${BLUSH}" opacity=".85"/>
      <ellipse cx="82" cy="76" rx="8" ry="5.5" fill="${BLUSH}" opacity=".85"/>
      <circle cx="48" cy="66" r="4.2" fill="${INK}"/>
      <circle cx="72" cy="66" r="4.2" fill="${INK}"/>
      <circle cx="49.4" cy="64.6" r="1.4" fill="#fff"/>
      <circle cx="73.4" cy="64.6" r="1.4" fill="#fff"/>
      <ellipse cx="60" cy="80" rx="5" ry="3.6" fill="${INK}"/>
      <path d="M60 83.6c-3.2 3.4-7.6 3-7.6 3M60 83.6c3.2 3.4 7.6 3 7.6 3" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="60" cy="91" rx="3.4" ry="4.2" fill="#E87A90"/>
    `);
  }

  function mascot(kind) {
    if (kind === "kitten") return kitten();
    if (kind === "puppy") return puppy();
    return bunny();
  }

  function trio() {
    return `
      <div class="trio" aria-hidden="true">
        <div class="trio-pet trio-bunny">${bunny()}</div>
        <div class="trio-pet trio-kitten">${kitten()}</div>
        <div class="trio-pet trio-puppy">${puppy()}</div>
      </div>
    `;
  }

  function plane() {
    return `<svg class="plane-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13.2 21 4.8c.7-.3 1.3.4 1 1.1L16.8 21c-.3.8-1.4.8-1.7 0l-2.3-6.2-6.2-2.3c-.8-.3-.8-1.4 0-1.7Z" fill="currentColor"/><path d="M12.8 14.8 20.6 6.2" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".7"/></svg>`;
  }

  function barcode(seed) {
    const str = String(seed || "COUPLE");
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const bars = [];
    let x = 0;
    for (let i = 0; i < 42; i += 1) {
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      const w = 1 + ((h >>> 0) % 3);
      const gap = 1 + ((h >>> 8) % 2);
      const tall = ((h >>> 4) % 5) !== 0;
      bars.push(`<rect x="${x}" y="${tall ? 0 : 4}" width="${w}" height="${tall ? 28 : 20}" rx="0.6" fill="#D65A7B" opacity="${0.55 + ((h >>> 12) % 40) / 100}"/>`);
      x += w + gap;
    }
    return `<svg class="barcode-svg" viewBox="0 0 ${x} 28" preserveAspectRatio="none" aria-hidden="true">${bars.join("")}</svg>`;
  }

  function stampArt(kind) {
    if (kind === "sakura") {
      return `
        <g transform="translate(60 54)">
          <circle r="7" fill="#FFE08A"/>
          ${[0, 72, 144, 216, 288].map((deg) => `<ellipse cx="0" cy="-14" rx="8" ry="12" fill="#FFB7C9" transform="rotate(${deg})"/>`).join("")}
          <circle r="4.5" fill="#F28BA4"/>
        </g>
        <text x="60" y="92" text-anchor="middle" font-size="11" fill="#D65A7B" font-family="Zen Maru Gothic, Huninn, sans-serif">東京櫻花</text>
      `;
    }
    if (kind === "koala") {
      return `
        <g transform="translate(60 52)">
          <circle cx="-18" cy="-6" r="12" fill="#D9C7C0" stroke="#C9899A" stroke-width="2"/>
          <circle cx="18" cy="-6" r="12" fill="#D9C7C0" stroke="#C9899A" stroke-width="2"/>
          <circle cx="-18" cy="-6" r="6" fill="#F3D2C4"/>
          <circle cx="18" cy="-6" r="6" fill="#F3D2C4"/>
          <circle r="20" fill="#E8D8D2" stroke="#C9899A" stroke-width="2"/>
          <ellipse cy="6" rx="9" ry="7" fill="#FFF7F4"/>
          <ellipse cy="4" rx="4.5" ry="3.4" fill="#5A3B47"/>
          <circle cx="-7" cy="-2" r="2.2" fill="#5A3B47"/>
          <circle cx="7" cy="-2" r="2.2" fill="#5A3B47"/>
        </g>
        <text x="60" y="92" text-anchor="middle" font-size="11" fill="#D65A7B" font-family="Zen Maru Gothic, Huninn, sans-serif">墨爾本樹熊</text>
      `;
    }
    if (kind === "heart") {
      return `
        <path d="M60 78 C28 56 34 32 50 32 C56 32 60 38 60 38 C60 38 64 32 70 32 C86 32 92 56 60 78Z" fill="#F7B3C4" stroke="#D65A7B" stroke-width="2"/>
        <text x="60" y="94" text-anchor="middle" font-size="11" fill="#D65A7B" font-family="Zen Maru Gothic, Huninn, sans-serif">甜蜜旅行</text>
      `;
    }
    return `
      <g transform="translate(60 50)">
        <rect x="-16" y="-8" width="32" height="34" rx="8" fill="#FFF4D8" stroke="#D65A7B" stroke-width="2"/>
        <rect x="-12" y="-18" width="24" height="12" rx="4" fill="#FFE6F0" stroke="#D65A7B" stroke-width="2"/>
        <circle cx="-6" cy="8" r="3.2" fill="#5A3B47"/>
        <circle cx="5" cy="14" r="3.2" fill="#5A3B47"/>
        <circle cx="-2" cy="18" r="3.2" fill="#5A3B47"/>
        <path d="M10 -22 v-10" stroke="#E87A90" stroke-width="3" stroke-linecap="round"/>
      </g>
      <text x="60" y="92" text-anchor="middle" font-size="11" fill="#D65A7B" font-family="Zen Maru Gothic, Huninn, sans-serif">珍珠奶茶</text>
    `;
  }

  function stamp(kind, dateText, label) {
    const caption = label
      ? `<text x="60" y="92" text-anchor="middle" font-size="11" fill="#D65A7B" font-family="Zen Maru Gothic, Huninn, sans-serif">${escapeXml(label)}</text>`
      : "";
    let art = stampArt(kind || "boba");
    if (label && kind !== "boba" && kind !== "sakura" && kind !== "koala" && kind !== "heart") {
      art = stampArt("heart").replace(/<text[\s\S]*<\/text>/, caption);
    } else if (label) {
      art = art.replace(/<text[\s\S]*<\/text>/, caption);
    }
    return `
      <svg class="stamp-svg" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="none" stroke="#E87A90" stroke-width="3" stroke-dasharray="5 4"/>
        <circle cx="60" cy="60" r="47" fill="#FFF7FA" stroke="#F3C9D6" stroke-width="2"/>
        ${art}
        <text x="60" y="108" text-anchor="middle" font-size="7.5" fill="#8A6270" font-family="Quicksand, Nunito, sans-serif">${escapeXml(dateText || "")}</text>
      </svg>
    `;
  }

  function escapeXml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  global.CoupleArt = { bunny, kitten, puppy, mascot, trio, plane, barcode, stamp };
})(window);
