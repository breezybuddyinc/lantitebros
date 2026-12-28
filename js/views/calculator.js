/**
 * Official ACER LANTITE On-Screen Calculator
 *
 * Implements exact visual layout and arithmetic semantics from:
 * - Reference screenshot (5x6 button grid, dark grey draggable title bar, two-line display)
 * - ACER "The-onscreen-calculator_30.09.2019.pdf":
 *   - Order of operations (PEMDAS/BODMAS): 17.50 + 19.75 * 3 = 76.75; (17.50 + 19.75) * 3 = 111.75
 *   - Percentage converts N% directly to N/100: 15% * 1250 = 187.5; 1250 - 15% = 1249.85
 *   - Ans stores last computed result for next calculation
 *   - Mem Enter / Mem Recall / Mem Clear memory register
 *   - Safe recursive-descent parser (no eval / Function)
 *   - Never auto-fills exam answer fields
 */

/** Safe arithmetic evaluator supporting +, -, *, /, parentheses, unary +/-, postfix %, ^2, ^3, sqrt, cbrt */
export function evaluateAcerExpression(rawExpr) {
  const tokens = tokenize(rawExpr);
  if (!tokens.length) throw new Error("Empty");

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpr() {
    let val = parseTerm();
    while (peek() && (peek().type === "PLUS" || peek().type === "MINUS")) {
      const op = consume().type;
      const right = parseTerm();
      val = op === "PLUS" ? val + right : val - right;
    }
    return val;
  }

  function parseTerm() {
    let val = parseUnary();
    while (peek() && (peek().type === "MUL" || peek().type === "DIV")) {
      const op = consume().type;
      const right = parseUnary();
      if (op === "DIV") {
        if (right === 0) throw new Error("Cannot divide by zero");
        val = val / right;
      } else {
        val = val * right;
      }
    }
    return val;
  }

  function parseUnary() {
    if (peek() && peek().type === "MINUS") {
      consume();
      return -parseUnary();
    }
    if (peek() && peek().type === "PLUS") {
      consume();
      return parseUnary();
    }
    if (peek() && peek().type === "SQRT") {
      consume();
      const arg = parseUnary();
      if (arg < 0) throw new Error("Invalid root");
      return Math.sqrt(arg);
    }
    if (peek() && peek().type === "CBRT") {
      consume();
      const arg = parseUnary();
      return Math.cbrt(arg);
    }
    return parsePostfix();
  }

  function parsePostfix() {
    let val = parsePrimary();
    while (peek() && (peek().type === "PERCENT" || peek().type === "SQ" || peek().type === "CUBE")) {
      const op = consume().type;
      if (op === "PERCENT") val = val / 100;
      else if (op === "SQ") val = val * val;
      else if (op === "CUBE") val = val * val * val;
    }
    return val;
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error("Syntax error");
    if (tok.type === "NUM") {
      consume();
      return tok.value;
    }
    if (tok.type === "LPAREN") {
      consume();
      const val = parseExpr();
      if (!peek() || peek().type !== "RPAREN") {
        throw new Error("Missing )");
      }
      consume();
      return val;
    }
    throw new Error("Syntax error");
  }

  const result = parseExpr();
  if (pos !== tokens.length) throw new Error("Syntax error");
  if (!Number.isFinite(result)) throw new Error("Math error");
  return result;
}

function tokenize(expr) {
  const s = String(expr)
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/\s+/g, "");
  const out = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      let numStr = "";
      let dotCount = 0;
      while (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === ".")) {
        if (s[i] === ".") dotCount++;
        if (dotCount > 1) throw new Error("Invalid number");
        numStr += s[i++];
      }
      if (numStr === ".") throw new Error("Invalid number");
      out.push({ type: "NUM", value: Number(numStr) });
      // Implicit multiplication before ( or √ or ∛
      if (i < s.length && (s[i] === "(" || s[i] === "√" || s[i] === "∛")) {
        out.push({ type: "MUL" });
      }
      continue;
    }
    if (ch === "+") { out.push({ type: "PLUS" }); i++; continue; }
    if (ch === "-") { out.push({ type: "MINUS" }); i++; continue; }
    if (ch === "*") { out.push({ type: "MUL" }); i++; continue; }
    if (ch === "/") { out.push({ type: "DIV" }); i++; continue; }
    if (ch === "(") { out.push({ type: "LPAREN" }); i++; continue; }
    if (ch === ")") {
      out.push({ type: "RPAREN" });
      i++;
      if (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === "(" || s[i] === "√" || s[i] === "∛")) {
        out.push({ type: "MUL" });
      }
      continue;
    }
    if (ch === "%") { out.push({ type: "PERCENT" }); i++; continue; }
    if (ch === "²") { out.push({ type: "SQ" }); i++; continue; }
    if (ch === "³") { out.push({ type: "CUBE" }); i++; continue; }
    if (ch === "√") { out.push({ type: "SQRT" }); i++; continue; }
    if (ch === "∛") { out.push({ type: "CBRT" }); i++; continue; }
    throw new Error(`Unexpected character: ${ch}`);
  }
  return out;
}

