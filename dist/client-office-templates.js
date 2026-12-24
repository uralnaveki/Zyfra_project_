/* Reference layouts share the same data and geometry in HTML and PowerPoint. */
function clientMoney(value, digits = 2) {
  if (!Number.isFinite(value)) return 'Не задано';
  return Math.abs(value) >= 1e6 ? num(value / 1e6, digits) + ' млн ₽'
    : Math.abs(value) >= 1000 ? num(value / 1000, digits) + ' тыс. ₽' : rub(value);
}

function officeSlideContent(d) {
  const {company, commercial: c, result: r} = d;
  const current = d.clientTemplate === 3;
  const byId = new Map(d.metrics.map(m => [m.id, m]));
  const group = key => (d.presentationMetrics[key] || []).map(id => byId.get(id)).filter(Boolean);
  const metrics = d.presentationMetrics.materials.slice(0, 3).map(id => byId.get(id));
  const trace = id => {
    const m = typeof id === 'object' ? id : byId.get(id);
    return m ? m.name + ': ' + docValue(m.before) + ' → ' + docValue(m.after, m.unit) : '';
  };
  const withoutStaff = Number.isFinite(r.steadyNoStaff) ? clientMoney(r.steadyNoStaff, 1) + '/мес. без изменения штатных расходов' : '';
  const effect = [r.materialsOnRunRate, r.staffMonthly, r.resourcesOnRunRate, -r.ongoing];
  const effectMaximum = Math.max(1, ...effect.map(x => Math.abs(x)));
  const signed = value => (value > 0 ? '+' : '') + num(value / 1000, 1);
  const assumptions = d.investmentIndicators;
  const stages = d.phases.slice(0, 6);
  const stageDays = stages.map(p => Math.max(0, p.duration || 0));
  const totalStageDays = d.phases.reduce((total, p) => total + (p.duration || 0), 0);
  const occupied = stageDays.reduce((total, days) => total + days, 0);
  const checkLabels = ['Сигналы и показатели', 'События и уведомления', 'Отчётность'];
  const checkFor = [
    d.acceptance[0],
    d.acceptance.find(item => /доставк|уведомлен/i.test(item)),
    d.acceptance.find(item => /отчёт|отчет/i.test(item)),
  ];
  const sourceNames = [...new Set([
    ...d.selected.map(x => x.source),
    ...(current ? d.metrics.filter(m => typeof m.id !== 'number').map(m => m.source) : []),
  ].filter(Boolean))];
  const chart = {box: [.67, 2.17, 7.32, 3.45],
    items: [...d.effects, {title: 'Регулярные расходы', value: -r.ongoing}]};

  const slides = [
    {title: 'Цифра. Техмониторинг', subtitle: [clientShort(current ? d.goal : c.goal || c.title, 85), company.industry].filter(Boolean).join('\n'), customer: company.name},
    {
      sources: clientShort(sourceNames.join(', '), 110) || 'Согласовать источники данных',
      functions: clientShort(d.functions.map(f => f.title).join(', '), 125) || 'Согласовать контролируемые показатели',
      reaction: clientShort(current ? d.functions.find(f => f.id === 'reaction')?.body ||
        d.functions.find(f => f.id === 'reject')?.body : c.supplierResponsibilities, 135) ||
        'Согласовать уведомления и действия ответственных',
    },
    {materials: clientMoney(r.materialsOnRunRate, 1) + '/мес.'},
    {
      time: current && !group('downtime').length ? '—' : docValue(r.savedMinutes),
      hours: current && !group('labor').length ? '—' : docValue(r.manualHours),
      downtime: clientShort(trace(current ? group('downtime')[0] : 12), 88),
      manual: clientShort(trace(current ? group('labor')[0] : 14), 88),
      resources: (current ? group('resources').slice(0,2) : [16, 17]).map(trace).filter(Boolean)
        .map(s => clientShort(s, 110)).join('\n') ||
        (current ? 'Показатели ресурсов не выбраны' : 'Показатели ресурсов уточняются'),
    },
    {
      headline: 'Расчётный эффект: ' + (current ? num(r.steady / 1000, 1) + ' тыс. ₽' : clientMoney(r.steady, 0)) + ' в месяц',
      materials: signed(effect[0]), staff: signed(effect[1]), resources: signed(effect[2]), ongoing: signed(effect[3]),
      net: num(r.steady / 1000, current ? 1 : 0), noStaff: withoutStaff,
      note: current ? 'Высвобождено ' + docValue(r.manualHours, 'ч/мес.') + ' · Штатная экономия в модели: ' +
        clientMoney(r.staffMonthly, 1) + '/мес. · Дней в расчётном месяце: ' + r.days + '.' :
        'Высвобождённое время учитывается отдельно от штатной экономии. Дополнительные продажи — ' + rub(r.extraSalesOnRunRate) + ' / мес.',
    },
    {
      terms: (d.preliminary ? 'Предварительный расчёт. ' : '') + docTax(d),
      delivery: clientMoney(r.T.price), license: clientMoney(d.budget.license),
      supplier: clientMoney(d.money.total), customer: 'Участие предприятия: ' + clientMoney(d.money.clientOnly) + ' вне счёта',
      investment: clientMoney(r.T.investment), payback: pb(r),
      recurring: current ? 'Регулярные затраты: ' + clientMoney(r.ongoing) + ' / мес. на режиме' :
        clientShort(d.recurring.map(x => x.name + ' — ' + clientMoney(x.amount) + ' / ' + x.period).join(', '), 160),
      npv: assumptions ? 'NPV за ' + assumptions.horizon + ' мес. — ' + clientMoney(assumptions.npv) +
        (d.investmentSettings ? ' при ставке ' + num(d.investmentSettings.discount, 1) + '%.' : '.') : '',
    },
    {
      headline: 'План запуска: ' + num(r.T.months, 1) + ' мес.',
      effort: num(totalStageDays, 0) + ' рабочих дней по этапам, ' + num(r.T.days, 1) + ' человеко-дней команды.',
      note: clientShort(c.startCondition, 155) || 'Состав источников и календарные окна работ подтверждаются до подключения.',
    },
    {
      supplier: clientShort(c.supplier, 42), supplierRole: clientShort(c.supplierResponsibilities, 132),
      customer: clientShort(company.name, 42), customerRole: clientShort(c.customerResponsibilities, 128),
    },
  ];

  for (let i = 0; i < 3; i++) {
    const m = metrics[i];
    slides[2]['metric' + i] = m ? clientShort(m.name, 62) : 'Показатель уточняется';
    slides[2]['base' + i] = m && docValue(m.before);
    slides[2]['target' + i] = m && docValue(m.after);
    slides[2]['arrow' + i] = m && typeof m.before === 'number' && typeof m.after === 'number'
      ? (m.after < m.before ? '↓' : m.after > m.before ? '↑' : '→') : '';
    slides[2]['unit' + i] = m?.unit;
    slides[2]['action' + i] = clientShort(m?.why, 57);
    slides[7]['check' + i] = current ? 'Проверка ' + (i + 1) : checkLabels[i];
    slides[7]['criteria' + i] = clientShort(current ? d.acceptance[i] : checkFor[i], 145) || 'Критерии согласуются';
  }

  let start = 2 / 3;
  const bars = stageDays.map((days, i) => {
    const width = occupied ? (12 - .03 * (stages.length - 1)) * days / occupied : 0;
    const pos = [start, width];
    start += width + .03;
    slides[6]['phase' + i] = clientShort(stages[i].name, 46);
    slides[6]['days' + i] = docValue(stages[i].duration, 'раб. дн.');
    slides[6]['daysBar' + i] = width > .3 ? num(days, 0) : '';
    return pos;
  });

  return clientOfficeSlides.map((layout, i) => ({
    type: 'office-reference',
    title: slides[i].headline || slides[i].title || layout.shapes.find(s => s.size === 32)?.text,
    background: layout.background,
    chart: current && i === 4 ? chart : undefined,
    shapes: layout.shapes.flatMap(shape => {
      const [x, y] = shape.box;
      if (current && i === 4 && x < 8 && y >= 2.15 && y < 5.58) return [];
      const item = {...shape, box: [...shape.box]};
      if (shape.slot) item.text = slides[i][shape.slot] ?? '';
      if (shape.position?.startsWith('effectBar')) {
        const value = effect[Number(shape.position.slice(-1))];
        item.box[2] = 2.68 * Math.abs(value) / effectMaximum;
        item.fill = value < 0 ? '9FA9B2' : '76B82A';
      }
      if (shape.position?.startsWith('timeline')) {
        const bar = bars[Number(shape.position.slice('timeline'.length))];
        if (!bar) return [];
        [item.box[0],item.box[2]] = bar;
      }
      const phaseSlot = shape.box[1] > 3 && i === 6 && shape.box[1] < 5.7;
      if (phaseSlot) {
        const col = item.box[0] < 4.8 ? 0 : item.box[0] < 8.95 ? 1 : 2;
        const row = item.box[1] < 4.5 ? 0 : 1;
        if (!stages[row * 3 + col]) return [];
      }
      return item.box[2] > 0 ? [item] : [];
    }),
  }));
}

