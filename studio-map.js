/* Spatial view of the same operation → equipment → metric register. No copied metric values. */
let stMapZoom = 1,
  stMapX = 0,
  stMapY = 0,
  stMapLast = null;
let stMapKey="", stMapAnchor=null, stMapFull=false;
function stWrap(text, max = 30) {
  const words = String(text).split(/\s+/),
    lines = [""];
  for (const w of words) {
    const last = lines.length - 1;
    if ((lines[last] + " " + w).trim().length > max && lines[last])
      lines.push(w);
    else lines[last] = (lines[last] + " " + w).trim();
  }
  return lines;
}
function stMapData(rows) {
  const ops = Studio.operations(project),
    needed = new Set();
  for (const m of rows)
    for (const id of m.operations) {
      let n = ops.find((n) => n.id === id),
        seen = new Set();
      while (n && !seen.has(n.id)) {
        needed.add(n.id);
        seen.add(n.id);
        n = ops.find((x) => x.id === n.parent);
      }
    }
  const nodeFor = (n) => {
    const direct = rows.filter((m) => m.operations.includes(n.id)),
      childOps = ops
        .filter((x) => x.parent === n.id && needed.has(x.id))
        .map(nodeFor),
      assets = [
        ...new Set(direct.map((m) => m.asset || "Показатели операции")),
      ].map((asset) => ({
        id: "asset:" + n.id + ":" + asset,
        name: asset,
        type: "asset",
        children: direct
          .filter((m) => (m.asset || "Показатели операции") === asset)
          .map((m) => ({
            id: "metric:" + m.id,
            name: m.name,
            type: "metric",
            metric: m,
            children: [],
          })),
      }));
    return {
      id: n.id,
      name: n.name || n.id,
      type: "operation",
      children: [...childOps, ...assets],
    };
  };
  const roots = ops
      .filter((n) => needed.has(n.id) && !needed.has(n.parent))
      .map(nodeFor),
    unbound = rows.filter((m) => !m.operations.some((id) => needed.has(id)));
  if (unbound.length)
    roots.push({
      id: "unbound",
      name: "Без привязки к этапу",
      type: "operation",
      children: unbound.map((m) => ({
        id: "metric:" + m.id,
        name: m.name,
        type: "metric",
        metric: m,
        children: [],
      })),
    });
  const root = {
    id: "root",
    name: project.company.name,
    type: "root",
    children: roots,
  };
  const nodes = [],
    edges = [];
  let leaf = 0,
    maxDepth = 0;
  function walk(n, depth = 0, parent = null) {
    const expanded =
        n.id === "root" ||
        StudioUI.expanded.has(n.id) ||
        (StudioUI.operation !== "all" && n.type === "operation"),
      cs = expanded ? n.children : [];
    const children = cs.map((c) => walk(c, depth + 1, n));
    n.height = n.type === "metric" ? 112 : 98;
    n.x = 30 + depth * 330;
    n.y = children.length
      ? (children[0].y + children.at(-1).y) / 2
      : 30 + leaf++ * 142;
    n.open = expanded;
    n.depth = depth;
    maxDepth = Math.max(maxDepth, depth);
    nodes.push(n);
    if (parent) edges.push({ from: parent, to: n });
    return n;
  }
  walk(root);
  return {
    nodes,
    edges,
    w: (maxDepth + 1) * 330 + 40,
    h: Math.max(550, leaf * 142 + 70),
  };
}
function stMapSvg(g) {
  return `<g class="st-map-lines">${g.edges.map(({ from: a, to: b }) => `<path d="M${a.x + 280},${a.y + 48} C${a.x + 315},${a.y + 48} ${b.x - 35},${b.y + 48} ${b.x},${b.y + 48}"/>`).join("")}</g>${g.nodes
    .map((n) => {
      const metric = n.metric,
        lines = stWrap(n.name, 29).slice(0, 3),
        available = metric && (metric.withinScope ?? Studio.eligible(project, metric)),
        selected = available && metric?.selected;
      return `<g class="st-map-node ${n.type} ${selected ? "selected" : ""}" transform="translate(${n.x} ${n.y})" role="button" tabindex="0" aria-label="${esc(n.name)}" data-st-map-node="${esc(n.id)}"><rect width="280" height="${n.height}" rx="10"/><text x="16" y="21" class="st-map-label">${n.type === "root" ? "Предприятие" : n.type === "operation" ? "Этап BPMN" : n.type === "asset" ? "Оборудование / точка контроля" : esc(stKind(metric.kind)+(available?"":" · Вне охвата"))}</text>${lines.map((l, i) => `<text x="${metric ? 40 : 16}" y="${43 + i * 17}" class="st-map-title">${esc(l)}</text>`).join("")}${metric ? `<text x="16" y="${n.height - 14}" class="st-map-value">${esc(String(stCurrent(metric) ?? "Не задано"))} ${esc(metric.unit)}</text><g ${available?`role="button" tabindex="0" aria-label="${selected ? "Убрать из решения" : "Выбрать метрику"} ${esc(metric.name)}" data-st-map-pick="${esc(metric.id)}"`:`aria-disabled="true" opacity=".35"`}><rect class="st-map-checkbox" x="14" y="31" width="18" height="18" rx="4"/>${selected ? '<path d="M18 40l4 4 7-9" class="st-map-check"/>' : ""}</g>` : n.children.length ? `<circle cx="280" cy="48" r="12"/><text x="280" y="53" text-anchor="middle" class="st-map-expand">${n.open ? "−" : "+"}</text>` : ""}</g>`;
    })
    .join("")}`;
}
const stOutlineTree = stTree;
stTree = function (rows) {
  const key=project.id+"|"+StudioUI.operation+"|"+rows.map(m=>m.id).join(",");
  if(key!==stMapKey){stMapKey=key;stMapAnchor=null;stMapZoom=null;}
  stMapLast = stMapData(rows);
  return `<section class="map-workbench ${stMapFull?"map-full":""}"><div class="st-map-toolbar"><span>Нажмите этап, чтобы раскрыть оборудование и метрики.</span><div class="st-actions"><button class="btn" data-st-map-zoom="out" aria-label="Уменьшить дерево">−</button><button class="btn" data-st-map-zoom="in" aria-label="Увеличить дерево">+</button><output id="st-map-scale">100%</output><button class="btn" data-st-map-zoom="fit">Вся карта</button><button class="btn" data-map-full>${stMapFull?"Выйти из полного экрана":"На весь экран"}</button><button class="btn" data-st-map-export>Скачать полное дерево</button></div></div><div id="st-map-canvas" class="st-map-canvas"><svg id="st-map-svg" role="img" aria-label="Дерево: этапы BPMN, оборудование, метрики" width="${stMapLast.w}" height="${stMapLast.h}" viewBox="0 0 ${stMapLast.w} ${stMapLast.h}">${stMapSvg(stMapLast)}</svg><span class="st-map-hint">Перетаскивайте поле · Колесо — масштаб</span></div></section>`;
};
function stMapTransform() {
  const svg = document.getElementById("st-map-svg");
  if(document.getElementById("st-map-scale"))document.getElementById("st-map-scale").textContent=Math.round(stMapZoom*100)+"%";
  if (svg)
    svg.style.transform = `translate(${stMapX}px,${stMapY}px) scale(${stMapZoom})`;
}
function stMapFit() {
  const el = document.getElementById("st-map-canvas");
  if (!el || !stMapLast) return;
  stMapZoom = Math.min(
    1,
    (el.clientWidth - 80) / stMapLast.w,
    (el.clientHeight - 70) / stMapLast.h,
  );
  stMapZoom = Math.max(0.1, stMapZoom);
  stMapX = 30;
  stMapY = Math.max(20, (el.clientHeight - stMapLast.h * stMapZoom) / 2);
  stMapTransform();
}
function stMapMount() {
  const el = document.getElementById("st-map-canvas");
  if (!el) return;
  if(stMapZoom===null)stMapFit();
  else {if(stMapAnchor){const node=stMapLast.nodes.find(n=>n.id===stMapAnchor.id);if(node){stMapX=stMapAnchor.x-node.x*stMapZoom;stMapY=stMapAnchor.y-node.y*stMapZoom;}stMapAnchor=null;}stMapTransform();}
  let drag = null;
  el.onpointerdown = (e) => {
    if (e.target.closest("[data-st-map-node]")) return;
    drag = { x: e.clientX, y: e.clientY, a: stMapX, b: stMapY };
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (!drag) return;
    stMapX = drag.a + e.clientX - drag.x;
    stMapY = drag.b + e.clientY - drag.y;
    stMapTransform();
  };
  el.onpointerup = el.onpointercancel = () => (drag = null);
  el.onwheel = (e) => {
    e.preventDefault();
    const rect = el.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top,
      old = stMapZoom;
    stMapZoom = Math.min(3, Math.max(0.08, old * (e.deltaY < 0 ? 1.12 : 0.89)));
    stMapX = x - ((x - stMapX) * stMapZoom) / old;
    stMapY = y - ((y - stMapY) * stMapZoom) / old;
    stMapTransform();
  };
}
function stExportMap() {
  const saved = new Set(StudioUI.expanded),
    rows = stRows();
  const add = (n) => {
    StudioUI.expanded.add(n.id);
    n.children.forEach(add);
  };
  const initial = stMapData(rows);
  initial.nodes.filter((n) => n.type === "root").forEach(add);
  const graph = stMapData(rows);
  StudioUI.expanded = saved;
  const style = `.st-map-node rect{fill:#fff;stroke:#c9d1d7;stroke-width:1.5}.st-map-node.root rect{fill:#20282c;stroke:#20282c}.st-map-node.root text{fill:white}.st-map-node.selected rect{stroke:#739e3a}.st-map-node circle{fill:#f5f7f8;stroke:#abb6be}.st-map-lines path{fill:none;stroke:#a9b7c1;stroke-width:1.5}.st-map-title{font-size:14px;fill:#20282c}.st-map-label{font-size:11px;fill:#5d6b75}.st-map-value{font-size:14px;fill:#20282c}.st-map-check{fill:none;stroke:#4f742b;stroke-width:2}.st-map-expand{fill:#20282c;font-size:18px}`;
  download(
    "production-metrics.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" width="${graph.w}" height="${graph.h}" viewBox="0 0 ${graph.w} ${graph.h}"><style>${style}text{font-family:Arial,sans-serif}</style><rect width="100%" height="100%" fill="white"/>${stMapSvg(graph)}</svg>`,
    "image/svg+xml",
  );
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-st-map-pick]");
  if (b) {
    const m = studioBootstrap().metrics.find(
      (m) => m.id === b.dataset.stMapPick,
    );
    if(!m || !Studio.eligible(project,m))return;
    selectMetric(m.id, !m.selected);
    render();
    return;
  }
  b = e.target.closest("[data-st-map-node]");
  if (b) {
    const id = b.dataset.stMapNode;
    const node=stMapLast.nodes.find(n=>n.id===id);if(node)stMapAnchor={id,x:stMapX+node.x*stMapZoom,y:stMapY+node.y*stMapZoom};
    if (id.startsWith("metric:")) return stEditor(id.slice(7));
    StudioUI.expanded.has(id)
      ? StudioUI.expanded.delete(id)
      : StudioUI.expanded.add(id);
    render();
    return;
  }
  b = e.target.closest("[data-st-map-zoom]");
  if (b) {
    if (b.dataset.stMapZoom === "fit") return stMapFit();
    const old=stMapZoom,el=document.getElementById("st-map-canvas"),x=el.clientWidth/2,y=el.clientHeight/2;
    stMapZoom = Math.max(
      0.08,
      Math.min(3, stMapZoom * (b.dataset.stMapZoom === "in" ? 1.2 : 0.8)),
    );
    stMapX=x-(x-stMapX)*stMapZoom/old;stMapY=y-(y-stMapY)*stMapZoom/old;stMapTransform();
  }
  if(e.target.closest("[data-map-full]")){stMapFull=!stMapFull;render();}
  if (e.target.closest("[data-st-map-export]")) stExportMap();
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Enter" &&
    e.target.matches("[data-st-map-node],[data-st-map-pick]")
  ) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
});
const stSpatialRender = render;
render = function () {
  stSpatialRender();
  if (document.getElementById("st-map-canvas")) queueMicrotask(stMapMount);
};
/* Pointer and keyboard activation share one action; selection remains separate from editing. */

document.addEventListener("keydown",e=>{if(e.key==="Escape"&&stMapFull){stMapFull=false;render()}});
