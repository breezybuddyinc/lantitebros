/** Read-only Answer Review page with All / Correct / Incorrect / Unanswered filters. */
import { api, escapeHtml, getComponentDisplayName } from "../api.js";
import { renderMathInHtml, renderRichText } from "../math_render.js";

function formatUserAnswer(item) {
  const ans = item.user_answer;
  if (ans === null || ans === undefined || ans === "") return "Unanswered";
  if (Array.isArray(ans)) {
    const cleaned = ans.map((x) => (x === null || x === undefined || String(x).trim() === "" ? "—" : String(x)));
    if (cleaned.every((x) => x === "—")) return "Unanswered";
    return cleaned.join(", ");
  }
  return String(ans);
}

export async function renderReview(container, attemptId) {
  container.innerHTML = `<div class="page-wrap narrow"><p>Loading answer review...</p></div>`;

  let data;
  try {
    data = await api.getReview(attemptId);
  } catch (err) {
    container.innerHTML = `
      <div class="page-wrap narrow">
        <h1>Answer Review</h1>
        <div class="alert alert-error">${escapeHtml(err.message)}</div>
        <a href="#/" class="btn btn-secondary">Back to Dashboard</a>
      </div>
    `;
    return;
  }

  const att = data.attempt;
  const items = data.items || [];
  let activeFilter = "all";

  function render() {
    const filtered = activeFilter === "all" ? items : items.filter((it) => it.status === activeFilter);
    const counts = {
      all: items.length,
      correct: items.filter((i) => i.status === "correct").length,
      incorrect: items.filter((i) => i.status === "incorrect").length,
      unanswered: items.filter((i) => i.status === "unanswered").length,
    };

    container.innerHTML = `
      <div class="page-wrap narrow">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <h1>Answer Review</h1>
            <p class="page-subtitle" style="margin-bottom:0;">
              ${escapeHtml(getComponentDisplayName(att.component))} — Score: ${att.correct_count}/${att.question_count} (${att.percentage}%)
            </p>
          </div>
          <div style="display:flex; gap:10px;">
            <a href="#/results/${encodeURIComponent(att.id)}" class="btn btn-secondary btn-sm">Back to Results</a>
            <a href="#/" class="btn btn-secondary btn-sm">Dashboard</a>
          </div>
        </div>

        <div class="filter-bar" role="group" aria-label="Filter reviewed questions">
          ${["all", "correct", "incorrect", "unanswered"]
            .map((key) => {
              const label = key.charAt(0).toUpperCase() + key.slice(1);
              return `
                <button type="button" class="filter-btn ${activeFilter === key ? "active" : ""}" data-filter="${key}">
                  ${label} (${counts[key]})
                </button>
              `;
            })
            .join("")}
        </div>

        ${
          filtered.length === 0
            ? `<div class="alert">No questions match this filter.</div>`
            : filtered
                .map((item) => {
                  const statusLabel =
                    item.status === "correct"
                      ? "Correct"
                      : item.status === "unanswered"
                        ? "Unanswered"
                        : "Incorrect";
                  const pillClass =
                    item.status === "correct"
                      ? "pill-correct"
                      : item.status === "unanswered"
                        ? "pill-unanswered"
                        : "pill-incorrect";

                  return `
                    <article class="review-card status-${item.status}">
                      <div class="review-head">
                        <strong>Question ${item.index} of ${att.question_count}${item.sub_domain ? ` · ${escapeHtml(item.sub_domain)}` : ""}</strong>
                        <span class="status-pill ${pillClass}">${statusLabel}</span>
                      </div>

                      ${
                        item.passage
                          ? `
                            <details style="margin-bottom:12px; border:1px solid var(--border-light); border-radius:4px; padding:10px 12px; background:var(--bg-subtle);">
                              <summary style="cursor:pointer; font-weight:700; font-size:13px; color:var(--teal);">
                                View passage / stimulus: ${escapeHtml(item.passage.title)}
                              </summary>
                              <div style="margin-top:10px;">
                                ${
                                  item.passage.images && item.passage.images.length
                                    ? item.passage.images
                                        .map((u) => `<img src="${escapeHtml(u)}" alt="Stimulus" class="stimulus-image" />`)
                                        .join("")
                                    : ""
                                }
                                ${
                                  item.passage.body_html
                                    ? `<div class="stimulus-body" style="font-size:14px;">${renderMathInHtml(item.passage.body_html)}</div>`
                                    : ""
                                }
                              </div>
                            </details>
                          `
                          : ""
                      }

                      <div style="white-space:pre-line; margin-bottom:12px;">${renderRichText(item.question_text)}</div>

                      ${
                        item.question_type === "mcq" && item.options && item.options.length
                          ? `
                            <ul style="list-style:none; padding:0; margin:0 0 12px; font-size:14px;">
                              ${item.options
                                .map((opt) => {
                                  const isCorr = String(item.correct_answer || "").toUpperCase() === opt.label;
                                  const isUser = String(item.user_answer || "").toUpperCase() === opt.label;
                                  let style = "padding:8px 10px; border:1px solid #e2e5e9; border-radius:4px; margin-bottom:5px;";
                                  if (isCorr) style += " background:#dcfce7; border-color:#86efac;";
                                  else if (isUser && !isCorr) style += " background:#fee2e2; border-color:#fca5a5;";
                                  return `<li style="${style}"><strong>${escapeHtml(opt.label)}.</strong> ${renderRichText(opt.text)}</li>`;
                                })
                                .join("")}
                            </ul>
                          `
                          : ""
                      }

                      ${
                        item.question_type === "matrix" && item.options && item.options.length
                          ? `
                            <ul style="padding-left:18px; margin:0 0 12px; font-size:14px;">
                              ${item.options.map((r) => `<li>${renderRichText(r.statement)}</li>`).join("")}
                            </ul>
                          `
                          : ""
                      }

                      <div class="review-answers-row">
                        <div><strong>Your answer:</strong> ${escapeHtml(formatUserAnswer(item))}</div>
                        <div><strong>Correct answer:</strong> ${renderRichText(item.correct_answer_display || "Not supplied")}</div>
                      </div>

                      <div class="review-explanation">
                        <strong>Explanation:</strong>
                        <p style="margin:6px 0 0; white-space:pre-line;">
                          ${item.explanation ? renderRichText(item.explanation) : "<strong>No worked solution supplied.</strong>"}
                        </p>
                      </div>

                      <div class="review-meta">
                        Source: ${escapeHtml(item.source_reference)}
                        ${item.component === "numeracy" ? ` · Calculator: ${item.calculator_allowed ? "Allowed" : "Not allowed"}` : ""}
                      </div>
                    </article>
                  `;
                })
                .join("")
        }
      </div>
    `;

    container.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.dataset.filter;
        render();
      });
    });
  }

  render();
}
