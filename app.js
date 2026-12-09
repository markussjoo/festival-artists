const COUNTRY_INFO = {
  SE: { flag: "🇸🇪", name: "Sverige" },
  US: { flag: "🇺🇸", name: "USA" },
  GB: { flag: "🇬🇧", name: "Storbritannien" },
  UK: { flag: "🇬🇧", name: "Storbritannien" },
  DE: { flag: "🇩🇪", name: "Tyskland" },
  FI: { flag: "🇫🇮", name: "Finland" },
  AU: { flag: "🇦🇺", name: "Australien" },
  FR: { flag: "🇫🇷", name: "Frankrike" },
  PT: { flag: "🇵🇹", name: "Portugal" },
  IT: { flag: "🇮🇹", name: "Italien" },
  NO: { flag: "🇳🇴", name: "Norge" },
  BE: { flag: "🇧🇪", name: "Belgien" },
  CH: { flag: "🇨🇭", name: "Schweiz" },
  CA: { flag: "🇨🇦", name: "Kanada" },
};

const TYPE_LABELS = {
  G: "Grupp / Band",
  M: "Manlig soloartist",
  F: "Kvinnlig soloartist",
  S: "Soloartist",
};

const FESTIVALS = {
  "sweden-rock": {
    file: "data/sweden-rock-2027.json",
    title: "Sweden Rock Festival 2027",
    dates: "9–12 juni 2027",
    location: "Sölvesborg, Sverige",
    kickerTag: "SWEDEN ROCK 2027",
  },
  "way-out-west": {
    file: "data/way-out-west-2027.json",
    title: "Way Out West 2027",
    dates: "12–14 augusti 2027",
    location: "Slottsskogen, Göteborg",
    kickerTag: "WAY OUT WEST 2027",
  },
};

let currentFestivalKey = "sweden-rock";
let allArtists = [];
let activeFilter = "all";
let activeCountry = "";
let activeSort = "lineup";
let searchQuery = "";

const gridEl = document.getElementById("artists-grid");
const metaEl = document.getElementById("results-meta");
const searchInput = document.getElementById("search-input");
const countrySelect = document.getElementById("country-select");
const sortSelect = document.getElementById("sort-select");
const refreshBtn = document.getElementById("refresh-live-btn");
const toastEl = document.getElementById("toast");

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(name || "?").slice(0, 2).toUpperCase();
}

function getHue(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 360;
}

function getCountryDisplay(cc) {
  const code = String(cc || "").toUpperCase();
  const info = COUNTRY_INFO[code];
  if (info) return `${info.flag} ${info.name}`;
  return code ? `🌍 ${code}` : "🌍 Okänt land";
}

function getCardStatus(a) {
  const fest = FESTIVALS[currentFestivalKey];
  if (!a.inEarshot) {
    return {
      kicker: `BEKRÄFTAD FÖR ${fest.kickerTag}`,
      sub: "EJ INDEXERAD I EARSHOT ÄNNU",
      tierLabel: `${fest.kickerTag} · LINEUP`,
      cta: "Sök artist på Earshot →",
      muted: true,
    };
  }
  const pct = a.trackCount > 0 ? Math.round((a.verifiedCount / a.trackCount) * 100) : 0;
  if (a.discogTier >= 2) {
    return {
      kicker: "KOMPLETT & VERIFIERAD DISKOGRAFI",
      sub: `✓ ${pct}% KÄLLVERIFIERAD`,
      tierLabel: "KOMPLETT DISKOGRAFI · VERIFIERAD",
      cta: "Komplett & verifierad diskografi →",
      muted: false,
    };
  }
  if (a.discogTier === 1) {
    return {
      kicker: "VERIFIERAD DISKOGRAFI",
      sub: `✓ ${pct}% KÄLLVERIFIERAD`,
      tierLabel: "PARTIELL DISKOGRAFI · INDEXERAD",
      cta: "Visa diskografi på Earshot →",
      muted: false,
    };
  }
  return {
    kicker: "INDEXERAD I EARSHOT",
    sub: pct > 0 ? `✓ ${pct}% KÄLLVERIFIERAD` : "EARSHOT-ARKIV",
    tierLabel: "EARSHOT-ARKIV · KÄLLVERIFIERAD",
    cta: "Öppna artist på Earshot →",
    muted: false,
  };
}