export function formatCalcNumber(num) {
  if (!Number.isFinite(num)) return "Error";
  if (Object.is(num, -0) || Math.abs(num) < 1e-13) return "0";
  // Eliminate floating point noise (e.g. 0.1 + 0.2 = 0.30000000000000004)
  const rounded = Number(num.toPrecision(12));
  const str = String(rounded);
  if (str.length > 15) {
    return rounded.toExponential(8).replace(/\.?0+e/, "e");
  }
  return str;
}

export class AcerCalculator {
  constructor(onClose) {
    this.onClose = onClose;
    this.expr = "";
    this.historyLine = "";
    this.displayValue = "0";
    this.ans = 0;
    this.memory = null;
    this.justEvaluated = false;
    this.isError = false;
    this.isOpen = false;
    this.el = null;
    this.pos = { top: 72, left: null, right: 28 };
    this._onKeyDown = this._handleKeyDown.bind(this);
  }

  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this._mount();
    window.addEventListener("keydown", this._onKeyDown);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    window.removeEventListener("keydown", this._onKeyDown);
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
    if (this.onClose) this.onClose();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  _mount() {
    const div = document.createElement("div");
    div.className = "acer-calc";
    div.setAttribute("role", "dialog");
    div.setAttribute("aria-label", "LANTITE On-Screen Calculator");
    if (this.pos.left !== null) {
      div.style.left = `${this.pos.left}px`;
      div.style.top = `${this.pos.top}px`;
      div.style.right = "auto";
    } else {
      div.style.top = `${this.pos.top}px`;
      div.style.right = `${this.pos.right}px`;
    }

    div.innerHTML = `
      <div class="acer-calc-titlebar" data-drag-handle="true">
        <span class="acer-calc-drag-icon" title="Drag to move calculator" aria-hidden="true">&#10021;</span>
        <button type="button" class="acer-calc-close" aria-label="Close calculator">&times;</button>
      </div>
      <div class="acer-calc-display" aria-live="polite">
        <span class="acer-calc-mem-indicator" data-calc-mem></span>
        <div class="acer-calc-expr" data-calc-expr></div>
        <div class="acer-calc-result" data-calc-result>0</div>
      </div>
      <div class="acer-calc-grid">
        <button type="button" class="calc-key mem" data-key="MEM_ENTER">Mem<br>Enter</button>
        <button type="button" class="calc-key mem" data-key="MEM_RECALL">Mem<br>Recall</button>
        <button type="button" class="calc-key mem" data-key="MEM_CLEAR">Mem<br>Clear</button>
        <button type="button" class="calc-key danger" data-key="CLEAR">Clear</button>
        <button type="button" class="calc-key danger" data-key="BACK">Back</button>

        <button type="button" class="calc-key" data-key="(">(</button>
        <button type="button" class="calc-key" data-key=")">)</button>
        <button type="button" class="calc-key" data-key="%">%</button>
        <button type="button" class="calc-key" data-key="SQ">x<sup>2</sup></button>
        <button type="button" class="calc-key" data-key="÷">&divide;</button>

        <button type="button" class="calc-key num" data-key="7">7</button>
        <button type="button" class="calc-key num" data-key="8">8</button>
        <button type="button" class="calc-key num" data-key="9">9</button>
        <button type="button" class="calc-key" data-key="CUBE">x<sup>3</sup></button>
        <button type="button" class="calc-key" data-key="×">&times;</button>

        <button type="button" class="calc-key num" data-key="4">4</button>
        <button type="button" class="calc-key num" data-key="5">5</button>
        <button type="button" class="calc-key num" data-key="6">6</button>
        <button type="button" class="calc-key" data-key="√">&radic;</button>
        <button type="button" class="calc-key" data-key="-">&minus;</button>

        <button type="button" class="calc-key num" data-key="1">1</button>
        <button type="button" class="calc-key num" data-key="2">2</button>
        <button type="button" class="calc-key num" data-key="3">3</button>
        <button type="button" class="calc-key" data-key="∛">&#8731;</button>
        <button type="button" class="calc-key" data-key="+">+</button>

        <button type="button" class="calc-key num" data-key="0">0</button>
        <button type="button" class="calc-key num" data-key=".">.</button>
        <button type="button" class="calc-key" data-key="NEG">+/-</button>
        <button type="button" class="calc-key" data-key="ANS">Ans</button>
        <button type="button" class="calc-key equals" data-key="=">=</button>
      </div>
    `;

    div.querySelector(".acer-calc-close").addEventListener("click", () => this.close());
    div.querySelectorAll("[data-key]").forEach((btn) => {
      btn.addEventListener("click", () => this.press(btn.dataset.key));
    });

    this._initDrag(div);
    document.body.appendChild(div);
    this.el = div;
    this._renderDisplay();
  }

