/* BPMN editing is a draft until the user applies it. Metric bindings use stable element IDs. */
let stEditingBpmn = false,
  stBpmnDraft = "",
  stModeler = null,
  stBpmnError = "",
  stPendingBpmn = null;
const stOldProcess = processPage,
  stOldMountBpmn = mountBpmn;
function stScopeMetrics(id) {
  return studioBootstrap().metrics.filter(
    (m) =>
      !m.deletedAt &&
      m.operations.some(
        (o) =>
          o === id ||
          Studio.path(project, o).startsWith(Studio.path(project, id) + " / "),
      ),
  );
}
function stGoMetrics(id) {
  StudioUI.operation = id || "all";
  StudioUI.tab = "project";
  catalogStage = "all";
  StudioUI.view = "list";
  catalogMode = "list";
  goFlow("metrics");
}
processPage = function () {
  if (stEditingBpmn)
    return `<div class="st-head"><div><span class="overline">Бизнес-процесс</span><h1>Редактор процесса</h1><p>Добавляйте операции, соединяйте их и задавайте названия двойным нажатием.</p></div><div class="st-actions"><button class="btn" data-st-bpmn="cancel">Отмена</button><button class="btn primary" data-st-bpmn="apply">Сохранить процесс</button></div></div><div class="st-editor" id="st-bpmn-editor"></div><p id="st-bpmn-error" role="alert">${esc(stBpmnError)}</p>`;
  if (processMode === "metrics") return metricsPage();
  if (!process.nodes.length)
    return `<div class="st-head"><div><span class="overline">${esc(project.company.name)}</span><h1>Как устроено производство</h1><p>Загрузите готовую схему или соберите её здесь.</p></div></div><div class="st-empty"><h2>Добавьте бизнес-процесс</h2><p>Его этапы станут основой карты метрик.</p><div class="st-actions" style="justify-content:center"><button class="btn primary" data-action="import-bpmn">Загрузить BPMN</button><button class="btn" data-st-bpmn="create">Создать внутри</button></div></div>`;
  const html = stOldProcess(),
    sel = process.nodes.find((n) => n.id === processId),
    metrics = sel ? stScopeMetrics(sel.id) : [];
  return (
    `<div class="st-process-toolbar"><button class="btn" data-st-bpmn="edit">Редактировать схему</button><button class="btn" data-st-bpmn="scope">Выбрать этапы проекта</button><button class="text-button" data-st-bpmn="download">Скачать BPMN</button></div>` +
    html.replace(
      /<div class="process-selection-bar">[\s\S]*?<div class="flow-next">/,
      '<div class="flow-next">',
    ) +
    (sel
      ? `<div class="st-process-metrics"><div><h3>${esc(sel.name || sel.id)}</h3><p>${metrics.length} метрик на этом этапе и вложенных операциях</p></div><div class="st-actions"><button class="btn" data-st-process-metrics="${esc(sel.id)}">Открыть метрики этапа</button><button class="btn primary" data-st-process-add="${esc(sel.id)}">Добавить метрику</button></div></div>`
      : "")
  );
};
mountBpmn = async function () {
  if (stEditingBpmn) return;
  await stOldMountBpmn();
  const el = document.getElementById("bpmn-native");
  if (!el || !viewer) return;
  try {
    viewer.get("canvas").zoom("fit-viewport", "auto");
    viewer.get("eventBus").on("element.click", 1500, (e) => {
      const id = e.element?.id;
      if (!Studio.operations(project).some((n) => n.id === id)) return;
      processId = id;
      const old = document.getElementById("st-process-panel");
      old?.remove();
      el.parentElement.insertAdjacentHTML(
        "beforeend",
        `<div class="st-process-metrics" id="st-process-panel"><div><h3>${esc(process.nodes.find((n) => n.id === id)?.name || id)}</h3><p>${stScopeMetrics(id).length} показателей</p></div><button class="btn primary" data-st-process-metrics="${esc(id)}">Метрики этапа</button></div>`,
      );
    });
  } catch (err) {
    console.warn("BPMN fit:", err.message);
  }
};
async function stMountEditor() {
  const host = document.getElementById("st-bpmn-editor");
  if (!host) return;
  try {
    stModeler?.destroy();
    stModeler = new BpmnModeler({ container: host });
    if (stBpmnDraft) await stModeler.importXML(stBpmnDraft);
    else await stModeler.createDiagram();
    stModeler.get("canvas").zoom("fit-viewport", "auto");
    const current = stModeler;
    current.on("commandStack.changed", () => {
      current
        .saveXML({ format: true })
        .then(({ xml }) => {
          if (stModeler === current) stBpmnDraft = xml;
        })
        .catch(() => {});
    });
  } catch (err) {
    document.getElementById("st-bpmn-error").textContent =
      "Не удалось открыть схему: " + err.message;
  }
}
function stApplyBpmn(xml, proc) {
  project.process = proc;
  project.processXml = xml;
  process = proc;
  StudioUI.operation = "all";
  processId = null;
  const s = studioBootstrap();
  for (const m of s.metrics)
    if (m.operations.some((id) => !proc.nodes.some((n) => n.id === id)))
      m.bindingReview = true;
  for (const m of s.metrics)
    if (m.operations.every((id) => proc.nodes.some((n) => n.id === id)))
      delete m.bindingReview;
  stRebuild();
  stSave();
}
function stScopeEditor() {
  const s = studioBootstrap();
  openDrawer(
    `<div class="drawer-head"><div><span class="overline">Область проекта</span><h2>Какие этапы включить</h2></div><button class="close" data-action="close">×</button></div><p>Вложенные операции наследуют выбор родителя. Фильтр в каталоге меняет только отображение.</p><button class="btn" data-st-scope-all>Всё производство</button><div class="st-process-list section">${Studio.operations(
      project,
    )
      .map(
        (n) =>
          `<article class="st-process-item"><div><b>${esc(n.name || n.id)}</b><p>${esc(Studio.path(project, n.id))} · ${stScopeMetrics(n.id).length} метрик</p></div><select data-st-scope="${esc(n.id)}" aria-label="Область: ${esc(n.name || n.id)}"><option value="inherit" ${!Object.hasOwn(s.scopeRules, n.id) ? "selected" : ""}>Наследовать</option><option value="yes" ${s.scopeRules[n.id] === true ? "selected" : ""}>Включить</option><option value="no" ${s.scopeRules[n.id] === false ? "selected" : ""}>Исключить</option></select></article>`,
      )
      .join("")}</div>`,
  );
}
$("bpmn-file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 5e6) throw Error("Файл больше 5 МБ");
    const xml = await file.text(),
      proc = parseValueBpmn(xml);
    stPendingBpmn = { xml, proc };
    const lost = studioBootstrap().metrics.filter(
      (m) =>
        !m.deletedAt &&
        m.operations.some((id) => !proc.nodes.some((n) => n.id === id)),
    ).length;
    openDrawer(
      `<div class="drawer-head"><h2>Проверить схему</h2><button class="close" data-action="close">×</button></div><p>${esc(file.name)}</p><div class="st-editor-preview"><h3>${Studio.operations({ process: proc }).length} операций</h3><p>${lost ? `${lost} метрик потребуют новой привязки. Их значения и документы сохранятся.` : "Существующие привязки по идентификаторам сохранятся."}</p>${proc.nodes
        .filter((n) => n.type === "subProcess" || n.type === "task")
        .slice(0, 10)
        .map((n) => `<p>${esc(n.name || n.id)}</p>`)
        .join(
          "",
        )}</div><button class="btn primary" data-st-bpmn="import-apply">Использовать в этом проекте</button><button class="btn" data-action="close">Отмена</button>`,
    );
  } catch (err) {
    toast("Не удалось открыть BPMN: " + err.message);
  }
};
document.addEventListener("click", async (e) => {
  let b = e.target.closest("[data-st-process-metrics]");
  if (b) return stGoMetrics(b.dataset.stProcessMetrics);
  b = e.target.closest("[data-st-process-add]");
  if (b) {
    StudioUI.operation = b.dataset.stProcessAdd;
    return stEditor();
  }
  if (e.target.closest("[data-st-scope-all]")) {
    const s = studioBootstrap();
    s.scopeConfigured = false;
    s.scopeRules = {};
    stSave();
    stScopeEditor();
    return;
  }
  b = e.target.closest("[data-st-bpmn]");
  if (!b) return;
  switch (b.dataset.stBpmn) {
    case "create":
    case "edit":
      stBpmnDraft =
        b.dataset.stBpmn === "edit" ? project.processXml || BPMN_XML : "";
      stEditingBpmn = true;
      stBpmnError = "";
      processMode = "bpmn";
      render();
      break;
    case "cancel":
      stEditingBpmn = false;
      stModeler?.destroy();
      stModeler = null;
      render();
      break;
    case "apply":
      try {
        const { xml } = await stModeler.saveXML({ format: true }),
          proc = parseValueBpmn(xml);
        stApplyBpmn(xml, proc);
        stEditingBpmn = false;
        stModeler.destroy();
        stModeler = null;
        render();
        toast("Процесс сохранён. Метрики связаны по этапам.");
      } catch (err) {
        document.getElementById("st-bpmn-error").textContent = err.message;
      }
      break;
    case "import-apply":
      if (stPendingBpmn) {
        stApplyBpmn(stPendingBpmn.xml, stPendingBpmn.proc);
        stPendingBpmn = null;
        closeDrawer();
        render();
        toast("Схема обновлена");
      }
      break;
    case "scope":
      stScopeEditor();
      break;
    case "download":
      download(
        "production.bpmn",
        project.processXml || BPMN_XML,
        "application/xml",
      );
      break;
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (!el.dataset.stScope) return;
  const s = studioBootstrap(),
    id = el.dataset.stScope;
  if (!s.scopeConfigured) {
    /* Start from all selected; explicit child rules then override parents. */ for (const n of Studio.operations(
      project,
    ).filter((n) => !n.parent))
      s.scopeRules[n.id] = true;
    s.scopeConfigured = true;
  }
  if (el.value === "inherit") delete s.scopeRules[id];
  else s.scopeRules[id] = el.value === "yes";
  stSave();
  toast("Область проекта обновлена");
});
const stProcessRender = render;
render = function () {
  stProcessRender();
  if (page === "process" && stEditingBpmn) queueMicrotask(stMountEditor);
};
/* Older shortcuts route to the same operation filter rather than a second catalogue. */
document.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest(
      "[data-open-process-metrics],[data-view-process-metrics]",
    );
    if (!b) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    stGoMetrics(processId);
  },
  true,
);
const stProcessInstall = installProjectData;
installProjectData = function () {
  stEditingBpmn = false;
  stPendingBpmn = null;
  stBpmnDraft = "";
  stModeler?.destroy();
  stModeler = null;
  stProcessInstall();
  processMode = "bpmn";
  StudioUI.tab = "project";
  StudioUI.query = "";
  StudioUI.kind = "all";
  StudioUI.origin = "all";
  StudioUI.selected = false;
  StudioUI.libraryTarget = "";
  StudioUI.libraryPicked.clear();
  StudioUI.expanded.clear();
};