function renderCard(a) {
  const st = getCardStatus(a);
  const years = a.minY && a.maxY ? (a.minY === a.maxY ? `${a.minY}` : `${a.minY}–${a.maxY}`) : "—";
  const countryStr = getCountryDisplay(a.cc || a.srfCc);
  const typeStr = TYPE_LABELS[a.type] || "Grupp / Band";
  const worksCount = Number(a.uniqueSongCount || a.trackCount || 0).toLocaleString("sv-SE");
  const albumsCount = Number(a.studioAlbumCount || 0);

  const coverHtml = a.coverUrl
    ? `<img class="card-cover-img" src="${escapeHtml(a.coverUrl)}" alt="${escapeHtml(a.name)}" loading="lazy" referrerpolicy="no-referrer" />`
    : `<div class="card-cover-placeholder" style="--hue:${getHue(a.name)}">
         <span class="card-cover-monogram">${escapeHtml(getInitials(a.name))}</span>
       </div>`;

  const badgeText = a.coverCaption || a.name;

  const statsHtml = a.inEarshot
    ? `<span>${worksCount} verk</span>${albumsCount > 0 ? `<span>${albumsCount} studioalbum</span>` : ""}${a.bestSePeak ? `<span class="chart-note">SE #${a.bestSePeak}</span>` : ""}`
    : `<span class="chart-note">${escapeHtml(a.festivalDay || `Klar för ${FESTIVALS[currentFestivalKey].title}`)}</span>`;

  const metaLine = a.festivalDay
    ? `${countryStr} · ${a.festivalDay}`
    : `${countryStr} ·`;

  return `
    <article class="artist-card">
      <a class="card-cover-wrap" href="${escapeHtml(a.earshotUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(a.name)} på Earshot for nerds">
        ${coverHtml}
        <span class="card-cover-fade" aria-hidden="true"></span>
        <span class="card-cover-badge" title="${escapeHtml(badgeText)}">${escapeHtml(badgeText)}</span>
      </a>
      <div class="card-body">
        <div class="card-status-kicker ${st.muted ? "is-muted" : ""}">${escapeHtml(st.kicker)}</div>
        <div class="card-status-sub ${st.muted ? "is-muted" : ""}">${escapeHtml(st.sub)}</div>

        <div class="card-title-row">
          <h2 class="card-artist-name">${escapeHtml(a.name)}</h2>
          <span class="card-artist-years">${escapeHtml(years)}</span>
        </div>

        <div class="card-meta-line">${escapeHtml(metaLine)}</div>
        <div class="card-type-line">${escapeHtml(typeStr)}</div>

        <div class="card-tier-label ${st.muted ? "is-muted" : ""}">${escapeHtml(st.tierLabel)}</div>
        <div class="card-stats-line">${statsHtml}</div>

        <div class="card-actions">
          <a class="btn-primary-gold ${st.muted ? "is-secondary" : ""}" href="${escapeHtml(a.earshotUrl)}" target="_blank" rel="noopener noreferrer">
            ${escapeHtml(st.cta)}
          </a>
          <button type="button" class="btn-share-card" data-share-name="${escapeHtml(a.name)}" data-share-url="${escapeHtml(a.earshotUrl)}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            <span>Dela artist</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

function updateHeroStats() {
  const inEarshot = allArtists.filter((a) => a.inEarshot);
  const totalTracks = inEarshot.reduce((s, a) => s + (a.verifiedCount || 0), 0);
  const totalAlbums = inEarshot.reduce((s, a) => s + (a.studioAlbumCount || 0), 0);

  document.getElementById("stat-total").textContent = allArtists.length.toLocaleString("sv-SE");
  document.getElementById("stat-earshot").textContent = inEarshot.length.toLocaleString("sv-SE");
  document.getElementById("stat-tracks").textContent = totalTracks.toLocaleString("sv-SE");
  document.getElementById("stat-albums").textContent = totalAlbums.toLocaleString("sv-SE");
}

function populateCountries() {
  const counts = {};
  for (const a of allArtists) {
    const cc = (a.cc || a.srfCc || "").toUpperCase();
    if (!cc) continue;
    counts[cc] = (counts[cc] || 0) + 1;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  countrySelect.innerHTML = `<option value="">Alla länder (${allArtists.length})</option>`;
  for (const [cc, count] of sorted) {
    const info = COUNTRY_INFO[cc];
    const label = info ? `${info.flag} ${info.name}` : cc;
    const opt = document.createElement("option");
    opt.value = cc;
    opt.textContent = `${label} (${count})`;
    countrySelect.appendChild(opt);
  }
}

function renderList() {
  const q = searchQuery.trim().toLowerCase();
  let list = allArtists.filter((a) => {
    if (activeFilter === "earshot" && !a.inEarshot) return false;
    if (activeFilter === "complete" && !(a.inEarshot && a.discogTier >= 2)) return false;
    if (activeFilter === "se" && (a.cc || a.srfCc) !== "SE") return false;
    if (activeCountry && (a.cc || a.srfCc || "").toUpperCase() !== activeCountry) return false;
    if (q) {
      const hay = `${a.name} ${a.coverCaption || ""} ${getCountryDisplay(a.cc || a.srfCc)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (activeSort === "works") {
    list.sort((a, b) => (b.uniqueSongCount || b.trackCount || 0) - (a.uniqueSongCount || a.trackCount || 0));
  } else if (activeSort === "albums") {
    list.sort((a, b) => (b.studioAlbumCount || 0) - (a.studioAlbumCount || 0));
  } else if (activeSort === "alpha") {
    list.sort((a, b) => a.name.localeCompare(b.name, "sv"));
  } else if (activeSort === "oldest") {
    list.sort((a, b) => (a.minY || 9999) - (b.minY || 9999));
  }

  metaEl.textContent = `Visar ${list.length} av ${allArtists.length} bekräftade artister`;
  gridEl.innerHTML = list.map(renderCard).join("");
}

async function syncLiveFromEarshot() {
  refreshBtn.disabled = true;
  refreshBtn.querySelector("span").textContent = "Synkar...";
  let updated = 0;

  try {
    const batchSize = 8;
    for (let i = 0; i < allArtists.length; i += batchSize) {
      const slice = allArtists.slice(i, i + batchSize);
      await Promise.all(
        slice.map(async (a) => {
          const q = a.name.replace(/’/g, "'");
          const res = await fetch(`https://www.earshotfornerds.com/api/search?q=${encodeURIComponent(q)}`);
          if (!res.ok) return;
          const json = await res.json();
          const norm = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
          const target = norm(q);
          const match = (json.artists || []).find((x) => norm(x.name) === target);
          if (match) {
            a.inEarshot = true;
            a.trackCount = match.trackCount;
            a.verifiedCount = match.verifiedCount;
            a.uniqueSongCount = match.uniqueSongCount;
            a.studioAlbumCount = match.studioAlbumCount;
            a.discogTier = match.discogTier;
            a.minY = match.minY;
            a.maxY = match.maxY;
            a.bestSePeak = match.bestSePeak;
            updated++;
          }
        })
      );
    }
    updateHeroStats();
    renderList();
    showToast(`Synkade ${updated} artister live från earshotfornerds.com`);
  } catch (err) {
    showToast("Kunde inte synka live just nu.");
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.querySelector("span").textContent = "Synka med Earshot";
  }
}

gridEl.addEventListener("click", async (e) => {
  const btn = e.target.closest(".btn-share-card");
  if (!btn) return;
  const name = btn.dataset.shareName;
  const url = btn.dataset.shareUrl;
  if (navigator.share) {
    try {
      await navigator.share({ title: `${name} — Earshot for nerds`, url });
      return;
    } catch (_) {}
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(`Länk kopierad för ${name}`);
  } catch (_) {
    showToast(url);
  }
});

document.querySelectorAll(".filter-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    renderList();
  });
});

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderList();
});

