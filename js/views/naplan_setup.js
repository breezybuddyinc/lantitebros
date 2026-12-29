/** NAPLAN Year 9 Practice Setup page (Numeracy, Reading, Language Conventions). */
import {
  api,
  calculateDurationSeconds,
  escapeHtml,
  formatDurationPreview,
} from "../api.js";

const SECTION_META = {
  numeracy: {
    component: "naplan_numeracy",
    title: "NAPLAN Numeracy Practice",
    shortLabel: "Numeracy",
    presets: [5, 10, 15, 20, 25, 30, 32],
    fullCount: 32,
    baselineNote: "40 minutes per 32-question paper (75 seconds per question).",
  },
  reading: {
    component: "naplan_reading",
    title: "NAPLAN Reading Practice",
    shortLabel: "Reading",
    presets: [5, 10, 15, 20, 25, 30, 40, 50],
    fullCount: 50,
    baselineNote: "65 minutes per 50-question paper (78 seconds per question). Complete Reading Magazine text groups are preserved.",
  },
  "language-conventions": {
    component: "naplan_language",
    title: "NAPLAN Language Conventions Practice",
    shortLabel: "Language Conventions",
    presets: [5, 10, 15, 20, 25, 30, 40, 50, 58],
    fullCount: 58,
    baselineNote: "45 minutes per 58-question paper (~46.55 seconds per question).",
  },
};

const NUMERACY_MODES = [
  { key: "calculator_only", title: "Calculator Only", desc: "Select only questions from the NAPLAN calculator papers." },
  { key: "non_calculator_only", title: "Non-Calculator Only", desc: "Select only questions from the NAPLAN non-calculator papers." },
  { key: "both", title: "Both", desc: "Select questions from both calculator and non-calculator papers." },
];

