/* Each issued version carries its own data and template choice. */
const clientPreviousCollect = collectDocumentData;
const clientPreviousReportPages = reportPages;
const clientPreviousPresentationBlocks = presentationBlocks;

collectDocumentData = function (...args) {
  const d = clientPreviousCollect(...args);
  // Legacy change-row IDs are distinct from the stable IDs of the source register.
  const paths = {
    materials: ['dose', 'reject', 'residual', 'mechanical'],
    downtime: ['reaction', 'waiting', 'changeover'],
    labor: ['manual'],
    resources: ['water', 'electric'],
  };
  const byId = new Map(d.metrics.map(m => [m.id, m]));
  const enabled = new Set(d.functions.map(f => f.id));
  const preferred = {materials: [5, 3, 6], downtime: [12], labor: [14], resources: []};
  d.clientTemplate = 3;
  d.compactPresentation = true;
  d.presentationMetrics = {};
  for (const [group, drivers] of Object.entries(paths)) {
    const ids = drivers.filter(id => enabled.has(id)).flatMap(id => rowByDriver[id]);
    const ordered = [...preferred[group].filter(id => ids.includes(id)), ...ids];
    d.presentationMetrics[group] = [...new Set(ordered)].filter(id => byId.has(id));
  }
  for (const m of d.metrics) {
    if (typeof m.id === 'number') {
      const drivers = Workflow.drivers.filter(f => enabled.has(f.id) && rowByDriver[f.id]?.includes(m.id));
      const chosen = d.selected.filter(x => drivers.some(f =>
        f.metrics.includes(x.id) || project.workflow.metricMap?.[x.id]?.driver === f.id));
      m.source = [...new Set(chosen.map(x => x.source).filter(Boolean))].join(', ') || 'Расчёт проекта';
      continue;
    }
    const group = Object.keys(paths).find(key => paths[key].includes(m.driver)) ||
      ({material: 'materials', reject: 'materials', downtime: 'downtime', manual: 'labor',
        labor: 'labor', water: 'resources', energy: 'resources'})[m.effectType];
    if (group) d.presentationMetrics[group].push(m.id);
  }
  return d;
};

const clientReportSections = [
  '1. Резюме',
  '2. Существенные положения предложения',
  '3. Спецификация',
  '4. Описание решения',
  '5. Ограничения предложения',
  '6. Реализация нефункциональных требований к системе',
  '7. Ожидаемые эффекты',
  'Приложение 1. Производственные показатели',
];

function clientReportSection(title) {
  if (/^(Следующий шаг|Основание|Приёмка|Платежи|Эксплуатация|Гарантии|Гарантийные|Порядок поддержки)/.test(title)) return 1;
  if (/^(Стоимость|Отдельно оплачиваемые)/.test(title)) return 2;
  if (/^(Техническое решение|Подключения|Дополнительный состав|Этапы|Команда|Обязанности|Процессы)/.test(title)) return 3;
  if (/^(Условия получения|Ограничения)/.test(title)) return 4;
  if (/^(Оценка экономического|Показатели инвестиций)/.test(title)) return 6;
  if (/^(Показатели результата|Приложение|Проверка результата)/.test(title)) return 7;
  return 0;
}


