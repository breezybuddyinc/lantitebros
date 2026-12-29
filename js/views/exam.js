/**
 * Realistic Computer-Based LANTITE Exam Interface
 *
 * Strict guarantees:
 * - Never displays correct answers, hints, explanations, or running scores during an active test.
 * - Calculator button is shown ONLY for Numeracy questions with calculator_allowed === true.
 * - Calculator automatically closes when navigating to another question (and cannot be opened on non-calc questions).
 * - Timer counts down from authoritative deadline, survives page refresh, never pauses, and auto-submits at 00:00.
 */
import { api, escapeHtml, formatTimerClock, getComponentDisplayName } from "../api.js";
import { renderMathInHtml, renderRichText } from "../math_render.js";
import { AcerCalculator } from "./calculator.js";

function isQuestionAnswered(q, resp) {
  if (!resp || resp.answer === null || resp.answer === undefined) return false;
  const ans = resp.answer;
  if (q.question_type === "matrix") {
    return Array.isArray(ans) && ans.length === q.options.length && ans.every((v) => v && String(v).trim() !== "");
  }
  if (q.question_type === "multi_input") {
    const fields = (q.input_config && q.input_config.fields) || [];
    return Array.isArray(ans) && ans.length === fields.length && ans.every((v) => v !== null && String(v).trim() !== "");
  }
  return String(ans).trim() !== "";
}

