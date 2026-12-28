/** Custom Practice Test Setup page for Literacy and Numeracy (with Calculator / Non-Calc / Both modes). */
import {
  api,
  calculateDurationSeconds,
  escapeHtml,
  formatDurationPreview,
} from "../api.js";

const PRESET_COUNTS = [5, 10, 15, 20, 25, 30, 40, 50, 65];

const NUMERACY_MODES = [
  {
    key: "calculator_only",
    title: "Calculator Only",
    desc: "Practise questions that allow a calculator.",
  },
  {
    key: "non_calculator_only",
    title: "Non-Calculator Only",
    desc: "Practise questions that must be completed without a calculator.",
  },
  {
    key: "both",
    title: "Both",
    desc: "Practise both calculator and non-calculator questions.",
  },
];

export async function renderSetup(container, component, navigate) {
  const comp = component === "numeracy" ? "numeracy" : "literacy";
  const compTitle = comp === "literacy" ? "Literacy Practice" : "Numeracy Practice";

  container.innerHTML = `<div class="page-wrap narrow"><p>Loading ${compTitle} setup...</p></div>`;

  let summary;
  try {
    summary = await api.getBankSummary();
  } catch (err) {
    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>${compTitle}</h1>
        <div class="alert alert-error">${escapeHtml(err.message)}</div>
        <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
      </div>
    `;
    return;
  }

  const allAvailable = summary.counts[comp].verified;
  const numModes = summary.numeracy_modes || null;
  const compSources = (summary.sources || []).filter((s) => {
    const c = comp === "literacy" ? s.lit_verified : s.num_verified;
    return c > 0;
  });

  let numeracyMode = "both";
  let selectedSourceId = "";
  let preferUnattempted = false;
  let selectedCount = allAvailable >= 20 ? 20 : Math.max(1, allAvailable);
  let errorMsg = "";

  function getModeInfo(modeKey) {
    if (comp === "numeracy" && numModes && numModes[modeKey]) {
      return numModes[modeKey];
    }
    return {
      total_eligible_questions: allAvailable,
      max_count: Math.min(65, allAvailable),
      reachable_counts: null,
    };
  }

  function getMaxAvailable() {
    if (selectedSourceId) {
      const src = compSources.find((s) => s.id === selectedSourceId);
      if (src) {
        const c = comp === "literacy" ? src.lit_verified : src.num_verified;
        return Math.min(65, c);
      }
    }
    if (comp === "numeracy") {
      return getModeInfo(numeracyMode).max_count;
    }
    return Math.min(65, allAvailable);
  }

  function getModeLabel() {
    const m = NUMERACY_MODES.find((x) => x.key === numeracyMode);
    return m ? m.title : "Both";
  }

  function render() {
    const maxAvail = getMaxAvailable();
    if (allAvailable === 0) {
      container.innerHTML = `
        <div class="page-wrap narrow">
          <h1>${compTitle}</h1>
          <div class="alert alert-warn">
            No verified ${comp === "literacy" ? "Literacy" : "Numeracy"} questions are currently available.
            Please import and verify past papers in the Question Bank before starting a test.
          </div>
          <div class="action-row">
            <a href="#/manage" class="btn btn-primary">Open Question Bank</a>
            <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
          </div>
        </div>
      `;
      return;
    }

    if (maxAvail > 0 && selectedCount > maxAvail) {
      selectedCount = maxAvail;
    }

    const validCount = maxAvail > 0 && Number.isInteger(selectedCount) && selectedCount >= 1 && selectedCount <= maxAvail;
    const durationSec = validCount ? calculateDurationSeconds(selectedCount) : 0;
    const isFullLength = selectedCount === 65;
    const lengthLabel = isFullLength ? "Full-length practice" : "Custom practice";
    const selectedSrcObj = compSources.find((s) => s.id === selectedSourceId);
    const startBtnLabel = comp === "numeracy" ? "Start Numeracy Test" : "Start Test";

    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>${compTitle}</h1>
        <p class="page-subtitle">
          ${
            comp === "numeracy"
              ? "Choose your practice type and number of questions. Related questions stay grouped together with their shared information."
              : "Choose how many questions you want to practise. The timer adjusts automatically based on 120 minutes for 65 questions."
          }
        </p>

        <div class="card setup-card">
          ${
            comp === "numeracy"
              ? `
                <h3>Step 1 — Choose your practice type</h3>
                <div class="mode-cards-grid" role="radiogroup" aria-label="Numeracy practice type">
                  ${NUMERACY_MODES.map((m) => {
                    const info = getModeInfo(m.key);
                    const sel = numeracyMode === m.key;
                    return `
                      <button type="button"
                        class="mode-card ${sel ? "selected" : ""}"
                        role="radio"
                        aria-checked="${sel ? "true" : "false"}"
                        data-num-mode="${m.key}">
                        <span class="mode-card-title">${m.title}</span>
                        <span class="mode-card-desc">${m.desc}</span>
                        <span class="mode-card-count">${info.total_eligible_questions} eligible questions</span>
                      </button>
                    `;
                  }).join("")}
                </div>
              `
              : ""
          }

          <h3>${comp === "numeracy" ? "Step 2 — Number of questions" : "Number of questions"} <span class="mode-badge">${lengthLabel}</span></h3>

          ${
            maxAvail === 0
              ? `<div class="alert alert-warn">No verified questions are available for ${escapeHtml(getModeLabel())}. Choose another practice type or import more material.</div>`
              : `
                <div class="count-grid" role="group" aria-label="Preset question counts">
                  ${PRESET_COUNTS.map((n) => {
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
                  }).join("")}
                </div>

                <div class="custom-count-row">
                  <label for="custom-count-input">Or enter any number (1 to ${maxAvail}):</label>
                  <input
                    id="custom-count-input"
                    type="number"
                    class="input-field input-number-sm"
                    min="1"
                    max="${maxAvail}"
                    step="1"
                    value="${selectedCount}"
                  />
                </div>
              `
          }

          <div class="setup-summary" aria-live="polite">
            <div class="summary-item">
              <span class="summary-label">Component</span>
              <span class="summary-value">${comp === "literacy" ? "Literacy" : "Numeracy"}</span>
            </div>
            ${
              comp === "numeracy"
                ? `
                  <div class="summary-item">
                    <span class="summary-label">Practice type</span>
                    <span class="summary-value">${escapeHtml(getModeLabel())}</span>
                  </div>
                `
                : `
                  <div class="summary-item">
                    <span class="summary-label">Practice mode</span>
                    <span class="summary-value">${lengthLabel}</span>
                  </div>
                `
            }
            <div class="summary-item">
              <span class="summary-label">Questions</span>
              <span class="summary-value">${validCount ? selectedCount : "—"}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Practice time</span>
              <span class="summary-value" id="timer-preview">${validCount ? formatDurationPreview(durationSec) : "—"}</span>
            </div>
            <div class="summary-item" style="grid-column: 1 / -1;">
              <span class="summary-label">Question source</span>
              <span class="summary-value" style="font-size: 15px;">
                ${selectedSrcObj ? escapeHtml(selectedSrcObj.source_name) : `All eligible verified ${comp === "literacy" ? "Literacy" : getModeLabel() + " Numeracy"} questions (${maxAvail} max per test)`}
              </span>
            </div>
          </div>

          ${
            comp === "numeracy"
              ? `<p style="font-size: 13px; color: var(--muted); margin-bottom: 14px;">
                  ${
                    numeracyMode === "non_calculator_only"
                      ? "The on-screen calculator is disabled throughout Non-Calculator Only practice."
                      : numeracyMode === "calculator_only"
                        ? "The on-screen LANTITE calculator is available on every question in Calculator Only practice."
                        : "The on-screen LANTITE calculator appears only on calculator-allowed questions and closes automatically on non-calculator questions."
                  }
                </p>`
              : ""
          }

          <details class="options-details" ${selectedSourceId || preferUnattempted ? "open" : ""}>
            <summary>Practice options</summary>
            <div class="options-body">
              <div>
                <label for="source-select" style="display:block; font-weight:700; margin-bottom:5px;">Question source</label>
                <select id="source-select" class="select-field" style="width:100%;">
                  <option value="">All eligible verified questions</option>
                  ${compSources
                    .map((s) => {
                      const c = comp === "literacy" ? s.lit_verified : s.num_verified;
                      return `<option value="${escapeHtml(s.id)}" ${selectedSourceId === s.id ? "selected" : ""}>${escapeHtml(s.source_name)} (${c} questions — original paper order)</option>`;
                    })
                    .join("")}
                </select>
              </div>
              <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                <input type="checkbox" id="prefer-unattempted" ${preferUnattempted ? "checked" : ""} ${selectedSourceId ? "disabled" : ""} />
                <span>Prefer questions I have not previously attempted</span>
              </label>
            </div>
          </details>

          ${errorMsg ? `<div class="alert alert-error">${escapeHtml(errorMsg)}</div>` : ""}

          <div class="action-row">
            <button type="button" id="start-test-btn" class="btn btn-primary" style="min-width: 190px;" ${validCount ? "" : "disabled"}>
              ${startBtnLabel}
            </button>
            <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
          </div>
        </div>
      </div>
    `;

    // Wire Numeracy mode buttons
    container.querySelectorAll("[data-num-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        numeracyMode = btn.dataset.numMode;
        errorMsg = "";
        const newMax = getMaxAvailable();
        if (selectedCount > newMax && newMax > 0) selectedCount = newMax;
        render();
      });
    });

    // Wire preset buttons
    container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCount = Number(btn.dataset.preset);
        errorMsg = "";
        render();
      });
    });

    // Wire custom input
    const customInput = container.querySelector("#custom-count-input");
    if (customInput) {
      customInput.addEventListener("input", () => {
        const raw = customInput.value.trim();
        const parsed = Number(raw);
        if (!raw || !Number.isInteger(parsed) || parsed < 1 || parsed > maxAvail) {
          errorMsg = `Please enter a whole number between 1 and ${maxAvail}.`;
          container.querySelector("#timer-preview").textContent = "—";
          container.querySelector("#start-test-btn").disabled = true;
          return;
        }
        selectedCount = parsed;
        errorMsg = "";
        const sec = calculateDurationSeconds(selectedCount);
        container.querySelector("#timer-preview").textContent = formatDurationPreview(sec);
        container.querySelector("#start-test-btn").disabled = false;
        container.querySelectorAll("[data-preset]").forEach((b) => {
          b.classList.toggle("selected", Number(b.dataset.preset) === selectedCount);
        });
        const badge = container.querySelector(".mode-badge");
        if (badge) badge.textContent = selectedCount === 65 ? "Full-length practice" : "Custom practice";
      });
    }

    // Source selector
    const sourceSel = container.querySelector("#source-select");
    sourceSel.addEventListener("change", () => {
      selectedSourceId = sourceSel.value;
      const newMax = getMaxAvailable();
      if (selectedCount > newMax && newMax > 0) selectedCount = newMax;
      errorMsg = "";
      render();
    });

    // Prefer unattempted checkbox
    const prefCb = container.querySelector("#prefer-unattempted");
    prefCb.addEventListener("change", () => {
      preferUnattempted = prefCb.checked;
    });

    // Start Test button
    const startBtn = container.querySelector("#start-test-btn");
    startBtn.addEventListener("click", async () => {
      startBtn.disabled = true;
      startBtn.textContent = "Starting test...";
      try {
        const payload = await api.createAttempt({
          component: comp,
          question_count: selectedCount,
          source_id: selectedSourceId || null,
          prefer_unattempted: preferUnattempted,
          numeracy_mode: comp === "numeracy" ? numeracyMode : "both",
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
