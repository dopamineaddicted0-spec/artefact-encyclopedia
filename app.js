(() => {
  const records = window.ARTEFACTS;
  const grid = document.getElementById("artifact-grid");
  const searchInput = document.getElementById("search-input");
  const resultCount = document.getElementById("result-count");
  const emptyResults = document.getElementById("empty-results");
  const backdrop = document.getElementById("detail-backdrop");
  const detailContent = document.getElementById("detail-content");
  let activeGrade = "all";
  let lastFocused = null;
  const gradeRank = { "SSS": 10, "SS+": 9, "S+": 8, "S": 7, "A+": 6, "A": 5, "A−": 4, "B+": 3, "B": 2, "C": 1 };
  const recentKey = "arkanum-recent-searches";
  const setText = (selector, value) => document.querySelector(selector).textContent = value;

  function readRecent() {
    try {
      const recent = JSON.parse(localStorage.getItem(recentKey) || "[]");
      return Array.isArray(recent) ? recent.filter(item => typeof item === "string").slice(0, 5) : [];
    } catch (error) {
      console.warn("Riwayat pencarian lokal tidak dapat dibaca.", error);
      return [];
    }
  }

  function saveSearch(query) {
    const clean = query.trim();
    if (clean.length < 2) return;
    const recent = [clean, ...readRecent().filter(item => item.toLocaleLowerCase() !== clean.toLocaleLowerCase())].slice(0, 5);
    try {
      localStorage.setItem(recentKey, JSON.stringify(recent));
      renderRecent();
    } catch (error) {
      console.warn("Riwayat pencarian tidak dapat disimpan di perangkat ini.", error);
    }
  }

  function renderRecent() {
    const container = document.getElementById("recent-list");
    const recent = readRecent();
    container.replaceChildren();
    if (!recent.length) {
      const note = document.createElement("span");
      note.className = "empty-note";
      note.textContent = "Riwayat pencarian muncul di sini.";
      container.append(note);
      return;
    }
    recent.forEach(query => {
      const button = document.createElement("button");
      button.className = "recent-search";
      button.type = "button";
      button.textContent = `⌕  ${query}`;
      button.addEventListener("click", () => {
        searchInput.value = query;
        switchView("catalog");
        renderCards();
      });
      container.append(button);
    });
  }

  function haystack(record) {
    return [record.name, record.id, record.owner, record.description, record.type, record.grade, record.threat, record.secrecy, record.physical, record.weakness, record.abilities.join(" "), record.research, record.history.map(event => `${event.date} ${event.title} ${event.text} ${event.place}`).join(" ")].join(" ").toLocaleLowerCase("id");
  }

  function getVisibleRecords() {
    const query = searchInput.value.trim().toLocaleLowerCase("id");
    const order = document.getElementById("sort-select").value;
    let visible = records.filter(record => {
      const gradeMatch = activeGrade === "all" || (activeGrade === "S" ? gradeRank[record.grade] >= gradeRank.S : activeGrade === "A" ? gradeRank[record.grade] >= gradeRank["A−"] && gradeRank[record.grade] < gradeRank.S : record.grade.startsWith(activeGrade));
      return gradeMatch && (!query || haystack(record).includes(query));
    });
    if (order === "grade") visible.sort((a, b) => gradeRank[b.grade] - gradeRank[a.grade]);
    else if (order === "rarity") visible.sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name, "id"));
    else visible.sort((a, b) => a.name.localeCompare(b.name, "id"));
    return visible;
  }

  function renderCards() {
    const visible = getVisibleRecords();
    grid.replaceChildren();
    visible.forEach(record => {
      const card = document.createElement("article");
      card.className = "artifact-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Buka arsip ${record.name}`);
      card.innerHTML = `<div class="card-top"><span class="artifact-glyph tone-${record.tone}">${record.symbol}</span><span class="grade-tag">${record.grade}</span></div><span class="card-arrow">↗</span><h3 class="card-name">${record.name}</h3><span class="card-id">${record.id}</span><p class="card-description">${record.description}</p><div class="card-footer"><span class="card-type">${record.type}</span><span class="card-stars">${"★".repeat(record.rarity)}${"☆".repeat(5 - record.rarity)}</span></div>`;
      card.addEventListener("click", () => openDetail(record));
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDetail(record);
        }
      });
      grid.append(card);
    });
    resultCount.textContent = `${visible.length} dari ${records.length} artefak terindeks`;
    setText("#heading-count", visible.length);
    emptyResults.hidden = visible.length > 0;
    grid.hidden = visible.length === 0;
  }

  function openDetail(record) {
    lastFocused = document.activeElement;
    detailContent.innerHTML = `<header class="detail-heading"><span class="artifact-glyph tone-${record.tone}">${record.symbol}</span><div class="eyebrow">${record.type.toLocaleUpperCase("id")}</div><h2 id="detail-title">${record.name}</h2><span class="detail-register">NOMOR REGISTRASI · ${record.id}</span><p class="detail-lede">${record.description}</p></header>
      <div class="detail-ratings"><div class="detail-rating"><span>GRADE</span><strong>${record.grade}</strong></div><div class="detail-rating"><span>ANCAMAN</span><strong>${record.threat}</strong></div><div class="detail-rating"><span>KELANGKAAN</span><strong>${"★".repeat(record.rarity)}${"☆".repeat(5-record.rarity)}</strong></div><div class="detail-rating"><span>KONTROL</span><strong>${record.control}</strong></div></div>
      ${detailSection("DESKRIPSI FISIK", record.physical)}
      ${detailSection("KEMAMPUAN", `<ul>${record.abilities.map(item => `<li>${item}</li>`).join("")}</ul>`)}
      ${detailSection("KEKURANGAN", record.weakness)}
      ${detailSection("SYARAT AKTIVASI", record.activation)}
      ${detailSection("KOMPATIBILITAS", record.compatibility)}
      ${detailSection("STATUS", `<strong>Pemilik:</strong> ${record.owner}<br><strong>Kerahasiaan:</strong> ${record.secrecy}<br><strong>Status hukum:</strong> ${record.legal}<br><strong>Nilai pasar:</strong> ${record.market}`)}
      ${detailSection("CATATAN PENELITIAN", record.research)}
      <section class="detail-section"><h3>SEJARAH · KELENGKAPAN ±${record.completion}%</h3>${record.history.map(event => `<div class="detail-history"><time>${event.date}</time><div><h4>${event.title}</h4><p>${event.text}</p></div></div>`).join("")}</section>`;
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("detail-close").focus();
  }

  function detailSection(title, body) {
    return `<section class="detail-section"><h3>${title}</h3><div class="detail-copy">${body}</div></section>`;
  }

  function closeDetail() {
    backdrop.hidden = true;
    document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function switchView(view) {
    document.querySelectorAll(".view").forEach(section => section.classList.toggle("active", section.id === `view-${view}`));
    document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    const labels = {catalog:"KATALOG", history:"RIWAYAT", archive:"ARSIP", interface:"PANDUAN", upcoming:"BERKAS BERIKUTNYA"};
    setText("#crumb-current", labels[view] || "KATALOG");
    if (view === "history") renderTimeline();
    if (view === "archive") renderArchive();
    window.scrollTo({top:0, behavior:"smooth"});
  }

  function renderTimeline() {
    const selected = document.getElementById("timeline-filter").value;
    const list = document.getElementById("timeline-list");
    const shown = records.filter(record => selected === "all" || record.id === selected);
    setText("#timeline-count", `${shown.length} artefak · ${shown.reduce((total, record) => total + record.history.length, 0)} peristiwa tercatat`);
    list.replaceChildren();
    shown.forEach(record => {
      const group = document.createElement("section");
      group.className = "timeline-record";
      group.innerHTML = `<div class="timeline-record-title"><span class="artifact-glyph tone-${record.tone}">${record.symbol}</span><h3>${record.name}</h3></div><div>${record.history.map(event => `<article class="timeline-event"><time class="timeline-date">${event.date}</time><div><h4>${event.title}</h4><p>${event.text}</p><div class="timeline-place">${event.place}</div></div></article>`).join("")}</div>`;
      list.append(group);
    });
  }

  function renderArchive() {
    const body = document.getElementById("archive-body");
    body.replaceChildren();
    records.forEach(record => {
      const row = document.createElement("tr");
      row.innerHTML = `<td><span class="archive-name">${record.name}</span></td><td><span class="archive-id">${record.id}</span></td><td>${record.owner}</td><td><span class="confidentiality">${record.secrecy}</span></td><td><span class="completion-cell"><span class="completion-bar"><span style="width:${record.completion}%"></span></span>${record.completion}%</span></td><td><button class="archive-open" aria-label="Buka ${record.name}">↗</button></td>`;
      row.querySelector("button").addEventListener("click", () => openDetail(record));
      row.addEventListener("dblclick", () => openDetail(record));
      body.append(row);
    });
    const avg = Math.round(records.reduce((sum, record) => sum + record.completion, 0) / records.length);
    document.getElementById("archive-summary").innerHTML = `<div class="summary-box"><strong>${records.length}</strong><span>BERKAS TERINDEKS</span></div><div class="summary-box"><strong>${avg}%</strong><span>RATA-RATA KELENGKAPAN SEJARAH</span></div><div class="summary-box"><strong>1.800 TE</strong><span>PEMBARUAN ARSIP TERAKHIR</span></div>`;
  }

  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
  document.querySelectorAll(".filter-chip").forEach(button => button.addEventListener("click", () => {
    activeGrade = button.dataset.grade;
    document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("selected", chip === button));
    renderCards();
  }));
  searchInput.addEventListener("input", renderCards);
  searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") saveSearch(searchInput.value);
    if (event.key === "Escape") searchInput.value = "";
    renderCards();
  });
  searchInput.addEventListener("change", () => saveSearch(searchInput.value));
  document.getElementById("sort-select").addEventListener("change", renderCards);
  document.getElementById("timeline-filter").addEventListener("change", renderTimeline);
  document.getElementById("detail-close").addEventListener("click", closeDetail);
  backdrop.addEventListener("click", event => { if (event.target === backdrop) closeDetail(); });
  document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      switchView("catalog");
      searchInput.focus();
    }
    if (event.key === "Escape" && !backdrop.hidden) closeDetail();
  });
  document.getElementById("theme-toggle").addEventListener("click", () => document.body.classList.toggle("dark-mode"));
  const timelineFilter = document.getElementById("timeline-filter");
  records.forEach(record => {
    const option = document.createElement("option");
    option.value = record.id;
    option.textContent = record.name;
    timelineFilter.append(option);
  });
  renderCards();
  renderRecent();
})();
