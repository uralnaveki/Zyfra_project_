/* One work calendar and phase dates feed the resource matrix and project cash flow. */
let stCalendarDraft = null,
  stCalendarMonth = "",
  stCalendarImport = null;
const stPlanCalc = P.calculate,
  stPlanTeam = teamPage;
P.calculate = function (p, i) {
  const r = stPlanCalc(p, i);
  if (p.budgets[i].plan?.phaseNames)
    r.T.phase.forEach(
      (ph, k) => (ph.name = p.budgets[i].plan.phaseNames[k] || ph.name),
    );
  return r;
};
function stPhaseRows() {
  const p = ensurePlan();
  p.phaseNames ??= M.phaseNames.slice();
  return M.phaseNames.map((n, k) => {
    const rs = p.rows.filter((r) => r.phase === k),
      start = rs.map((r) => r.start).sort()[0] || p.start,
      end =
        rs
          .map((r) => r.end)
          .sort()
          .at(-1) || start;
    return {
      id: k,
      name: p.phaseNames[k] || n,
      start,
      end,
      duration: Resources.workdays(start, end, p.holidays),
      days: rs.reduce((s, r) => s + r.days, 0),
    };
  });
}
function stPhasePanel() {
  const p = ensurePlan(),
    phases = stPhaseRows();
  return `<section class="st-phases"><div class="st-head"><div><h2>Этапы внедрения</h2><p>Даты можно пересекать. Срок этапа и загрузка команды считаются по одному календарю.</p></div><button class="btn" data-resource-calendar>Рабочий календарь</button></div><div class="st-table-wrap"><table class="st-table"><thead><tr><th>Этап</th><th>Начало</th><th>Рабочих дней</th><th>Окончание</th><th>Чел.-дни</th></tr></thead><tbody>${phases.map((ph) => `<tr><td><input class="st-plan-name" aria-label="Название этапа ${ph.id + 1}" data-st-phase="${ph.id}" data-st-phase-key="name" value="${esc(ph.name)}" maxlength="100"></td><td><input aria-label="Начало этапа ${ph.id + 1}" type="date" data-st-phase="${ph.id}" data-st-phase-key="start" value="${ph.start}"></td><td><input aria-label="Длительность этапа ${ph.id + 1}" type="number" min="1" max="500" data-st-phase="${ph.id}" data-st-phase-key="duration" value="${ph.duration}"></td><td><input aria-label="Окончание этапа ${ph.id + 1}" type="date" data-st-phase="${ph.id}" data-st-phase-key="end" value="${ph.end}"></td><td>${num(ph.days, 1)}</td></tr>`).join("")}</tbody></table></div><details class="section"><summary>Доступность специалистов</summary><div class="st-capacity">${project.budgets[active()].roles.map((r, i) => `<label>${esc(M.roles[i][1])}<input type="number" min="0" max="100" step="0.25" data-st-capacity="${esc(M.roles[i][1])}" value="${p.capacity?.[M.roles[i][1]] ?? 1}"><small>доступно FTE</small></label>`).join("")}</div></details></section>`;
}
teamPage = function () {
  return readyFlow()
    ? stPhasePanel() +
        stPlanTeam().replace(
          "Календарь взят из файла. Список праздников заканчивается 2026 годом: для следующих лет учитываются субботы и воскресенья, дополнительные нерабочие даты можно внести в календаре.",
          "Будни считаются рабочими по умолчанию. Праздники и рабочие выходные задаются в календаре проекта.",
        )
    : stPlanTeam();
};
function stValidDate(v) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    !Number.isNaN(Date.parse(v)) &&
    new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v
  );
}
function stCalendarHTML() {
  const start = stCalendarMonth || ensurePlan().start.slice(0, 7),
    dates = stCalendarDraft;
  const months = Resources.months(start + "-01", 3);
  return `<div class="drawer-head"><div><span class="overline">Календарь команды</span><h2>Рабочие и выходные дни</h2></div><button class="close" data-action="close">×</button></div><p>Нажмите дату, чтобы изменить её статус. Календарь завода остаётся круглосуточным; здесь настраивается работа команды внедрения.</p><div class="st-calendar-actions"><label>Показать с месяца<input type="month" value="${start}" data-st-calendar-month></label><button class="btn" data-st-calendar-import>Загрузить из Excel</button><button class="text-button" data-st-calendar-template>Шаблон</button></div><div class="st-calendar-legend"><span>Рабочий день</span><span class="st-off">Выходной</span><span class="st-changed">Изменён вручную</span></div><div class="st-calendars">${months
    .map((m) => {
      const first = new Date(m.start + "T00:00:00Z"),
        offset = (first.getUTCDay() + 6) % 7,
        count = new Date(m.end + "T00:00:00Z").getUTCDate();
      return `<section><h3>${new Date(m.start + "T00:00:00Z").toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" })}</h3><div class="st-calendar-grid">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => `<span>${x}</span>`).join("")}${"<i></i>".repeat(offset)}${Array.from(
        { length: count },
        (_, i) => {
          const date = m.start.slice(0, 8) + String(i + 1).padStart(2, "0"),
            work = Resources.workdays(date, date, dates) > 0,
            changed = dates.includes(date) || dates.includes("+" + date);
          return `<button class="${!work ? "st-off" : ""} ${changed ? "st-changed" : ""}" data-st-calendar-day="${date}" aria-label="${date}: ${work ? "рабочий" : "выходной"}">${i + 1}</button>`;
        },
      ).join(
        "",
      )}</div><p>${Resources.workdays(m.start, m.end, dates)} рабочих дней</p></section>`;
    })
    .join(
      "",
    )}</div><details><summary>Все исключения календаря (${dates.length})</summary><div class="st-calendar-exceptions">${
    dates
      .slice()
      .sort()
      .map(
        (d) =>
          `<button class="text-button" data-st-calendar-reset="${esc(d)}">${d.startsWith("+") ? d.slice(1) + " · рабочий" : d + " · выходной"} ×</button>`,
      )
      .join("") || "Нет исключений"
  }</div></details><div class="st-form-footer"><button class="btn primary" data-st-calendar-save>Применить календарь</button><button class="btn" data-action="close">Отмена</button></div>`;
}
calendarDrawer = function () {
  stCalendarDraft = clone(ensurePlan().holidays || []);
  stCalendarMonth = ensurePlan().start.slice(0, 7);
  openDrawer(stCalendarHTML());
};
function stDrawCalendar() {
  openDrawer(stCalendarHTML());
}
function stCalendarFile() {
  let el = document.getElementById("st-calendar-file");
  if (!el) {
    el = document.createElement("input");
    el.type = "file";
    el.id = "st-calendar-file";
    el.accept = ".xlsx,.xls,.csv";
    el.hidden = true;
    document.body.append(el);
    el.onchange = async (e) => {
      const f = e.target.files[0];
      e.target.value = "";
      if (!f) return;
      try {
        if (f.size > 5e6) throw Error("Файл больше 5 МБ");
        const w = XLSX.read(await f.arrayBuffer(), {
            type: "array",
            cellDates: true,
          }),
          rows = XLSX.utils.sheet_to_json(w.Sheets[w.SheetNames[0]], {
            header: 1,
            defval: "",
          });
        const header = rows.findIndex((r) =>
          r.some((c) => /^дата$/i.test(String(c).trim())),
        );
        if (header < 0) throw Error("Нужны столбцы «Дата» и «Рабочий день»");
        const h = rows[header].map((c) => String(c).trim().toLowerCase()),
          a = h.indexOf("дата"),
          b = h.indexOf("рабочий день");
        if (b < 0) throw Error("Не найден столбец «Рабочий день»");
        const parsed = rows
          .slice(header + 1)
          .filter((r) => r[a] !== "")
          .map((r, i) => {
            const x = r[a],
              date =
                x instanceof Date
                  ? x.toISOString().slice(0, 10)
                  : String(x).trim(),
              val = String(r[b]).trim().toLowerCase();
            if (
              !stValidDate(date) ||
              ![
                "да",
                "нет",
                "1",
                "0",
                "true",
                "false",
                "рабочий",
                "выходной",
              ].includes(val)
            )
              throw Error(
                "Проверьте строку " +
                  (header + i + 2) +
                  ": дата ГГГГ-ММ-ДД; рабочий день — да/нет",
              );
            return { date, work: ["да", "1", "true", "рабочий"].includes(val) };
          });
        if (new Set(parsed.map((x) => x.date)).size !== parsed.length)
          throw Error("В файле есть повторяющиеся даты");
        stCalendarImport = parsed;
        openDrawer(
          `<div class="drawer-head"><h2>Календарь из Excel</h2><button class="close" data-st-calendar-back>×</button></div><p>${esc(f.name)} · ${parsed.length} дат</p><p>Указанные даты заменят их текущий статус. Остальные исключения сохранятся.</p><div class="st-calendar-exceptions">${parsed
            .slice(0, 40)
            .map((x) => `<p>${x.date} — ${x.work ? "рабочий" : "выходной"}</p>`)
            .join(
              "",
            )}</div><button class="btn primary" data-st-calendar-import-apply>Добавить в предпросмотр</button><button class="btn" data-st-calendar-back>Отмена</button>`,
        );
      } catch (err) {
        toast(err.message);
      }
    };
  }
  el.click();
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-st-calendar-day]");
  if (b) {
    const date = b.dataset.stCalendarDay,
      work = Resources.workdays(date, date, stCalendarDraft) > 0;
    stCalendarDraft = stCalendarDraft.filter(
      (x) => x !== date && x !== "+" + date,
    );
    stCalendarDraft.push(work ? date : "+" + date);
    stDrawCalendar();
    return;
  }
  b = e.target.closest("[data-st-calendar-reset]");
  if (b) {
    stCalendarDraft = stCalendarDraft.filter(
      (d) => d !== b.dataset.stCalendarReset,
    );
    stDrawCalendar();
    return;
  }
  if (e.target.closest("[data-st-calendar-import]")) return stCalendarFile();
  if (e.target.closest("[data-st-calendar-back]")) return stDrawCalendar();
  if (e.target.closest("[data-st-calendar-import-apply]")) {
    for (const x of stCalendarImport) {
      stCalendarDraft = stCalendarDraft.filter(
        (d) => d !== x.date && d !== "+" + x.date,
      );
      stCalendarDraft.push(x.work ? "+" + x.date : x.date);
    }
    return stDrawCalendar();
  }
  if (e.target.closest("[data-st-calendar-template]")) {
    const w = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      w,
      XLSX.utils.aoa_to_sheet([
        ["Дата", "Рабочий день"],
        ["2027-01-01", "нет"],
        ["2027-01-09", "да"],
      ]),
      "Календарь",
    );
    XLSX.writeFile(w, "Календарь_команды.xlsx");
  }
  if (e.target.closest("[data-st-calendar-save]")) {
    ensurePlan().holidays = [...new Set(stCalendarDraft)];
    project.workflow.estimateMode = "manual";
    touchFlow();
    closeDrawer();
    render();
    toast("Календарь применён");
  }
});
document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.hasAttribute("data-st-calendar-month")) {
    if (/^\d{4}-\d\d$/.test(el.value)) {
      stCalendarMonth = el.value;
      stDrawCalendar();
    }
    return;
  }
  if (el.dataset.stPhase !== undefined) {
    const p = ensurePlan(),
      k = +el.dataset.stPhase,
      ph = stPhaseRows()[k],
      key = el.dataset.stPhaseKey;
    if (key === "name") {
      const name = el.value.trim();
      if (!name) return toast("Укажите название этапа");
      p.phaseNames[k] = name;
      p.rows.filter((r) => r.phase === k).forEach((r) => (r.name = name));
    } else {
      let start = ph.start,
        end = ph.end;
      if (key === "start") {
        if (!stValidDate(el.value)) return;
        start = el.value;
        end = Resources.workEnd(start, ph.duration || 1, p.holidays);
      }
      if (key === "duration") {
        const n = Number(el.value);
        if (!Number.isInteger(n) || n < 1 || n > 500)
          return toast("Длительность — от 1 до 500 рабочих дней");
        end = Resources.workEnd(start, n, p.holidays);
      }
      if (key === "end") {
        if (!stValidDate(el.value) || el.value < start)
          return toast("Окончание должно быть не раньше начала");
        end = el.value;
      }
      if (!Resources.resizePhase(p.rows.filter(r => r.phase === k), ph.start, ph.end, start, end, p.holidays, key !== "start")) {
        toast("В этапе должен быть хотя бы один рабочий день"); render(); return;
      }
      if (start < p.start) p.start = start;
    }
    project.workflow.estimateMode = "manual";
    touchFlow();
    render();
  }
  if (el.dataset.stCapacity) {
    const n = Number(el.value);
    if (!Number.isFinite(n) || n < 0 || n > 100) return;
    ensurePlan().capacity[el.dataset.stCapacity] = n;
    touchFlow();
    render();
  }
});
/* Capacity thresholds describe the project's available team, rather than fixed Excel example colours. */
const stCapacityRender = render;
render = function () {
  stCapacityRender();
  if (page !== "team" || !document.querySelector(".resource-matrix")) return;
  const p = ensurePlan(),
    R = matrix();
  document.querySelectorAll(".resource-matrix tbody tr").forEach((tr) => {
    const button = tr.querySelector("[data-resource-role]");
    if (!button) return;
    const role = R.roles[+button.dataset.resourceRole],
      capacity = p.capacity?.[role.name] ?? 1;
    tr.querySelectorAll("td.load").forEach((td, j) => {
      const v = role.fte[resourceStart + j] || 0,
        over = v > capacity + 1e-8;
      td.classList.remove("red", "amber", "normal", "blue", "zero");
      td.classList.add(over ? "red" : v === 0 ? "zero" : "normal");
      td.title = `Потребность: ${num(v, 2)} FTE. Доступно: ${num(capacity, 2)} FTE.${over ? " Не хватает " + num(v - capacity, 2) + " FTE." : ""}`;
    });
  });
};
const stAccessibleDrawer = openDrawer;
openDrawer = function (html) {
  stAccessibleDrawer(html);
  document.querySelectorAll("#drawer label").forEach((l) => {
    const text = [...l.childNodes]
        .filter((n) => n.nodeType === 3)
        .map((n) => n.textContent)
        .join(" ")
        .trim(),
      control = l.querySelector("input:not([type=checkbox]),select,textarea");
    if (text && control && !control.getAttribute("aria-label"))
      control.setAttribute("aria-label", text);
  });
};
