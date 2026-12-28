/**
 * Static Vercel-ready client backend for lantitebros.
 * Uses bundled /data/bank.json (active exam data) and /data/solutions.json (loaded ONLY
 * after submission/review), with localStorage persistence for attempts, responses, and
 * user-imported questions.
 */

const LS_ATTEMPTS = "lantitebros_attempts_v1";
const LS_RESPONSES = "lantitebros_responses_v1";
const LS_CUSTOM_BANK = "lantitebros_custom_bank_v1";

let _bankCache = null;
let _solutionsCache = null;

async function loadBaseBank() {
  if (!_bankCache) {
    const res = await fetch("/data/bank.json");
    if (!res.ok) throw new Error("Failed to load question bank.");
    _bankCache = await res.json();
  }
  return _bankCache;
}

async function loadBaseSolutions() {
  if (!_solutionsCache) {
    const res = await fetch("/data/solutions.json");
    if (!res.ok) throw new Error("Failed to load solutions.");
    _solutionsCache = await res.json();
  }
  return _solutionsCache;
}

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeLS(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function getCustomBank() {
  return readLS(LS_CUSTOM_BANK, { sources: [], passages: {}, questions: [], solutions: {}, deletedSourceIds: [], patches: {} });
}

async function getMergedBank() {
  const base = await loadBaseBank();
  const custom = getCustomBank();
  const deleted = new Set(custom.deletedSourceIds || []);
  const patches = custom.patches || {};

  const sources = [...base.sources, ...(custom.sources || [])].filter((s) => !deleted.has(s.id));
  const passages = { ...base.passages, ...(custom.passages || {}) };
  const questions = [...base.questions, ...(custom.questions || [])]
    .filter((q) => !deleted.has(q.source_id))
    .map((q) => (patches[q.id] ? { ...q, ...patches[q.id] } : q));

  return { sources, passages, questions };
}

async function getMergedSolutions() {
  const base = await loadBaseSolutions();
  const custom = getCustomBank();
  return { ...base, ...(custom.solutions || {}) };
}

function normStr(val) {
  if (val === null || val === undefined) return "";
  return String(val).trim().replace(/\s+/g, " ").toLowerCase();
}

function parseNumber(val) {
  if (val === null || val === undefined) return null;
  let s = String(val).trim().replace(/[, ]+/g, "");
  s = s.replace(/^[$£€]/, "").replace(/%$/, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isAnsweredVal(qType, ans) {
  if (ans === null || ans === undefined) return false;
  if (qType === "mcq" || qType === "numeric" || qType === "text") {
    return String(ans).trim() !== "";
  }
  if (Array.isArray(ans)) {
    return ans.some((x) => x !== null && x !== undefined && String(x).trim() !== "");
  }
  return false;
}

function evaluateResponse(qType, userAns, correctAns) {
  if (!isAnsweredVal(qType, userAns)) return ["unanswered", false];
  if (correctAns === null || correctAns === undefined) return ["incorrect", false];

  if (qType === "mcq") {
    const u = normStr(userAns);
    const list = Array.isArray(correctAns) ? correctAns : [correctAns];
    const ok = list.some((c) => normStr(c) === u);
    return [ok ? "correct" : "incorrect", ok];
  }
  if (qType === "numeric") {
    const list = Array.isArray(correctAns) ? correctAns : [correctAns];
    const uStr = normStr(userAns);
    const uNum = parseNumber(userAns);
    for (const cand of list) {
      if (uStr === normStr(cand)) return ["correct", true];
      const cNum = parseNumber(cand);
      if (uNum !== null && cNum !== null && Math.abs(uNum - cNum) <= 1e-6) return ["correct", true];
    }
    return ["incorrect", false];
  }
  if (qType === "text") {
    const list = Array.isArray(correctAns) ? correctAns : [correctAns];
    const uStr = normStr(userAns);
    const ok = list.some((c) => normStr(c) === uStr);
    return [ok ? "correct" : "incorrect", ok];
  }
  if (qType === "matrix") {
    const exp = Array.isArray(correctAns) ? correctAns : [];
    if (!Array.isArray(userAns) || userAns.length !== exp.length) return ["incorrect", false];
    for (let i = 0; i < exp.length; i++) {
      if (normStr(userAns[i]) !== normStr(exp[i])) return ["incorrect", false];
    }
    return ["correct", true];
  }
  if (qType === "multi_input") {
    const exp = Array.isArray(correctAns) ? correctAns : [];
    if (!Array.isArray(userAns) || userAns.length !== exp.length) return ["incorrect", false];
    for (let i = 0; i < exp.length; i++) {
      if (normStr(userAns[i]) === normStr(exp[i])) continue;
      const uNum = parseNumber(userAns[i]);
      const cNum = parseNumber(exp[i]);
      if (uNum !== null && cNum !== null && Math.abs(uNum - cNum) <= 1e-6) continue;
      return ["incorrect", false];
    }
    return ["correct", true];
  }
  return ["incorrect", false];
}

function estimatePracticeBand(component, correctCount, totalQuestions) {
  if (totalQuestions <= 0) {
    return {
      supported: false,
      is_unofficial: true,
      label: "Not available",
      note: "An official LANTITE band cannot be determined from this practice score.",
    };
  }
  const pct = (correctCount / totalQuestions) * 100;
  if (totalQuestions === 65) {
    const isLit = component === "literacy";
    const aroundMin = isLit ? 37 : 38;
    let label, band_hint;
    if (correctCount >= 50) {
      label = "Indicative of achievement above the standard (Unofficial)";
      band_hint = "Unofficial guide: Band 2–3 range";
    } else if (correctCount >= aroundMin) {
      label = "Indicative of achievement around the standard (Unofficial)";
      band_hint = "Unofficial guide: Around Band 2 threshold";
    } else {
      label = "Indicative of achievement below the standard (Unofficial)";
      band_hint = "Unofficial guide: Band 1 range";
    }
    const ref = isLit
      ? "Based on ACER 2019 Literacy Practice Test Score Equivalence Table (0–36 below, 37–49 around, 50–65 above)."
      : "Based on ACER 2019 Numeracy Practice Test Score Equivalence Table (0–37 below, 38–49 around, 50–65 above).";
    return {
      supported: true,
      is_unofficial: true,
      label,
      band_hint,
      note: `${ref} This is an unofficial practice guide only — official LANTITE results use scaled scores under supervised test conditions.`,
    };
  }
  return {
    supported: false,
    is_unofficial: true,
    label: "Unofficial — full 65-question test required for score equivalence",
    note: `You scored ${pct.toFixed(1)}% on this ${totalQuestions}-question custom practice test. An official LANTITE band cannot be determined from a shortened practice test. For an unofficial indicative guide based on ACER's 2019 Score Equivalence Table, complete a full-length 65-question practice test.`,
  };
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function finalizeAttemptLocal(attemptId, reason = "completed") {
  const attempts = readLS(LS_ATTEMPTS, {});
  const att = attempts[attemptId];
  if (!att) throw new Error("Attempt not found.");
  if (att.status === "completed" || att.status === "expired") return att;

  const bank = await getMergedBank();
  const solutions = await getMergedSolutions();
  const qMap = new Map(bank.questions.map((q) => [q.id, q]));
  const allResps = readLS(LS_RESPONSES, {});
  const respMap = allResps[attemptId] || {};

  const nowSec = Math.floor(Date.now() / 1000);
  const endSec = reason === "expired" ? Math.min(nowSec, att.deadline) : nowSec;
  const timeUsed = Math.max(0, Math.min(att.duration_seconds, endSec - att.start_time));

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  const subdomains = {};

  for (const qid of att.question_ids) {
    const q = qMap.get(qid);
    if (!q) continue;
    const r = respMap[qid];
    const userAns = r ? r.answer : null;
    const sol = solutions[qid];
    const [status, isOk] = evaluateResponse(q.question_type, userAns, sol ? sol.correct_answer : null);
    if (status === "correct") correctCount++;
    else if (status === "unanswered") unansweredCount++;
    else incorrectCount++;

    const sd = q.sub_domain || (att.component === "literacy" ? "Reading / Writing" : "General Numeracy");
    if (!subdomains[sd]) subdomains[sd] = { correct: 0, total: 0 };
    subdomains[sd].total++;
    if (isOk) subdomains[sd].correct++;
  }

  const total = att.question_ids.length;
  const percentage = total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0;

  att.status = reason === "expired" ? "expired" : "completed";
  att.end_time = endSec;
  att.time_used_seconds = timeUsed;
  att.correct_count = correctCount;
  att.incorrect_count = incorrectCount;
  att.unanswered_count = unansweredCount;
  att.percentage = percentage;
  att.band_estimate = estimatePracticeBand(att.component, correctCount, total);
  att.subdomain_breakdown = subdomains;

  attempts[attemptId] = att;
  writeLS(LS_ATTEMPTS, attempts);
  return att;
}

export const api = {
  async getBankSummary() {
    const bank = await getMergedBank();
    const counts = {};
    for (const comp of ["literacy", "numeracy"]) {
      const qs = bank.questions.filter((q) => q.component === comp);
      const verified = qs.filter((q) => q.verification_status === "verified");
      counts[comp] = {
        total: qs.length,
        verified: verified.length,
        pending: qs.filter((q) => q.verification_status === "pending").length,
        flagged: qs.filter((q) => q.verification_status === "flagged").length,
        calc_allowed: verified.filter((q) => q.calculator_allowed === true).length,
        calc_disallowed: verified.filter((q) => q.calculator_allowed === false).length,
      };
    }
    const sources = bank.sources.map((s) => {
      const qs = bank.questions.filter((q) => q.source_id === s.id);
      return {
        ...s,
        total_count: qs.length,
        verified_count: qs.filter((q) => q.verification_status === "verified").length,
        lit_verified: qs.filter((q) => q.component === "literacy" && q.verification_status === "verified").length,
        num_verified: qs.filter((q) => q.component === "numeracy" && q.verification_status === "verified").length,
      };
    });
    return { counts, sources };
  },

  async listAttempts() {
    const attempts = Object.values(readLS(LS_ATTEMPTS, {}));
    attempts.sort((a, b) => (b.start_time || 0) - (a.start_time || 0));
    return { attempts };
  },

  async createAttempt({ component, question_count, source_id = null, prefer_unattempted = false }) {
    const n = Number(question_count);
    if (!Number.isInteger(n) || n < 1 || n > 65) {
      throw new Error("Please choose a whole number of questions between 1 and 65.");
    }
    const bank = await getMergedBank();
    let pool = bank.questions.filter((q) => {
      if (q.component !== component || q.verification_status !== "verified") return false;
      if (component === "numeracy" && q.calculator_allowed !== true && q.calculator_allowed !== false) return false;
      if (source_id && q.source_id !== source_id) return false;
      return true;
    });

    const compLabel = component === "literacy" ? "Literacy" : "Numeracy";
    if (pool.length === 0) {
      throw new Error(`No verified ${compLabel} questions are currently available.`);
    }
    if (n > pool.length) {
      throw new Error(`Only ${pool.length} verified ${compLabel} questions are currently available. Choose up to ${pool.length} questions.`);
    }

    let selectedRows = [];
    if (source_id) {
      pool.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      selectedRows = pool.slice(0, n);
    } else {
      const attemptedSet = new Set();
      if (prefer_unattempted) {
        for (const a of Object.values(readLS(LS_ATTEMPTS, {}))) {
          if (a.component === component && Array.isArray(a.question_ids)) {
            a.question_ids.forEach((id) => attemptedSet.add(id));
          }
        }
      }
      const groupMap = new Map();
      for (const q of pool) {
        const key = q.passage_id ? `p:${q.passage_id}` : `q:${q.id}`;
        if (!groupMap.has(key)) groupMap.set(key, []);
        groupMap.get(key).push(q);
      }
      let groups = Array.from(groupMap.values());
      groups.forEach((g) => g.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)));

      if (prefer_unattempted) {
        const unatt = shuffleInPlace(groups.filter((g) => g.some((q) => !attemptedSet.has(q.id))));
        const att = shuffleInPlace(groups.filter((g) => g.every((q) => attemptedSet.has(q.id))));
        groups = [...unatt, ...att];
      } else {
        shuffleInPlace(groups);
      }

      let remaining = n;
      const leftovers = [];
      for (const g of groups) {
        if (g.length <= remaining) {
          selectedRows.push(...g);
          remaining -= g.length;
          if (remaining === 0) break;
        } else {
          leftovers.push(g);
        }
      }
      if (remaining > 0) {
        leftovers.sort((a, b) => a.length - b.length);
        for (const g of leftovers) {
          selectedRows.push(...g.slice(0, remaining));
          remaining = n - selectedRows.length;
          if (remaining <= 0) break;
        }
      }
      if (component === "numeracy") {
        const cYes = selectedRows.filter((q) => q.calculator_allowed === true);
        const cNo = selectedRows.filter((q) => q.calculator_allowed === false);
        selectedRows = [...cYes, ...cNo];
      }
    }

    const durationSeconds = calculateDurationSeconds(selectedRows.length);
    const nowSec = Math.floor(Date.now() / 1000);
    const id = `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const att = {
      id,
      component,
      mode: selectedRows.length === 65 ? "full" : source_id ? "paper" : "custom",
      source_id,
      question_ids: selectedRows.map((q) => q.id),
      question_count: selectedRows.length,
      start_time: nowSec,
      deadline: nowSec + durationSeconds,
      end_time: null,
      duration_seconds: durationSeconds,
      time_used_seconds: null,
      status: "in_progress",
    };

    const attempts = readLS(LS_ATTEMPTS, {});
    attempts[id] = att;
    writeLS(LS_ATTEMPTS, attempts);

    return api.getAttempt(id);
  },

  async getAttempt(id) {
    const attempts = readLS(LS_ATTEMPTS, {});
    let att = attempts[id];
    if (!att) throw new Error("Attempt not found.");
    const nowSec = Math.floor(Date.now() / 1000);
    if (att.status === "in_progress" && nowSec >= att.deadline) {
      att = await finalizeAttemptLocal(id, "expired");
    }

    const bank = await getMergedBank();
    const qMap = new Map(bank.questions.map((q) => [q.id, q]));
    const srcMap = new Map(bank.sources.map((s) => [s.id, s.source_name]));
    const responses = (readLS(LS_RESPONSES, {})[id]) || {};

    const orderedQuestions = att.question_ids
      .map((qid, i) => {
        const q = qMap.get(qid);
        if (!q) return null;
        return {
          index: i + 1,
          id: q.id,
          component: q.component,
          source_name: srcMap.get(q.source_id) || "",
          original_question_number: q.original_question_number,
          question_type: q.question_type,
          question_text: q.question_text,
          question_html: q.question_html,
          options: q.options || [],
          input_config: q.input_config || {},
          images: q.images || [],
          calculator_allowed: q.component === "numeracy" && q.calculator_allowed === true,
          passage: q.passage_id ? bank.passages[q.passage_id] || null : null,
        };
      })
      .filter(Boolean);

    return {
      attempt: { ...att, server_now: nowSec },
      questions: orderedQuestions,
      responses,
    };
  },

  async saveResponse(attemptId, payload) {
    const attempts = readLS(LS_ATTEMPTS, {});
    const att = attempts[attemptId];
    if (!att) throw new Error("Attempt not found.");
    if (att.status !== "in_progress") throw new Error("Attempt is already locked.");
    if (Math.floor(Date.now() / 1000) >= att.deadline) {
      await finalizeAttemptLocal(attemptId, "expired");
      const err = new Error("Time has expired. Your test has been submitted.");
      err.data = { expired: true };
      throw err;
    }

    const allResps = readLS(LS_RESPONSES, {});
    if (!allResps[attemptId]) allResps[attemptId] = {};
    const prev = allResps[attemptId][payload.question_id] || { answer: null, flagged: false };
    allResps[attemptId][payload.question_id] = {
      answer: "answer" in payload ? payload.answer : prev.answer,
      flagged: "flagged" in payload ? Boolean(payload.flagged) : prev.flagged,
    };
    writeLS(LS_RESPONSES, allResps);
    return { saved: true, question_id: payload.question_id };
  },

  async submitAttempt(attemptId, reason = "completed") {
    const att = await finalizeAttemptLocal(attemptId, reason);
    return { attempt: att };
  },

  async getResults(attemptId) {
    const attempts = readLS(LS_ATTEMPTS, {});
    let att = attempts[attemptId];
    if (!att) throw new Error("Attempt not found.");
    if (att.status === "in_progress") {
      if (Math.floor(Date.now() / 1000) >= att.deadline) {
        att = await finalizeAttemptLocal(attemptId, "expired");
      } else {
        throw new Error("Attempt is still in progress. Answers cannot be viewed before submission.");
      }
    }
    return { attempt: att };
  },

  async getReview(attemptId) {
    const { attempt } = await api.getResults(attemptId);
    const bank = await getMergedBank();
    const solutions = await getMergedSolutions();
    const qMap = new Map(bank.questions.map((q) => [q.id, q]));
    const srcMap = new Map(bank.sources.map((s) => [s.id, s.source_name]));
    const respMap = (readLS(LS_RESPONSES, {})[attemptId]) || {};

    const items = attempt.question_ids
      .map((qid, i) => {
        const q = qMap.get(qid);
        if (!q) return null;
        const r = respMap[qid] || { answer: null, flagged: false };
        const sol = solutions[qid] || {};
        const [status] = evaluateResponse(q.question_type, r.answer, sol.correct_answer ?? null);
        return {
          index: i + 1,
          id: q.id,
          component: q.component,
          source_name: srcMap.get(q.source_id) || "",
          source_reference: sol.source_reference || `${srcMap.get(q.source_id) || ""}, Question ${q.original_question_number}`,
          original_question_number: q.original_question_number,
          sub_domain: q.sub_domain || "",
          question_type: q.question_type,
          question_text: q.question_text,
          question_html: q.question_html,
          options: q.options || [],
          input_config: q.input_config || {},
          images: q.images || [],
          calculator_allowed: q.component === "numeracy" && q.calculator_allowed === true,
          passage: q.passage_id ? bank.passages[q.passage_id] || null : null,
          user_answer: r.answer,
          flagged: Boolean(r.flagged),
          correct_answer: sol.correct_answer ?? null,
          correct_answer_display: sol.correct_answer_display || "",
          explanation: sol.explanation || "",
          status,
        };
      })
      .filter(Boolean);

    return { attempt, items };
  },

  async listManageQuestions(params = {}) {
    const bank = await getMergedBank();
    const solutions = await getMergedSolutions();
    const srcMap = new Map(bank.sources.map((s) => [s.id, s.source_name]));
    let list = bank.questions.map((q) => {
      const sol = solutions[q.id] || {};
      return {
        ...q,
        source_name: srcMap.get(q.source_id) || "",
        correct_answer_display: sol.correct_answer_display || "",
        explanation: sol.explanation || "",
      };
    });
    if (params.component) list = list.filter((q) => q.component === params.component);
    if (params.status) list = list.filter((q) => q.verification_status === params.status);
    if (params.source_id) list = list.filter((q) => q.source_id === params.source_id);
    return { questions: list.slice(0, 250) };
  },

  async updateQuestion(id, payload) {
    const custom = getCustomBank();
    if (!custom.patches) custom.patches = {};
    custom.patches[id] = {
      ...(custom.patches[id] || {}),
      ...(payload.verification_status ? { verification_status: payload.verification_status } : {}),
      ...("review_notes" in payload ? { review_notes: payload.review_notes } : {}),
      ...("calculator_allowed" in payload ? { calculator_allowed: payload.calculator_allowed } : {}),
    };
    if ("correct_answer_display" in payload && payload.correct_answer_display) {
      if (!custom.solutions) custom.solutions = {};
      const val = String(payload.correct_answer_display).trim();
      custom.solutions[id] = {
        ...(custom.solutions[id] || {}),
        correct_answer: val,
        correct_answer_display: val,
      };
    }
    writeLS(LS_CUSTOM_BANK, custom);
    return { updated: true, id };
  },

  async deleteSource(sourceId) {
    const custom = getCustomBank();
    if (!custom.deletedSourceIds) custom.deletedSourceIds = [];
    if (!custom.deletedSourceIds.includes(sourceId)) custom.deletedSourceIds.push(sourceId);
    writeLS(LS_CUSTOM_BANK, custom);
    return { deleted: true, source_id: sourceId };
  },

  async importPdf(formData) {
    // Client-side PDF extraction using PDF.js loaded on-demand from CDN
    const file = formData.get("questions_pdf");
    const component = String(formData.get("component") || "literacy");
    const sourceName = String(formData.get("source_name") || (file && file.name) || "Uploaded PDF");
    const paperYear = Number(formData.get("paper_year")) || null;
    const defCalcRaw = String(formData.get("default_calculator") || "unknown");
    const defCalc = component === "literacy" ? false : defCalcRaw === "allowed" ? true : defCalcRaw === "disallowed" ? false : null;

    if (!file || !file.name.toLowerCase().endsWith(".pdf")) {
      throw new Error("Please choose a valid PDF file.");
    }

    const pdfjsLib = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.min.mjs");
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs";

    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    let fullText = "";
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      fullText += "\n" + tc.items.map((it) => it.str).join(" ");
    }

    const sourceId = `src_local_${Date.now().toString(36)}`;
    const blocks = fullText.split(/(?:\n|\s{2,})(?:Question\s+)?(\d{1,2})\.\s+/).filter(Boolean);
    const extracted = [];
    for (let i = 1; i < blocks.length; i += 2) {
      const qNum = blocks[i];
      const qText = (blocks[i + 1] || "").trim();
      if (qText.length < 15) continue;
      extracted.push({
        id: `q_${sourceId}_${qNum}`,
        source_id: sourceId,
        component,
        passage_id: null,
        original_question_number: String(qNum),
        sort_order: Number(qNum) || extracted.length + 1,
        sub_domain: "",
        question_type: component === "numeracy" ? "numeric" : "text",
        question_text: qText.slice(0, 1200),
        question_html: `<p>${escapeHtml(qText.slice(0, 1200))}</p>`,
        options: [],
        input_config: { placeholder: "Type your answer" },
        images: [],
        calculator_allowed: defCalc,
        verification_status: "flagged",
        review_notes: "Imported in browser — verify answer key and options before publishing.",
      });
    }

    const custom = getCustomBank();
    custom.sources.push({
      id: sourceId,
      source_name: sourceName,
      source_type: "pdf",
      component,
      paper_year: paperYear,
    });
    custom.questions.push(...extracted);
    writeLS(LS_CUSTOM_BANK, custom);

    return {
      source_id: sourceId,
      source_name: sourceName,
      component,
      inserted_questions: extracted.length,
      verified: 0,
      flagged: extracted.length,
    };
  },
};

export function calculateDurationSeconds(questionCount) {
  return Math.round((questionCount * 7200) / 65);
}

export function formatDurationPreview(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs} sec`;
}

export function formatTimerClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatTimeUsed(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const parts = [];
  if (hrs > 0) parts.push(`${hrs} ${hrs === 1 ? "hour" : "hours"}`);
  if (mins > 0) parts.push(`${mins} ${mins === 1 ? "minute" : "minutes"}`);
  parts.push(`${secs} ${secs === 1 ? "second" : "seconds"}`);
  return parts.join(" ");
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
