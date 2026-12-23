(function (global) {
  const OPS = {
    "+": { prec: 1, fn: (a, b) => a + b },
    "−": { prec: 1, fn: (a, b) => a - b },
    "×": { prec: 2, fn: (a, b) => a * b },
    "÷": { prec: 2, fn: (a, b) => a / b },
  };

  function isOp(token) {
    return Boolean(OPS[token]);
  }

  function tidyNumber(n) {
    if (!Number.isFinite(n)) return null;
    const rounded = Math.round((n + Number.EPSILON) * 1e8) / 1e8;
    return rounded;
  }

  function formatPlain(n) {
    const value = tidyNumber(n);
    if (value === null) return "錯誤";
    return String(value);
  }

  function evaluateTokens(tokens) {
    if (!tokens.length) return 0;
    const values = [];
    const ops = [];
    const apply = () => {
      const op = ops.pop();
      const b = values.pop();
      const a = values.pop();
      if (op === "÷" && b === 0) throw new Error("div0");
      values.push(OPS[op].fn(a, b));
    };

    tokens.forEach((token) => {
      if (isOp(token)) {
        while (ops.length && OPS[ops[ops.length - 1]].prec >= OPS[token].prec) apply();
        ops.push(token);
      } else {
        values.push(Number(token));
      }
    });
    while (ops.length) apply();
    if (values.length !== 1) throw new Error("bad");
    return tidyNumber(values[0]);
  }

  function createEngine() {
    return {
      tokens: [],
      current: "0",
      justEvaluated: false,
      lastExpression: "",
      percentSuffix: false,
      percentValue: null,
      error: "",
    };
  }

  function expressionText(engine) {
    if (engine.justEvaluated && engine.lastExpression) return engine.lastExpression;
    const parts = engine.tokens.slice();
    if (!engine.justEvaluated && engine.current !== "") {
      if (!parts.length || isOp(parts[parts.length - 1])) {
        parts.push(engine.current + (engine.percentSuffix ? "%" : ""));
      }
    }
    return parts.length ? parts.join(" ") : engine.current || "0";
  }

  function currentValue(engine) {
    if (engine.error) return null;
    try {
      const tokens = engine.tokens.slice();
      if (!engine.justEvaluated) {
        const pendingZero = engine.current === "0" || engine.current === "0.";
        const lastOp = tokens[tokens.length - 1];
        if ((!tokens.length || isOp(lastOp)) && engine.current !== "" && !(lastOp === "÷" && pendingZero)) {
          tokens.push(engine.percentSuffix && engine.percentValue != null ? String(engine.percentValue) : engine.current);
        }
      } else if (!tokens.length) {
        return Number(engine.current || 0);
      }
      if (tokens.length && isOp(tokens[tokens.length - 1])) tokens.pop();
      if (!tokens.length) return Number(engine.current || 0);
      return evaluateTokens(tokens);
    } catch (err) {
      return null;
    }
  }

  function inputDigit(engine, digit) {
    engine.error = "";
    engine.percentSuffix = false;
    engine.percentValue = null;
    if (engine.justEvaluated) {
      engine.tokens = [];
      engine.current = digit;
      engine.justEvaluated = false;
      engine.lastExpression = "";
      return;
    }
    if (engine.current === "" || engine.current === "0") engine.current = digit;
    else engine.current += digit;
  }

  function inputDot(engine) {
    engine.error = "";
    engine.percentSuffix = false;
    if (engine.justEvaluated) {
      engine.tokens = [];
      engine.current = "0.";
      engine.justEvaluated = false;
      engine.lastExpression = "";
      return;
    }
    if (engine.current === "") engine.current = "0.";
    else if (!engine.current.includes(".")) engine.current += ".";
  }

  function inputOp(engine, op) {
    engine.error = "";
    engine.percentSuffix = false;
    engine.lastExpression = "";
    if (engine.justEvaluated) {
      engine.tokens = [engine.current || "0"];
      engine.justEvaluated = false;
    } else if (engine.tokens.length && isOp(engine.tokens[engine.tokens.length - 1]) && engine.current === "") {
      engine.tokens[engine.tokens.length - 1] = op;
      return;
    } else {
      engine.tokens.push(engine.current || "0");
    }
    engine.tokens.push(op);
    engine.current = "";
  }

  function inputPercent(engine) {
    engine.error = "";
    const typed = engine.current === "" ? "0" : engine.current;
    const current = Number(typed || 0);
    const last = engine.tokens[engine.tokens.length - 1];
    const prev = engine.tokens[engine.tokens.length - 2];
    let next = current / 100;
    let showPercent = false;
    if (isOp(last) && (last === "+" || last === "−") && prev !== undefined) {
      next = Number(prev) * (current / 100);
      engine.current = typed;
      showPercent = true;
    } else {
      engine.current = formatPlain(next);
    }
    engine.percentSuffix = showPercent;
    engine.percentValue = next;
    engine.justEvaluated = false;
    engine.lastExpression = "";
  }

  function inputEquals(engine) {
    engine.error = "";
    try {
      const tokens = engine.tokens.slice();
      if (!engine.justEvaluated) {
        if ((!tokens.length || isOp(tokens[tokens.length - 1])) && engine.current !== "") {
          tokens.push(engine.percentSuffix && engine.percentValue != null ? String(engine.percentValue) : engine.current);
        }
      }
      if (tokens.length && isOp(tokens[tokens.length - 1])) tokens.pop();
      if (!tokens.length) return;
      const result = evaluateTokens(tokens);
      engine.lastExpression = expressionText({ ...engine, justEvaluated: false, tokens: engine.tokens, current: engine.current });
      engine.tokens = [];
      engine.current = formatPlain(result);
      engine.justEvaluated = true;
      engine.percentSuffix = false;
    } catch (err) {
      engine.error = "計唔到，請檢查算式";
    }
  }

  function inputBackspace(engine) {
    engine.error = "";
    engine.percentSuffix = false;
    if (engine.justEvaluated) {
      engine.current = "0";
      engine.justEvaluated = false;
      engine.lastExpression = "";
      return;
    }
    if (engine.current && engine.current !== "0") {
      engine.current = engine.current.slice(0, -1);
      return;
    }
    if (engine.tokens.length) {
      const last = engine.tokens.pop();
      if (!isOp(last)) engine.current = last;
      else if (engine.tokens.length) engine.current = engine.tokens.pop();
    }
  }

  function clearEngine(engine) {
    engine.tokens = [];
    engine.current = "0";
    engine.justEvaluated = false;
    engine.lastExpression = "";
    engine.percentSuffix = false;
    engine.percentValue = null;
    engine.error = "";
  }

  function seedEngine(engine, amount) {
    clearEngine(engine);
    if (amount !== undefined && amount !== null && String(amount) !== "" && Number(amount) !== 0) {
      engine.current = formatPlain(Number(amount));
    }
  }

  global.TripCalc = {
    createEngine,
    expressionText,
    currentValue,
    inputDigit,
    inputDot,
    inputOp,
    inputPercent,
    inputEquals,
    inputBackspace,
    clearEngine,
    seedEngine,
    formatPlain,
  };
})(window);