export async function renderExam(container, attemptId, navigate) {
  container.innerHTML = `<div class="page-wrap"><p>Loading practice test...</p></div>`;

  let data;
  try {
    data = await api.getAttempt(attemptId);
  } catch (err) {
    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>Test Not Found</h1>
        <div class="alert alert-error">${escapeHtml(err.message)}</div>
        <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
      </div>
    `;
    return () => {};
  }

  if (data.attempt.status !== "in_progress") {
    navigate(`#/results/${encodeURIComponent(attemptId)}`);
    return () => {};
  }

  const attempt = data.attempt;
  const questions = data.questions;
  const responses = data.responses || {};
  const compLabel = `${getComponentDisplayName(attempt.component)} Practice`;

  // Synchronise client clock offset against server_now so timer stays accurate across refreshes
  const clockOffsetMs = attempt.server_now * 1000 - Date.now();
  const deadlineMs = attempt.deadline * 1000;
  const totalDurationSec = attempt.duration_seconds;

  const idxStorageKey = `lantitebros_idx_${attempt.id}`;
  let savedIdx = 0;
  try {
    const rawIdx = Number(sessionStorage.getItem(idxStorageKey));
    if (Number.isInteger(rawIdx) && rawIdx >= 0 && rawIdx < questions.length) savedIdx = rawIdx;
  } catch (_) {}

  let currentIdx = savedIdx;
  let navigatorOpen = false;
  let submitting = false;
  let timerId = null;

  // Preload all shared stimulus images in the background so navigating groups feels instant
  const preloaded = new Set();
  for (const qItem of questions) {
    if (qItem.passage && Array.isArray(qItem.passage.images)) {
      for (const u of qItem.passage.images) {
        if (!preloaded.has(u)) {
          preloaded.add(u);
          const img = new Image();
          img.src = u;
        }
      }
    }
  }

  const calculator = new AcerCalculator(() => {
    const btn = container.querySelector("#exam-calc-toggle");
    if (btn) btn.classList.remove("open");
  });

  function getRemainingSeconds() {
    const nowServerMs = Date.now() + clockOffsetMs;
    return Math.max(0, Math.ceil((deadlineMs - nowServerMs) / 1000));
  }

  async function saveResponse(qId, patch) {
    const existing = responses[qId] || { answer: null, flagged: false };
    responses[qId] = {
      answer: "answer" in patch ? patch.answer : existing.answer,
      flagged: "flagged" in patch ? patch.flagged : existing.flagged,
    };
    try {
      await api.saveResponse(attempt.id, { question_id: qId, ...patch });
    } catch (err) {
      if (err.data && err.data.expired) {
        await finalizeAndGo("expired");
      }
    }
  }

  async function finalizeAndGo(reason) {
    if (submitting) return;
    submitting = true;
    cleanup();
    try {
      await api.submitAttempt(attempt.id, reason);
    } catch (_) {
      // Even if already finalized, proceed to results
    }
    navigate(`#/results/${encodeURIComponent(attempt.id)}`);
  }

  function showFinishModal() {
    const answeredCount = questions.filter((q) => isQuestionAnswered(q, responses[q.id])).length;
    const unansweredCount = questions.length - answeredCount;
    const modalRoot = document.getElementById("modal-root");
    modalRoot.innerHTML = `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="finish-modal-title">
        <div class="modal-box">
          <h2 id="finish-modal-title">Finish Test?</h2>
          <p>You have answered <strong>${answeredCount} of ${questions.length}</strong> questions.</p>
          ${
            unansweredCount > 0
              ? `<p>${unansweredCount} ${unansweredCount === 1 ? "question is" : "questions are"} unanswered.</p>`
              : `<p>All questions have been answered.</p>`
          }
          <p style="color: var(--muted); font-size: 14px;">Your answers cannot be changed after submission.</p>
          <div class="modal-actions">
            <button type="button" class="btn btn-secondary" id="modal-return-btn">Return to Test</button>
            <button type="button" class="btn btn-navy" id="modal-submit-btn">Submit Test</button>
          </div>
        </div>
      </div>
    `;
    modalRoot.querySelector("#modal-return-btn").addEventListener("click", () => {
      modalRoot.innerHTML = "";
    });
    modalRoot.querySelector("#modal-submit-btn").addEventListener("click", async (e) => {
      e.target.disabled = true;
      e.target.textContent = "Submitting...";
      modalRoot.innerHTML = "";
      await finalizeAndGo("completed");
    });
  }

  function goToQuestion(nextIdx) {
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    // Always close calculator when moving between questions (strict ACER & non-calc rule)
    calculator.close();
    navigatorOpen = false;
    const prevQ = questions[currentIdx];
    const nextQ = questions[nextIdx];
    const sameGroup = Boolean(prevQ && nextQ && prevQ.group_id && prevQ.group_id === nextQ.group_id);
    const leftScrollEl = sameGroup ? container.querySelector(".exam-left-scroll") : null;
    const savedLeftScrollTop = leftScrollEl ? leftScrollEl.scrollTop : 0;

    currentIdx = nextIdx;
    try {
      sessionStorage.setItem(idxStorageKey, String(currentIdx));
    } catch (_) {}
    renderScreen();

    // Preserve left stimulus scroll position cleanly when moving within the same shared group
    if (sameGroup && savedLeftScrollTop > 0) {
      const newLeftScrollEl = container.querySelector(".exam-left-scroll");
      if (newLeftScrollEl) newLeftScrollEl.scrollTop = savedLeftScrollTop;
    }
  }

  function renderAnswerControls(q, resp) {
    const curAns = resp ? resp.answer : null;

    if (q.question_type === "mcq") {
      return `
        <div class="mcq-list" role="radiogroup" aria-label="Answer choices">
          ${q.options
            .map((opt) => {
              const sel = curAns === opt.label;
              return `
                <button type="button"
                  class="mcq-option ${sel ? "selected" : ""}"
                  role="radio"
                  aria-checked="${sel ? "true" : "false"}"
                  data-mcq="${escapeHtml(opt.label)}">
                  <span class="mcq-letter">${escapeHtml(opt.label)}</span>
                  <span>${renderRichText(opt.text)}</span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    }

    if (q.question_type === "matrix") {
      const rows = q.options || [];
      const choices = rows[0] ? rows[0].choices : [];
      const curArr = Array.isArray(curAns) ? curAns : rows.map(() => "");
      return `
        <table class="matrix-table">
          <thead>
            <tr>
              <th>Statement</th>
              ${choices.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((row, rIdx) => {
                const chosen = curArr[rIdx] || "";
                return `
                  <tr>
                    <td>${renderRichText(row.statement)}</td>
                    ${row.choices
                      .map((c) => {
                        const sel = chosen === c.value;
                        return `
                          <td class="matrix-choice-cell">
                            <button type="button"
                              class="matrix-btn ${sel ? "selected" : ""}"
                              aria-pressed="${sel ? "true" : "false"}"
                              data-matrix-row="${rIdx}"
                              data-matrix-val="${escapeHtml(c.value)}">
                              ${escapeHtml(c.label)}
                            </button>
                          </td>
                        `;
                      })
                      .join("")}
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      `;
    }

    if (q.question_type === "multi_input") {
      const fields = (q.input_config && q.input_config.fields) || [{ label: "Part 1" }, { label: "Part 2" }];
      const curArr = Array.isArray(curAns) ? curAns : fields.map(() => "");
      return `
        <div style="display:flex; flex-direction:column; gap:12px;">
          ${fields
            .map(
              (f, idx) => `
              <div>
                <label for="multi-in-${idx}" style="display:block; font-size:13px; font-weight:700; margin-bottom:4px;">${escapeHtml(f.label || `Part ${idx + 1}`)}</label>
                <div class="numeric-input-wrap">
                  ${f.prefix ? `<span class="numeric-affix">${escapeHtml(f.prefix)}</span>` : ""}
                  <input id="multi-in-${idx}" type="text" inputmode="decimal" class="exam-text-input"
                    data-multi-idx="${idx}" value="${escapeHtml(curArr[idx] || "")}" placeholder="Type your answer" />
                  ${f.suffix ? `<span class="numeric-affix">${escapeHtml(f.suffix)}</span>` : ""}
                </div>
              </div>
            `
            )
            .join("")}
          <p class="exam-input-hint">Enter numbers only. Do not include units or symbols.</p>
        </div>
      `;
    }

    // Numeric or Text input
    const cfg = q.input_config || {};
    const isNum = q.question_type === "numeric";
    return `
      <div>
        <div class="numeric-input-wrap">
          ${cfg.prefix ? `<span class="numeric-affix">${escapeHtml(cfg.prefix)}</span>` : ""}
          <input
            id="exam-single-input"
            type="text"
            ${isNum ? 'inputmode="decimal"' : ""}
            class="exam-text-input ${isNum ? "" : "text-mode"}"
            value="${escapeHtml(curAns ?? "")}"
            placeholder="${escapeHtml(cfg.placeholder || "Type your answer")}"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
          />
          ${cfg.suffix ? `<span class="numeric-affix">${escapeHtml(cfg.suffix)}</span>` : ""}
        </div>
        <p class="exam-input-hint">
          ${isNum ? "Enter numbers only. Do not include units or symbols." : "Type your answer carefully in the box above."}
        </p>
      </div>
    `;
  }

  function renderScreen() {
    const q = questions[currentIdx];
    const resp = responses[q.id] || { answer: null, flagged: false };
    const hasPassage = Boolean(
      q.passage &&
        ((q.passage.body_text && q.passage.body_text.trim()) || (q.passage.images && q.passage.images.length > 0))
    );
    const calcAllowed =
      (attempt.component === "numeracy" || attempt.component === "naplan_numeracy") &&
      attempt.numeracy_mode !== "non_calculator_only" &&
      q.calculator_allowed === true;
    const remSec = getRemainingSeconds();

    // Ensure calculator cannot remain open on non-calc questions
    if (!calcAllowed && calculator.isOpen) {
      calculator.close();
    }

    const showWarn5 = totalDurationSec > 420 && remSec <= 300 && remSec > 60;
    const showWarn1 = totalDurationSec > 120 && remSec <= 60 && remSec > 0;

    container.innerHTML = `
      <div class="exam-shell">
        <header class="exam-header">
          <div class="exam-brand">
            <svg width="24" height="24" viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="33" height="33" rx="8" fill="#1898b0" stroke="#4cc9e0" stroke-width="1.5" />
              <path d="M11 10V24H21" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M18.5 16.5L21.5 19.5L27 12.5" stroke="#102a50" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span><strong>lantite</strong><span class="exam-brand-accent">bros</span></span>
            <span class="exam-comp-label">${compLabel}</span>
          </div>

          <div class="exam-progress-center">Question ${currentIdx + 1} of ${questions.length}</div>

          <div class="exam-controls-right">
            ${
              calcAllowed
                ? `<button type="button" id="exam-calc-toggle" class="exam-calc-btn ${calculator.isOpen ? "open" : ""}">Calculator</button>`
                : ""
            }
            <button type="button" id="exam-nav-toggle" class="exam-nav-btn">Navigator</button>
            <div class="exam-timer-box" aria-live="off">
              <span class="exam-timer-label">TIME REMAINING</span>
              <span class="exam-timer-value ${remSec <= 60 ? "warning" : ""}" id="exam-timer-clock">${formatTimerClock(remSec)}</span>
            </div>
          </div>
        </header>

        <div id="exam-warning-strip" class="exam-time-warning" style="display: ${showWarn5 || showWarn1 ? "block" : "none"};">
          ${showWarn1 ? "Less than 1 minute remaining." : showWarn5 ? "5 minutes remaining." : ""}
        </div>

        <div class="exam-body ${hasPassage ? "" : "single-pane"}">
          ${
            hasPassage
              ? `
                <aside class="exam-left-pane" aria-label="Reading passage or stimulus">
                  <div class="exam-left-scroll">
                    ${
                      q.group_range && q.group_range.size >= 2
                        ? `<div class="group-info-banner">Use the following information for Questions ${q.group_range.start}&ndash;${q.group_range.end}.</div>`
                        : ""
                    }
                    <h2 class="stimulus-title">${escapeHtml(q.passage.title)}</h2>
                    ${
                      q.passage.images && q.passage.images.length
                        ? q.passage.images
                            .map(
                              (url) =>
                                `<img src="${escapeHtml(url)}" alt="Stimulus diagram or table for ${escapeHtml(q.passage.title)}" class="stimulus-image" data-zoom-src="${escapeHtml(url)}" />`
                            )
                            .join("") + `<div class="stimulus-zoom-hint">Click or tap image to enlarge</div>`
                        : ""
                    }
                    ${
                      q.passage.body_html && (!q.passage.images || q.passage.images.length === 0 || attempt.component === "literacy")
                        ? `<div class="stimulus-body">${renderMathInHtml(q.passage.body_html)}</div>`
                        : ""
                    }
                  </div>
                  <div class="exam-left-footer">${escapeHtml(q.source_name)}</div>
                </aside>
              `
              : ""
          }

          <section class="exam-right-pane" aria-label="Question">
            <div class="exam-right-scroll">
              <div class="exam-q-meta-row">
                <span>Question ${currentIdx + 1} of ${questions.length}</span>
                <button type="button" id="exam-flag-btn" class="flag-btn ${resp.flagged ? "flagged" : ""}">
                  ${resp.flagged ? "Flagged for review" : "Flag for review"}
                </button>
              </div>

              <div class="exam-q-text">${renderRichText(q.question_text)}</div>

              ${
                q.images && q.images.length
                  ? q.images
                      .map((url) => `<img src="${escapeHtml(url)}" alt="Question diagram" class="stimulus-image" data-zoom-src="${escapeHtml(url)}" />`)
                      .join("") + `<div class="stimulus-zoom-hint">Click or tap image to enlarge</div>`
                  : ""
              }

              ${renderAnswerControls(q, resp)}
            </div>

            <footer class="exam-right-footer">
              <button type="button" id="exam-prev-btn" class="btn btn-secondary" ${currentIdx === 0 ? "disabled" : ""}>
                Previous
              </button>
              <div class="exam-footer-right-group">
                ${
                  currentIdx < questions.length - 1
                    ? `<button type="button" id="exam-finish-btn" class="btn btn-secondary">Finish Test</button>
                       <button type="button" id="exam-next-btn" class="btn btn-navy">Next</button>`
                    : `<button type="button" id="exam-next-finish-btn" class="btn btn-navy">Finish Test</button>`
                }
              </div>
            </footer>
          </section>
        </div>

        ${navigatorOpen ? renderNavigatorPopover() : ""}
      </div>
    `;

    wireExamEvents(q, calcAllowed);
  }

  function renderNavigatorPopover() {
    return `
      <div class="navigator-popover" role="dialog" aria-label="Question navigator">
        <div class="navigator-header">
          <h4>Question Navigator</h4>
          <button type="button" class="btn btn-secondary btn-sm" id="nav-close-btn">Close</button>
        </div>
        <div class="navigator-legend">
          <span><span class="legend-swatch answered"></span>Answered</span>
          <span><span class="legend-swatch"></span>Unanswered</span>
          <span><span class="legend-swatch flagged"></span>Flagged</span>
          <span><span class="legend-swatch current"></span>Current</span>
        </div>
        <div class="navigator-grid">
          ${questions
            .map((qItem, idx) => {
              const r = responses[qItem.id];
              const ans = isQuestionAnswered(qItem, r);
              const flg = r && r.flagged;
              const cur = idx === currentIdx;
              return `
                <button type="button"
                  class="nav-q-btn ${ans ? "answered" : ""} ${flg ? "flagged" : ""} ${cur ? "current" : ""}"
                  data-jump-idx="${idx}"
                  aria-label="Question ${idx + 1}${ans ? ", answered" : ", unanswered"}${flg ? ", flagged" : ""}">
                  ${idx + 1}
                </button>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  function wireExamEvents(q, calcAllowed) {
    // Image click-to-zoom lightbox (preserves timer and answers)
    container.querySelectorAll("[data-zoom-src]").forEach((imgEl) => {
      imgEl.addEventListener("click", () => {
        const modalRoot = document.getElementById("modal-root");
        const src = imgEl.dataset.zoomSrc;
        modalRoot.innerHTML = `
          <div class="zoom-lightbox" role="dialog" aria-modal="true" aria-label="Enlarged diagram view">
            <div class="zoom-lightbox-bar">
              <span>Enlarged stimulus view</span>
              <button type="button" class="btn btn-primary btn-sm" id="zoom-close-btn">Close</button>
            </div>
            <div class="zoom-lightbox-scroll">
              <img src="${escapeHtml(src)}" alt="Enlarged stimulus" />
            </div>
          </div>
        `;
        const closeZoom = () => { modalRoot.innerHTML = ""; };
        modalRoot.querySelector("#zoom-close-btn").addEventListener("click", closeZoom);
        modalRoot.querySelector(".zoom-lightbox").addEventListener("click", (e) => {
          if (e.target.classList.contains("zoom-lightbox")) closeZoom();
        });
      });
    });

    // Calculator toggle (ONLY exists in DOM when calcAllowed === true)
    const calcBtn = container.querySelector("#exam-calc-toggle");
    if (calcBtn && calcAllowed) {
      calcBtn.addEventListener("click", () => {
        if (navigatorOpen) {
          navigatorOpen = false;
          renderScreen();
        }
        calculator.toggle();
        const freshBtn = container.querySelector("#exam-calc-toggle");
        if (freshBtn) freshBtn.classList.toggle("open", calculator.isOpen);
      });
    }

    // Navigator toggle (auto-closes calculator so they never overlap)
    container.querySelector("#exam-nav-toggle").addEventListener("click", () => {
      if (!navigatorOpen && calculator.isOpen) {
        calculator.close();
      }
      navigatorOpen = !navigatorOpen;
      renderScreen();
    });

    if (navigatorOpen) {
      const closeBtn = container.querySelector("#nav-close-btn");
      if (closeBtn) {
        closeBtn.addEventListener("click", () => {
          navigatorOpen = false;
          renderScreen();
        });
      }
      container.querySelectorAll("[data-jump-idx]").forEach((btn) => {
        btn.addEventListener("click", () => goToQuestion(Number(btn.dataset.jumpIdx)));
      });
    }

    // Flag toggle
    container.querySelector("#exam-flag-btn").addEventListener("click", async () => {
      const cur = responses[q.id] || { answer: null, flagged: false };
      await saveResponse(q.id, { flagged: !cur.flagged });
      renderScreen();
    });

    // Previous / Next / Finish
    container.querySelector("#exam-prev-btn").addEventListener("click", () => goToQuestion(currentIdx - 1));
    const nextBtn = container.querySelector("#exam-next-btn");
    if (nextBtn) nextBtn.addEventListener("click", () => goToQuestion(currentIdx + 1));
    const finishBtn = container.querySelector("#exam-finish-btn");
    if (finishBtn) finishBtn.addEventListener("click", showFinishModal);
    const nextFinishBtn = container.querySelector("#exam-next-finish-btn");
    if (nextFinishBtn) nextFinishBtn.addEventListener("click", showFinishModal);

    // MCQ selection
    container.querySelectorAll("[data-mcq]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const val = btn.dataset.mcq;
        await saveResponse(q.id, { answer: val });
        renderScreen();
      });
    });

    // Matrix selection
    container.querySelectorAll("[data-matrix-row]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const rIdx = Number(btn.dataset.matrixRow);
        const val = btn.dataset.matrixVal;
        const prev = responses[q.id] && Array.isArray(responses[q.id].answer)
          ? [...responses[q.id].answer]
          : q.options.map(() => "");
        prev[rIdx] = val;
        await saveResponse(q.id, { answer: prev });
        renderScreen();
      });
    });

    // Single numeric / text input
    const singleInput = container.querySelector("#exam-single-input");
    if (singleInput) {
      let debounce = null;
      singleInput.addEventListener("input", () => {
        const val = singleInput.value;
        const existing = responses[q.id] || { answer: null, flagged: false };
        responses[q.id] = { ...existing, answer: val };
        clearTimeout(debounce);
        debounce = setTimeout(() => saveResponse(q.id, { answer: val }), 250);
      });
      singleInput.addEventListener("blur", () => {
        saveResponse(q.id, { answer: singleInput.value });
      });
    }

    // Multi-input
    const multiInputs = container.querySelectorAll("[data-multi-idx]");
    if (multiInputs.length) {
      let debounce = null;
      const collect = () => Array.from(multiInputs).map((el) => el.value);
      multiInputs.forEach((el) => {
        el.addEventListener("input", () => {
          const vals = collect();
          const existing = responses[q.id] || { answer: null, flagged: false };
          responses[q.id] = { ...existing, answer: vals };
          clearTimeout(debounce);
          debounce = setTimeout(() => saveResponse(q.id, { answer: vals }), 250);
        });
        el.addEventListener("blur", () => saveResponse(q.id, { answer: collect() }));
      });
    }
  }

  function tickTimer() {
    const rem = getRemainingSeconds();
    const clockEl = container.querySelector("#exam-timer-clock");
    if (clockEl) {
      clockEl.textContent = formatTimerClock(rem);
      clockEl.classList.toggle("warning", rem <= 60);
    }
    const warnEl = container.querySelector("#exam-warning-strip");
    if (warnEl) {
      if (totalDurationSec > 120 && rem <= 60 && rem > 0) {
        warnEl.style.display = "block";
        warnEl.textContent = "Less than 1 minute remaining.";
      } else if (totalDurationSec > 420 && rem <= 300 && rem > 60) {
        warnEl.style.display = "block";
        warnEl.textContent = "5 minutes remaining.";
      } else {
        warnEl.style.display = "none";
      }
    }
    if (rem <= 0) {
      finalizeAndGo("expired");
    }
  }

  function cleanup() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    calculator.close();
    const modalRoot = document.getElementById("modal-root");
    if (modalRoot) modalRoot.innerHTML = "";
  }

  renderScreen();
  timerId = setInterval(tickTimer, 1000);
  return cleanup;
}