reportPages = function (d) {
  if (d.clientTemplate === 3) return measuredWordReportPages(d);
  if (d.clientTemplate === 2) return wordReportPages(d);
  const previous = clientPreviousReportPages(d);
  if (!d.clientTemplate) return previous;

  const {company, commercial: c, result: r} = d;
  const sections = clientReportSections.map(() => []);
  const add = (i, body) => sections[i].push(body);
  const scenario = d.scenarioName;
  const cover = `<div class="client-cover-band"><b>№ ${esc(c.number)} от ${esc(d.date)}</b></div>
    <h1>ТЕХНИКО-КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ</h1>
    <div class="client-proposal-name">${esc(c.title)}</div>
    <div class="client-proposal-meta">
      <p>Заказчик — <b>${esc(company.name)}</b></p>
      <p>Исполнитель — <b>${esc(c.supplier)}</b></p>
      <p>Версия ${esc(d.version)} · Объём — <span data-report-page-count>{{pageCount}}</span> стр.</p>
    </div>
    <p>Документ содержит конфиденциальную информацию.</p>
    ${d.preliminary ? '<p>Предварительное предложение для оценки бюджета и согласования состава поставки.</p>' : ''}
    ${c.recipient || company.contact ? docParagraph(c.recipient || company.contact) : ''}
    ${c.basis ? docParagraph(docTextParts(c.basis, 550)[0]) : ''}`;

  add(0, docParagraph(docTextParts(d.goal, 800)[0]) +
    (scenario ? '<p>Расчётный сценарий — ' + esc(scenario) + '</p>' : '') +
    docTable(['Показатель', 'Расчётное значение'], [
      ['Предложение поставщика', rub(d.money.total)],
      ['Все вложения клиента по модели', rub(r.T.investment)],
      ['Чистый эффект на режиме', rub(r.steady) + ' / мес.'],
      ['Окупаемость от начала проекта', pb(r)],
      ['Срок внедрения', num(r.T.months, 1) + ' мес.'],
    ]) + '<p>' + esc(d.sourceNote) + '</p>');

  add(2, '<h3>Лицензии, внедрение и оборудование</h3>' +
    docTable(['Позиция', 'Период', 'Стоимость'], d.supplierLines.map(x => [x.name, 'Разово', rub(x.total)])) +
    '<h3>Техническая поддержка и сопровождение</h3>' +
    docTable(['Позиция', 'Стоимость', 'Порядок'], d.recurring.map(x => [x.name, rub(x.amount) + ' / ' + x.period, x.condition])) +
    (!d.budget.hardware ? '<h3>Оборудование и материалы</h3><p>Оснащение в текущей оценке — ' + esc(rub(0)) + '.</p>' : ''));

  add(5, docTable(['Группа требований', 'Что согласовывается с заказчиком'], [
    ['Инфраструктура и размещение', c.deployment ? docTextParts(c.deployment, 550)[0] : 'Ресурсы, среда размещения и хранение данных'],
    ['Подключение и доступ', 'Интерфейсы, доступ к согласованным источникам и требования информационной безопасности'],
    ['Эксплуатация', c.sla ? docTextParts(c.sla, 350)[0] : 'Порядок сопровождения, доступность и резервное копирование'],
  ]));
  if (d.metrics.length) {
    for (const part of chunks(d.metrics, 5)) {
      add(7, docTable(['Показатель', 'Единица', 'База расчёта', 'Цель', 'Δ'], part.map(m => [
        m.name, m.unit, docValue(m.before), docValue(m.after), docMetricRows([m])[0][3],
      ]), [43, 16, 15, 13, 13]) + '<p>Целевые значения проверяются на сопоставимых данных предприятия.</p>');
    }
    const conditions = d.metrics.flatMap(m => docTextParts(m.condition, 360).map(text => [m.name, text]));
    for (const part of chunks(conditions, 4)) {
      add(7, '<h3>Условия сравнения</h3>' + docTable(['Показатель', 'Условия'], part, [36, 64]));
    }
  } else add(7, '<p>В текущем составе нет показателей с расчётными изменениями.</p>');

  for (const page of previous.slice(1)) {
    const section = clientReportSection(page.title);
    const isTimeline = page.title === 'Этапы и сроки';
    const body = isTimeline
      ? page.body.replace(/<div class="doc-timeline">[\s\S]*?<h3>Начало работ/, '<h3>Начало работ')
      : page.body;
    add(section, '<h3>' + esc(page.title) + '</h3>' + body);
    if (page.title === 'Этапы и сроки') {
      for (const part of chunks(d.phases, 10)) {
        add(section, '<h3>Этапы</h3>' + docTable(['Этап', 'Рабочие дни', 'Плановые даты'], part.map(x => [
          x.name, docValue(x.duration), x.start && x.end ? docDate(x.start) + ' – ' + docDate(x.end) : 'Не согласованы',
        ]), [43, 18, 39]));
      }
    }
  }

  let firstPage = 3;
  const contents = sections.map((pages, i) => {
    const entry = [clientReportSections[i], firstPage];
    firstPage += pages.length;
    return entry;
  });
  const pages = sections.flatMap((items, i) => items.map((body, j) => ({
    title: clientReportSections[i] + (j ? ' · продолжение' : ''), section: i, body,
  })));
  return [
    {title: 'Технико-коммерческое предложение', body: cover.replace('{{pageCount}}', String(pages.length + 2))},
    {title: 'Оглавление', body: '<ol class="client-contents">' + contents.map(([label, page], section) =>
      '<li><a href="#report-section-' + section + '">' + esc(label) + '</a><b data-section-page="' + section + '">' + page + '</b></li>').join('') + '</ol>'},
    ...pages,
  ];
};