  _initDrag(el) {
    const handle = el.querySelector("[data-drag-handle]");
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    handle.addEventListener("mousedown", (e) => {
      if (e.target.closest(".acer-calc-close")) return;
      dragging = true;
      const rect = el.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      el.style.right = "auto";
      el.style.left = `${rect.left}px`;
      el.style.top = `${rect.top}px`;
      e.preventDefault();
    });

    const onMove = (e) => {
      if (!dragging) return;
      const maxX = window.innerWidth - el.offsetWidth - 8;
      const maxY = window.innerHeight - el.offsetHeight - 8;
      const nx = Math.max(8, Math.min(maxX, e.clientX - offsetX));
      const ny = Math.max(8, Math.min(maxY, e.clientY - offsetY));
      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;
      this.pos = { top: ny, left: nx, right: null };
    };

    const onUp = () => {
      dragging = false;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  _handleKeyDown(e) {
    // Do not intercept typing when the user is focused inside an exam answer input
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    const k = e.key;
    if (k >= "0" && k <= "9") { e.preventDefault(); this.press(k); }
    else if (k === ".") { e.preventDefault(); this.press("."); }
    else if (k === "+") { e.preventDefault(); this.press("+"); }
    else if (k === "-") { e.preventDefault(); this.press("-"); }
    else if (k === "*") { e.preventDefault(); this.press("×"); }
    else if (k === "/") { e.preventDefault(); this.press("÷"); }
    else if (k === "(" || k === ")") { e.preventDefault(); this.press(k); }
    else if (k === "%") { e.preventDefault(); this.press("%"); }
    else if (k === "Enter" || k === "=") { e.preventDefault(); this.press("="); }
    else if (k === "Backspace") { e.preventDefault(); this.press("BACK"); }
    else if (k === "Escape") { e.preventDefault(); this.close(); }
  }

  press(key) {
    if (this.isError && key !== "CLEAR") {
      this.expr = "";
      this.historyLine = "";
      this.displayValue = "0";
      this.isError = false;
    }

    if (key === "CLEAR") {
      this.expr = "";
      this.historyLine = "";
      this.displayValue = "0";
      this.justEvaluated = false;
      this.isError = false;
      this._renderDisplay();
      return;
    }

    if (key === "BACK") {
      if (this.justEvaluated) {
        this.expr = "";
        this.historyLine = "";
        this.displayValue = "0";
        this.justEvaluated = false;
      } else {
        this.expr = this.expr.slice(0, -1);
        this.displayValue = this.expr || "0";
      }
      this._renderDisplay();
      return;
    }

    if (key === "MEM_ENTER") {
      const val = this._currentNumericValue();
      if (val !== null) this.memory = val;
      this._renderDisplay();
      return;
    }

    if (key === "MEM_CLEAR") {
      this.memory = null;
      this._renderDisplay();
      return;
    }

    if (key === "MEM_RECALL") {
      if (this.memory !== null) {
        const memStr = formatCalcNumber(this.memory);
        if (this.justEvaluated) {
          this.expr = memStr;
          this.historyLine = "";
          this.justEvaluated = false;
        } else {
          this.expr += memStr;
        }
        this.displayValue = this.expr;
      }
      this._renderDisplay();
      return;
    }

    if (key === "ANS") {
      const ansStr = formatCalcNumber(this.ans);
      if (this.justEvaluated) {
        this.expr = ansStr;
        this.historyLine = "";
        this.justEvaluated = false;
      } else {
        this.expr += ansStr;
      }
      this.displayValue = this.expr;
      this._renderDisplay();
      return;
    }

    if (key === "NEG") {
      if (this.justEvaluated) {
        const flipped = formatCalcNumber(-this.ans);
        this.expr = flipped;
        this.displayValue = flipped;
        this.historyLine = "";
        this.justEvaluated = false;
      } else if (!this.expr) {
        this.expr = "-";
        this.displayValue = "-";
      } else {
        // Toggle sign of the trailing number
        const m = this.expr.match(/(.*?)(\(-?\d*\.?\d+\)|-?\d*\.?\d+)$/);
        if (m) {
          const prefix = m[1];
          const num = m[2];
          if (num.startsWith("(-") && num.endsWith(")")) {
            this.expr = prefix + num.slice(2, -1);
          } else if (num.startsWith("-")) {
            this.expr = prefix + num.slice(1);
          } else {
            this.expr = prefix ? `${prefix}(-${num})` : `-${num}`;
          }
          this.displayValue = this.expr;
        }
      }
      this._renderDisplay();
      return;
    }

    if (key === "=") {
      if (!this.expr) return;
      try {
        const val = evaluateAcerExpression(this.expr);
        const formatted = formatCalcNumber(val);
        this.historyLine = `${this.expr}=${formatted}`;
        this.displayValue = formatted;
        this.ans = val;
        this.expr = formatted;
        this.justEvaluated = true;
        this.isError = false;
      } catch (err) {
        this.historyLine = this.expr;
        this.displayValue = err.message === "Cannot divide by zero" ? "Cannot divide by 0" : "Error";
        this.isError = true;
        this.justEvaluated = false;
      }
      this._renderDisplay();
      return;
    }

    const isBinaryOp = ["+", "-", "×", "÷"].includes(key);
    const isPostfix = ["%", "SQ", "CUBE"].includes(key);
    const symbolMap = { SQ: "²", CUBE: "³" };
    const token = symbolMap[key] || key;

    if (this.justEvaluated) {
      if (isBinaryOp || isPostfix) {
        // Continue calculation from previous answer
        this.historyLine = "";
        this.justEvaluated = false;
      } else {
        // Start fresh expression on digit / ( / √ / ∛
        this.expr = "";
        this.historyLine = "";
        this.justEvaluated = false;
      }
    }

    // Prevent invalid consecutive binary operators (replace last operator)
    if (isBinaryOp && this.expr.length > 0 && /[+\-×÷]$/.test(this.expr)) {
      if (!(key === "-" && /[×÷]$/.test(this.expr))) {
        this.expr = this.expr.slice(0, -1) + token;
        this.displayValue = this.expr;
        this._renderDisplay();
        return;
      }
    }

    // Prevent multiple decimals in the same number segment
    if (key === ".") {
      const seg = this.expr.split(/[+\-×÷()√∛%²³]/).pop();
      if (seg && seg.includes(".")) return;
      if (!seg) this.expr += "0";
    }

    this.expr += token;
    this.displayValue = this.expr;
    this._renderDisplay();
  }

  _currentNumericValue() {
    if (this.justEvaluated) return this.ans;
    if (!this.expr) return 0;
    try {
      return evaluateAcerExpression(this.expr);
    } catch (_) {
      return null;
    }
  }

  _renderDisplay() {
    if (!this.el) return;
    const exprEl = this.el.querySelector("[data-calc-expr]");
    const resEl = this.el.querySelector("[data-calc-result]");
    const memEl = this.el.querySelector("[data-calc-mem]");
    if (exprEl) exprEl.textContent = this.historyLine;
    if (resEl) resEl.textContent = this.displayValue;
    if (memEl) memEl.textContent = this.memory !== null ? "M" : "";
  }
}
