/* Project-owned operations, metrics, imports and financial indicators. */
(function (root) {
  const clone = (x) => JSON.parse(JSON.stringify(x)),
    uid = (prefix = "m") =>
      prefix +
      "-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 9),
    ops = new Set([
      "task",
      "userTask",
      "manualTask",
      "serviceTask",
      "businessRuleTask",
      "sendTask",
      "receiveTask",
      "callActivity",
      "subProcess",
    ]);
  function init(p) {
    p.workflow ??= { selected: [], features: {}, documents: [] };
    p.studio ??= {
      version: 1,
      metrics: [],
      scopeRules: {},
      scopeConfigured: false,
      calendar: [],
      finance: {
        horizon: 60,
        discount: 15,
        financing: 15,
        reinvest: 10,
        visible: ["balance", "payments", "effects"],
        startMode: "launch",
      },
      staff: [],
    };
    const s = p.studio;
    s.metrics ??= [];
    s.scopeRules ??= {};
    s.finance ??= {
      horizon: 60,
      discount: 15,
      financing: 15,
      reinvest: 10,
      visible: ["balance", "payments", "effects"],
    };
    s.calendar ??= [];
    s.staff ??= [];
    s.metricMode ??= "combined";
    return s;
  }
  function operations(p) {
    return (p.process?.nodes || []).filter((n) => ops.has(n.type));
  }
  function inScope(p, id) {
    const s = init(p);
    if (!id || !(p.process?.nodes || []).some((n) => n.id === id)) return false;
    if (!s.scopeConfigured) return true;
    let n = p.process.nodes.find((n) => n.id === id),
      seen = new Set();
    while (n && !seen.has(n.id)) {
      seen.add(n.id);
      if (Object.hasOwn(s.scopeRules, n.id)) return s.scopeRules[n.id] === true;
      n = p.process.nodes.find((z) => z.id === n.parent);
    }
    return false;
  }
  function path(p, id) {
    let n = p.process?.nodes?.find((n) => n.id === id),
      out = [],
      seen = new Set();
    while (n && !seen.has(n.id)) {
      seen.add(n.id);
      out.unshift(n.name || n.id);
      n = p.process.nodes.find((x) => x.id === n.parent);
    }
    return out.join(" / ");
  }
  function eligible(p, m) {
    return !m.deletedAt && [...(m.operations||[]),...(m.usedBy||[])].some((id) => inScope(p, id));
  }
  function sync(p) {
    const s = init(p);
    p.workflow.selected = s.metrics
      .filter((m) => m.selected && eligible(p, m))
      .map((m) => m.id);
    p.workflow.processes = operations(p)
      .filter((n) => inScope(p, n.id))
      .map((n) => n.id);
    p.workflow.metricMap ??= {};
    for (const m of s.metrics) {
      p.workflow.metricMap[m.id] = {
        ...(p.workflow.metricMap[m.id] || {}),
        process:
          m.operations?.find((id) => inScope(p, id)) ||
          m.operations?.[0] ||
          null,
      };
    }
    return p;
  }
  function parseNorm(text) {
    const raw = String(text ?? "").trim(),
      v = raw.replace(/−|–/g, "-").replace(/,/g, ".").replace(/\s+/g, " ");
    if (!v) return { raw, kind: "empty", low: null, high: null };
    const n = "([+-]?\\d+(?:\\.\\d+)?)";
    let a = v.match(
      new RegExp("^" + n + "\\s*(?:±|\\+/-)\\s*" + n + "(?:\\s*[^\\d]*)?$"),
    );
    if (a)
      return {
        raw,
        kind: "tolerance",
        center: +a[1],
        tolerance: +a[2],
        low: +a[1] - +a[2],
        high: +a[1] + +a[2],
      };
    a = v.match(
      new RegExp(
        "^(?:от\\s*)?" +
          n +
          "\\s*(?:до|…|\\.\\.|-)\\s*" +
          n +
          "(?:\\s*[^\\d]*)?$",
        "i",
      ),
    );
    if (a && +a[1] <= +a[2])
      return { raw, kind: "range", low: +a[1], high: +a[2] };
    a = v.match(
      new RegExp(
        "^(≤|<=|<|не более|не выше|до)\\s*" + n + "(?:\\s*[^\\d]*)?$",
        "i",
      ),
    );
    if (a)
      return {
        raw,
        kind: "max",
        low: null,
        high: +a[2],
        highInclusive: a[1] !== "<",
      };
    a = v.match(
      new RegExp(
        "^(≥|>=|>|не менее|не ниже)\\s*" + n + "(?:\\s*[^\\d]*)?$",
        "i",
      ),
    );
    if (a)
      return {
        raw,
        kind: "min",
        low: +a[2],
        high: null,
        lowInclusive: a[1] !== ">",
      };
    if (/^-?\d+(\.\d+)?$/.test(v))
      return { raw, kind: "value", low: +v, high: +v };
    return { raw, kind: "text", low: null, high: null };
  }
  function status(m, value = m.after ?? m.before) {
    if (value === null || value === "" || !Number.isFinite(+value))
      return "unknown";
    const n = m.norm || parseNorm(m.normRaw);
    if (n.kind === "text" || n.kind === "empty") return "unrated";
    if (
      n.low !== null &&
      (+value < n.low || (n.lowInclusive === false && +value === n.low))
    )
      return "outside";
    if (
      n.high !== null &&
      (+value > n.high || (n.highInclusive === false && +value === n.high))
    )
      return "outside";
    return "inside";
  }
  function newMetric(x = {}) {
    return {
      id: x.id || uid(),
      name: x.name || "",
      unit: x.unit || "",
      asset: x.asset || "",
      department: x.department || "",
      kind: x.kind || "manual",
      operations: x.operations || [],
      normRaw: String(x.normRaw ?? ""),
      norm: parseNorm(x.normRaw),
      before: x.before ?? null,
      after: x.after ?? x.before ?? null,
      origin: x.origin || "own",
      selected: x.selected ?? false,
      source: x.source || "Данные предприятия",
      condition: x.condition || "",
      norms: x.norms || [],
      formula: x.formula || "",
      effect: {
        type: "none",
        basis: "day",
        price: 0,
        realization: 100,
        events: 1,
        contribution: 0,
        demand: 0,
        action: "",
        ...(x.effect || {}),
      },
      ...x,
    };
  }
  function candidates(rows) {
    const headers = rows.findIndex((r) =>
      r.some((v) => /^(показатель|метрика)$/i.test(String(v || "").trim())),
    );
    if (headers < 0)
      throw Error(
        "Не найдена строка заголовков: «Метрика», «Единица измерения», «Норматив».",
      );
    const h = rows[headers].map((v) =>
        String(v || "")
          .trim()
          .toLowerCase(),
      ),
      col = (re) => h.findIndex((x) => re.test(x)),
      name = col(/^(метрика|показатель)$/),
      unit = col(/^(единица измерения|единица|ед\.?изм\.?)$/),
      norm = col(/^(норматив|норма|требование)$/),
      stage = col(/^(этап|операция|процесс)$/),
      asset = col(/^(оборудование|узел|оборудование \/ узел)$/);
    return rows
      .slice(headers + 1)
      .map((r,i)=>({r,i}))
      .filter(({r}) => r.some((v) => v !== null && v !== undefined && v !== ""))
      .map(({r,i}) => ({
        tempId: "row-" + i,
        row: headers + i + 2,
        name: String(r[name] ?? "").trim(),
        unit: unit >= 0 ? String(r[unit] ?? "").trim() : "",
        normRaw: norm >= 0 ? String(r[norm] ?? "").trim() : "",
        stage: stage >= 0 ? String(r[stage] ?? "").trim() : "",
        asset: asset >= 0 ? String(r[asset] ?? "").trim() : "",
        operation: "",
        decision: "add",
        existingId: null,
        keep: true,
      }));
  }
  function matchImport(p, rs) {
    const s = init(p),
      os = operations(p),
      normalized = (x) => String(x).trim().toLocaleLowerCase("ru");
    for (const r of rs) {
      const matches = os.filter(
        (n) => normalized(n.name) === normalized(r.stage) || n.id === r.stage,
      );
      if (matches.length === 1) r.operation = matches[0].id;
      r.matches = s.metrics.filter(
        (m) =>
          !m.deletedAt &&
          normalized(m.name) === normalized(r.name) &&
          normalized(m.unit) === normalized(r.unit) && (!r.asset || normalized(m.asset||'') === normalized(r.asset)),
      );
      if (r.matches.length) {
        r.existingId = r.matches[0].id;
        r.decision = "review";
      }
    }
    return rs;
  }
  function commitImport(p, rows) {
    const s = init(p),
      chosen = rows.filter((r) => r.keep);
    if (!chosen.length) throw Error("Выберите хотя бы одну строку.");
    if (chosen.some((r) => !r.name.trim()))
      throw Error("Заполните названия всех выбранных показателей.");
    if (chosen.some((r) => r.decision === "review"))
      throw Error("Выберите действие для возможных совпадений.");
    if (
      chosen.some(
        (r) => r.operation && !operations(p).some((n) => n.id === r.operation),
      )
    )
      throw Error("Выбранный этап отсутствует в процессе.");
    if (
      chosen.some(
        (r) =>
          r.decision === "replace" &&
          !s.metrics.some((m) => m.id === r.existingId),
      )
    )
      throw Error("Не найдена метрика для обновления.");
    if (chosen.some((r) => !["add", "replace", "skip"].includes(r.decision)))
      throw Error("Неизвестное действие при загрузке.");
    for (const r of chosen) {
      if (r.decision === "skip") continue;
      let m =
        r.decision === "replace"
          ? s.metrics.find((m) => m.id === r.existingId)
          : null;
      const values = {
        name: r.name.trim(),
        unit: r.unit.trim(),
        normRaw: r.normRaw,
        norm: parseNorm(r.normRaw),
        asset: r.asset || "",
        operations: r.operation ? [r.operation] : m ? [...m.operations] : [],
        source: r.source || "Импорт Excel",
        origin: r.origin || "import",
        condition: r.condition || "",
      };
      if (m) {
        if (m.normRaw !== values.normRaw) { delete m.activeNorm; m.norms=[]; }
        if (r.operation && !m.operations.includes(r.operation)) {m.bindingReview=true;m.linkStatus="review";}
        Object.assign(m, values);
        delete m.deletedAt;
      } else s.metrics.push(newMetric({...values,selected:!!r.operation&&inScope(p,r.operation)}));
    }
    sync(p);
    return chosen.filter((r) => r.decision !== "skip").length;
  }
  function remove(p, id) {
    const m = init(p).metrics.find((m) => m.id === id);
    if (!m) return;
    m.deletedAt = new Date().toISOString();
    sync(p);
  }
  function restore(p, id) {
    const m = init(p).metrics.find((m) => m.id === id);
    if (m) delete m.deletedAt;
    sync(p);
  }
  function effect(p, m, days) {
    const zero = {
      material: 0,
      resources: 0,
      upside: 0,
      hours: 0,
      time: 0,
      value: 0,
      valid: false,
      why: "",
    };
    if (
      !m.selected ||
      !eligible(p, m) ||
      m.legacy ||
      !m.effect ||
      m.effect.type === "none"
    )
      return zero;
    const mapping = p.workflow?.metricMap?.[m.id];
    if (mapping?.driver && mapping.driver !== "monitor" && root.Workflow?.drivers?.some(d => d.id === mapping.driver))
      return {...zero, why: "Эффект учитывается через связанное направление модели; второй раз не добавляется"};
    const options = p.workflow?.features?.monitor;
    if (options && (options.enabled === false || options.assumed === false || (options.assumed === undefined && options.ready !== true)))
      return {...zero, why: "Направление выключено в настройке решения"};
    const e = m.effect,
      a = Number(m.before),
      b = Number(m.after);
    if (
      m.before === null ||
      m.after === null ||
      !Number.isFinite(a) ||
      !Number.isFinite(b)
    )
      return { ...zero, why: "Нужны фактическое и целевое значения" };
    if (e.confirmed !== true || !e.action?.trim())
      return {
        ...zero,
        why: "Подтвердите механизм изменения и действие предприятия",
      };
    const factor =
        e.basis === "month"
          ? 1
          : e.basis === "year"
            ? 1 / 12
            : e.basis === "batch"
              ? Number(e.events) || 0
              : days,
      delta = ((a - b) * factor * (Number(e.realization) || 0)) / 100,
      price = Math.max(0, Number(e.price) || 0),
      res = {
        ...zero,
        valid: true,
        delta,
        formula:
          "(" + a + " − " + b + ") × " + factor + " × " + e.realization / 100,
        why: e.action,
      };
    if (["material", "reject", "water", "energy"].includes(e.type)) {
      res[
        e.type === "water" || e.type === "energy" ? "resources" : "material"
      ] = delta * price;
      res.formula += " × " + price;
    }
    if (["manual", "labor"].includes(e.type))
      res.hours = delta * (/^мин/i.test(m.unit) ? 1 / 60 : 1);
    if (e.type === "downtime") {
      res.time = delta * (/^ч/i.test(m.unit) ? 60 : 1);
      res.upside =
        e.demand > 0
          ? Math.min(
              Math.max(0, e.demand || 0),
              (res.time / 60) * Math.max(0, e.rate || 0),
            ) * Math.max(0, e.contribution || 0)
          : 0;
      res.formula += "; дополнительный вклад ограничен спросом";
    }
    res.value = res.material + res.resources + res.upside;
    return res;
  }
  function npv(flows, annual) {
    const rate = Math.pow(1 + annual / 100, 1 / 12) - 1;
    return flows.reduce((s, v, i) => s + v / Math.pow(1 + rate, i), 0);
  }
  function irr(flows) {
    if (flows.some(v=>!Number.isFinite(v))) return {value:null,reason:"Некорректный денежный поток"};
    const nonzero=flows.filter(v=>v!==0);
    if (!nonzero.some(v=>v<0)||!nonzero.some(v=>v>0)) return {value:null,reason:"Нет потоков обоих знаков"};
    // Descartes' rule: one change in the coefficient signs guarantees exactly
    // one positive discount-factor root. For other patterns do not report an
    // apparently unique IRR from a coarse sign scan.
    const changes=nonzero.slice(1).reduce((n,v,j)=>n+(Math.sign(v)!==Math.sign(nonzero[j])?1:0),0);
    if(changes>1)return {value:null,reason:"Несколько возможных значений IRR: денежный поток неоднократно меняет знак. Используйте NPV и MIRR."};
    // Evaluate a scaled polynomial in log discount factor, avoiding overflow
    // and cancellation from exponentiating a long horizon at extreme rates.
    const terms=flows.map((v,i)=>({v,i})).filter(t=>t.v!==0);
    const f=x=>{const exps=terms.map(t=>Math.log(Math.abs(t.v))+t.i*x),max=Math.max(...exps);return terms.reduce((s,t,j)=>s+Math.sign(t.v)*Math.exp(exps[j]-max),0)};
    let a=-1,b=1,fa=f(a),fb=f(b);
    for(let i=0;i<12&&Math.sign(fa)===Math.sign(fb);i++){a*=2;b*=2;fa=f(a);fb=f(b);}
    if(Math.sign(fa)===Math.sign(fb))return {value:null,reason:"Корень вне диапазона расчёта"};
    for(let j=0;j<100;j++){const m=(a+b)/2,fm=f(m);if(Math.abs(fm)<1e-14){a=b=m;break;}if(Math.sign(fa)===Math.sign(fm)){a=m;fa=fm;}else b=m;}
    const value=Math.expm1(-12*(a+b)/2)*100;
    return Number.isFinite(value)&&value>-100?{value,reason:""}:{value:null,reason:"IRR вне численно представимого диапазона"};
  }
  function payback(flows) {
    let total = 0,
      balances = flows.map((x) => (total += x));
    const i = balances.findIndex(
      (x, j) => x >= 0 && balances.slice(j).every((v) => v >= 0),
    );
    if (i < 0) return null;
    if (i === 0) return 0;
    return i - 1 + Math.max(0, -balances[i - 1] / flows[i]);
  }
  function investment(r, settings) {
    const n = Math.min(120, Math.max(1, settings.horizon || 60)),
      flows = [
        -(r.initialInvestment ?? r.T.investment),
        ...r.months.slice(0, n).map((m) => m.net),
      ],
      rate = Math.pow(1 + settings.discount / 100, 1 / 12) - 1,
      discounted = flows.map((v, i) => v / Math.pow(1 + rate, i)),
      last = r.months.slice(0, n);
    let pos = 0,
      neg = 0;
    flows.forEach((v, i) => {
      if (v < 0) neg += v / Math.pow(1 + settings.financing / 100, i / 12);
      else pos += v * Math.pow(1 + settings.reinvest / 100, (n - i) / 12);
    });
    const costs =
        (r.initialInvestment ?? r.T.investment) +
        last.reduce(
          (s, m, i) =>
            s +
            ((m.implementationPayment || 0) +
              (m.support || 0) +
              (m.exit || 0)) /
              Math.pow(1 + rate, i + 1),
          0,
        ),
      benefits = last.reduce(
        (s, m, i) =>
          s +
          ((m.material || 0) +
            (m.resources || 0) +
            (m.staff || 0) +
            (m.upside || 0)) /
            Math.pow(1 + rate, i + 1),
        0,
      );
    return {
      npv: discounted.reduce((a, b) => a + b, 0),
      irr: irr(flows),
      mirr:
        neg < 0 && pos > 0 ? (Math.pow(pos / -neg, 12 / n) - 1) * 100 : null,
      pi: costs > 0 ? benefits / costs : null,
      pp: payback(flows),
      dpp: payback(discounted),
      flows,
      discounted,
      horizon: n,
    };
  }
  function finite(v) {
    return typeof v === "number" && Number.isFinite(v);
  }
  function valid(s) {
    return (
      !!s &&
      Array.isArray(s.metrics) &&
      s.metrics.length <= 20000 &&
      new Set(s.metrics.map((m) => m.id)).size === s.metrics.length &&
      s.metrics.every(
        (m) =>
          typeof m.id === "string" &&
          typeof m.name === "string" &&
          m.name.length <= 500 &&
          Array.isArray(m.operations) &&
          [m.before, m.after].every(
            (v) =>
              v === null ||
              (typeof v === "string" && v.length < 1000) ||
              finite(v),
          ),
      )
    );
  }
  root.Studio = {
    init,
    uid,
    operations,
    inScope,
    path,
    eligible,
    sync,
    parseNorm,
    status,
    newMetric,
    candidates,
    matchImport,
    commitImport,
    remove,
    restore,
    effect,
    npv,
    irr,
    payback,
    investment,
    valid,
    clone,
  };
  if (typeof module !== "undefined") module.exports = root.Studio;
})(typeof window === "undefined" ? globalThis : window);
