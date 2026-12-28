/** Main Welcome Dashboard for lantitebros. */
import { api, escapeHtml } from "../api.js";

export async function renderDashboard(container) {
  container.innerHTML = `<div class="page-wrap"><p>Loading practice simulator...</p></div>`;

  let summary = null;
  let attempts = [];
  let loadError = "";
  try {
    const [sumData, attData] = await Promise.all([api.getBankSummary(), api.listAttempts()]);
    summary = sumData;
    attempts = (attData.attempts || []).filter((a) => a.status !== "in_progress");
  } catch (err) {
    loadError = err.message;
  }

  const litCount = summary ? summary.counts.literacy.verified : 0;
  const numCount = summary ? summary.counts.numeracy.verified : 0;
  const recent = attempts.slice(0, 3);

  const recentHtml = recent.length
    ? `
      <table class="data-table" style="margin-bottom: 14px;">
        <thead>
          <tr><th>Date</th><th>Component</th><th>Questions</th><th>Score</th><th>Action</th></tr>
        </thead>
        <tbody>
          ${recent
            .map((a) => {
              const dt = new Date(a.start_time * 1000).toLocaleDateString("en-AU", {
                day: "numeric",
                month: "short",
              });
              const comp = a.component === "literacy" ? "Literacy" : "Numeracy";
              return `
                <tr>
                  <td>${escapeHtml(dt)}</td>
                  <td>${comp}</td>
                  <td>${a.question_count}</td>
                  <td><strong>${a.percentage}%</strong></td>
                  <td><a href="#/results/${encodeURIComponent(a.id)}">View</a></td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
      <a href="#/results" class="btn btn-secondary btn-sm">View All Previous Results</a>
    `
    : `<p>You have not completed any practice tests yet. Your finished attempts will appear here.</p>
       <a href="#/results" class="btn btn-secondary btn-sm">Previous Results</a>`;

  container.innerHTML = `
    <div class="page-wrap">
      <h1>Welcome</h1>
      <h2>Two components. One place to practise.</h2>
      <p class="page-subtitle">Choose Literacy or Numeracy, select how many questions you want to answer, and start a timed practice test.</p>

      ${loadError ? `<div class="alert alert-error">${escapeHtml(loadError)}</div>` : ""}

      <div class="component-grid">
        <section class="card component-card" aria-labelledby="card-literacy-title">
          <div>
            <h3 id="card-literacy-title">Literacy</h3>
            <p>Reading comprehension and Technical Skills of Writing covering spelling, grammar, punctuation and text organisation.</p>
            <ul class="feature-list">
              <li>Up to 65 questions per practice test</li>
              <li>Adjustable test length</li>
              <li>Timed practice</li>
            </ul>
            <p class="bank-count-line">${litCount} verified Literacy questions available</p>
          </div>
          <a href="#/setup/literacy" class="btn btn-primary btn-block">Start Literacy Practice</a>
        </section>

        <section class="card component-card" aria-labelledby="card-numeracy-title">
          <div>
            <h3 id="card-numeracy-title">Numeracy</h3>
            <p>Practise number, measurement, data, probability and algebra through real-world questions.</p>
            <ul class="feature-list">
              <li>Up to 65 questions per practice test</li>
              <li>Adjustable test length</li>
              <li>Calculator and non-calculator questions</li>
            </ul>
            <p class="bank-count-line">${numCount} verified Numeracy questions available</p>
          </div>
          <a href="#/setup/numeracy" class="btn btn-primary btn-block">Start Numeracy Practice</a>
        </section>
      </div>

      <div class="dashboard-secondary">
        <section class="secondary-card">
          <h3>About LANTITE</h3>
          <p>New to LANTITE? Read a clear, plain-English guide explaining what the test covers, why it matters, and how to prepare.</p>
          <a href="#/about" class="btn btn-secondary btn-sm">Read About LANTITE</a>
        </section>

        <section class="secondary-card">
          <h3>Previous Results</h3>
          ${recentHtml}
        </section>
      </div>
    </div>
  `;
}
