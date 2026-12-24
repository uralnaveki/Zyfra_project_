/* The first pages follow the Word reference. Detail tables continue when needed. */
const wordReportTitles = [
  '1. Резюме',
  '2. Существенные положения предложения',
  '3. Спецификация',
  '4. Описание решения',
  '5. Ограничения предложения',
  '6. Реализация нефункциональных требований к системе',
  '7. Ожидаемые эффекты',
  'Приложение 1. Производственные показатели',
];

function wordReportPages(d) {
  const {company, commercial: c, result: r} = d;
  const pages = [];
  const starts = [];
  const mark = index => { starts[index] ??= pages.length + 1; };
  const heading = title => '<h3>' + esc(title) + '</h3>';
  const section = index => '<h2 id="word-report-' + index + '">' + esc(wordReportTitles[index]) + '</h2>';
  const paragraph = (v, size = 440) => docParagraph(clientShort(v, size), '');
  const list = (items, size) => items.map(v => paragraph(v, size)).join('');
  const add = body => pages.push({body, wordReference: true});
  const table = (labels, rows, widths) => docTable(labels, rows, widths);
  const cMoney = 'Сумма предложения поставщика';
  const analysis = d.investmentIndicators;
  const pricingNote = docTax(d);
  const source = '<p class="word-source">' + esc(d.sourceNote) + '</p>';
  const prep = d.preliminary ? '<p>Предложение предварительное. Состав поставки, бюджет и условия уточняются при согласовании.</p>' : '';

  add(`<div class="word-cover">
    <img alt="Цифра" src="${window.ZYFRA_BRAND.bodyPng}">
    <p>№ ${esc(c.number)} от ${esc(d.date)}</p>
    <div class="word-cover-title"><h1>ТЕХНИКО-КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ</h1><h2>${esc(c.title)}</h2></div>
    <div class="word-cover-recipient"><p><b>Заказчик:</b> ${esc(company.name)}<br>
    <b>Исполнитель:</b> ${esc(c.supplier)}<br><b>Объём:</b> <span data-word-page-count></span> стр.</p>
    <p>Документ содержит конфиденциальную информацию и предназначен для обсуждения проекта.</p>${prep}</div>
  </div>`);
  add('');

  mark(0); mark(1);
  add(section(0) + paragraph(d.goal, 780) +
    (d.scenarioName ? paragraph('Расчётный сценарий — ' + d.scenarioName) : '') +
    table(['Показатель', 'Расчётное значение'], [
      [cMoney, rub(d.money.total)],
      ['Общие вложения предприятия', rub(r.T.investment)],
      ['Собственные вложения вне счёта поставщика', rub(d.money.clientOnly)],
      ['Срок внедрения', num(r.T.months, 1) + ' мес.'],
      ['Чистый эффект на режиме', rub(r.steady) + ' / мес.'],
      ['Окупаемость от начала проекта', pb(r)],
    ], [73,27]) + source + section(1) + prep +
    paragraph(c.basis || 'Исходные условия и границы проекта уточняются с заказчиком.') +
    paragraph(pricingNote) +
    (c.validUntil ? paragraph('Срок действия — до ' + docDate(c.validUntil)) : paragraph('Срок действия подлежит согласованию.')));

  mark(2);
  const purchase = d.supplierLines;
  const order = rows => table(['Позиция', 'Период', 'Стоимость'], rows, [61,17,22]);
  const support = d.recurring.map(x => [x.name, x.period, rub(x.amount)]);
  const equipment = d.budget.hardware ? rub(d.budget.hardware) : rub(0);
  add(section(2) + heading('3.1. Лицензии программного обеспечения') +
    order([['Лицензия техмониторинга', 'Разово', rub(d.budget.license)]]) +
    paragraph('Лицензионный объём уточняется по источникам, параметрам, мнемосхемам и отчётам.') +
    heading('3.2. Техническая поддержка программного обеспечения') + order(support) +
    heading('3.3. Услуги по внедрению системы') +
    order([[purchase[0]?.name || 'Услуги по внедрению', 'Разово', rub(r.T.price)]]) +
    heading('3.4. Оборудование и материалы') +
    paragraph('Дополнительное оснащение по модели — ' + equipment + '.') +
    table(['Итоги разовых вложений', 'Сумма'], [
      ...(c.taxMode === 'add' ? [['НДС', rub(d.money.vat)]] : []),
      [cMoney, rub(d.money.total)], ['Собственные вложения заказчика', rub(d.money.clientOnly)],
      ['Все вложения клиента по модели', rub(r.T.investment)],
    ], [72,28]) + paragraph(pricingNote));

  mark(3);
  const functions = d.functions.map(x => [x.title, clientShort(x.body, 190), clientShort(x.needs, 145)]);
  const functionTable = part => table(['Направление мониторинга','Что контролируем','Источники и условия проверки'], part, [26,39,35]);
  add(section(3) + heading('4.1. Описание функционала') +
    paragraph('Согласованные источники обеспечивают сбор данных, визуализацию параметров и оперативный расчёт показателей.') +
    (functions.length ? functionTable(functions.slice(0, 7)) : paragraph('Состав функций подлежит согласованию.')) +
    heading('4.2. Архитектура решения') +
    paragraph(c.deployment || 'Интерфейсы сбора данных связывают источники предприятия с объектной моделью, хранилищем данных, экранами и отчётами.', 650) +
    paragraph(d.processes.join(', '), 420));
  const phases = d.phases.map(x => [x.name, docValue(x.duration, 'раб. дн.'),
    x.start && x.end ? docDate(x.start) + ' – ' + docDate(x.end) : 'Даты уточняются']);
  const phaseTable = part => table(['Этап', 'Рабочие дни', 'Плановые даты'], part, [48,18,34]);
  const phaseGroups = chunks(phases, 10);
  add(heading('4.3. Состав услуг внедрения и план работ') + phaseTable(phaseGroups.shift() || []) +
    paragraph('Срок внедрения — ' + num(r.T.months, 1) + ' мес. Трудозатраты команды — ' + num(r.T.days, 1) + ' человеко-дней.') +
    paragraph(c.startCondition || 'Срок отсчитывается от согласованной даты старта.') +
    paragraph(c.scopeNotes, 650) +
    paragraph(c.supplierResponsibilities, 420) + paragraph(c.customerResponsibilities, 420));

  mark(4); mark(5);
  add(section(4) + paragraph(c.constraints, 800) + paragraph(c.excluded, 400) +
    list(d.risks.slice(0, 4).map(x => x.body), 275) + section(5) +
    table(['Группа требований','Что согласовывается с заказчиком'], [
      ['Серверное оборудование', 'Ресурсы, среда размещения и хранение данных'],
      ['Подключение и доступ', 'Интерфейсы, доступы и требования информационной безопасности'],
      ['Надёжность', clientShort(c.sla, 230) || 'Доступность, восстановление и резервное копирование'],
      ['Приёмка', clientShort(d.acceptance[0], 230) || 'Проверка по согласованным данным'],
    ], [33,67]));

  mark(6);
  add(section(6) +
    table(['Источник денежного эффекта', 'На режиме, ₽/мес.'], [
      ...d.effects.map(x => [x.title, num(x.value, 0)]),
      ['Эксплуатационные расходы', num(-r.ongoing, 0)], ['Чистый эффект', num(r.steady,0)],
    ], [71,29]) +
    paragraph('Итог рассчитан по неокруглённым значениям модели. Высвобождённые часы учитываются отдельно от штатной экономии.') +
    table(['Показатель окупаемости', 'Расчёт'], [
      ['Окупаемость от начала проекта', pb(r)],
      ['Чистый эффект за 12 месяцев на режиме', rub(r.steady * 12)],
      ...(analysis ? [['NPV за ' + analysis.horizon + ' мес.', rub(analysis.npv)],
        ['Дисконтированный срок окупаемости', analysis.dpp == null ? 'За горизонт не достигнут' : num(analysis.dpp, 1) + ' мес.']] : []),
    ], [71,29]) +
    (d.investmentSettings ? paragraph(uxInvestmentAssumptions(d)) : ''));

  mark(7);
  const metricTable = part => table(['Показатель', 'Единица', 'База расчёта', 'Цель'], part.map(m => [
    m.name,m.unit,docValue(m.before),docValue(m.after),
  ]), [58,15,15,12]);
  const metricGroups = chunks(d.metrics, 17);
  add(section(7) + paragraph(d.scenarioName ? 'Расчётный сценарий — ' + d.scenarioName + '. Цели подтверждаются замерами.' :
    'Исходные и целевые значения относятся к выбранному расчёту. Цели подтверждаются замерами.') +
    (metricGroups.length ? metricTable(metricGroups.shift()) : paragraph('Расчётные изменения показателей в выбранном составе отсутствуют.')));
  for (const part of metricGroups) add(heading('Приложение 1. Производственные показатели · продолжение') + metricTable(part));

  for (const part of chunks(functions.slice(7), 9)) add(heading('Дополнительно. Описание функционала') + functionTable(part));
  for (const part of phaseGroups) add(heading('Дополнительно. План работ') + phaseTable(part));

  const details = d.metrics.flatMap(m => docTextParts([m.why,m.condition].filter(Boolean).join(' '), 330).map(text =>
    [m.name,docMetricRows([m])[0][3],text]));
  for (const part of chunks(details, 10)) add(heading('Приложение 2. Механизмы и условия сравнения') +
    table(['Показатель','Δ','Механизм и условия'], part, [32,12,56]));
  const pilot = d.pilot || [];
  for (const part of chunks(pilot, 8)) add(heading('Приложение 3. Проверка результата на пилоте') +
    table(['Показатель','До / цель','Источник','Условия'], part.map(m =>
      [m.name, docValue(m.before) + ' / ' + docValue(m.after,m.unit), m.source, clientShort(m.conditions,170)]), [32,19,17,32]));
  if (c.payments.some(p => p.name && !/уточняются/.test(p.name))) {
    for (const part of chunks(c.payments, 10)) add(heading('Приложение 4. Порядок оплаты') +
      table(['Основание','Доля','Сумма','Месяц проекта'], part.map(p =>
        [p.name,num(p.percent,1)+'%',rub(d.money.total*p.percent/100),p.month]), [51,13,22,14]));
  }
  pages[0].body = pages[0].body.replace('data-word-page-count></span>', '>' + pages.length + '</span>');
  pages[1].body = '<h2 class="word-toc-title">ОГЛАВЛЕНИЕ</h2><ol class="word-toc">' + wordReportTitles.map((title, i) =>
    '<li><a href="#word-report-' + i + '">' + esc(title) + '</a><span></span><b>' + starts[i] + '</b></li>').join('') + '</ol>';
  return pages;
}

