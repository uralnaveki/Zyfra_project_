/* Editable, project-owned metric register. Shared IDs keep list, tree and process in sync. */
const StudioUI = {
  tab: "project",
  view: "list",
  query: "",
  operation: "all",
  kind: "all",
  origin: "all",
  selected: false,
  limit: 60,
  sector: "Рыба",
  libraryStage: "all",
  libraryQuery: "",
  libraryLimit: 40,
  libraryPicked: new Set(),
  libraryTarget: "",
  importRows: null,
  importName: "",
  importLimit: 40,
  expanded: new Set(),
  scale: 1,
};
const studioOldRows = allMetricRows,
  studioOldInstall = installProjectData,
  studioOldValue = metricValue,
  studioOldSelect = selectMetric,
  studioOldSignature = docSignature;
function studioLegacyMetric(x, selected) {
      let value;
      try {
        value = studioOldValue(x.e, x.j);
      } catch {
        value = null;
      }
      const known =
        typeof value === "number" && Number.isFinite(value) && !x.m[7]?.unknown;
      return Studio.newMetric({
        id: x.id,
        name: x.name,
        unit: x.unit,
        asset: x.asset,
        assetId: x.assetId,
        stageId: x.stageId,
        stageName: x.stageName,
        group: x.group,
        kind: x.kind,
        operations: process.nodes.some((n) => n.id === x.process)
          ? [x.process]
          : [],
        before: known ? value : null,
        after: known ? value : null,
        origin: "existing",
        legacy: true,
        baseKey: x.m[6] && x.m[6] in project.model.base ? x.m[6] : null,
        selected: selected.has(x.id),
        source: x.m[7]?.sourceInfo?.name || x.e.source || "",
        condition: x.m[7]?.normStatus || "",
        normRaw: "",
        references: x.m[7]?.references || [],
        description: x.m[5] || "",
      });

}
function studioBootstrap() {
  const s = Studio.init(project);
  if (!s.migrated) {
    const selected = new Set(project.workflow.selected);
    s.metrics = studioOldRows().map(x => studioLegacyMetric(x, selected));
    s.migrated = true;
  }
  return s;
}
function studioApplyCatalog() {
  const s = studioBootstrap(),
    existing = new Map(studioOldRows().map((x) => [x.id, x]));
  for (const m of s.metrics) {
    if (existing.has(m.id)) continue;
    let e = FULL_CATALOG.find((e) => e.id === "studio-" + (m.assetId || m.id));
    if (!e) {
      e = {
        id: "studio-" + (m.assetId || m.id),
        name: m.asset || "Показатели операции",
        stageId: m.stageId || m.operations[0] || "unbound",
        stageName:
          m.stageName ||
          process.nodes.find((n) => n.id === m.operations[0])?.name ||
          "Без привязки",
        process: m.operations[0] || "",
        equipment: m.asset || "",
        source: m.source,
        metrics: [],
      };
      FULL_CATALOG.push(e);
    }
    e.metrics.push([
      m.name,
      m.unit,
      m.before,
      m.kind,
      m.group || "Контроль",
      m.description || m.condition,
      "",
      {
        metricId: m.id,
        type: "number",
        min: -1e12,
        max: 1e12,
        step: 0.1,
        unknown: m.before === null,
        related: [],
        references: m.references || [],
        sourceInfo: { name: m.source },
        normStatus: m.condition,
      },
    ]);
  }
  Studio.sync(project);
}
installProjectData = function () {
  studioOldInstall();
  studioApplyCatalog();
  StudioUI.operation = "all";
  StudioUI.limit = 60;
};
allMetricRows = function () {
  if (!project.studio?.migrated) return studioOldRows();
  const byId = new Map(project.studio.metrics.map((m) => [m.id, m]));
  return studioOldRows()
    .filter((x) => byId.has(x.id) && !byId.get(x.id).deletedAt)
    .map((x) => {
      const m = byId.get(x.id),
        op = m.operations
          .map((id) => process.nodes.find((n) => n.id === id))
          .filter(Boolean);
      return {
        ...x,
        name: m.name,
        unit: m.unit,
        kind: m.kind,
        asset: m.asset,
        stageName: op.map((n) => n.name || n.id).join(" / ") || "Без привязки",
        process: op[0]?.id || "",
        registry: m,
        m: [
          m.name,
          m.unit,
          m.before,
          m.kind,
          m.group || x.group,
          m.description || m.condition,
          x.m[6],
          {
            ...x.m[7],
            unknown: m.before === null,
            sourceInfo: { name: m.source },
            normStatus: m.condition,
          },
        ],
      };
    });
};
metricValue = function (e, j) {
  const id = e.metrics[j]?.[7]?.metricId || e.metrics[j]?.[6],
    m = project.studio?.metrics?.find((x) => x.id === id);
  if (m && !m.legacy) return m.before;
  return studioOldValue(e, j);
};
selectMetric = function (id, on) {
  const m = studioBootstrap().metrics.find((m) => m.id === id);
  if (!m) return;
  if (on && !Studio.eligible(project, m)) {
    toast(
      m.operations.length
        ? "Этот этап исключён из проекта"
        : "Сначала укажите этап метрики",
    );
    return;
  }
  m.selected = on;
  Studio.sync(project);
  for (const d of Workflow.derive(project).chosen)
    project.workflow.features[d.id] ??= { enabled: true, ready: false };
  if (project.workflow.generated) {
    project.workflow.planNeedsReview = true;
    if (project.workflow.estimateMode === "auto") buildEstimate(false);
  }
  touchFlow();
};
docSignature = () =>
  studioOldSignature() + JSON.stringify(project.studio || {});
