/** Simplified About LANTITE page sourced directly from the supplied ACER 2024 Assessment Framework. */

export function renderAbout(container) {
  container.innerHTML = `
    <div class="page-wrap narrow">
      <h1>About LANTITE</h1>
      <p class="page-subtitle">A plain-English guide to the Literacy and Numeracy Test for Initial Teacher Education students.</p>

      <section class="about-section">
        <h2>What is LANTITE?</h2>
        <p>
          <strong>LANTITE</strong> stands for the <strong>Literacy and Numeracy Test for Initial Teacher Education students</strong>.
          It is an Australian national computer-based test developed by the Australian Council for Educational Research (ACER).
        </p>
        <p>
          Its purpose is to check that prospective and enrolled initial teacher education students have strong personal literacy and numeracy skills,
          set at a level equivalent to the top 30% of the Australian adult population.
        </p>
      </section>

      <section class="about-section">
        <h2>Why is it important?</h2>
        <p>
          Teachers use reading, writing and everyday mathematics across their work — from reading policy documents and writing reports
          to interpreting student assessment data and planning lessons.
        </p>
        <p>
          Meeting the LANTITE standard is a national requirement for graduates of accredited initial teacher education programs in Australia.
          Always check your university or higher education provider for the specific timing requirements that apply to your course.
        </p>
      </section>

      <section class="about-section">
        <h2>What does it include?</h2>
        <p>LANTITE has two separate components:</p>
        <ul>
          <li><strong>Literacy</strong> — 65 questions in 2 hours (60 scored questions plus 5 unscored trial questions).</li>
          <li><strong>Numeracy</strong> — 65 questions in 2 hours (60 scored questions plus 5 unscored trial questions).</li>
        </ul>
        <p>
          Results are reported in three proficiency bands: <strong>Band 1</strong> (below the test standard),
          <strong>Band 2</strong> (at and above the test standard), and <strong>Band 3</strong> (clearly above the test standard).
        </p>
      </section>

      <section class="about-section">
        <h2>What is Literacy?</h2>
        <p>The Literacy test assesses two areas:</p>
        <ul>
          <li><strong>Reading:</strong> understanding, interpreting and evaluating written texts such as workplace documents, articles and tables.</li>
          <li><strong>Technical Skills of Writing:</strong> spelling, grammar, punctuation, syntax, word usage and text organisation.</li>
        </ul>
        <p>It does not include extended essays, speaking or listening tasks.</p>
      </section>

      <section class="about-section">
        <h2>What is Numeracy?</h2>
        <p>The Numeracy test assesses everyday mathematical skills across three areas:</p>
        <ul>
          <li><strong>Number and Algebra</strong> (fractions, decimals, percentages, ratios, money and formulas)</li>
          <li><strong>Measurement and Geometry</strong> (time, length, area, mass, timetables and maps)</li>
          <li><strong>Statistics and Probability</strong> (tables, charts, graphs, averages and interpreting data)</li>
        </ul>
        <p>
          An on-screen calculator is available for <strong>80% of the Numeracy questions</strong> (Section 1)
          and is <strong>not available for the remaining 20%</strong> (Section 2).
        </p>
      </section>

      <section class="about-section">
        <h2>How can I prepare?</h2>
        <ul>
          <li>Practise under timed conditions so you get comfortable with the pace (about 1 minute 51 seconds per question).</li>
          <li>Get familiar with the on-screen calculator before test day — it follows order of operations and converts percentages directly to decimals (for example, <code>15%</code> becomes <code>0.15</code>).</li>
          <li>Practise both calculator and non-calculator Numeracy questions.</li>
          <li>Review worked solutions after each practice test to identify which areas need more study.</li>
        </ul>
        <p>
          Official test information, registration details and described proficiency scales are published by ACER at
          <a href="https://teacheredtest.acer.edu.au/" target="_blank" rel="noopener noreferrer">teacheredtest.acer.edu.au</a>.
        </p>
      </section>

      <section class="about-section">
        <h2>How does this practice website work?</h2>
        <ol>
          <li>Choose <strong>Literacy</strong> or <strong>Numeracy</strong> from the dashboard.</li>
          <li>Choose how many questions to answer (from 1 to 65) — the timer adjusts automatically.</li>
          <li>Start the timed test and answer each question.</li>
          <li>Finish the test (or let the timer finish automatically).</li>
          <li>Check your results, score breakdown and worked explanations.</li>
        </ol>
      </section>

      <div class="action-row">
        <a href="#/setup/literacy" class="btn btn-primary">Start Literacy Practice</a>
        <a href="#/setup/numeracy" class="btn btn-primary">Start Numeracy Practice</a>
        <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
      </div>
    </div>
  `;
}