countrySelect.addEventListener("change", (e) => {
  activeCountry = e.target.value;
  renderList();
});

sortSelect.addEventListener("change", (e) => {
  activeSort = e.target.value;
  renderList();
});

refreshBtn.addEventListener("click", syncLiveFromEarshot);

async function loadFestival(key, pushUrl = true) {
  if (!FESTIVALS[key]) key = "sweden-rock";
  currentFestivalKey = key;
  const fest = FESTIVALS[key];

  document.querySelectorAll(".festival-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.festival === key);
  });

  document.title = `${fest.title} — Festivalartister | Earshot for nerds`;
  document.getElementById("festival-title").textContent = fest.title;
  document.getElementById("footer-festival-name").textContent = fest.title;
  document.getElementById("festival-subtitle").innerHTML =
    `${escapeHtml(fest.dates)} · ${escapeHtml(fest.location)}. Bekräftade artister länkade och berikade med källverifierad diskografidata från ` +
    `<a href="https://www.earshotfornerds.com/sv/" target="_blank" rel="noopener noreferrer">earshotfornerds.com</a>.`;

  if (pushUrl) {
    const url = new URL(window.location);
    url.searchParams.set("festival", key);
    window.history.replaceState(null, "", url);
  }

  activeFilter = "all";
  activeCountry = "";
  searchQuery = "";
  searchInput.value = "";
  document.querySelectorAll(".filter-pill").forEach((b) => {
    b.classList.toggle("active", b.dataset.filter === "all");
  });

  const res = await fetch(fest.file);
  const data = await res.json();
  allArtists = data.artists || [];
  updateHeroStats();
  populateCountries();
  renderList();
}

document.querySelectorAll(".festival-tab").forEach((btn) => {
  btn.addEventListener("click", () => loadFestival(btn.dataset.festival));
});

async function init() {
  const param = new URLSearchParams(window.location.search).get("festival");
  const initial = FESTIVALS[param] ? param : "sweden-rock";
  await loadFestival(initial, false);
}

init();
