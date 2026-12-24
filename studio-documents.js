/* Documents and driver diagrams consume the same register and money model. */
const stPriorDriverBuild = DriverCalculations.build;
DriverCalculations.build = function (p, r, catalog, technical) {
  const list = r.studioEffects || [],
    sum = (k) => list.reduce((s, x) => s + (x[k] || 0), 0),
    base = {
      ...r,
      cash: r.cash - sum("material") / r.days,
      resources: r.resources - sum("resources") / r.days,
      extraProfit: r.extraProfit - sum("upside") / r.days,
      steady: r.steady - sum("value"),
      manualHours: r.manualHours - sum("hours"),
      manualSaved: r.manualSaved - sum("hours") / r.days,
      savedMinutes: r.savedMinutes - sum("time") / r.days,
    },
    g = stPriorDriverBuild(p, base, catalog, technical);
  const add = (
    id,
    title,
    unit,
    before,
    after,
    inputs = [],
    formula = "",
    driver = false,
    note = "",
  ) => {
    g.nodes[id] = {
      id,
      title,
      unit,
      before,
      after,
      inputs,
      formula,
      metricIds: [],
      driver,
      selected: driver,
      changed:
        typeof before === "number" &&
        typeof after === "number" &&
        Math.abs(before - after) > 1e-9,
      note,
      op: inputs.length ? "×" : "",
    };
    for (const from of inputs) g.edges.push({ from, to: id });
    return id;
  };
  for (const m of p.studio?.metrics || []) {
    if (m.deletedAt || !m.selected || !Studio.eligible(p, m) || m.legacy)
      continue;
    const id = "metric-" + m.id;
    add(
      id,
      m.name,
      m.unit,
      m.before,
      m.after,
      [],
      "Фактическое и целевое значения показателя",
      true,
      m.condition || "Контроль процесса. Денежная связь задаётся отдельно.",
    );
  }
  for (const x of list) {
    const m = x.metric,
      id = "metric-" + m.id,
      e = m.effect,
      price = add(
        "cost-" + m.id,
        "Избегаемая стоимость единицы",
        "₽/ед.",
        e.price,
        e.price,
        [],
        "Стоимость расхода, который действительно прекращается",
      ),
      factor = add(
        "factor-" + m.id,
        "Множитель за месяц",
        "раз",
        null,
        e.basis === "day"
          ? r.days
          : e.basis === "year"
            ? 1 / 12
            : e.basis === "batch"
              ? e.events
              : 1,
        [],
        "За сутки × календарные дни; либо количество событий за месяц",
      ),
      share = add(
        "share-" + m.id,
        "Достигаемая доля изменения",
        "%",
        e.realization,
        e.realization,
        [],
        "Доля изменения, которую учли в оценке",
      );
    if (x.hours) {
      const h = add(
        "hours-" + m.id,
        "Освобождённый труд: " + m.name,
        "ч/мес.",
        0,
        x.hours,
        [id, factor, share],
        x.formula,
        true,
        x.why,
      );
      if (!g.roots.includes(h)) g.roots.push(h);
    }
    if (x.time) {
      const t = add(
        "time-" + m.id,
        "Возвращённое время: " + m.name,
        "мин/мес.",
        0,
        x.time,
        [id, factor, share],
        x.formula,
        true,
        x.why,
      );
      if (!g.roots.includes(t)) g.roots.push(t);
    }
    if (x.value !== 0) {
      const c = add(
          "effect-" + m.id,
          m.name + " · денежный эффект",
          "₽/мес.",
          0,
          x.value,
          [id, price, factor, share],
          x.formula,
          false,
          x.why,
        ),
        target =
          x.material !== 0
            ? "materials"
            : x.resources !== 0
              ? "resources"
              : "extra";
      if (target === "extra") {
        const rate = add(
            "rate-" + m.id,
            "Скорость ограничивающего участка",
            "ед./ч",
            e.rate,
            e.rate,
          ),
          demand = add(
            "demand-" + m.id,
            "Подтверждённый спрос",
            "ед./мес.",
            e.demand,
            e.demand,
          ),
          contribution = add(
            "margin-" + m.id,
            "Маржинальный доход",
            "₽/ед.",
            e.contribution,
            e.contribution,
          );
        g.nodes[c].inputs = [id, rate, demand, contribution, factor, share];
        g.nodes[c].formula =
          "Сокращённые минуты / 60 × скорость; не выше спроса; × маржинальный доход";
        g.edges = g.edges.filter((z) => z.to !== c);
        for (const from of g.nodes[c].inputs) g.edges.push({ from, to: c });
      }
      g.nodes[target].inputs.push(c);
      g.nodes[target].after += x.value;
      g.nodes[target].changed = true;
      g.nodes[target].formula =
        "Прежние потоки + отдельные подтверждённые эффекты выбранных метрик";
      g.edges.push({ from: c, to: target });
      if (!g.nodes.net.inputs.includes(target)) {
        g.nodes.net.inputs.push(target);
        g.edges.push({ from: target, to: "net" });
      }
    }
  }
  g.nodes.net.after = r.steady;
  g.nodes.net.changed = Math.abs(r.steady) > 1e-9;
  return g;
};
const stDataWithRegister = collectDocumentData;
collectDocumentData = function (...args) {
  const d = stDataWithRegister(...args);
  for (const m of studioBootstrap().metrics.filter(
    (m) => !m.legacy && m.selected && Studio.eligible(project, m),
  )) {
    d.metrics.push({
      id: m.id,
      name: m.name,
      unit: m.unit,
      before: m.before,
      after: m.after,
      why:
        m.effect?.action || "Контроль показателя; денежный эффект не назначен",
      condition: m.condition,
      source: m.source,
      norm: m.normRaw,
      driver: project.workflow.metricMap?.[m.id]?.driver,
      effectType: m.effect?.type,
    });
  }
  return d;
};
const stDocumentMetricRows = docMetricRows;
docMetricRows = function (ms) {
  return ms.map((m) => [
    m.name + ", " + m.unit,
    docValue(m.before, ""),
    docValue(m.after, ""),
    typeof m.before === "number" && typeof m.after === "number"
      ? (m.after - m.before > 0 ? "+" : "") +
        num(m.after - m.before, 2) +
        (m.unit === "%" ? " п.п." : "")
      : "Не определена",
  ]);
};
const stReportPages = reportPages;
reportPages = function (d) {
  const pages = stReportPages(d);
  if (d.investmentIndicators) {
    const v = d.investmentIndicators;
    pages.splice(Math.max(1, pages.length - 1), 0, {
      title: "Показатели инвестиций",
      body:
        docTable(
          ["Показатель", "Значение"],
          [
            ["Горизонт", v.horizon + " мес."],
            ["NPV", rub(v.npv)],

            [
              "IRR",
              v.irr.value === null
                ? "Не определена"
                : num(v.irr.value, 1) + "% годовых",
            ],
            [
              "MIRR",
              v.mirr === null ? "Не определена" : num(v.mirr, 1) + "% годовых",
            ],
            ["PI", v.pi === null ? "Не определён" : num(v.pi, 3)],
            [
              "PP",
              v.pp === null
                ? "За горизонт не достигнута"
                : num(v.pp, 1) + " мес.",
            ],
            [
              "DPP",
              v.dpp === null
                ? "За горизонт не достигнута"
                : num(v.dpp, 1) + " мес.",
            ],
          ],
        ) +
        "<p>Денежные потоки включают внедрение, выход на режим, поддержку и разовые расходы. Показатели рассчитаны на дату формирования документа.</p>",
    });
  }
  return pages;
};
const stPresentationBlocks = presentationBlocks;
presentationBlocks = function (d) {
  const blocks = stPresentationBlocks(d);
  if (d.investmentIndicators) {
    const v = d.investmentIndicators;
    blocks.splice(Math.max(1, blocks.length - 1), 0, {
      type: "table",
      title: "Показатели инвестиций",
      headers: ["Показатель", "Значение"],
      rows: [
        ["NPV",short(v.npv)],

        ["IRR",v.irr.value===null?"—":num(v.irr.value,1)+"%"],
        ["MIRR",v.mirr===null?"—":num(v.mirr,1)+"%"],
        ["PI",v.pi===null?"—":num(v.pi,3)],
        ["DPP",v.dpp===null?"За период нет":num(v.dpp,1)+" мес."],
        ["PP",v.pp===null?"За период нет":num(v.pp,1)+" мес."],
      ],
      widths: [6,6.1],
      note:
        "Горизонт " +
        v.horizon +
        " месяцев от начала проекта. Расчёт по текущему денежному потоку.",
    });
  }
  return blocks;
};
Object.assign(window.DocGenerator, {
  collectDocumentData,
  presentationBlocks,
  reportPages,
});
render();
