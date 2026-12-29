/** Dedicated NAPLAN Year 9 Practice Dashboard. */
import { api, escapeHtml } from "../api.js";

export async function renderNaplanDashboard(container) {
  container.innerHTML = `<div class="page-wrap"><p>Loading NAPLAN Year 9 practice...</p></div>`;

  let summary = null;
  let loadError = "";
  try {
    summary = await api.getBankSummary();
  } catch (err) {
    loadError = err.message;
  }

  const numCount = summary && summary.counts.naplan_numeracy ? summary.counts.naplan_numeracy.verified : 0;
  const readCount = summary && summary.counts.naplan_reading ? summary.counts.naplan_reading.verified : 0;
  const langCount = summary && summary.counts.naplan_language ? summary.counts.naplan_language.verified : 0;

  container.innerHTML = `
    <div class="page-wrap">
      <h1>NAPLAN Practice</h1>
      <h2>Year 9 practice papers</h2>
      <p class="page-subtitle">
        Practise authentic Year 9 NAPLAN questions (2014–2016) to strengthen your literacy and numeracy skills for LANTITE preparation.
      </p>

      ${loadError ? `<div class="alert alert-error">${escapeHtml(loadError)}</div>` : ""}

      <div class="component-grid-3">
        <section class="card component-card" aria-labelledby="nap-num-title">
          <div>
            <h3 id="nap-num-title">Numeracy</h3>
            <p>Practise mathematics involving number, algebra, measurement, geometry, statistics and probability.</p>
            <ul class="feature-list">
              <li>Calculator questions</li>
              <li>Non-calculator questions</li>
              <li>Mixed practice</li>
            </ul>
            <p class="bank-count-line">${numCount} verified Year 9 questions (2014–2016)</p>
          </div>
          <a href="#/naplan/setup/numeracy" class="btn btn-primary btn-block">Start Numeracy Practice</a>
        </section>

        <section class="card component-card" aria-labelledby="nap-read-title">
          <div>
            <h3 id="nap-read-title">Reading</h3>
            <p>Practise reading comprehension using original NAPLAN reading passages and their associated questions.</p>
            <ul class="feature-list">
              <li>Reading comprehension</li>
              <li>Vocabulary in context</li>
              <li>Inference</li>
              <li>Interpretation of texts</li>
            </ul>
            <p class="bank-count-line">${readCount} verified Year 9 questions · 24 Reading Magazine texts</p>
          </div>
          <a href="#/naplan/setup/reading" class="btn btn-primary btn-block">Start Reading Practice</a>
        </section>

        <section class="card component-card" aria-labelledby="nap-lang-title">
          <div>
            <h3 id="nap-lang-title">Language Conventions</h3>
            <p>Practise spelling, grammar and punctuation using original NAPLAN questions.</p>
            <ul class="feature-list">
              <li>Spelling</li>
              <li>Grammar</li>
              <li>Punctuation</li>
              <li>Language usage</li>
            </ul>
            <p class="bank-count-line">${langCount} verified Year 9 questions (2014–2016)</p>
          </div>
          <a href="#/naplan/setup/language-conventions" class="btn btn-primary btn-block">Start Language Conventions Practice</a>
        </section>
      </div>

      <div class="dashboard-secondary">
        <section class="secondary-card">
          <h3>NAPLAN Resources</h3>
          <p>Browse and download the original Year 9 NAPLAN papers, Reading Magazines, and official answer sheets from Google Drive.</p>
          <a href="#/resources" class="btn btn-secondary btn-sm">Open Resources</a>
        </section>

        <section class="secondary-card">
          <h3>Previous Results</h3>
          <p>Review your completed NAPLAN and LANTITE practice attempts side by side.</p>
          <a href="#/results" class="btn btn-secondary btn-sm">View Previous Results</a>
        </section>
      </div>
    </div>
  `;
}
