/* New process metrics contribute money only through an explicitly confirmed, disjoint model. */
const stPriorCalculate = P.calculate,
  stPriorEffectItems = effectItems,
  stPriorFinance = financePage,
  stPriorCollect = collectDocumentData;
function stEffects(p, days) {
  return (p.studio?.metrics || [])
    .filter((m) => !m.deletedAt)
    .map((m) => ({ metric: m, ...Studio.effect(p, m, days) }))
    .filter((x) => x.valid);
}
P.calculate = function (p, i) {
  const r = stPriorCalculate(p, i),
    list = stEffects(p, r.days);
  if (!list.length) return r;
  const sum = (k) => list.reduce((s, x) => s + (x[k] || 0), 0);
  r.studioEffects = list;
  r.cash += sum("material") / r.days;
  r.resources += sum("resources") / r.days;
  r.runRate += sum("material") + sum("resources");
  r.extraProfit += sum("upside") / r.days;
  const baseManualSaved = r.manualSaved;
  r.manualSaved += sum("hours") / r.days;
  r.manualHours += sum("hours");
  r.staffGap = Math.max(0, r.staffNeed - r.manualHours);
  r.staffGapShortMonth = Math.max(0, r.staffNeed - baseManualSaved * 28 - stEffects(p, 28).reduce((s, x) => s + (x.hours || 0), 0));
  r.savedMinutes += sum("time") / r.days;
  r.steady += sum("value");
  r.steadyNoStaff += sum("value");
  let balance = -(r.initialInvestment ?? r.T.investment);
  r.months = r.months.map((m) => {
    const e = stEffects(p, m.days),
      a = (k) => e.reduce((s, x) => s + (x[k] || 0), 0) * m.ramp,
      material = a("material"),
      resources = a("resources"),
      upside = a("upside"),
      net = m.net + material + resources + upside,
      previous = balance;
    balance += net;
    return {
      ...m,
      material: m.material + material,
      resources: m.resources + resources,
      upside: m.upside + upside,
      studioEffect: material + resources + upside,
      previous,
      net,
      balance,
    };
  });
  r.payback = Studio.payback([
    -(r.initialInvestment ?? r.T.investment),
    ...r.months.map((m) => m.net),
  ]);
  return r;
};
function stEffectEditor(id) {
  const m = studioBootstrap().metrics.find((m) => m.id === id);
  if (!m || m.legacy) return;
  const e = m.effect;
  openDrawer(
    `<form id="st-effect-form" data-id="${esc(id)}"><div class="drawer-head"><div><span class="overline">Механизм эффекта</span><h2>${esc(m.name)}</h2></div><button type="button" class="close" data-action="close">×</button></div><p>Снижение физического расхода или потерь оценивается по избегаемым затратам. Освобождённое время показывается отдельно.</p><div class="st-form"><label>Что изменяем<select name="type">${[
      ["none", "Только контроль — без денежного эффекта"],
      ["material", "Потери материала или продукта"],
      ["reject", "Брак в штуках / кг / л"],
      ["water", "Расход воды"],
      ["energy", "Расход энергии"],
      ["labor", "Ручные операции — время"],
      ["downtime", "Простой — доступное время"],
    ]
      .map(
        ([k, n]) =>
          `<option value="${k}" ${e.type === k ? "selected" : ""}>${n}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Значение метрики задано<select name="basis">${[
      ["day", "За сутки"],
      ["month", "За месяц"],
      ["year", "За год"],
      ["batch", "На одну партию / событие"],
    ]
      .map(
        ([k, n]) =>
          `<option value="${k}" ${e.basis === k ? "selected" : ""}>${n}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Событий / партий в месяц<input name="events" type="number" min="0" max="1000000" step="1" value="${e.events || 1}"></label><label>Реально достигаемая доля изменения, %<input name="realization" type="number" min="0" max="100" value="${e.realization ?? 100}"></label><label class="st-full">Избегаемая стоимость за единицу, ₽ / ${esc((m.unit || "ед.").replace(/\s*\/\s*(сутки|сут|день|дн|месяц|мес|год)(?:\.)?$/i, ""))}<input name="price" type="number" min="0" step="0.01" max="1000000000" value="${e.price || 0}"></label><label class="st-full">Что делает система и что меняет предприятие<textarea name="action" maxlength="2000" rows="3" placeholder="Например, уведомление о повторяющихся проливах; наладчик устраняет причину.">${esc(e.action || "")}</textarea></label><details class="st-full"><summary>Дополнительный выпуск из сокращения простоя</summary><p>Доход появляется при свободной мощности следующего участка и подтверждённом спросе.</p><div class="st-form"><label>Скорость ограничивающего участка, ед./ч<input name="rate" type="number" min="0" max="10000000" value="${e.rate || 0}"></label><label>Маржинальный доход, ₽/ед.<input name="contribution" type="number" min="0" max="10000000" value="${e.contribution || 0}"></label><label>Подтверждённый дополнительный спрос, ед./мес.<input name="demand" type="number" min="0" max="100000000" value="${e.demand || 0}"></label></div></details><label class="st-full st-check"><input type="checkbox" name="confirmed" ${e.confirmed ? "checked" : ""}>Проверили единицы, механизм и отсутствие повторного учёта этих потерь</label><p id="st-effect-error" class="st-full st-form-error" role="alert"></p><div class="st-form-footer st-full"><button class="btn primary" type="submit">Сохранить расчёт</button><button class="btn" type="button" data-action="close">Отмена</button></div></div></form>`,
  );
}
const stSolutionValues = solutionPage;
solutionPage = function () {
  const html = stSolutionValues(),
    ms = studioBootstrap().metrics.filter(
      (m) => m.selected && !m.legacy && Studio.eligible(project, m),
    );
  return (
    html +
    (ms.length
      ? `<section class="section"><h2>За счёт чего появится эффект</h2>${ms
          .map((m) => {
            const e = Studio.effect(
                project,
                m,
                M.monthDays(project.model.base.year, project.model.base.month),
              ),
              status = Studio.status(m);
            return `<article class="st-effect-card"><div><h3>${esc(m.name)}</h3><p>${esc(m.effect.action || "Пока используется для контроля")}</p><small>${status === "outside" ? "Цель выходит за указанный норматив · проверьте допустимость." : m.effect.type === "none" ? "Денежный эффект не задан" : e.valid ? esc(e.formula) : esc(e.why || "Расчёт не подтверждён")}</small></div><div><strong>${e.valid ? rub(e.value) : "—"}</strong><small>за месяц${e.hours ? " · " + num(e.hours, 1) + " ч" : ""}${e.time ? " · " + num(e.time, 1) + " мин" : ""}</small><button class="btn" data-st-effect="${esc(m.id)}">Настроить механизм</button></div></article>`;
          })
          .join("")}</section>`
      : "")
  );
};
function stFinanceChart(r, settings, type) {
  const n = settings.horizon,
    months = r.months.slice(0, n),
    inv = Studio.investment(r, settings);
  let series = [],
    label = "";
  if (type === "balance") {
    label = "Накопленный денежный результат";
    series = [
      {
        name: "Без дисконтирования",
        color: "#76a448",
        values: [
          -(r.initialInvestment ?? r.T.investment),
          ...months.map((m) => m.balance),
        ],
      },
      {
        name: "С дисконтированием",
        color: "#85919b",
        values: inv.discounted.map((_, i) =>
          inv.discounted.slice(0, i + 1).reduce((a, b) => a + b, 0),
        ),
      },
    ];
  }
  if (type === "payments") {
    label = "Расходы по месяцам";
    series = [
      {
        name: "Платежи за внедрение",
        color: "#8fae5a",
        values: [
          r.initialInvestment ?? r.T.investment,
          ...months.map((m) => m.implementationPayment || 0),
        ],
      },
      {
        name: "Поддержка и сопровождение",
        color: "#85919b",
        values: [0, ...months.map((m) => m.support)],
      },
    ];
  }
  if (type === "effects") {
    label = "Эффекты по месяцам";
    series = [
      ["Материальные потери", "material", "#76a448"],
      ["Ресурсы", "resources", "#529e91"],
      ["Персонал", "staff", "#8b86b8"],
      ["Дополнительная прибыль", "upside", "#b39a5b"],
    ].map(([name, key, color]) => ({
      name,
      color,
      values: [0, ...months.map((m) => m[key] || 0)],
    }));
  }
  if (type === "net") {
    label = "Чистый денежный поток";
    series = [{ name: label, color: "#76a448", values: inv.flows }];
  }
  const w = 1000,
    h = 320,
    l = 90,
    t = 25,
    b = 50,
    rr = 25,
    all = series.flatMap((x) => x.values),
    min = Math.min(0, ...all),
    max = Math.max(1, ...all),
    range = max - min || 1,
    y = (v) => t + ((max - v) / range) * (h - t - b),
    x = (i) => l + (i / n) * (w - l - rr);
  return `<div class="st-finance-chart"><h3>${label}</h3><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}. Значения в рублях; месяцы от начала проекта.">${Array.from(
    { length: 5 },
    (_, i) => {
      const v = min + (range * i) / 4;
      return `<line x1="${l}" x2="${w - rr}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".12"/><text x="${l - 12}" y="${y(v) + 5}" text-anchor="end" fill="currentColor" font-size="13">${num(v / 1e6, 2)} млн</text>`;
    },
  ).join(
    "",
  )}<line x1="${l}" x2="${w - rr}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" opacity=".4"/>${series.map((s) => `<polyline fill="none" stroke="${s.color}" stroke-width="3" points="${s.values.map((v, i) => x(i) + "," + y(v)).join(" ")}"/>${s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}"><title>${esc(s.name)} · месяц ${i}: ${num(v, 0)} ₽</title></circle>`).join("")}`).join("")}${Array.from(
    { length: 7 },
    (_, i) => {
      const m = Math.round((n * i) / 6);
      return `<text x="${x(m)}" y="${h - 15}" text-anchor="middle" fill="currentColor" font-size="13">${m} мес.</text>`;
    },
  ).join(
    "",
  )}</svg><div class="st-chart-legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div></div>`;
}
function stInvestmentPanel() {
  const r = result(),
    settings = Studio.init(project).finance,
    v = Studio.investment(r, settings);
  return `<section class="section st-investment"><div class="st-head"><div><h2>Показатели инвестиций</h2><p>Все показатели рассчитаны по одному денежному потоку — от начала проекта.</p></div></div><div class="st-filters"><label>Горизонт, месяцев<input type="number" min="6" max="120" data-st-finance="horizon" value="${settings.horizon}"></label><label>Ставка дисконтирования, % годовых<input type="number" min="0" max="1000" step="0.5" data-st-finance="discount" value="${settings.discount}"></label><label>Ставка финансирования, % годовых<input type="number" min="0" max="1000" step="0.5" data-st-finance="financing" value="${settings.financing}"></label><label>Реинвестирование, % годовых<input type="number" min="0" max="1000" step="0.5" data-st-finance="reinvest" value="${settings.reinvest}"></label></div><div class="st-investment-grid">${[
    ["NPV", rub(v.npv), "Ценность проекта с учётом ставки дисконтирования"],
    [
      "IRR",
      v.irr.value !== null ? num(v.irr.value, 1) + "%" : "Не определена",
      v.irr.reason || "Годовая доходность денежного потока",
    ],
    [
      "MIRR",
      v.mirr !== null ? num(v.mirr, 1) + "%" : "Не определена",
      "С учётом ставок финансирования и реинвестирования",
    ],
    [
      "PI",
      v.pi !== null ? num(v.pi, 3) : "—",
      "Приведённые выгоды / все приведённые затраты",
    ],
    [
      "PP",
      v.pp !== null ? num(v.pp, 1) + " мес." : "За период не достигнута",
      "Окупаемость без дисконтирования",
    ],
    [
      "DPP",
      v.dpp !== null ? num(v.dpp, 1) + " мес." : "За период не достигнута",
      "Окупаемость с дисконтированием",
    ],
  ]
    .map(
      ([name, value, note]) =>
        `<article><small>${name}</small><b>${value}</b><p>${note}</p></article>`,
    )
    .join("")}</div><div class="st-chart-options"><b>Показать графики</b>${[
    ["balance", "Накопленный результат"],
    ["net", "Поток по месяцам"],
    ["payments", "Платежи и поддержка"],
    ["effects", "Состав эффектов"],
  ]
    .map(
      ([k, n]) =>
        `<label class="st-check"><input type="checkbox" data-st-chart="${k}" ${settings.visible.includes(k) ? "checked" : ""}>${n}</label>`,
    )
    .join(
      "",
    )}</div>${settings.visible.map((k) => stFinanceChart(r, settings, k)).join("")}<details class="st-finance-method"><summary>Как читать показатели</summary><p>NPV: первоначальные вложения и ежемесячные потоки приводятся к началу проекта. Месячная ставка = (1 + годовая ставка)^(1/12) − 1. IRR и MIRR показаны в годовых процентах. PP и DPP считаются внутри выбранного горизонта, с запуском, выходом на режим и расходами.</p><p>PI — отношение приведённых денежных выгод к приведённым вложениям, поддержке и разовым кадровым расходам.</p></details></section>`;
}
financePage = function () {
  return stPriorFinance() + (readyFlow() ? stInvestmentPanel() : "");
};
collectDocumentData = function (...args) {
  const d = stPriorCollect(...args),
    r = result();
  d.metricRegister = clone(
    studioBootstrap()
      .metrics.filter((m) => m.selected && Studio.eligible(project, m))
      .map((m) => ({
        id: m.id,
        name: m.name,
        unit: m.unit,
        operations: m.operations.map((id) => Studio.path(project, id)),
        before: stCurrent(m),
        after: m.legacy ? null : m.after,
        norm: m.normRaw,
        condition: m.condition,
        source: m.source,
      })),
  );
  d.investmentIndicators = Studio.investment(r, Studio.init(project).finance);
  return d;
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-st-effect]");
  if (b) stEffectEditor(b.dataset.stEffect);
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "st-effect-form") return;
  e.preventDefault();
  const fd = new FormData(e.target),
    m = studioBootstrap().metrics.find((m) => m.id === e.target.dataset.id),
    next = { ...m.effect };
  for (const k of ["type", "basis", "action"])
    next[k] = String(fd.get(k) || "").trim();
  for (const k of [
    "events",
    "realization",
    "price",
    "rate",
    "contribution",
    "demand",
  ])
    next[k] = Number(fd.get(k) || 0);
  next.confirmed = fd.has("confirmed");
  const duration = /^(мин|ч|час)/i.test(m.unit),
    material = /^(кг|л|т|шт|г|м[³3]|кВт)/i.test(m.unit);
  if (
    next.type !== "none" &&
    ((["labor", "downtime"].includes(next.type) && !duration) ||
      (!["labor", "downtime"].includes(next.type) && !material))
  ) {
    document.getElementById("st-effect-error").textContent =
      "Для денежного расчёта нужна физическая величина: кг, л, штуки, м³ или кВт·ч; для времени — минуты или часы. Температура, pH и проценты остаются контрольными показателями.";
    return;
  }
  m.effect = next;
  stSave();
  closeDrawer();
  render();
});
document.addEventListener("change", (e) => {
  const el = e.target,
    s = Studio.init(project).finance;
  if (el.dataset.stFinance) {
    const k = el.dataset.stFinance,
      n = Number(el.value),
      max = k === "horizon" ? 120 : 1000,
      min = k === "horizon" ? 6 : 0;
    if (
      !Number.isFinite(n) ||
      n < min ||
      n > max ||
      (k === "horizon" && !Number.isInteger(n))
    ) {
      toast("Проверьте значение");
      el.value = s[k];
      return;
    }
    s[k] = n;
    touchFlow();
    render();
  }
  if (el.dataset.stChart) {
    s.visible = el.checked
      ? [...new Set([...s.visible, el.dataset.stChart])]
      : s.visible.filter((k) => k !== el.dataset.stChart);
    touchFlow();
    render();
  }
});