function officeSlideHtml(b) {
  const styles = ([x,y,w,h]) => `left:${x * 96}px;top:${y * 96}px;width:${w * 96}px;height:${h * 96}px`;
  return `<div class="office-slide" style="background:#${b.background}">${b.shapes.map(s => {
    const position = styles(s.box);
    if (s.image !== undefined) return `<img alt="Цифра" src="${clientOfficeLogos[s.image]}" style="${position}">`;
    if (s.text !== undefined) return `<div class="office-slide-text" style="${position};color:#${s.ink};font-size:${s.size * 4/3}px;font-weight:${s.bold?700:400};justify-content:${s.align==='right'?'flex-end':s.align==='center'?'center':'flex-start'};text-align:${s.align||'left'}"><span>${esc(s.text)}</span></div>`;
    return `<div style="${position};background:#${s.fill||b.background}"></div>`;
  }).join('')}${b.chart ? officeEffectHtml(b.chart, styles) : ''}</div>`;
}

function officeEffectHtml(chart, styles) {
  const w = 702, h = 330, axisStart = 251, axisEnd = 617;
  const values = chart.items.map(x => x.value / 1000);
  const low = Math.min(0, ...values), high = Math.max(1, ...values);
  const pos = value => axisStart + (axisEnd - axisStart) * (value - low) / (high - low);
  const zero = pos(0);
  return `<svg viewBox="0 0 ${w} ${h}" style="position:absolute;${styles(chart.box)}"
    role="img" aria-label="Вклад направлений в эффект, тыс. ₽/мес.">
    <text x="0" y="26" fill="#526171" font-size="22" font-weight="bold">Вклад в эффект, тыс. ₽/мес.</text>
    <line x1="${zero}" x2="${zero}" y1="52" y2="312" stroke="#9FA9B2"/>
    ${chart.items.map((item, i) => {
      const value = values[i];
      const y = 74 + i * 55;
      return `<text x="0" y="${y}" fill="#24303C" font-size="15">${esc(item.title)}</text>
        <rect x="${Math.min(zero,pos(value))}" y="${y-17}" width="${Math.abs(pos(value)-zero)}"
          height="20" fill="${value < 0 ? '#9FA9B2' : '#76B82A'}"/>
        <text x="${w-4}" y="${y}" text-anchor="end" fill="#24303C" font-size="18" font-weight="bold">${esc(num(value,1))}</text>`;
    }).join('')}
  </svg>`;
}

