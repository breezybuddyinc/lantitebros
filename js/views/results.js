/** Practice Results page (shown only after submission or timer expiration). */
import { api, escapeHtml, formatTimeUsed, getComponentDisplayName } from "../api.js";

export async function renderResults(container, attemptId) {
  container.innerHTML = `<div class="page-wrap narrow"><p>Loading results...</p></div>`;

  let data;
  try {
    data = await api.getResults(attemptId);
  } catch (err) {
    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>Practice Results</h1>
        <div class="alert alert-error">${escapeHtml(err.message)}</div>
        <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
      </div>
    `;
    return;
  }

  const att = data.attempt;
  const compLabel = getComponentDisplayName(att.component);
  const isNaplan = String(att.component || "").startsWith("naplan_");
  const retryRoute =
    att.component === "naplan_numeracy"
      ? "#/naplan/setup/numeracy"
      : att.component === "naplan_reading"
        ? "#/naplan/setup/reading"
        : att.component === "naplan_language"
          ? "#/naplan/setup/language-conventions"
          : `#/setup/${encodeURIComponent(att.component)}`;
  const band = att.band_estimate || {};
  const subdomains = att.subdomain_breakdown || {};
  const sdEntries = Object.entries(subdomains);

  container.innerHTML = `
    <div class="page-wrap narrow">
      <div class="results-banner">
        <div class="results-eyebrow">${compLabel} ${att.status === "expired" ? "— Time Expired" : "— Test Complete"}</div>
        <h1>Practice Results</h1>
        <div class="results-score-big">${att.correct_count} / ${att.question_count} (${att.percentage}%)</div>
        <p style="margin:0; color:#d0dce8; font-size:15px;">Time used: ${formatTimeUsed(att.time_used_seconds)}</p>
      </div>

      <div class="results-grid">
        <div class="stat-box">
          <div class="stat-label">Questions</div>
          <div class="stat-value">${att.question_count}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Correct</div>
          <div class="stat-value" style="color: var(--green);">${att.correct_count}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Incorrect</div>
          <div class="stat-value" style="color: var(--red);">${att.incorrect_count}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Unanswered</div>
          <div class="stat-value" style="color: var(--amber);">${att.unanswered_count}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Score</div>
          <div class="stat-value">${att.correct_count}/${att.question_count}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Percentage</div>
          <div class="stat-value">${att.percentage}%</div>
        </div>
      </div>

      <section class="band-card" aria-labelledby="band-heading">
        <h3 id="band-heading">Estimated Performance Band (Unofficial)</h3>
        <p style="font-weight:700; color:var(--navy); margin-bottom:6px;">
          ${escapeHtml(band.label || "Official band cannot be determined from this practice score.")}
        </p>
        ${band.band_hint ? `<p style="font-size:14px; margin-bottom:6px;">${escapeHtml(band.band_hint)}</p>` : ""}
        <p class="band-disclaimer">${escapeHtml(band.note || "Unofficial practice estimate only.")}</p>
      </section>

      ${
        sdEntries.length > 1
          ? `
            <section style="margin-bottom: 24px;">
              <h3>Performance by Area</h3>
              <table class="data-table">
                <thead>
                  <tr><th>Area</th><th>Correct</th><th>Total</th><th>Percentage</th></tr>
                </thead>
                <tbody>
                  ${sdEntries
                    .map(([name, info]) => {
                      const p = info.total > 0 ? Math.round((info.correct / info.total) * 100) : 0;
                      return `<tr><td>${escapeHtml(name)}</td><td>${info.correct}</td><td>${info.total}</td><td>${p}%</td></tr>`;
                    })
                    .join("")}
                </tbody>
              </table>
            </section>
          `
          : ""
      }

      <div class="action-row">
        <a href="#/review/${encodeURIComponent(att.id)}" class="btn btn-primary">Review Answers</a>
        <a href="${retryRoute}" class="btn btn-navy">Try Another Test</a>
        <a href="${isNaplan ? "#/naplan" : "#/"}" class="btn btn-secondary">${isNaplan ? "Back to NAPLAN" : "Back to Dashboard"}</a>
      </div>
    </div>
  `;
}