function clientMetricCards(d, group, limit) {
  const byId = new Map(d.metrics.map(m => [m.id, m]));
  return (d.presentationMetrics?.[group] || []).slice(0, limit).map(id => {
    const m = byId.get(id);
    return {
      label: m.name,
      value: docValue(m.before) + ' → ' + docValue(m.after),
      detail: m.unit,
    };
  });
}
function clientShort(text, length = 165) {
  const parts = docTextParts(text, length);
  return parts[0] ? parts[0] + (parts.length > 1 ? '…' : '') : '';
}

presentationBlocks = function (d) {
  if (d.compactPresentation) return compactClientDeck(d);
  const previous = clientPreviousPresentationBlocks(d);
  if (!d.clientTemplate) return previous;
  if (d.clientTemplate === 3) return currentClientDeck(d, previous);
  const {commercial: c, result: r} = d;
  const find = type => previous.find(b => b.type === type);
  const cards = (title, items, note) => ({type: 'client-cards', title, items, note});
  const material = clientMetricCards(d, 'materials', 3);
  const operations = clientMetricCards(d, 'operations', 4);
  const sources = [...new Set(d.selected.map(x => x.source).filter(Boolean))];
  const materialValue = r.materialsOnRunRate;
  const cost = d.recurring.map(x => x.name + ' — ' + rub(x.amount) + ' / ' + x.period);
  const inv = d.investmentIndicators;
  const rates = d.investmentSettings;
  const assumptions = inv ? 'NPV за ' + inv.horizon + ' мес. — ' + rub(inv.npv) +
    (rates ? ' при ставке ' + num(rates.discount, 1) + '%' : '') + '.' : '';
  const main = [
    {...previous[0], subtitle: [d.company.industry, clientShort(d.goal, 190)].filter(Boolean).join('\n')},
    cards('Как работает техмониторинг', [
      {label: 'Получаем данные', detail: clientShort(sources.join(', ')) || 'Источники уточняются'},
      {label: 'Выявляем отклонения', detail: clientShort(d.functions.map(f => f.title).join(', ')) || 'Функции уточняются'},
      {label: 'Организуем реакцию', detail: clientShort(c.supplierResponsibilities) || 'Порядок реакции согласуется'},
    ], 'Основные функции и источники определяет состав проекта.'),
    cards('Потери продукта и упаковки', material,
      typeof materialValue === 'number' ? 'Расчётный вклад на режиме — ' + rub(materialValue) + ' / мес.' : ''),
    cards('Простои, ручной труд и ресурсы', operations,
      'Возвращённое время линии: ' + docValue(r.savedMinutes, 'мин/сутки') +
      '. Высвобождённое время сотрудников: ' + docValue(r.manualHours, 'ч/мес.')),
    {...find('effects'), title: 'Расчётный эффект: ' + rub(r.steady) + ' в месяц',
      items: [...d.effects, {title: 'Эксплуатационные расходы', value: -r.ongoing}],
      signed: true,
      note: 'На режиме. ' + (Number.isFinite(r.steadyNoStaff)
        ? 'Без изменения штатных расходов — ' + rub(r.steadyNoStaff) + ' / мес. ' : '') +
        'Высвобождённые часы учтены отдельно от экономии на штате.'},
    {...find('price'), title: 'Стоимость и возврат вложений', compactPrice: true, assumptions,
      recurringNote: clientShort(cost.join(', '), 265), note: docTax(d)},
    {type: 'client-timeline', title: 'План запуска', items: d.phases.slice(0, 6),
      note: 'Плановый срок — ' + num(r.T.months, 1) + ' мес. · Трудозатраты — ' + num(r.T.days, 1) + ' человеко-дней.'},
    cards('Что получает предприятие при приёмке',
      d.acceptance.slice(0, 3).map((text, i) => ({label: 'Проверка ' + (i + 1), detail: clientShort(text, 205)})),
      'Поставщик — ' + clientShort(c.supplierResponsibilities, 135) +
      ' Заказчик — ' + clientShort(c.customerResponsibilities, 135)),
  ];
  const appendices = previous.slice(1).filter(b => !['summary', 'price', 'effects', 'timeline'].includes(b.type));
  if (d.phases.length > 6) {
    const continuation = chunks(d.phases.slice(6), 6).map(items => ({
      type: 'client-timeline', title: 'План запуска · продолжение', items, note: main[6].note,
    }));
    appendices.unshift(...continuation);
  }
  return [...(d.clientTemplate === 2 ? officeSlideContent(d) : main), ...appendices];
};