function wordReportHtml(d, pages) {
  return pages.map((p,i) => `<div class="paper-shell"${p.section === undefined ? '' : ' data-word-section="' + p.section + '"'}><article class="report-page word-reference">
    ${i ? `<div class="word-page-number">Страница ${i + 1} из ${pages.length}</div>` : ''}
    <div class="paper-content">${p.body}</div>
    <div class="paper-footer"><span>${esc(d.commercial.supplier)}</span>
    <span>${esc(d.commercial.supplierContact || '')}</span><span>${esc(d.commercial.number)}</span></div>
  </article></div>`).join('');
}

const wordReportCss = `
.client-word .word-reference{padding:53px 61px 80px;color:#24303c}
.word-reference .word-page-number{height:27px;text-align:right;font-size:12px}
.word-reference .paper-content{font-family:Arial,sans-serif;font-size:13px;line-height:1.35}
.word-reference .paper-content h2,.word-reference .paper-content h3{margin:8px 0 7px;color:#6da732;font-weight:700;line-height:1.18}
.word-reference .paper-content h2{font-size:17px;text-transform:uppercase}
.word-reference .paper-content .word-cover-title h2{text-transform:none}
.word-reference .paper-content h3{font-size:14px}
.word-reference .paper-content p{margin:5px 0 8px;line-height:1.35;font-size:13px}
.word-reference .paper-content .doc-table{margin:6px 0 10px;font-size:11.5px;line-height:1.25}
.word-reference .paper-content .doc-table :is(th,td){padding:4px 7px;border:1px solid #fff}
.word-reference .paper-content .doc-table th{color:#fff;background:#222a35;text-align:center;font-weight:700}
.word-reference .paper-content .doc-table tbody td{background:#efefef;color:#24303c}
.word-reference .paper-content .doc-table tbody tr:nth-child(even) td{background:#d9d9d9}
.word-reference .paper-content .doc-table tbody tr td:first-child{background:#76b03e;color:#fff}
.word-reference .paper-content .doc-table td:last-child{text-align:right}
.word-reference .paper-footer{border:0;bottom:35px;font:10px/1.35 Arial,sans-serif}
.word-reference .paper-footer span:last-child{color:#669c32}
.word-reference .paper-content .word-cover img{width:125px;height:auto;display:block;margin:11px 0 21px}
.word-reference .word-cover-title{text-align:center;margin:148px 0 0}
.word-reference .paper-content .word-cover-title h1{font-size:24px;color:#6da732;margin:0 0 12px;font-weight:700}
.word-reference .paper-content .word-cover-title h2{font-size:22px}
.word-reference .word-cover-recipient{position:absolute;left:61px;right:61px;top:633px}
.word-reference .paper-content .word-toc-title{text-align:center;margin:16px 0 18px}
.word-reference .word-toc{list-style:none;padding:0;margin:0}
.word-reference .word-toc li{display:flex;align-items:baseline;gap:4px;margin:6px 0}
.word-reference .word-toc li span{flex:1;border-bottom:1px dotted #24303c}
.word-reference .word-toc a{color:inherit;text-decoration:none}
.word-measured .word-reference .paper-content{display:flow-root;overflow-wrap:anywhere}
.word-measured .word-reference .word-cover-recipient{position:static;margin-top:170px}
.word-measured .word-reference .word-cover-title{margin-top:120px}
.word-measured .word-reference .paper-footer span{max-width:43%;overflow-wrap:anywhere}
.word-measured .word-reference .paper-footer{height:25px;}
@media print{.client-word .word-reference{padding:14mm 16.1mm 20mm}.word-measured .word-reference{width:794px;height:1123px;padding:53px 61px 80px}}
`;