let stLegacyCatalogRef=null,stLegacyRowsIndex=null,stLegacyCatalogLength=-1;
function stCurrent(m) {
  if (m.legacy) {
    if(stLegacyCatalogRef!==FULL_CATALOG||stLegacyCatalogLength!==FULL_CATALOG.length){stLegacyCatalogRef=FULL_CATALOG;stLegacyCatalogLength=FULL_CATALOG.length;stLegacyRowsIndex=new Map(studioOldRows().map(x=>[x.id,x]));}
    const x = stLegacyRowsIndex.get(m.id);
    if (x) {
      try {
        return studioOldValue(x.e, x.j);
      } catch {}
    }
  }
  return m.before;
}
function stOperationOptions(selected = "", blank = "Все этапы") {
  return (
    `<option value="${blank === "Все этапы" ? "all" : ""}">${esc(blank)}</option>` +
    Studio.operations(project)
      .map(
        (n) =>
          `<option value="${esc(n.id)}" ${selected === n.id ? "selected" : ""}>${esc(Studio.path(project, n.id))}</option>`,
      )
      .join("")
  );
}
function stKind(k) {
  return (
    {
      sensor: "Датчик",
      lab: "Лаборатория",
      manual: "Учёт / ввод",
      calc: "Расчёт",
      demo: "Типовой ориентир",
    }[k] ||
    sourceNames[k] ||
    k ||
    "Не указан"
  );
}
function stNum(v) {
  return v === null || v === undefined || v === ""
    ? "—"
    : typeof v === "number"
      ? num(v, 3)
      : esc(v);
}
function stRows() {
  return studioBootstrap()
    .metrics.filter((m) =>
      StudioUI.tab === "trash" ? !!m.deletedAt : !m.deletedAt,
    )
    .filter(
      (m) =>
        StudioUI.operation === "all" ||
        m.operations.some(
          (id) =>
            id === StudioUI.operation ||
            Studio.path(project, id).startsWith(
              Studio.path(project, StudioUI.operation) + " / ",
            ),
        ),
    )
    .filter((m) => StudioUI.kind === "all" || m.kind === StudioUI.kind)
    .filter((m) => StudioUI.origin === "all" || m.origin === StudioUI.origin)
    .filter((m) => !StudioUI.selected || m.selected)
    .filter(
      (m) =>
        !StudioUI.query ||
        [
          m.name,
          m.asset,
          m.unit,
          m.source,
          ...m.operations.map((id) => Studio.path(project, id)),
        ]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(StudioUI.query.toLocaleLowerCase("ru")),
    );
}
function stSave() {
  Studio.sync(project);
  if (project.workflow.generated) project.workflow.planNeedsReview = true;
  touchFlow();
  techCache = null;
}
function stRebuild() {
  const op = StudioUI.operation;
  studioOldInstall();
  studioApplyCatalog();
  StudioUI.operation = op;
}
function stRefresh() {
  stRebuild();
  stSave();
  render();
}
function stLabel(m) {
  return (
    m.operations
      .map((id) => Studio.path(project, id) || "Этап удалён")
      .join(" · ") || "Укажите этап"
  );
}
function stNorm(m) {
  return (
    m.normRaw ||
    (m.norms?.length===1 ? `${m.norms[0]["Требование"]} · уточнить условие` : m.norms?.length ? `${m.norms.length} условий применения` : m.references?.length ? "Есть ориентиры" : "Не задан")
  );
}
function stTop() {
  return `<div class="st-head"><div><span class="overline">${esc(project.company.name)}</span><h1>Метрики производства</h1><p>Выберите этап, добавьте показатели и отметьте те, с которыми будете работать.</p></div><div class="st-actions"><button class="btn" data-st-action="import">Загрузить Excel</button><button class="btn primary" data-st-action="add">Добавить метрику</button></div></div><div class="st-tabs" role="tablist">${[
    ["project", "В проекте"],
    ["library", "База метрик"],
    ["trash", "Корзина"],
  ]
    .map(
      ([k, n]) =>
        `<button role="tab" aria-selected="${StudioUI.tab === k}" data-st-tab="${k}" class="${StudioUI.tab === k ? "active" : ""}">${n}${k === "project" ? ` <span>${studioBootstrap().metrics.filter((m) => !m.deletedAt).length}</span>` : k === "library" ? ` <span>${FOOD_CATALOG.metrics.length}</span>` : ""}</button>`,
    )
    .join("")}</div>`;
}
function stToolbar() {
  return `<div class="st-filters"><label class="st-search">Поиск<input data-st-filter="query" type="search" value="${esc(StudioUI.query)}" placeholder="Метрика, оборудование или этап"></label><label>Этап<select data-st-filter="operation">${stOperationOptions(StudioUI.operation)}</select></label><label>Откуда данные<select data-st-filter="kind"><option value="all">Все источники</option>${["sensor", "lab", "manual", "calc", "demo"].map((k) => `<option value="${k}" ${StudioUI.kind === k ? "selected" : ""}>${stKind(k)}</option>`).join("")}</select></label><label>Состав каталога<select data-st-filter="origin"><option value="all">Все показатели</option>${[
    ["existing", "Исходная карта"],
    ["library", "Из базы метрик"],
    ["own", "Добавленные вручную"],
    ["import", "Из Excel"],
  ]
    .map(
      ([k, n]) =>
        `<option value="${k}" ${StudioUI.origin === k ? "selected" : ""}>${n}</option>`,
    )
    .join(
      "",
    )}</select></label><label class="st-check"><input type="checkbox" data-st-filter="selected" ${StudioUI.selected ? "checked" : ""}>Только выбранные</label></div>`;
}
function stMetricTable(rows) {
  const trash = StudioUI.tab === "trash";
  return `<div class="st-table-wrap"><table class="st-table"><thead><tr><th>${trash ? "" : "В решение"}</th><th>Метрика</th><th>Этап и оборудование</th><th>Сейчас</th><th>Норматив</th><th></th></tr></thead><tbody>${rows
    .slice(0, StudioUI.limit)
    .map(
      (m) =>
        `<tr class="${m.selected ? "is-selected" : ""}"><td>${trash ? "" : `<input type="checkbox" data-st-selected="${esc(m.id)}" aria-label="Выбрать ${esc(m.name)}" ${m.selected ? "checked" : ""} ${!Studio.eligible(project, m) ? "disabled" : ""}>`}</td><td><button class="st-metric-name" data-st-edit="${esc(m.id)}">${esc(m.name)}</button><small>${esc(stKind(m.kind))} · ${esc(m.unit || "Без единицы")}</small></td><td>${esc(stLabel(m))}<small>${esc(m.asset || "Оборудование не указано")}${!Studio.eligible(project, m) ? " · вне области проекта" : ""}</small></td><td>${stNum(stCurrent(m))} <small>${esc(m.unit)}</small></td><td><span class="st-norm">${esc(stNorm(m))}</span></td><td><div class="st-row-actions">${trash ? `<button class="btn" data-st-restore="${esc(m.id)}">Восстановить</button>` : `<button class="text-button" data-st-edit="${esc(m.id)}">Изменить</button><button class="st-delete" data-st-delete="${esc(m.id)}" aria-label="Удалить ${esc(m.name)}">×</button>`}</div></td></tr>`,
    )
    .join(
      "",
    )}</tbody></table></div>${rows.length > StudioUI.limit ? '<button class="btn st-more" data-st-action="more">Показать ещё 60</button>' : ""}`;
}
metricsPage = function () {
  studioBootstrap();
  if (StudioUI.tab === "library") return stTop() + stLibraryPage();
  const rows = stRows(),
    trash = StudioUI.tab === "trash";
  return (
    stTop() +
    stToolbar() +
    `<div class="st-summary"><span>${rows.length} показателей · ${project.workflow.selected.length} выбрано в решение</span>${trash ? "" : `<div class="st-actions"><button class="text-button" data-st-action="select-visible">Выбрать найденные</button><div class="view-toggle"><button data-st-view="list" class="${StudioUI.view === "list" ? "active" : ""}">Список</button><button data-st-view="tree" class="${StudioUI.view === "tree" ? "active" : ""}">Дерево</button></div></div>`}</div>` +
    (rows.length
      ? StudioUI.view === "tree" && !trash
        ? stTree(rows)
        : stMetricTable(rows)
      : `<div class="st-empty"><h2>${trash ? "Корзина пуста" : "Здесь пока нет метрик"}</h2><p>${trash ? "Удалённые показатели можно восстановить." : "Добавьте свои показатели или выберите подходящие в базе."}</p>${trash ? "" : '<button class="btn" data-st-tab="library">Открыть базу метрик</button>'}</div>`) +
    (!trash
      ? `<div class="flow-next"><span>Изменения сохраняются в этом проекте.</span><button class="btn primary" data-flow-nav="solution" ${!project.workflow.selected.length ? "disabled" : ""}>Настроить выбранные метрики</button></div>`
      : "")
  );
};
function stTree(rows) {
  const os = Studio.operations(project),
    needed = new Set();
  for (const m of rows)
    for (const id of m.operations) {
      let n = os.find((n) => n.id === id),
        seen = new Set();
      while (n && !seen.has(n.id)) {
        needed.add(n.id);
        seen.add(n.id);
        n = os.find((p) => p.id === n.parent);
      }
    }
  const branch = (n, depth = 0) => {
    const ms = rows.filter((m) => m.operations.includes(n.id)),
      children = os.filter((x) => x.parent === n.id && needed.has(x.id));
    return `<details class="st-branch" ${depth === 0 || StudioUI.expanded.has(n.id) ? "open" : ""} data-st-branch="${esc(n.id)}"><summary><span class="st-stage-type">${n.type === "subProcess" ? "Процесс" : "Операция"}</span><strong>${esc(n.name || n.id)}</strong><span>${ms.length} метрик</span></summary><div class="st-children">${[
      ...new Set(ms.map((m) => m.asset || "Показатели операции")),
    ]
      .map(
        (asset) =>
          `<details class="st-equipment" ${StudioUI.operation !== "all" ? "open" : ""}><summary>${esc(asset)} <span>${ms.filter((m) => (m.asset || "Показатели операции") === asset).length}</span></summary><div class="st-leaves">${ms
            .filter((m) => (m.asset || "Показатели операции") === asset)
            .map(
              (m) =>
                `<article class="st-leaf ${m.selected ? "selected" : ""}"><label><input type="checkbox" data-st-selected="${esc(m.id)}" ${m.selected ? "checked" : ""} ${!Studio.eligible(project, m) ? "disabled" : ""}><span>${esc(m.name)}</span></label><div><b>${stNum(stCurrent(m))}</b> ${esc(m.unit)}</div><small>${esc(stKind(m.kind))} · ${esc(stNorm(m))}</small><button class="text-button" data-st-edit="${esc(m.id)}">Изменить</button></article>`,
            )
            .join("")}</div></details>`,
      )
      .join(
        "",
      )}${children.map((c) => branch(c, depth + 1)).join("")}</div></details>`;
  };
  return `<div class="st-tree"><div class="st-tree-root">${esc(project.company.name)}</div>${os
    .filter((n) => needed.has(n.id) && !needed.has(n.parent))
    .map((n) => branch(n))
    .join(
      "",
    )}${rows.some((m) => !m.operations.length) ? `<details class="st-branch"><summary>Без привязки к этапу</summary>${stMetricTable(rows.filter((m) => !m.operations.length))}</details>` : ""}</div>`;
}
function stEditor(id) {
  const m = id
    ? studioBootstrap().metrics.find((m) => m.id === id)
    : Studio.newMetric({
        operations: StudioUI.operation !== "all" ? [StudioUI.operation] : [],
      });
  if (!m) return;
  const x = allMetricRows().find((x) => x.id === id),
    groups = ["sensor", "lab", "manual", "calc", "demo"];
  openDrawer(
    `<form id="st-metric-form" data-id="${esc(id || "")}"><div class="drawer-head"><div><span class="overline">${id ? "Редактирование" : "Новый показатель"}</span><h2>${id ? "Настроить метрику" : "Добавить метрику"}</h2></div><button type="button" class="close" data-action="close" aria-label="Закрыть">×</button></div><div class="st-form"><label class="st-full">Название<input name="name" required maxlength="200" value="${esc(m.name)}" placeholder="Например, потери продукта при переходе"></label><label>Единица измерения<input name="unit" maxlength="60" value="${esc(m.unit)}" placeholder="л/сутки, мин, °C"></label><label>Откуда данные<select name="kind">${groups.map((k) => `<option value="${k}" ${m.kind === k ? "selected" : ""}>${stKind(k)}</option>`).join("")}</select></label><fieldset class="st-full st-op-picker"><legend>К какому этапу относится</legend><input type="search" data-st-op-search placeholder="Найти этап"><div>${
      Studio.operations(project)
        .map(
          (n) =>
            `<label class="st-check" data-st-op-label><input type="checkbox" name="operation" value="${esc(n.id)}" ${m.operations.includes(n.id) ? "checked" : ""}><span>${esc(Studio.path(project, n.id))}</span></label>`,
        )
        .join("") || "<p>Сначала создайте или загрузите процесс.</p>"
    }</div></fieldset><label class="st-full">Оборудование или точка контроля<input name="asset" maxlength="200" value="${esc(m.asset)}" placeholder="Например, фасовочный автомат №1"></label><label>Текущее значение<input name="before" maxlength="100" ${m.legacy && ScenarioModel.derived[m.id] ? "readonly" : ""} value="${esc(stCurrent(m) ?? "")}" placeholder="Неизвестно">${m.legacy && ScenarioModel.derived[m.id] ? "<small>Рассчитывается из других показателей.</small>" : ""}</label>${!m.legacy ? `<label>Целевое значение<input name="after" maxlength="100" value="${esc(m.after ?? "")}" placeholder="Не задано"></label>` : '<div class="st-form-note">Изменение цели и расчёт эффекта — на следующем шаге «Настройка».</div>'}<label class="st-full">Норматив<input name="normRaw" maxlength="500" value="${esc(m.normRaw)}" placeholder="Например, 4 ± 2; не более 1; 2–6"></label><label class="st-full">Где и при каких условиях применяется<textarea name="condition" maxlength="3000" rows="3">${esc(m.condition)}</textarea></label><label class="st-full">Источник<input name="source" maxlength="1000" value="${esc(m.source)}"></label>${m.norms?.length ? `<details class="st-full"><summary>Все условия и нормативы из базы (${m.norms.length})</summary>${stNormDetails(m.norms)}</details>` : ""}${m.references?.length ? `<details class="st-full"><summary>Исходные ориентиры</summary>${m.references.map((r) => `<p>${esc(r.lo ?? "—")}…${esc(r.hi ?? "—")} ${esc(r.unit || "")} · ${esc(r.note || "")}</p>`).join("")}</details>` : ""}<p class="st-full st-form-error" id="st-form-error" role="alert"></p><div class="st-full st-form-footer"><button class="btn primary" type="submit">Сохранить метрику</button><button class="btn" type="button" data-action="close">Отмена</button></div></div></form>`,
  );
  setTimeout(
    () => document.querySelector("#st-metric-form [name=name]")?.focus(),
    30,
  );
}
function stNormDetails(norms) {
  return norms
    .map(
      (n) =>
        `<div class="st-source"><b>${esc(n["Продукт / условие"] || "Условие применения")}</b><p>${esc(n["Требование"] || "")} ${esc(n["Единица"] || "")}</p><small>${esc(n["Статус требования"] || "")} · ${esc(n["Пункт"] || "")}</small><p>${esc(n["Примечание"] || "")}</p>${stSources(n["Источники"])}</div>`,
    )
    .join("");
}
function stSources(ids) {
  return [...new Set(String(ids || "").match(/S\d+/g) || [])]
    .map((id) => {
      const s = FOOD_CATALOG.sources.find((x) => x.ID === id);
      if (!s) return "";
      const url = String(s["Ссылка"] || "");
      return `<p>${/^https?:\/\//.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(s["Документ"])}</a>` : esc(s["Документ"])}<small>${esc(s["Что проверено / ограничения"] || "")}</small></p>`;
    })
    .join("");
}
function stLibraryRows() {
  return FOOD_CATALOG.metrics
    .filter((m) => m["Направление"] === StudioUI.sector)
    .filter(
      (m) =>
        StudioUI.libraryStage === "all" || m["Этап"] === StudioUI.libraryStage,
    )
    .filter(
      (m) =>
        !StudioUI.libraryQuery ||
        [m["Показатель"], m["Этап"], m["Оборудование / узел"]]
          .join(" ")
          .toLocaleLowerCase("ru")
          .includes(StudioUI.libraryQuery.toLocaleLowerCase("ru")),
    );
}
function stLibraryPage() {
  const rows = stLibraryRows(),
    stages = [
      ...new Set(
        FOOD_CATALOG.metrics
          .filter((m) => m["Направление"] === StudioUI.sector)
          .map((m) => m["Этап"]),
      ),
    ];
  return `<div class="st-library-intro"><div><h2>Пищевая промышленность</h2><p>18 пищевых направлений и общие системы. Добавьте нужные показатели к выбранному этапу вашего процесса.</p></div><span class="tag">${FOOD_CATALOG.norms.length} требований с условиями применения</span></div><div class="st-filters"><label>Направление<select data-st-filter="sector">${Object.entries(
    FOOD_CATALOG.sectors,
  )
    .map(
      ([s, n]) =>
        `<option ${StudioUI.sector === s ? "selected" : ""} value="${esc(s)}">${esc(s)} · ${n}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Этап в базе<select data-st-filter="libraryStage"><option value="all">Все этапы</option>${stages.map((s) => `<option ${StudioUI.libraryStage === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label><label class="st-search">Поиск<input type="search" data-st-filter="libraryQuery" value="${esc(StudioUI.libraryQuery)}" placeholder="Показатель или оборудование"></label></div><div class="st-summary"><span>${rows.length} показателей · выбрано ${StudioUI.libraryPicked.size}</span><button class="text-button" data-st-action="library-all">Выбрать найденные</button></div><div class="st-library-target"><label>Добавить к этапу вашего проекта<select data-st-filter="libraryTarget">${stOperationOptions(StudioUI.libraryTarget, "Выберите этап")}</select></label><button class="btn primary" data-st-action="library-add" ${!StudioUI.libraryPicked.size || !StudioUI.libraryTarget ? "disabled" : ""}>Добавить выбранные · ${StudioUI.libraryPicked.size}</button></div><div class="st-table-wrap"><table class="st-table"><thead><tr><th></th><th>Метрика</th><th>Этап и оборудование в базе</th><th>Требования</th><th></th></tr></thead><tbody>${rows
    .slice(0, StudioUI.libraryLimit)
    .map((m) => {
      const norms = FOOD_CATALOG.norms.filter(
        (n) => n["Показатель ID"] === m.ID,
      );
      return `<tr><td><input type="checkbox" data-st-library-pick="${m.ID}" ${StudioUI.libraryPicked.has(m.ID) ? "checked" : ""} aria-label="Добавить ${esc(m["Показатель"])}"></td><td><b>${esc(m["Показатель"])}</b><small>${esc(m["Единица"] || "")} · ${esc(m["Получение данных"] || "")}</small></td><td>${esc(m["Этап"])}<small>${esc(m["Оборудование / узел"])}</small></td><td>${norms.length ? `${norms.length} условий` : "Заводской регламент"}</td><td><button class="text-button" data-st-library-detail="${m.ID}">Подробнее</button></td></tr>`;
    })
    .join(
      "",
    )}</tbody></table></div>${rows.length > StudioUI.libraryLimit ? '<button class="btn st-more" data-st-action="library-more">Показать ещё 40</button>' : ""}`;
}
function stLibraryDetail(id) {
  const m = FOOD_CATALOG.metrics.find((x) => x.ID === id);
  if (!m) return;
  const norms = FOOD_CATALOG.norms.filter((n) => n["Показатель ID"] === id);
  openDrawer(
    `<div class="drawer-head"><div><span class="overline">${esc(m["Направление"])}</span><h2>${esc(m["Показатель"])}</h2></div><button class="close" data-action="close">×</button></div><p>${esc(m["Этап"])} · ${esc(m["Оборудование / узел"])}</p><dl class="st-dl"><dt>Единица</dt><dd>${esc(m["Единица"] || "—")}</dd><dt>Получение данных</dt><dd>${esc(m["Получение данных"] || "—")}</dd><dt>Назначение</dt><dd>${esc(m["Назначение"] || "—")}</dd></dl><p>${esc(m["Основание и границы"] || "")}</p>${m["Формула / определение"] ? `<h3>Определение</h3><p>${esc(m["Формула / определение"])}</p>` : ""}<h3>Нормативы и условия</h3>${norms.length ? stNormDetails(norms) : "<p>Общий численный предел не задан. Укажите требование вашего продукта и оборудования.</p>"}${stSources(m["Источники"])}<button class="btn primary" data-st-library-choose="${id}">Выбрать показатель</button>`,
  );
}
function stImportOpen() {
  if (!document.getElementById("st-excel-file")) {
    const input = document.createElement("input");
    input.type = "file";
    input.id = "st-excel-file";
    input.accept = ".xlsx,.xls,.csv";
    input.hidden = true;
    document.body.append(input);
    input.addEventListener("change", stReadImport);
  }
  document.getElementById("st-excel-file").click();
}
async function stReadImport(e) {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    if (f.size > 12e6) throw Error("Выберите файл до 12 МБ");
    const book = XLSX.read(await f.arrayBuffer(), { type: "array" });
    const sheet =
        book.SheetNames.find((n) => /метрик|регламент/i.test(n)) ||
        book.SheetNames[0],
      rows = XLSX.utils.sheet_to_json(book.Sheets[sheet], {
        header: 1,
        defval: "",
        raw: false,
      });
    StudioUI.importRows = Studio.matchImport(project, Studio.candidates(rows));
    if (StudioUI.importRows.length > 3000)
      throw Error("За один раз можно добавить до 3 000 метрик");
    if (!StudioUI.importRows.length) throw Error("В таблице нет показателей");
    StudioUI.importName = f.name;
    StudioUI.importLimit = 40;
    stImportPreview();
  } catch (err) {
    toast(err.message);
  }
}
function stImportPreview() {
  const rows = StudioUI.importRows;
  if (!rows) return;
  openDrawer(
    `<div class="drawer-head"><div><span class="overline">Предпросмотр Excel</span><h2>Проверить перед загрузкой</h2></div><button class="close" data-st-action="import-cancel">×</button></div><p>${esc(StudioUI.importName)} · ${rows.length} строк. Изменения появятся в проекте после подтверждения.</p><div class="st-import-bulk"><label>Привязать все выбранные строки к этапу<select id="st-import-operation">${stOperationOptions("", "Выберите этап")}</select></label><button class="btn" data-st-action="import-bind">Применить</button></div><div class="st-import-list">${rows
      .slice(0, StudioUI.importLimit)
      .map(
        (r, i) =>
          `<article class="st-import-row"><div class="st-actions"><label class="st-check"><input type="checkbox" data-st-import-row="${i}" data-st-import-key="keep" ${r.keep ? "checked" : ""}>Строка ${r.row}</label>${r.matches.length ? '<span class="tag amber">Есть похожий показатель</span>' : ""}</div><label>Метрика<input data-st-import-row="${i}" data-st-import-key="name" value="${esc(r.name)}"></label><div class="st-form"><label>Единица<input data-st-import-row="${i}" data-st-import-key="unit" value="${esc(r.unit)}"></label><label>Норматив<input data-st-import-row="${i}" data-st-import-key="normRaw" value="${esc(r.normRaw)}"></label></div><label>Этап<select data-st-import-row="${i}" data-st-import-key="operation">${stOperationOptions(r.operation, "Без привязки — уточнить позже")}</select></label>${r.stage ? `<small>В файле: ${esc(r.stage)}</small>` : ""}${r.bindingReason?`<small>Привязано: ${esc(r.bindingReason)}</small>`:!r.operation&&r.suggestions?.length?`<small>Возможные этапы: ${r.suggestions.map(id=>esc(Studio.path(project,id))).join(" · ")}</small>`: ""}${r.matches.length ? `<label>Что сделать с совпадением<select data-st-import-row="${i}" data-st-import-key="decision"><option value="review" ${r.decision === "review" ? "selected" : ""}>Выберите действие</option><option value="add" ${r.decision === "add" ? "selected" : ""}>Добавить как отдельную метрику</option><option value="replace" ${r.decision === "replace" ? "selected" : ""}>Обновить выбранную метрику проекта</option><option value="skip" ${r.decision === "skip" ? "selected" : ""}>Пропустить строку</option></select></label><label>Метрика проекта<select data-st-import-row="${i}" data-st-import-key="existingId">${r.matches.map((m) => `<option value="${esc(m.id)}" ${r.existingId === m.id ? "selected" : ""}>${esc(m.name)} · ${esc(m.asset||'Точка не указана')} · ${esc(stLabel(m))}</option>`).join("")}</select></label>` : ""}</article>`,
      )
      .join(
        "",
      )}</div>${rows.length > StudioUI.importLimit ? `<button class="btn" data-st-import-more>Показать ещё 40 строк</button>` : ""}<p id="st-import-error" role="alert"></p><div class="st-form-footer"><button class="btn primary" data-st-action="import-commit">Добавить в проект</button><button class="btn" data-st-action="import-cancel">Отмена</button></div>`,
  );
}
function stLibraryAdd() {
  const target = StudioUI.libraryTarget;
  if (!Studio.operations(project).some((n) => n.id === target))
    return toast("Выберите этап проекта");
  let added = 0,
    duplicates = 0;
  const s = studioBootstrap();
  for (const id of StudioUI.libraryPicked) {
    const r = FOOD_CATALOG.metrics.find((m) => m.ID === id);
    if (!r) continue;
    if (
      s.metrics.some(
        (m) =>
          !m.deletedAt && m.libraryId === id && m.operations.includes(target),
      )
    ) {
      duplicates++;
      continue;
    }
    const mode = r["Получение данных"] || "",
      kind = /лаборат/i.test(mode)
        ? "lab"
        : /расч[её]т/i.test(mode)
          ? "calc"
          : /датчик|плк|автомат/i.test(mode)
            ? "sensor"
            : "manual";
    s.metrics.push(
      Studio.newMetric({
        name: r["Показатель"],
        unit: r["Единица"] || "",
        asset: r["Оборудование / узел"] || "",
        kind,
        operations: [target],
        origin: "library",
        libraryId: id,
        sector: r["Направление"],
        stageName: r["Этап"],
        source: r["Источники"] || "",
        condition: r["Основание и границы"] || "",
        formula: r["Формула / определение"] || "",
        norms: clone(
          FOOD_CATALOG.norms.filter((n) => n["Показатель ID"] === id),
        ),
        sourceRecords: clone(
          FOOD_CATALOG.sources.filter((n) =>
            (String(r["Источники"]).match(/S\d+/g) || []).includes(n.ID),
          ),
        ),
      }),
    );
    added++;
  }
  StudioUI.libraryPicked.clear();
  StudioUI.tab = "project";
  StudioUI.operation = target;
  StudioUI.query = "";
  StudioUI.selected = false;
  stRefresh();
  toast(
    `Добавлено: ${added}${duplicates ? ". Уже есть на этапе: " + duplicates : ""}`,
  );
}
const stOldSolution = solutionPage;
solutionPage = function () {
  const html = stOldSolution(),
    rows = studioBootstrap().metrics.filter(
      (m) => m.selected && !m.legacy && Studio.eligible(project, m),
    );
  return (
    html +
    (rows.length
      ? `<section class="section st-targets"><h2>Показатели вашего процесса</h2><p>Факт и цель задаются отдельно. Контрольные показатели сами по себе не создают денежную экономию.</p>${rows.map((m) => `<article class="st-target-card"><div><h3>${esc(m.name)}</h3><p>${esc(stLabel(m))} · ${esc(m.unit)}</p></div><label>Сейчас<input data-st-value="${esc(m.id)}" data-st-value-key="before" value="${esc(m.before ?? "")}" placeholder="Неизвестно"></label><label>Цель<input data-st-value="${esc(m.id)}" data-st-value-key="after" value="${esc(m.after ?? "")}" placeholder="Не задано"></label><button class="btn" data-st-edit="${esc(m.id)}">Условия и норматив</button></article>`).join("")}</section>`
      : "")
  );
};
function stHandleClick(e) {
  const b = e.target.closest(
    "[data-st-action],[data-st-tab],[data-st-edit],[data-st-delete],[data-st-restore],[data-st-view],[data-st-library-detail],[data-st-library-choose]",
  );
  if (!b) return;
  const d = b.dataset;
  if (d.stTab) {
    StudioUI.tab = d.stTab;
    StudioUI.limit = 60;
    render();
  } else if (d.stView) {
    StudioUI.view = d.stView;
    catalogMode = "list";
    render();
  } else if (d.stEdit) stEditor(d.stEdit);
  else if (d.stDelete) {
    const m = studioBootstrap().metrics.find((m) => m.id === d.stDelete);
    openDrawer(
      `<div class="drawer-head"><h2>Удалить метрику?</h2><button class="close" data-action="close">×</button></div><p>${esc(m.name)}</p><p>Она исчезнет из карты и текущего решения. Сохранённые документы останутся прежними. Восстановить показатель можно в корзине.</p><button class="btn primary" data-st-confirm-delete="${esc(m.id)}">Удалить метрику</button>`,
    );
  } else if (d.stRestore) {
    Studio.restore(project, d.stRestore);
    stRefresh();
    toast("Метрика восстановлена");
  } else if (d.stLibraryDetail) stLibraryDetail(d.stLibraryDetail);
  else if (d.stLibraryChoose) {
    StudioUI.libraryPicked.add(d.stLibraryChoose);
    closeDrawer();
    render();
  } else
    switch (d.stAction) {
      case "add":
        stEditor();
        break;
      case "import":
        stImportOpen();
        break;
      case "more":
        StudioUI.limit += 60;
        render();
        break;
      case "library-more":
        StudioUI.libraryLimit += 40;
        render();
        break;
      case "library-all":
        stLibraryRows().forEach((m) => StudioUI.libraryPicked.add(m.ID));
        render();
        break;
      case "library-add":
        stLibraryAdd();
        break;
      case "select-visible":
        for (const m of stRows())
          if (Studio.eligible(project, m)) m.selected = true;
        stSave();
        render();
        break;
      case "import-cancel":
        StudioUI.importRows = null;
        closeDrawer();
        break;
      case "import-bind": {
        const op = document.getElementById("st-import-operation").value;
        if (!op) return toast("Выберите этап");
        for (const r of StudioUI.importRows) if (r.keep) r.operation = op;
        stImportPreview();
        break;
      }
      case "import-commit":
        try {
          const n = Studio.commitImport(project, StudioUI.importRows);
          StudioUI.importRows = null;
          closeDrawer();
          StudioUI.tab = "project";
          stRefresh();
          toast(`Загружено строк: ${n}`);
        } catch (err) {
          document.getElementById("st-import-error").textContent = err.message;
        }
        break;
    }
}
document.addEventListener("click", stHandleClick);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-st-confirm-delete]");
  if (!b) return;
  Studio.remove(project, b.dataset.stConfirmDelete);
  closeDrawer();
  stRefresh();
  toast("Метрика перемещена в корзину");
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.stSelected) {
    selectMetric(el.dataset.stSelected, el.checked);
    render();
  }
  if (el.dataset.stFilter) {
    const k = el.dataset.stFilter;
    StudioUI[k] = el.type === "checkbox" ? el.checked : el.value;
    StudioUI.limit = 60;
    if (k === "sector") {
      StudioUI.libraryStage = "all";
      StudioUI.libraryLimit = 40;
    }
    render();
  }
  if (el.dataset.stLibraryPick) {
    el.checked
      ? StudioUI.libraryPicked.add(el.dataset.stLibraryPick)
      : StudioUI.libraryPicked.delete(el.dataset.stLibraryPick);
    render();
  }
  if (el.dataset.stImportRow !== undefined) {
    const r = StudioUI.importRows?.[+el.dataset.stImportRow];
    if (r)
      r[el.dataset.stImportKey] =
        el.type === "checkbox" ? el.checked : el.value;
  }
  if (el.dataset.stValue) {
    const m = studioBootstrap().metrics.find(
        (m) => m.id === el.dataset.stValue,
      ),
      v = el.value.trim().replace(",", ".");
    m[el.dataset.stValueKey] =
      v === ""
        ? null
        : Number.isFinite(Number(v))
          ? Number(v)
          : el.value.trim();
    stSave();
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.stFilter && el.type === "search") {
    const key = el.dataset.stFilter,
      start = el.selectionStart,
      end = el.selectionEnd;
    StudioUI[key] = el.value;
    StudioUI.limit = 60;
    render();
    const next = document.querySelector('[data-st-filter="' + key + '"]');
    next?.focus();
    next?.setSelectionRange(start, end);
  }
  if (el.hasAttribute("data-st-op-search")) {
    const q = el.value.toLocaleLowerCase("ru");
    document
      .querySelectorAll("[data-st-op-label]")
      .forEach(
        (l) => (l.hidden = !l.textContent.toLocaleLowerCase("ru").includes(q)),
      );
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "st-metric-form") return;
  e.preventDefault();
  const form = e.target,
    fd = new FormData(form),
    id = form.dataset.id,
    s = studioBootstrap(),
    m = s.metrics.find((m) => m.id === id),
    value = (x) => String(fd.get(x) || "").trim(),
    parse = (x) =>
      x === ""
        ? null
        : Number.isFinite(Number(x.replace(",", ".")))
          ? Number(x.replace(",", "."))
          : x,
    operations = fd.getAll("operation");
  if (!value("name")) return;
  const before = parse(value("before"));
  if (
    m?.legacy &&
    m.baseKey &&
    (typeof before !== "number" || !Number.isFinite(before))
  ) {
    document.getElementById("st-form-error").textContent =
      "Для этого показателя нужно числовое значение.";
    return;
  }
  const definition = m?.baseKey
    ? M.groups.flatMap((g) => g.fields).find((f) => f.key === m.baseKey)
    : null;
  if (definition && (before < definition.min || before > definition.max)) {
    document.getElementById("st-form-error").textContent =
      "Допустимый диапазон: " +
      definition.min +
      "…" +
      definition.max +
      " " +
      m.unit;
    return;
  }
  const values = {
    name: value("name"),
    unit: value("unit"),
    kind: value("kind"),
    asset: value("asset"),
    operations,
    normRaw: value("normRaw"),
    norm: Studio.parseNorm(value("normRaw")),
    before,
    source: value("source"),
    condition: value("condition"),
  };
  if (m) {
    Object.assign(m, values);
    if (!m.legacy) m.after = parse(value("after"));
    else if (m.baseKey && typeof before === "number")
      project.model.base[m.baseKey] = before;
    else if (m.legacy) {
      const x = studioOldRows().find((x) => x.id === id);
      if (x) project.typical[x.e.id + "." + x.j] = before;
    }
  } else
    s.metrics.push(
      Studio.newMetric({ ...values, after: parse(value("after")) }),
    );
  closeDrawer();
  stRefresh();
  toast("Метрика сохранена");
});
/* Keep the older entry points available to linked process and map controls. */
customMetricForm = () => stEditor();
catalogueDetail = (id) => stEditor(id);
studioApplyCatalog();
const stRender = render;
render = function () {
  studioBootstrap();
  stRender();
  if (page === "metrics") document.body.classList.remove("canvas-page");
};
render();
/* Explicitly choose a product condition; never silently pick the first norm in a list. */
const stEditBeforeConditions = stEditor;
stEditor = function (id) {
  stEditBeforeConditions(id);
  const m = studioBootstrap().metrics.find((m) => m.id === id);
  if (!m?.norms?.length) return;
  document
    .querySelector("#st-metric-form .st-form")
    ?.insertAdjacentHTML(
      "afterbegin",
      `<label class="st-full">Выбрать условие из базы<select data-st-norm-condition="${esc(id)}"><option value="">Свой норматив / ещё не выбрано</option>${m.norms.map((n) => `<option value="${esc(n.ID)}" ${m.activeNorm === n.ID ? "selected" : ""}>${esc(n["Продукт / условие"] || "Условие")} · ${esc(n["Требование"] || "")} ${esc(n["Единица"] || "")}</option>`).join("")}</select></label>`,
    );
};
document.addEventListener("change", (e) => {
  const el = e.target;
  if (!el.dataset.stNormCondition) return;
  const m = studioBootstrap().metrics.find(
      (m) => m.id === el.dataset.stNormCondition,
    ),
    n = m.norms.find((n) => n.ID === el.value);
  const form = document.getElementById("st-metric-form");
  if (!n) {delete form.dataset.activeNorm;return;}
  form.elements.normRaw.value = n["Требование"] || "";
  form.elements.condition.value = [n["Продукт / условие"], n["Примечание"]]
    .filter(Boolean)
    .join(". ");
  form.dataset.activeNorm = n.ID;
});
document.addEventListener(
  "submit",
  (e) => {
    if (e.target.id !== "st-metric-form" || !e.target.dataset.id) return;
    const m = studioBootstrap().metrics.find(
      (m) => m.id === e.target.dataset.id,
    );
    if (m) m.activeNorm = e.target.dataset.activeNorm || m.activeNorm || null;
  },
  true,
);
const stPriorValidation = P.validate;
P.validate = function (p) {
  return (
    stPriorValidation(p) &&
    (!p.studio || Studio.valid(p.studio)) &&
    (!p.comparisons ||
      p.comparisons.every(
        (c) => !c.project?.studio || Studio.valid(c.project.studio),
      ))
  );
};
/* Renaming a selected metric is also reflected in the shared driver metadata. */
const stPriorSync = Studio.sync;
Studio.sync = function (p) {
  stPriorSync(p);
  for (const m of p.studio.metrics) {
    p.workflow.metricMap[m.id].name = m.name;
  }
  return p;
};
const stChooseExcel = stImportOpen;
stImportOpen = function () {
  openDrawer(
    `<div class="drawer-head"><div><span class="overline">Технологический регламент</span><h2>Загрузить показатели из Excel</h2></div><button class="close" data-action="close">×</button></div><p>В таблице нужны название метрики, единица измерения и норматив. Этап и оборудование можно указать в файле или выбрать при загрузке.</p><div class="st-table-wrap section"><table class="st-table" style="min-width:0"><thead><tr><th>Метрика</th><th>Единица измерения</th><th>Норматив</th></tr></thead><tbody><tr><td>Название показателя</td><td>Единица</td><td>Требование вашего регламента</td></tr></tbody></table></div><p class="section">Перед сохранением вы увидите все строки, настроите привязку к этапам и проверите совпадения.</p><div class="st-actions section"><button class="btn primary" data-st-choose-excel>Выбрать файл Excel</button><button class="btn" data-st-excel-template>Скачать шаблон</button></div>`,
  );
};
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-st-choose-excel]")) return stChooseExcel();
  if (e.target.closest("[data-st-excel-template]")) {
    const w = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      w,
      XLSX.utils.aoa_to_sheet([
        ["Метрика", "Единица измерения", "Норматив", "Этап", "Оборудование"],
      ]),
      "Метрики",
    );
    XLSX.utils.book_append_sheet(
      w,
      XLSX.utils.aoa_to_sheet([
        ["Как заполнить"],
        ["Одна строка — одна метрика с условиями конкретного продукта."],
        [
          "Этап: название или идентификатор операции BPMN. Можно оставить пустым и выбрать при загрузке.",
        ],
        [
          "Норматив: число, диапазон, допустимое отклонение или текст вашего регламента.",
        ],
        [
          "Неизвестные значения не подменяются нулями. Факт и цель заполняются в проекте отдельно.",
        ],
      ]),
      "Как заполнить",
    );
    XLSX.writeFile(w, "Шаблон_метрик.xlsx");
  }
});

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-st-import-more]")) {
    StudioUI.importLimit += 40;
    stImportPreview();
  }
});