function currentClientDeck(d, previous) {
  const effect = previous.find(b => b.type === 'effects');
  const spec = previous.find(b => b.type === 'price');
  const timeline = previous.find(b => b.type === 'timeline');
  const remaining = previous.slice(1).filter(b => !['summary', 'price', 'effects', 'timeline'].includes(b.type));
  return [...officeSlideContent(d),
    {...spec, type: 'table', headers: ['Позиция', 'Стоимость'], rows: [
      ...spec.rows, ['Сумма предложения поставщика', spec.total],
      ['Собственные вложения заказчика', spec.client], ['Все вложения по модели', spec.investment],
    ], widths: [8.4, 3.7]},
    {type: 'table', title: 'Денежный эффект на режиме', headers: ['Направление', '₽/мес.'],
      rows: [...effect.items.map(x => [x.title, num(x.value,0)]),
        ['Регулярные расходы', num(-effect.cost,0)], ['Чистый эффект', num(effect.net,0)]],
      widths: [8.4, 3.7], note: effect.note},
    ...chunks(timeline.items, 6).map(items => ({...timeline, items})),
    ...remaining];
}

function compactAppendixTables(title, headers, rows, widths, note = '') {
  const pages = [];
  let used = 0;
  for (const row of rows) {
    const lines = Math.max(...row.map((value, i) => docTextParts(value, Math.floor(widths[i] * 11)).length), 1);
    if (!used || used + lines > 10) {
      pages.push({type: 'table', title: title + (pages.length ? ' · ' + (pages.length + 1) : ''),
        compact: true, headers, rows: [], widths, note});
      used = 0;
    }
    pages.at(-1).rows.push(row);
    used += lines;
  }
  return pages;
}

function compactClientDeck(d) {
  const {commercial: c, result: r, investmentIndicators: inv} = d;
  const metricRows = docMetricRows(d.metrics);
  const metrics = d.metrics.map((m, i) => [
    m.name, m.unit, ...metricRows[i].slice(1),
  ]);
  const pricing = [
    ...d.supplierLines.map(x => [x.name, rub(x.total), 'Разово']),
    ...d.recurring.map(x => [x.name, rub(x.amount) + ' / ' + x.period, x.condition]),
  ];
  const assumptions = [
    ['Расчётный сценарий', d.scenarioName || 'Текущий расчёт'],
    ['Расчётный месяц на режиме', docValue(r.days, 'дн.')],
    ...(inv ? [
      ['Горизонт расчёта NPV', docValue(inv.horizon, 'мес.')],
      ['IRR', inv.irr?.value == null ? 'Не определена' : docValue(inv.irr.value, '% годовых')],
      ['MIRR', docValue(inv.mirr, '% годовых')],
      ['Индекс прибыльности (PI)', docValue(inv.pi)],
      ['Дисконтированная окупаемость', inv.dpp == null ? 'За горизонт не достигнута' : docValue(inv.dpp, 'мес.')],
    ] : []),
  ];
  const payments = c.payments.filter(p => p.name && !/уточняются/.test(p.name));
  const paymentValid = Commercial.paymentStatus(c).ok;
  const continuation = d.phases.filter((phase, i) => i >= 6 || (phase.start && phase.end));
  return [
    ...officeSlideContent(d),
    ...compactAppendixTables('Производственные показатели', ['Показатель', 'Единица', 'База', 'Цель', 'Δ'],
      metrics, [5.8, 1.65, 1.45, 1.45, 1.75], 'Целевые значения проверяются на пилоте.'),
    ...compactAppendixTables('Детализация затрат', ['Позиция', 'Стоимость', 'Порядок'], pricing,
      [5.05, 2.65, 4.4], docTax(d)),
    ...compactAppendixTables('Параметры расчёта', ['Показатель', 'Значение'], assumptions,
      [6.9, 5.2], uxInvestmentAssumptions(d)),
    {type: 'payoff', title: 'Денежный поток и возврат вложений', horizon: c.horizon},
    ...compactAppendixTables('График оплаты', ['Основание', 'Доля', 'Сумма', 'Месяц проекта'],
      payments.map(p => [p.name, docValue(p.percent, '%'),
        paymentValid ? rub(d.money.total * p.percent / 100) : 'Уточняется', docValue(p.month)]),
      [5.4, 1.25, 2.9, 2.55]),
    ...compactAppendixTables('Календарь внедрения', ['Этап', 'Рабочие дни', 'Плановые даты'],
      continuation.map(x => [x.name, docValue(x.duration),
        x.start && x.end ? docDate(x.start) + ' – ' + docDate(x.end) : 'Уточняются']),
      [5.6, 2.4, 4.1]),
  ];
}

