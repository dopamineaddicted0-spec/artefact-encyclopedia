
(() => {
  "use strict";

  /* =========================================================
     ARS ARKANUM — RECORD OF ARTEFACT
     Main interface controller
  ========================================================= */

  const records = Array.isArray(window.ARTEFACTS)
    ? window.ARTEFACTS
    : [];

  const grid = document.getElementById("artifact-grid");
  const searchInput = document.getElementById("search-input");
  const resultCount = document.getElementById("result-count");
  const emptyResults = document.getElementById("empty-results");
  const backdrop = document.getElementById("detail-backdrop");
  const detailContent = document.getElementById("detail-content");

  let activeGrade = "all";
  let lastFocused = null;

  const gradeRank = {
    "SSS": 10,
    "SS+": 9,
    "S+": 8,
    "S": 7,
    "A+": 6,
    "A": 5,
    "A−": 4,
    "A-": 4,
    "B+": 3,
    "B": 2,
    "C": 1
  };

  const recentKey = "arkanum-recent-searches";

  /* =========================================================
     GENERAL HELPERS
  ========================================================= */

  function getElement(id) {
    return document.getElementById(id);
  }

  function setText(selector, value) {
    const element = document.querySelector(selector);
    if (element) element.textContent = value ?? "";
  }

  function asArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function displayValue(value, fallback = "Tidak tersedia.") {
    if (value === undefined || value === null || value === "") {
      return fallback;
    }

    return value;
  }

  function normalizeGrade(grade) {
    return String(grade || "")
      .replace(/-/g, "−")
      .toUpperCase();
  }

  function getGradeRank(grade) {
    return gradeRank[normalizeGrade(grade)] ?? 0;
  }

  function getCompletion(record) {
    const value = Number(record.completion);
    return Number.isFinite(value)
      ? Math.max(0, Math.min(100, value))
      : 0;
  }

  function formatStars(rarity) {
    const amount = Math.max(
      0,
      Math.min(5, Number(rarity) || 0)
    );

    return "★".repeat(amount) + "☆".repeat(5 - amount);
  }

  function formatContent(content) {
    if (Array.isArray(content)) {
      return content
        .map(item => {
          if (typeof item === "string") {
            return `<p>${item}</p>`;
          }

          if (item && typeof item === "object") {
            return `<p>${displayValue(item.text || item.description || item.title)}</p>`;
          }

          return "";
        })
        .join("");
    }

    if (content === undefined || content === null || content === "") {
      return "<p>Tidak ada catatan yang tersedia.</p>";
    }

    return String(content);
  }

  function formatList(items) {
    return asArray(items)
      .map(item => {
        if (typeof item === "string") {
          return `<li>${item}</li>`;
        }

        if (item && typeof item === "object") {
          const title = item.title || item.name || "";
          const description = item.description || item.text || "";

          return `<li>${title}${description ? ` — ${description}` : ""}</li>`;
        }

        return "";
      })
      .join("");
  }

  /* =========================================================
     RECENT SEARCHES
  ========================================================= */

  function readRecent() {
    try {
      const recent = JSON.parse(
        localStorage.getItem(recentKey) || "[]"
      );

      return Array.isArray(recent)
        ? recent
            .filter(item => typeof item === "string")
            .slice(0, 5)
        : [];
    } catch (error) {
      console.warn("Riwayat pencarian tidak dapat dibaca.", error);
      return [];
    }
  }

  function saveSearch(query) {
    const clean = String(query || "").trim();

    if (clean.length < 2) return;

    const recent = [
      clean,
      ...readRecent().filter(
        item => item.toLocaleLowerCase("id") !== clean.toLocaleLowerCase("id")
      )
    ].slice(0, 5);

    try {
      localStorage.setItem(recentKey, JSON.stringify(recent));
      renderRecent();
    } catch (error) {
      console.warn("Riwayat pencarian tidak dapat disimpan.", error);
    }
  }

  function renderRecent() {
    const container = getElement("recent-list");

    if (!container) return;

    container.replaceChildren();

    const recent = readRecent();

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

  /* =========================================================
     SEARCH INDEX
  ========================================================= */

  function haystack(record) {
    const historyText = asArray(record.history)
      .map(event => [
        event.date,
        event.title,
        event.text,
        event.place,
        event.location
      ].join(" "))
      .join(" ");

    const abilityText = asArray(record.abilities)
      .map(item => {
        if (typeof item === "string") return item;

        return [
          item.title,
          item.name,
          item.description,
          item.text
        ].join(" ");
      })
      .join(" ");

    const searchableFields = [
      record.name,
      record.id,
      record.owner,
      record.description,
      record.type,
      record.grade,
      record.threat,
      record.rarity,
      record.control,
      record.secrecy,

      record.physical,
      record.physicalInterpretation,

      record.gradeReason,
      record.threatReason,
      record.rarityReason,
      record.controlReason,

      abilityText,
      record.abilityDetails,
      record.weakness,
      record.activation,
      record.compatibility,

      record.legal,
      record.market,
      record.ownership,
      record.research,

      historyText
    ];

    return searchableFields
      .filter(value => value !== undefined && value !== null)
      .join(" ")
      .toLocaleLowerCase("id");
  }

  /* =========================================================
     FILTER AND SORT
  ========================================================= */

  function getVisibleRecords() {
    const query = searchInput
      ? searchInput.value.trim().toLocaleLowerCase("id")
      : "";

    const sortElement = getElement("sort-select");
    const order = sortElement ? sortElement.value : "name";

    let visible = records.filter(record => {
      const grade = getGradeRank(record.grade);

      let gradeMatch = true;

      if (activeGrade === "S") {
        gradeMatch = grade >= gradeRank.S;
      } else if (activeGrade === "A") {
        gradeMatch =
          grade >= gradeRank["A−"] &&
          grade < gradeRank.S;
      } else if (activeGrade !== "all") {
        gradeMatch = normalizeGrade(record.grade)
          .startsWith(normalizeGrade(activeGrade));
      }

      const searchMatch =
        !query || haystack(record).includes(query);

      return gradeMatch && searchMatch;
    });

    if (order === "grade") {
      visible.sort(
        (a, b) => getGradeRank(b.grade) - getGradeRank(a.grade)
      );
    } else if (order === "rarity") {
      visible.sort(
        (a, b) =>
          (Number(b.rarity) || 0) - (Number(a.rarity) || 0) ||
          String(a.name).localeCompare(String(b.name), "id")
      );
    } else {
      visible.sort(
        (a, b) =>
          String(a.name).localeCompare(String(b.name), "id")
      );
    }

    return visible;
  }

  /* =========================================================
     CATALOG CARDS
  ========================================================= */

  function renderCards() {
    if (!grid) return;

    const visible = getVisibleRecords();

    grid.replaceChildren();

    visible.forEach(record => {
      const card = document.createElement("article");

      card.className = "artifact-card";
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Buka arsip ${record.name}`);

      card.innerHTML = `
        <div class="card-top">
          <span class="artifact-glyph tone-${record.tone || "default"}">
            ${record.symbol || "✧"}
          </span>
          <span class="grade-tag">
            ${displayValue(record.grade, "-")}
          </span>
        </div>

        <span class="card-arrow">↗</span>

        <h3 class="card-name">
          ${displayValue(record.name)}
        </h3>

        <span class="card-id">
          ${displayValue(record.id, "NO REGISTRATION")}
        </span>

        <p class="card-description">
          ${displayValue(record.description, "")}
        </p>

        <div class="card-footer">
          <span class="card-type">
            ${displayValue(record.type, "-")}
          </span>

          <span class="card-stars">
            ${formatStars(record.rarity)}
          </span>
        </div>
      `;

      card.addEventListener("click", () => openDetail(record));

      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openDetail(record);
        }
      });

      grid.append(card);
    });

    if (resultCount) {
      resultCount.textContent =
        `${visible.length} dari ${records.length} artefak terindeks`;
    }

    setText("#heading-count", visible.length);

    if (emptyResults) {
      emptyResults.hidden = visible.length > 0;
    }

    grid.hidden = visible.length === 0;
  }

  /* =========================================================
     DETAIL MODAL COMPONENTS
  ========================================================= */

  function detailSection(title, body) {
    return `
      <section class="detail-section">
        <h3>${title}</h3>
        <div class="detail-copy">
          ${formatContent(body)}
        </div>
      </section>
    `;
  }

  function openDetail(record) {
    if (!detailContent || !backdrop) return;

    lastFocused = document.activeElement;

    const abilities = formatList(record.abilities);

    const history = asArray(record.history);

    const historyHTML = history.map(event => `
      <div class="detail-history">
        <time>${displayValue(event.date, "Tanggal tidak diketahui")}</time>

        <div>
          <h4>${displayValue(event.title, "Peristiwa tidak bernama")}</h4>

          <p>${displayValue(event.text, "")}</p>

          <div class="timeline-place">
            ${displayValue(event.place || event.location, "")}
          </div>
        </div>
      </div>
    `).join("");

    detailContent.innerHTML = `
      <header class="detail-heading">

        <span class="artifact-glyph tone-${record.tone || "default"}">
          ${record.symbol || "✧"}
        </span>

        <div class="eyebrow">
          ${String(record.type || "UNKNOWN").toLocaleUpperCase("id")}
        </div>

        <h2 id="detail-title">
          ${displayValue(record.name)}
        </h2>

        <span class="detail-register">
          NOMOR REGISTRASI · ${displayValue(record.id, "-")}
        </span>

        <p class="detail-lede">
          ${displayValue(record.description, "")}
        </p>

      </header>

      <div class="detail-ratings">

        <div class="detail-rating">
          <span>GRADE</span>
          <strong>${displayValue(record.grade, "-")}</strong>
        </div>

        <div class="detail-rating">
          <span>ANCAMAN</span>
          <strong>${displayValue(record.threat, "-")}</strong>
        </div>

        <div class="detail-rating">
          <span>KELANGKAAN</span>
          <strong>${formatStars(record.rarity)}</strong>
        </div>

        <div class="detail-rating">
          <span>KONTROL</span>
          <strong>${displayValue(record.control, "-")}</strong>
        </div>

      </div>

      ${detailSection(
        "ALASAN PENILAIAN GRADE",
        record.gradeReason
      )}

      ${detailSection(
        "ALASAN TINGKAT ANCAMAN",
        record.threatReason
      )}

      ${detailSection(
        "ALASAN TINGKAT KELANGKAAN",
        record.rarityReason
      )}

      ${detailSection(
        "TINGKAT KONTROL",
        record.controlReason
      )}

      ${detailSection(
        "DESKRIPSI FISIK",
        record.physical
      )}

      ${detailSection(
        "INTERPRETASI FISIK",
        record.physicalInterpretation
      )}

      <section class="detail-section">
        <h3>KEMAMPUAN</h3>

        <div class="detail-copy">
          ${abilities
            ? `<ul>${abilities}</ul>`
            : "<p>Tidak ada informasi kemampuan.</p>"}

          ${formatContent(record.abilityDetails)}
        </div>
      </section>

      ${detailSection(
        "KEKURANGAN",
        record.weakness
      )}

      ${detailSection(
        "SYARAT AKTIVASI",
        record.activation
      )}

      ${detailSection(
        "KOMPATIBILITAS",
        record.compatibility
      )}

      ${detailSection(
        "INFORMASI KEPEMILIKAN",
        record.ownership
      )}

      ${detailSection(
        "STATUS HUKUM",
        record.legal
      )}

      ${detailSection(
        "NILAI PASAR",
        record.market
      )}

      ${detailSection(
        "CATATAN PENELITIAN",
        record.research
      )}

      <section class="detail-section">

        <h3>
          SEJARAH · KELENGKAPAN ±${getCompletion(record)}%
        </h3>

        ${
          historyHTML ||
          "<p>Belum ada catatan sejarah yang tersedia.</p>"
        }

      </section>

      <section class="detail-section">
        <h3>STATUS ARSIP</h3>

        <div class="detail-copy">
          <p>
            <strong>Pemilik:</strong>
            ${displayValue(record.owner, "Tidak diketahui")}
          </p>

          <p>
            <strong>Kerahasiaan:</strong>
            ${displayValue(record.secrecy, "Tidak diketahui")}
          </p>

          <p>
            <strong>Kelengkapan sejarah:</strong>
            ±${getCompletion(record)}%
          </p>
        </div>
      </section>
    `;

    backdrop.hidden = false;
    document.body.style.overflow = "hidden";

    const closeButton = getElement("detail-close");

    if (closeButton) {
      closeButton.focus();
    }
  }

  function closeDetail() {
    if (!backdrop) return;

    backdrop.hidden = true;
    document.body.style.overflow = "";

    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  }

  /* =========================================================
     NAVIGATION
  ========================================================= */

  function switchView(view) {
    document.querySelectorAll(".view").forEach(section => {
      section.classList.toggle(
        "active",
        section.id === `view-${view}`
      );
    });

    document.querySelectorAll(".nav-link").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.view === view
      );
    });

    const labels = {
      catalog: "KATALOG",
      history: "RIWAYAT",
      archive: "ARSIP",
      interface: "PANDUAN",
      upcoming: "BERKAS BERIKUTNYA"
    };

    setText("#crumb-current", labels[view] || "KATALOG");

    if (view === "history") renderTimeline();
    if (view === "archive") renderArchive();

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  /* =========================================================
     HISTORICAL TIMELINE
  ========================================================= */

  function renderTimeline() {
    const filter = getElement("timeline-filter");
    const list = getElement("timeline-list");

    if (!filter || !list) return;

    const selected = filter.value;

    const shown = records.filter(record =>
      selected === "all" || record.id === selected
    );

    const totalEvents = shown.reduce(
      (total, record) => total + asArray(record.history).length,
      0
    );

    setText(
      "#timeline-count",
      `${shown.length} artefak · ${totalEvents} peristiwa tercatat`
    );

    list.replaceChildren();

    shown.forEach(record => {
      const group = document.createElement("section");

      group.className = "timeline-record";

      const eventsHTML = asArray(record.history)
        .map(event => `
          <article class="timeline-event">

            <time class="timeline-date">
              ${displayValue(event.date, "Tanggal tidak diketahui")}
            </time>

            <div>
              <h4>${displayValue(event.title, "Peristiwa tidak bernama")}</h4>

              <p>${displayValue(event.text, "")}</p>

              <div class="timeline-place">
                ${displayValue(event.place || event.location, "")}
              </div>
            </div>

          </article>
        `)
        .join("");

      group.innerHTML = `
        <div class="timeline-record-title">

          <span class="artifact-glyph tone-${record.tone || "default"}">
            ${record.symbol || "✧"}
          </span>

          <h3>${displayValue(record.name)}</h3>

        </div>

        <div>
          ${
            eventsHTML ||
            "<p>Belum ada peristiwa yang tercatat.</p>"
          }
        </div>
      `;

      list.append(group);
    });
  }

  /* =========================================================
     ARCHIVE TABLE
  ========================================================= */

  function renderArchive() {
    const body = getElement("archive-body");

    if (!body) return;

    body.replaceChildren();

    records.forEach(record => {
      const row = document.createElement("tr");

      const completion = getCompletion(record);

      row.innerHTML = `
        <td>
          <span class="archive-name">
            ${displayValue(record.name)}
          </span>
        </td>

        <td>
          <span class="archive-id">
            ${displayValue(record.id, "-")}
          </span>
        </td>

        <td>
          ${displayValue(record.owner, "-")}
        </td>

        <td>
          <span class="confidentiality">
            ${displayValue(record.secrecy, "-")}
          </span>
        </td>

        <td>
          <span class="completion-cell">

            <span class="completion-bar">
              <span style="width:${completion}%"></span>
            </span>

            ${completion}%

          </span>
        </td>

        <td>
          <button
            class="archive-open"
            type="button"
            aria-label="Buka ${record.name}"
          >
            ↗
          </button>
        </td>
      `;

      row.querySelector("button").addEventListener(
        "click",
        () => openDetail(record)
      );

      row.addEventListener("dblclick", () => openDetail(record));

      body.append(row);
    });

    const average = records.length
      ? Math.round(
          records.reduce(
            (sum, record) => sum + getCompletion(record),
            0
          ) / records.length
        )
      : 0;

    const summary = getElement("archive-summary");

    if (summary) {
      summary.innerHTML = `
        <div class="summary-box">
          <strong>${records.length}</strong>
          <span>BERKAS TERINDEKS</span>
        </div>

        <div class="summary-box">
          <strong>${average}%</strong>
          <span>RATA-RATA KELENGKAPAN SEJARAH</span>
        </div>

        <div class="summary-box">
          <strong>1.800 TE</strong>
          <span>PEMBARUAN ARSIP TERAKHIR</span>
        </div>
      `;
    }
  }

  /* =========================================================
     EVENT LISTENERS
  ========================================================= */

  document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
      switchView(button.dataset.view);
    });
  });

  document.querySelectorAll(".filter-chip").forEach(button => {
    button.addEventListener("click", () => {
      activeGrade = button.dataset.grade || "all";

      document.querySelectorAll(".filter-chip").forEach(chip => {
        chip.classList.toggle("selected", chip === button);
      });

      renderCards();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", renderCards);

    searchInput.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        saveSearch(searchInput.value);
      }

      if (event.key === "Escape") {
        searchInput.value = "";
      }

      renderCards();
    });

    searchInput.addEventListener("change", () => {
      saveSearch(searchInput.value);
    });
  }

  const sortSelect = getElement("sort-select");

  if (sortSelect) {
    sortSelect.addEventListener("change", renderCards);
  }

  const timelineFilter = getElement("timeline-filter");

  if (timelineFilter) {
    timelineFilter.addEventListener("change", renderTimeline);

    records.forEach(record => {
      const option = document.createElement("option");

      option.value = record.id;
      option.textContent = record.name;

      timelineFilter.append(option);
    });
  }

  const closeButton = getElement("detail-close");

  if (closeButton) {
    closeButton.addEventListener("click", closeDetail);
  }

  if (backdrop) {
    backdrop.addEventListener("click", event => {
      if (event.target === backdrop) {
        closeDetail();
      }
    });
  }

  document.addEventListener("keydown", event => {
    if (
      (event.metaKey || event.ctrlKey) &&
      event.key.toLowerCase() === "k"
    ) {
      event.preventDefault();

      switchView("catalog");

      if (searchInput) searchInput.focus();
    }

    if (event.key === "Escape" && backdrop && !backdrop.hidden) {
      closeDetail();
    }
  });

  const themeToggle = getElement("theme-toggle");

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      document.body.classList.toggle("dark-mode");
    });
  }

  /* =========================================================
     INITIALIZATION
  ========================================================= */

  if (!records.length) {
    console.warn(
      "ARTEFACTS tidak ditemukan. Periksa records.js dan urutan pemuatan script."
    );
  }

  renderCards();
  renderRecent();

})();