function officeSlidePptx(ppt, b, d) {
  const slide = ppt.addSlide();
  slide.background = {color: b.background};
  for (const s of b.shapes) {
    const [x,y,w,h] = s.box;
    if (s.image !== undefined) slide.addImage({x,y,w,h,data:clientOfficeLogos[s.image]});
    else if (s.text !== undefined && s.text) slide.addText(s.text, {
      x,y,w,h, color:s.ink, fontSize:s.size, fontFace:'Arial', bold:s.bold, align:s.align || 'left',
      valign:'mid', fit:'shrink', margin:0, objectName:s.slot || 'Template text',
    });
    else if (s.fill) slide.addShape(ppt.ShapeType.rect, {x,y,w,h,fill:{color:s.fill},line:{transparency:100}});
  }
  if (b.chart) {
    const [x,y,w,h] = b.chart.box;
    const items = [...b.chart.items].reverse();
    slide.addChart(ppt.ChartType.bar, [{
      name: 'Вклад в эффект, тыс. ₽/мес.',
      labels: items.map(item => item.title),
      values: items.map(item => item.value / 1000),
    }], {
      x,y,w,h,barDir:'bar',barGrouping:'clustered',showLegend:false,
      showTitle:true,title:'Вклад в эффект, тыс. ₽/мес.',titleFontFace:'Arial',titleFontSize:16,
      chartColors:['76B82A'],invertedColors:['9FA9B2'],
      catAxisLabelPos:'low',catAxisLabelFontFace:'Arial',catAxisLabelFontSize:11,
      valAxisLabelFontFace:'Arial',valAxisLabelFontSize:10,
      showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:'0.0',
      dataLabelFontFace:'Arial',dataLabelFontSize:10,
    });
  }
  slide.addNotes(d.sourceNote || '');
}

function fitOfficeSlideText() {
  for (const node of document.querySelectorAll('.office-slide-text')) {
    const child = node.firstElementChild;
    const size = parseFloat(getComputedStyle(node).fontSize);
    let next = size;
    while (child.offsetHeight > node.offsetHeight && next > size * .65) {
      next -= 1;
      node.style.fontSize = next + 'px';
    }
  }
}

const officePresentationCss = `
.client-deck .slide:has(.office-slide){border:0}
.office-slide{position:absolute;inset:0;font:18px Arial,sans-serif}
.office-slide>img,.office-slide>div{position:absolute}
.office-slide-text{display:flex;align-items:center;line-height:1.04;white-space:pre-line;overflow-wrap:anywhere;overflow:hidden}
`;