const clientDocumentStyles = `
:root{--ink:#24303c;--green:#76b82a;--light:#d8dfe4}
.client-tkp .paper-header{border-color:#76b03e}
.client-tkp .paper-content{font-family:Tahoma,Arial,sans-serif}
.client-tkp .paper-content .doc-table th{color:#24303c;background:#eef5e5}
.client-tkp .paper-content .doc-table :is(td,th){padding:8px 9px}
.client-tkp .paper-content h2{color:#335d24;margin-bottom:20px}
.client-tkp .paper-content h3{margin-top:14px}
.client-cover-band{margin-top:60px;color:#487d22;text-align:right}
.client-tkp .paper-content h1{font-size:30px;font-weight:bold;margin:70px 0 25px}
.client-proposal-name{padding:18px 22px;background:#eff5e8;border-left:5px solid #76b03e;font-size:26px}
.client-proposal-meta{margin:38px 0 95px}
.client-contents{padding:0;list-style:none}
.client-contents a{color:inherit;text-decoration:none}
.client-contents a:hover{text-decoration:underline}
.client-contents li{display:flex;justify-content:space-between;gap:12px;border-bottom:1px dotted #a7b3b8;padding:11px 0}
.client-deck .slide{font-family:Arial,sans-serif;color:#24303c;border-top:8px solid #76b82a}
.client-deck .slide h2{font-weight:700}
.client-deck .slide.cover,.client-deck .slide.close{color:#fff;background:#222a35}
.client-deck .slide.cover h1{margin-top:65px;font-weight:700}
.client-deck .slide.cover p{white-space:pre-line}
.client-deck .doc-note{margin:0;bottom:75px}
.client-deck .doc-table :is(th,td){padding:12px}
.client-deck .compact-slide-table .doc-table{font-size:19px;line-height:1.2}
.client-deck .compact-slide-table .doc-table :is(th,td){padding:8px 10px}
.client-deck .effect-layout{grid-template-columns:1.75fr 1fr}
.client-deck .price-total{margin-top:12px;padding-top:12px}
.client-deck .price-side b{margin:4px 0 12px}
.client-deck .price-side small{display:block;color:#526171}
.client-cards{display:grid;grid-template-columns:repeat(var(--columns),1fr);gap:22px;margin-top:45px}
.client-card{min-height:256px;background:#f3f5f6;border-top:5px solid #76b82a;padding:25px;overflow-wrap:anywhere}
.client-card:nth-child(even){background:#ecf5e4}
.client-card h3{font-weight:bold;font-size:22px}
.client-card b{display:block;color:#487d22;font-size:31px;margin:12px 0}
.client-card p{font-size:19px;line-height:1.35}
.client-timeline{display:grid;gap:10px}
.client-phase{display:grid;grid-template-columns:1.3fr .8fr 1fr;gap:20px;align-items:center;border-bottom:1px solid #d8dfe4;padding:10px 0;font-size:19px}
.client-phase i{display:block;height:8px;background:#76b82a;margin-top:4px}
`;

function clientDeckContent(b) {
  if (b.type === 'client-cards') {
    if (!b.items.length) return '<p>Для выбранного состава показатели не заданы.</p>';
    return '<div class="client-cards" style="--columns:' + b.items.length + '">' + b.items.map(x =>
      '<article class="client-card"><h3>' + esc(x.label) + '</h3>' +
      (x.value ? '<b>' + esc(x.value) + '</b>' : '') + docParagraph(x.detail, '') + '</article>').join('') + '</div>';
  }
  const max = Math.max(1, ...b.items.map(x => x.duration || 0));
  return '<div class="client-timeline">' + b.items.map(x => '<div class="client-phase"><b>' + esc(x.name) + '</b>' +
    '<span>' + esc(docValue(x.duration, 'раб. дн.')) + '<i style="width:' + (x.duration || 0) * 100 / max + '%"></i></span>' +
    '<small>' + (x.start && x.end ? docDate(x.start) + ' – ' + docDate(x.end) : 'Даты уточняются') + '</small></div>').join('') + '</div>';
}