function measuredWordReportPages(d) {
  const {company, commercial: c, result: r, money, budget} = d;
  const pages = [];
  const add = (body, section) => pages.push({body, section});
  const heading = (index, body) => {
    add('<h2 id="word-report-' + index + '">' + esc(wordReportTitles[index]) + '</h2>' + body, index);
  };
  const h = text => '<h3>' + esc(text) + '</h3>';
  const paragraphs = text => docTextParts(text, 800).map(part => docParagraph(part, '')).join('');
  const details = items => items.filter(([, value]) => value !== '' && value != null);
  const table = (labels, rows, widths) => rows.length ? docTable(labels, rows.flatMap(row => {
    const cells = row.map(value => docTextParts(value === 0 ? '0' : value, 240));
    return Array.from({length: Math.max(1, ...cells.map(x => x.length))}, (_, i) =>
      cells.map(parts => parts[i] ?? ''));
  }), widths) : '';
  const spec = (rows, period = 'Разово') => table(['Позиция', 'Период', 'Стоимость'],
    rows.map(x => [x.name, x.period || period, rub(x.total ?? x.amount)]), [62,16,22]);
  const currencyNote = docTax(d);
  const payment = Commercial.paymentStatus(c);
  const hasPayments = c.payments.some(p => p.name && !/уточняются/.test(p.name));
  const npv = d.investmentIndicators;
  const noStaff = Number.isFinite(r.steadyNoStaff) ? rub(r.steadyNoStaff) : '';

  add(`<div class="word-cover">
    ${docBrand()}<p>№ ${esc(c.number)} от ${esc(d.date)} · версия ${esc(d.version)}</p>
    <div class="word-cover-title"><h1>ТЕХНИКО-КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ</h1><h2>${esc(c.title)}</h2></div>
    <div class="word-cover-recipient"><p><b>Заказчик:</b> ${esc(company.name)}<br>
    <b>Исполнитель:</b> ${esc(c.supplier)}<br>
    <b>Объём:</b> <span data-word-page-count></span> стр.</p>
    ${c.recipient ? paragraphs(c.recipient) : ''}
    <p>Документ содержит конфиденциальную информацию и предназначен для обсуждения проекта.</p>
    ${d.preliminary ? '<p>Предварительное предложение. Состав, бюджет и условия подлежат согласованию.</p>' : ''}
    </div></div>`);
  add('<h2 class="word-toc-title">ОГЛАВЛЕНИЕ</h2><ol class="word-toc">' + wordReportTitles.map((title, i) =>
    '<li><a href="#word-report-' + i + '">' + esc(title) + '</a><span></span><b data-word-toc="' + i + '">' + (i + 3) + '</b></li>').join('') + '</ol>');

  heading(0, paragraphs(d.goal) + table(['Показатель', 'Расчётное значение'], details([
    ['Сценарий', d.scenarioName],
    ['Объём фасовки в модели', d.functions.some(f => ['dose','mechanical','reject','residual'].includes(f.id)) ?
      docValue(d.scenarioInputs?.packsDay, 'шт./сутки') : null],
    ['Сумма предложения поставщика', rub(money.total)],
    ['Собственные вложения заказчика', rub(money.clientOnly)],
    ['Все вложения клиента по модели', rub(r.T.investment)],
    ['Срок внедрения', docValue(r.T.months, 'мес.')],
    ['Чистый эффект на режиме', rub(r.steady) + ' / мес.'],
    ['Окупаемость от начала проекта', pb(r)],
  ]), [66,34]) + paragraphs(d.sourceNote));

  heading(1, table(['Условие', 'Параметр'], details([
    ['Основание', c.basis || 'Уточняется'],
    ['Действительно до', docDate(c.validUntil)],
    ['Условие старта', c.startCondition],
    ['Гарантия', c.warranty],
    ['Поддержка', c.sla],
    ['Время работы поддержки', c.supportHours],
    ['Следующий шаг', c.nextStep],
  ]), [31,69]) + paragraphs(currencyNote) +
    h('Порядок оплаты') + (hasPayments ?
      table(['Основание платежа', 'Доля', 'Сумма', 'Месяц проекта'], c.payments.map(p => [
        p.name, docValue(p.percent, '%'), payment.ok ? rub(money.total * p.percent / 100) : 'Уточняется', docValue(p.month),
      ]), [51,12,22,15]) + paragraphs(payment.ok ?
        (c.usePaymentSchedule ? 'График оплаты учтён в денежном потоке.' : 'Суммы рассчитаны от предложения поставщика.') :
        'Доли платежей требуют согласования.') : paragraphs('Порядок оплаты подлежит согласованию.')));

  heading(2, h('3.1. Лицензии программного обеспечения') + spec(d.supplierLines.slice(1,2)) +
    (!budget.licenseConfirmed ? paragraphs('Стоимость лицензии требует подтверждения.') : '') +
    h('3.2. Техническая поддержка и сопровождение') +
    table(['Позиция','Период','Стоимость','Условия'], d.recurring.map(x => [x.name, x.period, rub(x.amount), x.condition]), [34,13,23,30]) +
    h('3.3. Услуги по внедрению системы') + spec(d.supplierLines.slice(0,1)) +
    h('3.4. Оборудование и материалы') + spec([{
      name: c.hardwareSupplier ? 'Оборудование в предложении поставщика' : 'Оборудование вне счёта поставщика',
      total: budget.hardware,
    }]) +
    h('Итоги разовых вложений') + table(['Позиция', 'Сумма'], [
      ['Сумма предложения поставщика', rub(money.total)],
      ['Собственные вложения заказчика', rub(money.clientOnly)],
      ['Все вложения клиента по модели', rub(r.T.investment)],
    ], [72,28]) + paragraphs(currencyNote));

  heading(3, h('4.1. Описание функционала') +
    (table(['Направление', 'Что контролируем', 'Условия'], d.functions.map(f =>
      [f.title, f.body, f.needs]), [27,36,37]) || paragraphs('Состав функций подлежит согласованию.')) +
    h('4.2. Архитектура решения') + paragraphs(c.deployment) + paragraphs(d.processes.join(', ')) +
    table(['Показатель', 'Источник', 'Статус исходных данных'], d.selected.map(m =>
      [m.name, m.source, m.origin]), [47,23,30]) +
    h('4.3. Состав услуг внедрения и план работ') + table(['Этап', 'Рабочие дни', 'Плановые даты'], d.phases.map(p =>
      [p.name, docValue(p.duration), p.start && p.end ? docDate(p.start) + ' – ' + docDate(p.end) : 'Уточняются']), [47,18,35]) +
    paragraphs('Плановый срок — ' + docValue(r.T.months, 'мес.') + '. Трудозатраты — ' + docValue(r.T.days, 'чел.-дн.') + '.') +
    paragraphs(c.scopeNotes) + table(['Сторона', 'Ответственность'], details([
      [c.supplier, c.supplierResponsibilities], [company.name, c.customerResponsibilities],
    ]), [32,68]) +
    (d.acceptance.length ? h('Приёмка') + d.acceptance.map(paragraphs).join('') : ''));

  heading(4, paragraphs(c.constraints) + paragraphs(c.excluded) +
    table(['Ограничение / допущение', 'Условие'], d.risks.map(x => [x.title, x.body]), [32,68]) +
    (d.missing.length ? h('Что требует подтверждения') + d.missing.map(paragraphs).join('') : ''));

  heading(5, table(['Группа требований', 'Требования к согласованию'], [
    ['Размещение', c.deployment || 'Ресурсы, среда размещения и хранение данных'],
    ['Подключение и доступ', 'Интерфейсы, согласованные доступы и требования информационной безопасности'],
    ['Эксплуатация', c.sla || 'Доступность, восстановление и резервное копирование'],
  ], [33,67]));

  heading(6, table(['Источник денежного эффекта', 'На режиме, ₽/мес.'], [
    ...d.effects.map(x => [x.title, num(x.value,0)]),
    ['Эксплуатационные расходы', num(-r.ongoing,0)], ['Чистый эффект', num(r.steady,0)],
  ], [70,30]) + paragraphs('Итог рассчитан по неокруглённым значениям модели.') +
    table(['Показатель', 'Значение'], details([
      ['Высвобождённые часы на режиме', docValue(r.manualHours, 'ч/мес.')],
      ['Штатная экономия, учтённая в модели', rub(r.staffMonthly) + ' / мес.'],
      ['Чистый эффект без изменения штатных расходов', noStaff ? noStaff + ' / мес.' : null],
      ['Окупаемость от начала проекта', pb(r)],
      ['Чистый эффект за 12 месяцев на режиме', rub(r.steady * 12)],
      ['NPV / горизонт', npv ? rub(npv.npv) + ' / ' + npv.horizon + ' мес.' : null],
      ['Дисконтированный срок окупаемости', npv ?
        (npv.dpp == null ? 'За горизонт не достигнута' : docValue(npv.dpp, 'мес.')) : null],
    ]), [70,30]) + paragraphs(uxInvestmentAssumptions(d)));

  heading(7, paragraphs('Базовые значения и цели относятся к выбранному расчёту. Фактические значения и цели проверяются раздельно в ходе пилота.') +
    (table(['Показатель', 'Единица', 'База расчёта', 'Цель'], d.metrics.map(m => [
      m.name, m.unit, docValue(m.before), docValue(m.after),
    ]), [56,14,16,14]) || paragraphs('Показатели в выбранном составе отсутствуют.')) +
    (d.metrics.length ? h('Механизмы и условия сравнения') +
      table(['Показатель', 'Δ', 'Механизм', 'Источник и условия'], d.metrics.map(m => [
        m.name, docMetricRows([m])[0][3], m.why,
        [m.source, m.condition, m.norm ? 'Норматив: ' + m.norm : ''].filter(Boolean).join(' · '),
      ]), [27,12,28,33]) : '') +
    (d.pilot?.length ? h('Проверка результата на пилоте') +
      table(['Показатель', 'Факт', 'Цель', 'Источник и условия'], d.pilot.map(m => [
        m.name, docValue(m.before, typeof m.before === 'number' ? m.unit : ''),
        docValue(m.after, typeof m.after === 'number' ? m.unit : ''),
        [m.source, m.conditions].filter(Boolean).join(' · '),
      ]), [31,16,16,37]) : ''));

  pages[0].body = pages[0].body.replace('data-word-page-count></span>', 'data-word-page-count>' + pages.length + '</span>');
  return pages;
}

