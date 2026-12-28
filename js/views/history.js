/** Previous Results page showing saved completed attempts. */
import { api, escapeHtml, formatTimeUsed } from "../api.js";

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

  container.innerHTML = `
    <div class="page-wrap narrow">
      <h1>Previous Results</h1>
      <p class="page-subtitle">Your completed practice tests are saved locally so you can track progress and review past attempts.</p>

      ${loadError ? `<div class="alert alert-error">${escapeHtml(loadError)}</div>` : ""}

      ${
        attempts.length === 0
          ? `
            <div class="card">
              <p style="margin-bottom: 14px; color: var(--muted);">You have not completed any practice tests yet.</p>
              <div class="action-row" style="margin-top:0;">
                <a href="#/setup/literacy" class="btn btn-primary btn-sm">Start Literacy Practice</a>
                <a href="#/setup/numeracy" class="btn btn-primary btn-sm">Start Numeracy Practice</a>
              </div>
            </div>
          `
          : `
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Component</th>
                  <th>Questions</th>
                  <th>Score</th>
                  <th>Time Used</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${attempts
                  .map((a) => {
                    const dt = new Date(a.start_time * 1000).toLocaleDateString("en-AU", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    });
                    const comp = a.component === "literacy" ? "Literacy" : "Numeracy";
                    return `
                      <tr>
                        <td>${escapeHtml(dt)}</td>
                        <td>${comp}</td>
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
}