export async function renderNaplanSetup(container, sectionSlug, navigate) {
  const meta = SECTION_META[sectionSlug] || SECTION_META.reading;
  const comp = meta.component;
  const isNumeracy = comp === "naplan_numeracy";

  container.innerHTML = `<div class="page-wrap narrow"><p>Loading ${meta.title}...</p></div>`;

  let summary;
  try {
    summary = await api.getBankSummary();
  } catch (err) {
    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>${meta.title}</h1>
        <div class="alert alert-error">${escapeHtml(err.message)}</div>
        <a href="#/naplan" class="btn btn-secondary">Back to NAPLAN</a>
      </div>
    `;
    return;
  }

  const totalCompVerified = (summary.counts[comp] && summary.counts[comp].verified) || 0;
  const numModes = summary.naplan_numeracy_modes || null;

  let selectedYear = "all"; // 'all' | '2016' | '2015' | '2014'
  let numeracyMode = "both";
  let fullPaperMode = false;
  let preferUnattempted = true;
  let selectedCount = isNumeracy ? 15 : 20;
  let errorMsg = "";

  function getMaxAvailable() {
    if (isNumeracy) {
      if (selectedYear !== "all") {
        if (numeracyMode === "both") return 64;
        return 32;
      }
      if (numModes && numModes[numeracyMode]) return numModes[numeracyMode].max_count;
      return Math.min(64, totalCompVerified);
    }
    if (selectedYear !== "all") return meta.fullCount;
    return Math.min(meta.fullCount, totalCompVerified);
  }

  function getModeLabel() {
    const m = NUMERACY_MODES.find((x) => x.key === numeracyMode);
    return m ? m.title : "Both";
  }

  function render() {
    const maxAvail = getMaxAvailable();
    if (fullPaperMode) {
      if (selectedYear === "all") selectedYear = "2016";
      if (isNumeracy && numeracyMode === "both") numeracyMode = "calculator_only";
      selectedCount = meta.fullCount;
    } else if (selectedCount > maxAvail && maxAvail > 0) {
      selectedCount = maxAvail;
    }

    const validCount = maxAvail > 0 && Number.isInteger(selectedCount) && selectedCount >= 1 && selectedCount <= maxAvail;
    const durationSec = validCount ? calculateDurationSeconds(selectedCount, comp) : 0;

    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>${meta.title}</h1>
        <p class="page-subtitle">Choose your practice settings. ${meta.baselineNote}</p>

        <div class="card setup-card">
          <h3>Practice mode</h3>
          <div class="filter-bar" role="group" aria-label="Custom or Full Paper" style="margin-top:8px;">
            <button type="button" class="filter-btn ${!fullPaperMode ? "active" : ""}" data-fp="0">Custom Practice</button>
            <button type="button" class="filter-btn ${fullPaperMode ? "active" : ""}" data-fp="1">Full Paper (Original Order)</button>
          </div>

          <h3>Paper year</h3>
          <div class="filter-bar" role="group" aria-label="Paper year" style="margin-top:8px;">
            ${
              !fullPaperMode
                ? `<button type="button" class="filter-btn ${selectedYear === "all" ? "active" : ""}" data-yr="all">All years (2014–2016)</button>`
                : ""
            }
            ${["2016", "2015", "2014"]
              .map(
                (y) => `<button type="button" class="filter-btn ${selectedYear === y ? "active" : ""}" data-yr="${y}">${y}</button>`
              )
              .join("")}
          </div>

          ${
            isNumeracy
              ? `
                <h3>Choose practice type</h3>
                <div class="mode-cards-grid" role="radiogroup" aria-label="NAPLAN Numeracy practice type">
                  ${NUMERACY_MODES.map((m) => {
                    const disabled = fullPaperMode && m.key === "both";
                    const sel = numeracyMode === m.key;
                    const eligibleCnt = numModes && numModes[m.key] ? numModes[m.key].total_eligible_questions : "";
                    return `
                      <button type="button"
                        class="mode-card ${sel ? "selected" : ""}"
                        role="radio"
                        aria-checked="${sel ? "true" : "false"}"
                        data-num-mode="${m.key}"
                        ${disabled ? "disabled" : ""}>
                        <span class="mode-card-title">${m.title}</span>
                        <span class="mode-card-desc">${disabled ? "Full paper runs Calculator or Non-Calculator separately (40 min each)." : m.desc}</span>
                        ${eligibleCnt !== "" ? `<span class="mode-card-count">${eligibleCnt} verified questions</span>` : ""}
                      </button>
                    `;
                  }).join("")}
                </div>
              `
              : ""
          }

          ${
            !fullPaperMode
              ? `
                <h3>Number of questions</h3>
                <div class="count-grid" role="group" aria-label="Preset question counts">
                  ${meta.presets
                    .map((n) => {
                      const disabled = n > maxAvail;
                      const isSel = selectedCount === n;
                      return `
                        <button type="button"
                          class="count-btn ${isSel ? "selected" : ""}"
                          data-preset="${n}"
                          ${disabled ? "disabled" : ""}>
                          ${n} questions
                        </button>
                      `;
                    })
                    .join("")}
                </div>

                <div class="custom-count-row">
                  <label for="nap-custom-count">Or enter any number (1 to ${maxAvail}):</label>
                  <input
                    id="nap-custom-count"
                    type="number"
                    class="input-field input-number-sm"
                    min="1"
                    max="${maxAvail}"
                    step="1"
                    value="${selectedCount}"
                  />
                </div>

                <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:14px; margin-bottom:14px;">
                  <input type="checkbox" id="nap-prefer-unseen" ${preferUnattempted ? "checked" : ""} />
                  <span>Prefer questions I haven't answered before</span>
                </label>
              `
              : `<p style="font-size:14px; color:var(--muted); margin:12px 0;">Full Paper mode runs all ${meta.fullCount} verified questions from ${selectedYear} in their exact original order with the official NAPLAN duration.</p>`
          }

          <div class="setup-summary" aria-live="polite">
            <div class="summary-item">
              <span class="summary-label">Section</span>
              <span class="summary-value">NAPLAN Year 9 — ${meta.shortLabel}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Year</span>
              <span class="summary-value">${selectedYear === "all" ? "All years (2014–2016)" : selectedYear}</span>
            </div>
            ${
              isNumeracy
                ? `
                  <div class="summary-item">
                    <span class="summary-label">Practice type</span>
                    <span class="summary-value">${escapeHtml(getModeLabel())}</span>
                  </div>
                `
                : ""
            }
            <div class="summary-item">
              <span class="summary-label">Questions</span>
              <span class="summary-value" id="nap-count-preview">${validCount ? selectedCount : "—"}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Time</span>
              <span class="summary-value" id="nap-timer-preview">${validCount ? formatDurationPreview(durationSec) : "—"}</span>
            </div>
          </div>

          ${errorMsg ? `<div class="alert alert-error">${escapeHtml(errorMsg)}</div>` : ""}

          <div class="action-row">
            <button type="button" id="nap-start-btn" class="btn btn-primary" style="min-width: 190px;" ${validCount ? "" : "disabled"}>
              Start Practice Test
            </button>
            <a href="#/naplan" class="btn btn-secondary">Back to NAPLAN</a>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-fp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        fullPaperMode = btn.dataset.fp === "1";
        errorMsg = "";
        render();
      });
    });

    container.querySelectorAll("[data-yr]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedYear = btn.dataset.yr;
        errorMsg = "";
        render();
      });
    });

    container.querySelectorAll("[data-num-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        numeracyMode = btn.dataset.numMode;
        errorMsg = "";
        render();
      });
    });

    container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCount = Number(btn.dataset.preset);
        errorMsg = "";
        render();
      });
    });

    const customIn = container.querySelector("#nap-custom-count");
    if (customIn) {
      customIn.addEventListener("input", () => {
        const raw = customIn.value.trim();
        const parsed = Number(raw);
        if (!raw || !Number.isInteger(parsed) || parsed < 1 || parsed > maxAvail) {
          errorMsg = `Please enter a whole number between 1 and ${maxAvail}.`;
          container.querySelector("#nap-timer-preview").textContent = "—";
          container.querySelector("#nap-start-btn").disabled = true;
          return;
        }
        selectedCount = parsed;
        errorMsg = "";
        const cntEl = container.querySelector("#nap-count-preview");
        if (cntEl) cntEl.textContent = String(selectedCount);
        container.querySelector("#nap-timer-preview").textContent = formatDurationPreview(calculateDurationSeconds(selectedCount, comp));
        container.querySelector("#nap-start-btn").disabled = false;
        container.querySelectorAll("[data-preset]").forEach((b) => {
          b.classList.toggle("selected", Number(b.dataset.preset) === selectedCount);
        });
      });
    }

    const unseenCb = container.querySelector("#nap-prefer-unseen");
    if (unseenCb) {
      unseenCb.addEventListener("change", () => {
        preferUnattempted = unseenCb.checked;
      });
    }

    container.querySelector("#nap-start-btn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "Starting test...";
      try {
        const payload = await api.createAttempt({
          component: comp,
          question_count: selectedCount,
          paper_year: selectedYear === "all" ? null : Number(selectedYear),
          full_paper: fullPaperMode,
          prefer_unattempted: !fullPaperMode && preferUnattempted,
          numeracy_mode: isNumeracy ? numeracyMode : "both",
        });
        navigate(`#/exam/${encodeURIComponent(payload.attempt.id)}`);
      } catch (err) {
        errorMsg = err.message;
        render();
      }
    });
  }

  render();
}