function clientPptxContent(ppt, slide, b, txt) {
  if (b.type === 'client-cards') {
    if (!b.items.length) txt(slide, 'Для выбранного состава показатели не заданы.', .72, 2, 11.6, .6, 21);
    const width = (11.94 - (b.items.length - 1) * .19) / Math.max(1, b.items.length);
    b.items.forEach((card, index) => {
      const x = .68 + index * (width + .19);
      slide.addShape(ppt.ShapeType.rect, {x, y: 1.72, w: width, h: 3.92,
        fill: {color: index % 2 ? 'ECF5E4' : 'F3F5F6'}, line: {transparency: 100}});
      slide.addShape(ppt.ShapeType.rect, {x, y: 1.72, w: width, h: .055,
        fill: {color: '76B82A'}, line: {transparency: 100}});
      txt(slide, card.label, x + .21, 2.03, width - .42, .94, 19, '24303C', true);
      if (card.value) txt(slide, card.value, x + .21, 3.08, width - .42, .95, 25, '487D22', true);
      txt(slide, card.detail, x + .21, card.value ? 4.12 : 3.03, width - .42, card.value ? .93 : 2.12, 17, '526171');
    });
    return;
  }
  const max = Math.max(1, ...b.items.map(x => x.duration || 0));
  b.items.forEach((phase, i) => {
    const y = 1.62 + i * .72;
    txt(slide, phase.name, .68, y, 4.4, .58, 18, '24303C', true);
    txt(slide, docValue(phase.duration, 'раб. дн.'), 5.24, y, 3.14, .3, 16);
    if (phase.duration > 0) slide.addShape(ppt.ShapeType.rect, {x: 5.24, y: y + .34, w: 3.1 * phase.duration / max,
      h: .065, fill: {color: '76B82A'}, line: {transparency: 100}});
    txt(slide, phase.start && phase.end ? docDate(phase.start) + ' – ' + docDate(phase.end) : 'Даты уточняются',
      8.82, y, 3.7, .54, 15, '526171');
  });
}

Object.assign(DocGenerator, {collectDocumentData, reportPages, presentationBlocks});

function clientEffectChart(items) {
  const max = Math.max(1, ...items.map(x => Math.abs(x.value)));
  const axis = 450;
  return `<svg class="doc-chart" viewBox="0 0 760 ${items.length * 62 + 20}" role="img" aria-label="Вклад направлений, рублей в месяц">
    <path d="M${axis} 8 V${items.length * 62}" stroke="#d8dfe4"/>
    ${items.map((x, i) => {
      const width = Math.abs(x.value) / max * 143, y = 24 + i * 62;
      return `<text x="0" y="${y + 17}" font-size="18">${esc(x.title)}</text>
        <rect x="${x.value < 0 ? axis - width : axis}" y="${y}" width="${width}" height="22" fill="${x.value < 0 ? '#73818b' : '#76b82a'}"/>
        <text x="752" y="${y + 17}" text-anchor="end" font-size="18">${esc(rub(x.value))}</text>`;
    }).join('')}</svg>`;
}

/* The print and on-screen report use the same fixed A4 page boxes. */
function paginateClientReport() {
  const shells = [...document.querySelectorAll('.paper-shell')];
  let previous = null;
  let section = null;
  for (const shell of shells) {
    const current = shell.querySelector('.paper-content');
    const nextSection = shell.dataset.reportSection;
    if (!nextSection || nextSection !== section) {
      previous = current;
      section = nextSection;
      if (section) shell.id = 'report-section-' + section;
      continue;
    }
    const parts = [...current.children].slice(1);
    previous.append(...parts);
    const footer = previous.parentElement.querySelector('.paper-footer');
    if (previous.offsetTop + previous.offsetHeight < footer.offsetTop - 18) {
      shell.remove();
    } else {
      current.append(...parts);
      previous = current;
    }
  }
  const pages = [...document.querySelectorAll('.paper-shell')];
  pages.forEach((shell, i) => {
    shell.querySelector('.paper-footer span:last-child').textContent = (i + 1) + ' / ' + pages.length;
    if (shell.id) {
      const entry = document.querySelector('[data-section-page="' + shell.dataset.reportSection + '"]');
      if (entry) entry.textContent = i + 1;
    }
  });
  document.querySelector('[data-report-page-count]').textContent = pages.length;
}
