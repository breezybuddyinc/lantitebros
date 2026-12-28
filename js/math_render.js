/**
 * Safe KaTeX mathematical expression renderer for lantitebros.
 *
 * - Escapes all plain HTML first (zero XSS).
 * - Renders $$...$$ (display math) and $...$ (inline math) via KaTeX with htmlAndMathml
 *   accessible output.
 * - Never turns ordinary currency like "$15 to $20" into math (requires LaTeX commands,
 *   operators, or non-currency math content inside $...$).
 */
import { escapeHtml } from "./api.js";

function renderKatexSafe(tex, displayMode) {
  if (typeof window !== "undefined" && window.katex && typeof window.katex.renderToString === "function") {
    try {
      return window.katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: false,
        output: "htmlAndMathml",
      });
    } catch (_) {
      return escapeHtml(tex);
    }
  }
  return escapeHtml(tex);
}

/**
 * Render plain text containing optional LaTeX ($...$ or $$...$$) into safe HTML.
 */
export function renderRichText(rawText) {
  const text = String(rawText ?? "");
  if (!text) return "";

  // First handle display math $$...$$
  const segments = text.split(/(\$\$[\s\S]+?\$\$)/g);
  return segments
    .map((seg) => {
      if (seg.startsWith("$$") && seg.endsWith("$$") && seg.length > 4) {
        const inner = seg.slice(2, -2).trim();
        return `<div class="math-display-wrap">${renderKatexSafe(inner, true)}</div>`;
      }
      // Handle inline math $...$ (must not start/end with space, and must contain a LaTeX backslash, ^, _, or fraction)
      const inlineParts = seg.split(/(\$(?!\s)[^$\n]+?(?<!\s)\$)/g);
      return inlineParts
        .map((part) => {
          if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
            const inner = part.slice(1, -1);
            // Avoid treating currency ranges like "$20 to $30" as math
            if (/[\\^_{}]|\\frac|\\sqrt|\\times|\\div/.test(inner)) {
              return `<span class="math-inline-wrap">${renderKatexSafe(inner, false)}</span>`;
            }
          }
          return escapeHtml(part);
        })
        .join("");
    })
    .join("");
}

/**
 * Render inline/display LaTeX inside already-sanitized passage HTML (e.g. <p>...</p>).
 */
export function renderMathInHtml(htmlStr) {
  const str = String(htmlStr ?? "");
  if (!str || !str.includes("$")) return str;
  return str.replace(/\$(?!\s)([^$\n<>]+?)(?<!\s)\$/g, (match, inner) => {
    if (/[\\^_{}]|\\frac|\\sqrt|\\times|\\div/.test(inner)) {
      return `<span class="math-inline-wrap">${renderKatexSafe(inner, false)}</span>`;
    }
    return match;
  });
}