function paginateWordReport() {
  const shells = [...document.querySelectorAll('[data-word-section]')];
  document.body.classList.add('word-measured');
  for (const shell of shells) {
    let page = shell;
    let content = page.querySelector('.paper-content');
    const blocks = [...content.children];
    content.replaceChildren();
    const fits = () => content.offsetHeight < 989;
    const nextPage = () => {
      const next = page.cloneNode(true);
      next.removeAttribute('data-word-section');
      page.after(next);
      page = next;
      content = page.querySelector('.paper-content');
      content.replaceChildren();
    };
    let heading = null;
    for (const block of blocks) {
      if (block.tagName === 'H3') {
        heading = block;
        continue;
      }
      if (heading) content.append(heading);
      if (block.tagName === 'TABLE' && block.tBodies[0]?.rows.length) {
        const rows = [...block.tBodies[0].rows];
        const addTable = () => {
          const table = block.cloneNode(true);
          table.tBodies[0].replaceChildren();
          content.append(table);
          return table;
        };
        let table = addTable();
        for (const row of rows) {
          table.tBodies[0].append(row);
          if (fits()) continue;
          row.remove();
          if (!table.tBodies[0].rows.length) {
            table.remove();
            heading?.remove();
          }
          nextPage();
          if (heading && !heading.isConnected) content.append(heading);
          table = addTable();
          table.tBodies[0].append(row);
          heading = null;
        }
      } else {
        content.append(block);
        if (!fits()) {
          heading?.remove();
          block.remove();
          nextPage();
          if (heading) content.append(heading);
          content.append(block);
        }
      }
      heading = null;
    }
  }
  const pages = [...document.querySelectorAll('.paper-shell')];
  document.querySelector('[data-word-page-count]').textContent = pages.length;
  pages.forEach((shell, i) => {
    const number = shell.querySelector('.word-page-number');
    if (number) number.textContent = 'Страница ' + (i + 1) + ' из ' + pages.length;
    if (shell.hasAttribute('data-word-section')) {
      document.querySelector('[data-word-toc="' + shell.dataset.wordSection + '"]').textContent = i + 1;
    }
  });
  fitPages();
}
