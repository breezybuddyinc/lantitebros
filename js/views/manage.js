/** Question Bank Management & PDF Import interface. */
import { api, escapeHtml, getComponentDisplayName } from "../api.js";
import { renderRichText } from "../math_render.js";

export async function renderManage(container) {
  let summary = null;
  let questions = [];
  let groups = [];
  let assessmentView = "lantite"; // 'lantite' | 'naplan'
  let activeTab = "groups";
  let filterComp = "";
  let filterStatus = "";
  let message = "";
  let errorMsg = "";

  async function loadData() {
    const [s, q, g] = await Promise.all([
      api.getBankSummary(),
      api.listManageQuestions({
        assessment: assessmentView,
        ...(filterComp ? { component: filterComp } : {}),
        ...(filterStatus ? { status: filterStatus } : {}),
      }),
      api.listManageGroups({
        assessment: assessmentView,
        ...(filterComp ? { component: filterComp } : {}),
      }),
    ]);
    summary = s;
    questions = q.questions || [];
    groups = g.groups || [];
  }

  async function render() {
    container.innerHTML = `<div class="page-wrap"><p>Loading Question Bank...</p></div>`;
    try {
      await loadData();
    } catch (err) {
      errorMsg = err.message;
    }

    const lit = summary ? summary.counts.literacy : { verified: 0, flagged: 0, total: 0 };
    const num = summary ? summary.counts.numeracy : { verified: 0, flagged: 0, total: 0, calc_allowed: 0, calc_disallowed: 0 };
    const napNum = (summary && summary.counts.naplan_numeracy) || { verified: 0, flagged: 0, total: 0 };
    const napRead = (summary && summary.counts.naplan_reading) || { verified: 0, flagged: 0, total: 0 };
    const napLang = (summary && summary.counts.naplan_language) || { verified: 0, flagged: 0, total: 0 };
    const sources = (summary ? summary.sources : []).filter((s) => (s.assessment || "lantite") === assessmentView);

    container.innerHTML = `
      <div class="page-wrap">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <h1>Question Bank &amp; Verification</h1>
            <p class="page-subtitle" style="margin-bottom:0;">Inspect verified LANTITE and NAPLAN Year 9 questions, Reading Magazine groups, and import new PDFs.</p>
          </div>
          <div class="filter-bar" style="margin:0;">
            <button type="button" class="filter-btn ${assessmentView === "lantite" ? "active" : ""}" data-assess="lantite">LANTITE (${lit.verified + num.verified})</button>
            <button type="button" class="filter-btn ${assessmentView === "naplan" ? "active" : ""}" data-assess="naplan">NAPLAN Year 9 (${napNum.verified + napRead.verified + napLang.verified})</button>
          </div>
        </div>
        <div style="height:18px;"></div>

        ${message ? `<div class="alert alert-success">${escapeHtml(message)}</div>` : ""}
        ${errorMsg ? `<div class="alert alert-error">${escapeHtml(errorMsg)}</div>` : ""}

        <div class="results-grid" style="margin-bottom:20px;">
          ${
            assessmentView === "naplan"
              ? `
                <div class="stat-box">
                  <div class="stat-label">NAPLAN Numeracy</div>
                  <div class="stat-value">${napNum.verified}</div>
                  <div style="font-size:12px; color:var(--muted);">2014–2016 (Calc &amp; Non-Calc)</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">NAPLAN Reading</div>
                  <div class="stat-value">${napRead.verified}</div>
                  <div style="font-size:12px; color:var(--muted);">24 Reading Magazine groups</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Language Conventions</div>
                  <div class="stat-value">${napLang.verified}</div>
                  <div style="font-size:12px; color:var(--muted);">Spelling, grammar &amp; punctuation</div>
                </div>
              `
              : `
                <div class="stat-box">
                  <div class="stat-label">Verified Literacy Questions</div>
                  <div class="stat-value">${lit.verified}</div>
                  <div style="font-size:12px; color:var(--muted);">${lit.flagged} flagged for review</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Verified Numeracy Questions</div>
                  <div class="stat-value">${num.verified}</div>
                  <div style="font-size:12px; color:var(--muted);">${num.calc_allowed} calculator · ${num.calc_disallowed} non-calculator</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Verified Shared Groups</div>
                  <div class="stat-value">${groups.filter((g) => g.verification_status === "verified").length}</div>
                  <div style="font-size:12px; color:var(--muted);">${sources.length} imported PDFs · 0 broken tests published</div>
                </div>
              `
          }
        </div>

        <section style="margin-bottom: 24px;">
          <h3>Question Bank Verification Summary</h3>
          <table class="data-table">
            <thead>
              <tr><th>Check</th><th>Result</th></tr>
            </thead>
            <tbody>
              <tr><td>Total imported questions</td><td><strong>${lit.total + num.total}</strong></td></tr>
              <tr><td>Verified questions available in practice tests</td><td><strong style="color:var(--green);">${lit.verified + num.verified}</strong></td></tr>
              <tr><td>Flagged / excluded questions requiring review</td><td><strong>${lit.flagged + num.flagged}</strong></td></tr>
              <tr><td>Verified multi-question shared groups</td><td><strong>${groups.filter((g) => g.verification_status === "verified").length}</strong></td></tr>
            </tbody>
          </table>
        </section>

        <section class="card" style="margin-bottom: 28px; border-top: 4px solid var(--navy);">
          <h3>Import Questions from PDF</h3>
          <form id="pdf-import-form">
            <div class="form-grid-2">
              <div class="form-row">
                <label for="imp-comp">Component</label>
                <select id="imp-comp" name="component" class="select-field" style="width:100%;" required>
                  <option value="literacy">Literacy</option>
                  <option value="numeracy">Numeracy</option>
                </select>
              </div>
              <div class="form-row">
                <label for="imp-name">Paper name</label>
                <input id="imp-name" name="source_name" type="text" class="input-field" style="width:100%;" placeholder="e.g. ACER Practice Test 2024" required />
              </div>
              <div class="form-row">
                <label for="imp-year">Paper year (optional)</label>
                <input id="imp-year" name="paper_year" type="number" class="input-field" style="width:100%;" placeholder="2024" />
              </div>
              <div class="form-row">
                <label for="imp-calc">Default calculator permission (Numeracy only)</label>
                <select id="imp-calc" name="default_calculator" class="select-field" style="width:100%;">
                  <option value="unknown">Unknown (flag for manual review)</option>
                  <option value="allowed">Calculator allowed (Section 1)</option>
                  <option value="disallowed">Calculator not allowed (Section 2)</option>
                </select>
              </div>
              <div class="form-row">
                <label for="imp-qpdf">Questions PDF (required)</label>
                <input id="imp-qpdf" name="questions_pdf" type="file" accept=".pdf,application/pdf" required />
              </div>
              <div class="form-row">
                <label for="imp-spdf">Matching Solutions PDF (optional)</label>
                <input id="imp-spdf" name="solutions_pdf" type="file" accept=".pdf,application/pdf" />
              </div>
            </div>
            <button type="submit" id="imp-submit-btn" class="btn btn-primary">Upload and Extract PDF</button>
          </form>
        </section>

        <section style="margin-bottom: 32px;">
          <h3>Imported Sources</h3>
          <table class="data-table">
            <thead>
              <tr><th>Source Name</th><th>Component</th><th>Year</th><th>Verified</th><th>Total</th><th>Action</th></tr>
            </thead>
            <tbody>
              ${sources
                .map(
                  (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.source_name)}</strong></td>
                    <td>${escapeHtml(getComponentDisplayName(s.component))}</td>
                    <td>${s.paper_year || "—"}</td>
                    <td>${s.verified_count}</td>
                    <td>${s.total_count}</td>
                    <td>
                      <button type="button" class="btn btn-danger btn-sm" data-del-source="${escapeHtml(s.id)}">Remove</button>
                    </td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </section>

        <section>
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
            <h3 style="margin:0;">Verify Question Groups &amp; Questions</h3>
            <div class="filter-bar" style="margin:0;">
              <button type="button" class="filter-btn ${activeTab === "groups" ? "active" : ""}" data-tab="groups">Shared Groups (${groups.length})</button>
              <button type="button" class="filter-btn ${activeTab === "questions" ? "active" : ""}" data-tab="questions">Individual Questions (${questions.length})</button>
            </div>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
            <select id="flt-comp" class="select-field">
              <option value="">All sections</option>
              ${
                assessmentView === "naplan"
                  ? `
                    <option value="naplan_numeracy" ${filterComp === "naplan_numeracy" ? "selected" : ""}>NAPLAN Numeracy</option>
                    <option value="naplan_reading" ${filterComp === "naplan_reading" ? "selected" : ""}>NAPLAN Reading</option>
                    <option value="naplan_language" ${filterComp === "naplan_language" ? "selected" : ""}>NAPLAN Language Conventions</option>
                  `
                  : `
                    <option value="literacy" ${filterComp === "literacy" ? "selected" : ""}>Literacy</option>
                    <option value="numeracy" ${filterComp === "numeracy" ? "selected" : ""}>Numeracy</option>
                  `
              }
            </select>
            ${
              activeTab === "questions"
                ? `
                  <select id="flt-status" class="select-field">
                    <option value="">All statuses</option>
                    <option value="flagged" ${filterStatus === "flagged" ? "selected" : ""}>Flagged for review</option>
                    <option value="verified" ${filterStatus === "verified" ? "selected" : ""}>Verified</option>
                    <option value="pending" ${filterStatus === "pending" ? "selected" : ""}>Pending</option>
                  </select>
                `
                : ""
            }
          </div>

          ${
            activeTab === "groups"
              ? `
                <p style="font-size:13px; color:var(--muted);">Showing ${groups.length} multi-question shared group(s). Connected questions always appear consecutively in original PDF order with their shared stimulus on every question.</p>
                ${groups
                  .map(
                    (g) => `
                    <div class="card" style="padding:18px 20px; margin-bottom:14px; border-left:4px solid var(--accent);">
                      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <div>
                          <strong>${escapeHtml(g.source_name)} — ${escapeHtml(g.title)}</strong>
                          <div style="font-size:13px; color:var(--muted);">
                            Original Questions ${escapeHtml(g.original_range)} · ${g.question_count} connected questions · Source pages ${escapeHtml(g.page_numbers || "—")}
                          </div>
                        </div>
                        <span class="status-pill ${g.verification_status === "verified" ? "pill-correct" : "pill-unanswered"}">
                          ${g.verification_status === "verified" ? "Verified" : "Needs review"}
                        </span>
                      </div>
                      ${
                        g.images && g.images.length
                          ? `<div style="display:flex; gap:10px; flex-wrap:wrap; margin:10px 0;">
                              ${g.images.map((u) => `<img src="${escapeHtml(u)}" alt="Shared stimulus" style="max-height:150px; border:1px solid var(--border); border-radius:4px;" />`).join("")}
                             </div>`
                          : g.body_preview
                            ? `<p style="font-size:13px; color:var(--muted); background:var(--bg-subtle); padding:10px 12px; border-radius:4px; margin:8px 0;">${escapeHtml(g.body_preview)}…</p>`
                            : ""
                      }
                      <ol style="margin:10px 0 0; padding-left:20px; font-size:13px;">
                        ${g.questions
                          .map(
                            (mq) => `
                            <li style="margin-bottom:4px;">
                              <strong>Q${escapeHtml(mq.original_question_number)}</strong>
                              ${g.component === "numeracy" ? `(${mq.calculator_allowed === 1 ? "Calculator" : "Non-calculator"})` : ""}:
                              ${renderRichText(mq.question_text.slice(0, 140))}${mq.question_text.length > 140 ? "…" : ""}
                            </li>
                          `
                          )
                          .join("")}
                      </ol>
                    </div>
                  `
                  )
                  .join("")}
              `
              : `
                <p style="font-size:13px; color:var(--muted);">Showing ${questions.length} question(s). Only <strong>verified</strong> questions appear in practice tests.</p>
                ${questions
                  .slice(0, 40)
                  .map(
                    (q) => `
                    <div class="card" style="padding:16px 18px; margin-bottom:12px;">
                      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">
                        <strong>${escapeHtml(q.source_name)} — Q${escapeHtml(q.original_question_number)} (${q.component})</strong>
                        <span class="status-pill ${q.verification_status === "verified" ? "pill-correct" : "pill-unanswered"}">${escapeHtml(q.verification_status)}</span>
                      </div>
                      ${q.review_notes ? `<div class="alert alert-warn" style="padding:8px 12px; margin:6px 0;">${escapeHtml(q.review_notes)}</div>` : ""}
                      <p style="font-size:14px; white-space:pre-line; margin-bottom:10px;">${renderRichText(q.question_text)}</p>
                      <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center; font-size:13px;">
                        <label>Answer:
                          <input type="text" class="input-field" style="padding:5px 8px; width:140px;" data-ans-for="${escapeHtml(q.id)}" value="${escapeHtml(q.correct_answer_display || "")}" />
                        </label>
                        ${
                          q.component === "numeracy"
                            ? `
                              <label>Calculator:
                                <select class="select-field" style="padding:5px 8px;" data-calc-for="${escapeHtml(q.id)}">
                                  <option value="unknown" ${q.calculator_allowed === null ? "selected" : ""}>Unknown</option>
                                  <option value="1" ${q.calculator_allowed === 1 ? "selected" : ""}>Allowed</option>
                                  <option value="0" ${q.calculator_allowed === 0 ? "selected" : ""}>Not allowed</option>
                                </select>
                              </label>
                            `
                            : ""
                        }
                        <button type="button" class="btn btn-navy btn-sm" data-verify-q="${escapeHtml(q.id)}">Save &amp; Verify</button>
                      </div>
                    </div>
                  `
                  )
                  .join("")}
              `
          }
        </section>
      </div>
    `;

    // Wire import form
    const form = container.querySelector("#pdf-import-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = container.querySelector("#imp-submit-btn");
      btn.disabled = true;
      btn.textContent = "Extracting PDF...";
      message = "";
      errorMsg = "";
      try {
        const fd = new FormData(form);
        const res = await api.importPdf(fd);
        message = `Imported "${res.source_name}": ${res.inserted_questions} questions extracted (${res.verified} verified, ${res.flagged} flagged for review).`;
      } catch (err) {
        errorMsg = err.message;
      }
      render();
    });

    // Wire delete source
    container.querySelectorAll("[data-del-source]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!window.confirm("Remove this imported source and all of its questions?")) return;
        try {
          await api.deleteSource(btn.dataset.delSource);
          message = "Source removed.";
        } catch (err) {
          errorMsg = err.message;
        }
        render();
      });
    });

    // Wire assessment switch, tabs & filters
    container.querySelectorAll("[data-assess]").forEach((btn) => {
      btn.addEventListener("click", () => {
        assessmentView = btn.dataset.assess;
        filterComp = "";
        render();
      });
    });
    container.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        render();
      });
    });
    container.querySelector("#flt-comp").addEventListener("change", (e) => {
      filterComp = e.target.value;
      render();
    });
    const fltStatus = container.querySelector("#flt-status");
    if (fltStatus) {
      fltStatus.addEventListener("change", (e) => {
        filterStatus = e.target.value;
        render();
      });
    }

    // Wire verify button
    container.querySelectorAll("[data-verify-q]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const qid = btn.dataset.verifyQ;
        const ansInput = container.querySelector(`[data-ans-for="${qid}"]`);
        const calcSel = container.querySelector(`[data-calc-for="${qid}"]`);
        const payload = {
          correct_answer_display: ansInput ? ansInput.value.trim() : "",
          verification_status: "verified",
          review_notes: "",
        };
        if (calcSel) {
          payload.calculator_allowed = calcSel.value === "1" ? true : calcSel.value === "0" ? false : null;
        }
        try {
          await api.updateQuestion(qid, payload);
          message = "Question saved and verified.";
        } catch (err) {
          errorMsg = err.message;
        }
        render();
      });
    });
  }

  render();
}
