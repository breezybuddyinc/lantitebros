/** Previous Results page with All / LANTITE / NAPLAN and NAPLAN section filters. */
import { api, escapeHtml, formatTimeUsed, getComponentDisplayName } from "../api.js";

export async function renderHistory(container) {
  container.innerHTML = `<div class="page-wrap narrow"><p>Loading previous results...</p></div>`;

  let attempts = [];
  let loadError = "";
  try {
    const data = await api.listAttempts();
    attempts = (data.attempts || []).filter((a) => a.status !== "in_progress");
  } catch (err) {
    loadError = err.message;
  }

  let assessmentFilter = "all"; // 'all' | 'lantite' | 'naplan'
  let naplanSectionFilter = "all"; // 'all' | 'naplan_numeracy' | 'naplan_reading' | 'naplan_language'

  function isNaplanAttempt(a) {
    return a.assessment === "naplan" || String(a.component || "").startsWith("naplan_");
  }

  function render() {
    const filtered = attempts.filter((a) => {
      if (assessmentFilter === "lantite") return !isNaplanAttempt(a);
      if (assessmentFilter === "naplan") {
        if (!isNaplanAttempt(a)) return false;
        if (naplanSectionFilter !== "all" && a.component !== naplanSectionFilter) return false;
        return true;
      }
      return true;
    });

    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>Previous Results</h1>
        <p class="page-subtitle">Your completed LANTITE and NAPLAN Year 9 practice tests are saved locally so you can track progress and review past attempts.</p>

        ${loadError ? `<div class="alert alert-error">${escapeHtml(loadError)}</div>` : ""}

        <div class="filter-bar" role="group" aria-label="Filter by assessment">
          <button type="button" class="filter-btn ${assessmentFilter === "all" ? "active" : ""}" data-af="all">All Results (${attempts.length})</button>
          <button type="button" class="filter-btn ${assessmentFilter === "lantite" ? "active" : ""}" data-af="lantite">LANTITE (${attempts.filter((a) => !isNaplanAttempt(a)).length})</button>
          <button type="button" class="filter-btn ${assessmentFilter === "naplan" ? "active" : ""}" data-af="naplan">NAPLAN (${attempts.filter(isNaplanAttempt).length})</button>
        </div>

        ${
          assessmentFilter === "naplan"
            ? `
              <div class="filter-bar" role="group" aria-label="Filter NAPLAN section" style="margin-top:-10px;">
                <button type="button" class="filter-btn ${naplanSectionFilter === "all" ? "active" : ""}" data-nsf="all">All NAPLAN</button>
                <button type="button" class="filter-btn ${naplanSectionFilter === "naplan_numeracy" ? "active" : ""}" data-nsf="naplan_numeracy">Numeracy</button>
                <button type="button" class="filter-btn ${naplanSectionFilter === "naplan_reading" ? "active" : ""}" data-nsf="naplan_reading">Reading</button>
                <button type="button" class="filter-btn ${naplanSectionFilter === "naplan_language" ? "active" : ""}" data-nsf="naplan_language">Language Conventions</button>
              </div>
            `
            : ""
        }

        ${
          filtered.length === 0
            ? `
              <div class="card">
                <p style="margin-bottom: 14px; color: var(--muted);">No completed practice tests match this filter yet.</p>
                <div class="action-row" style="margin-top:0;">
                  <a href="#/setup/literacy" class="btn btn-primary btn-sm">LANTITE Literacy</a>
                  <a href="#/setup/numeracy" class="btn btn-primary btn-sm">LANTITE Numeracy</a>
                  <a href="#/naplan" class="btn btn-secondary btn-sm">NAPLAN Year 9</a>
                </div>
              </div>
            `
            : `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Section</th>
                    <th>Questions</th>
                    <th>Score</th>
                    <th>Time Used</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map((a) => {
                      const dt = new Date(a.start_time * 1000).toLocaleDateString("en-AU", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      });
                      const label = getComponentDisplayName(a.component);
                      const yrTag = a.paper_year ? ` (${a.paper_year})` : "";
                      return `
                        <tr>
                          <td>${escapeHtml(dt)}</td>
                          <td>${escapeHtml(label + yrTag)}</td>
                          <td>${a.question_count}</td>
                          <td><strong>${a.percentage}%</strong> (${a.correct_count}/${a.question_count})</td>
                          <td>${formatTimeUsed(a.time_used_seconds)}</td>
                          <td>
                            <a href="#/results/${encodeURIComponent(a.id)}">View</a>
                            &nbsp;·&nbsp;
                            <a href="#/review/${encodeURIComponent(a.id)}">Review</a>
                          </td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            `
        }

        <div class="action-row">
          <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-af]").forEach((btn) => {
      btn.addEventListener("click", () => {
        assessmentFilter = btn.dataset.af;
        naplanSectionFilter = "all";
        render();
      });
    });

    container.querySelectorAll("[data-nsf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        naplanSectionFilter = btn.dataset.nsf;
        render();
      });
    });
  }

  render();
}
