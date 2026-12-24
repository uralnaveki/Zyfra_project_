const plotNames={balance:'Возврат вложений',net:'Денежный поток за месяц',effects:'Экономия и дополнительный доход',payments:'Расходы по месяцам',discounted:'PP и DPP · накопленные потоки',npv:'NPV',returns:'IRR и MIRR',pi:'PI · индекс рентабельности'};
const drawings=new WeakMap();
function plot(title,series,bars=false,offset=0,unit="rub"){
 const len=series[0].values.length;if(!len)return '<p>В выбранный период нет данных.</p>';
 return `<div class="plot" tabindex="0" role="group" aria-label="${esc(title)}. Выберите месяц клавишами влево и вправо" data-plot="${esc(JSON.stringify({series,bars,offset,unit}))}"><div class="plot-screen"></div><div class="plot-values"></div></div>`;
}
function paint(el){
 const {series,bars,offset,unit="rub"}=JSON.parse(el.dataset.plot),end=series[0].values.length-1,w=Math.max(270,el.clientWidth),h=255,l=62,t=15,b=h-35,right=w-19;
 const all=series.flatMap(s=>s.values).filter(Number.isFinite),peak=Math.max(0,...all.map(Math.abs)),scale=unit==="rub"?(peak>=1e6?1e6:peak>=1000?1000:1):1;
 const dom=ValueCore.niceDomain(all.length?all.map(x=>x/scale):[0],4),dx=(right-l)/Math.max(1,end+(bars?1:0)),x=i=>l+dx*(i+(bars?.5:0)),y=v=>t+(dom.hi-v/scale)/(dom.hi-dom.lo)*(b-t);
 const ticks=[...new Set(Array.from({length:w<450?4:7},(_,j)=>Math.round(end*j/(w<450?3:6))))];
 el.querySelector('.plot-screen').innerHTML=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${dom.ticks.map(v=>`<line x1="${l}" x2="${right}" y1="${y(v*scale)}" y2="${y(v*scale)}" stroke="currentColor" opacity="${v===0?.45:.12}" /><text x="${l-9}" y="${y(v*scale)+4}" text-anchor="end">${num(v,2)}</text>`).join('')}
 ${series.map((s,k)=>bars?s.values.map((v,i)=>Number.isFinite(v)?`<rect x="${x(i)-dx*.36}" width="${dx*.72}" y="${Math.min(y(v),y(0))}" height="${Math.abs(y(v)-y(0))}" rx="2" fill="${v<0?'#db765b':s.color}"/>`:'').join(''):`<path stroke="${s.color}" stroke-width="2.7" stroke-linejoin="round" fill="none" d="${s.values.map((v,i)=>v==null?"":((i===0||s.values[i-1]==null)?"M":"L")+x(i)+","+y(v)).join(" ")}"/>`).join('')}
 ${ticks.map(i=>`<text x="${x(i)}" y="${b+23}" text-anchor="middle">${offset+i}</text>`).join('')}<g class="cursor"></g></svg>`;
 function read(i){
  i=Math.max(0,Math.min(end,i));drawings.set(el,{i,read});
  el.querySelector('.cursor').innerHTML=`<line stroke="currentColor" stroke-dasharray="4 3" opacity=".55" x1="${x(i)}" x2="${x(i)}" y1="${t}" y2="${b}"/>`+series.filter(s=>s.values[i]!=null).map(s=>`<circle cx="${x(i)}" cy="${y(s.values[i])}" r="4.5" fill="${s.color}" stroke="var(--panel)" stroke-width="2"/>`).join('');
  el.querySelector('.plot-values').innerHTML=`<b>${i+offset?'Месяц '+(i+offset):'Старт'}</b>`+series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)} <strong>${s.values[i]==null?"—":unit==="rub"?rub(s.values[i]):num(s.values[i],2)+(unit==="percent"?"%":"")}</strong></span>`).join('');
 }
 el.querySelector('.plot-screen').onpointermove=e=>read(Math.round(((e.clientX-e.currentTarget.getBoundingClientRect().left)*w/el.clientWidth-l)/dx-(bars?.5:0)));
 el.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();read(drawings.get(el).i+(e.key==='ArrowRight'?1:-1))}};
 el.parentElement.querySelector('.axis-unit')?.replaceChildren(document.createTextNode((unit==='percent'?'% годовых':unit==='index'?'Коэффициент':scale===1e6?'млн ₽':scale===1000?'тыс. ₽':'₽')+' · по месяцам'));
 read(drawings.get(el)?.i??end)
}
const plotSizer=new ResizeObserver(entries=>entries.forEach(({target})=>{if(target.isConnected&&target.clientWidth)paint(target)}));
function bindPlots(){plotSizer.disconnect();document.querySelectorAll('[data-plot]').forEach(el=>plotSizer.observe(el))}
function plotCard(title,chart,key='',allowHide=true){return `<section class="ux-panel plot-card" data-plot-key="${esc(key)}"><div class="ux-section-top"><h3>${esc(title)}</h3>${key&&allowHide?'<button class="hide-plot" aria-label="Убрать график" data-hide-plot="'+key+'">×</button>':''}</div><small class="axis-unit"></small>${chart}</section>`}
function visiblePlots(){const picked=(project.ux.plots??['balance','net']).filter(k=>Object.hasOwn(plotNames,k));return picked.length?[...new Set(picked)]:['balance','net']}
function dashboard(r){
 const shown=visiblePlots(),extra=Object.keys(plotNames).filter(k=>!shown.includes(k));
 return `<div class="ux-section-top chart-heading"><div><h2>Динамика проекта</h2><small>Наведите на график, чтобы посмотреть значения за месяц</small></div><div class="ux-actions">${extra.length?`<label>Графики<select data-add-plot><option value="">＋ Добавить график</option>${extra.map(k=>'<option value="'+k+'">'+plotNames[k]+'</option>').join('')}</select></label>`:''}</div></div>
 <div class="plots finance-plots">${shown.map(k=>plotCard(plotNames[k],uxChart(r,k),k,shown.length>1)).join('')}</div>`
}
document.addEventListener('change',e=>{if(e.target.matches('[data-add-plot]')&&e.target.value){project.ux.plots=[...visiblePlots(),e.target.value];persist();render()}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-hide-plot]');if(b){project.ux.plots=visiblePlots().filter(k=>k!==b.dataset.hidePlot);persist();render()}});
function outcome(r,p){
 const ms=p.rows,total=k=>ms.reduce((a,m)=>a+(m[k]||0),0);
 const rows=[['loss','Снижение материальных потерь','material'],['labor','Снижение расходов на персонал','staff'],['resources','Вода и энергия','resources'],['stops','Маржа от дополнительных продаж','upside']].map(([id,title,key])=>({id,title,v:total(key)})).sort((a,b)=>b.v-a.v);
 const top=Math.max(1,...rows.map(o=>Math.abs(o.v)));
 const values=[U.origin==='launch'?0:-(r.initialInvestment??r.T.investment)];ms.forEach(m=>values.push(values.at(-1)+m.net));
 return `<div class="plots">${plotCard('Накопленный результат',plot('Результат за период',[{name:'Итого',values,color:'#71b33e'}]))}<section class="ux-panel breakdown"><h3>Источники эффекта за период</h3><small>До вычета расходов на проект</small>
 ${rows.map(({id,title,v})=>`<button data-u-effect-detail="${id}" title="Открыть расчёт: ${esc(title)}"><span>${title}</span><strong>${rub(v)}</strong><i><em style="width:${Math.abs(v)/top*100}%;background:${v<0?'#db765b':'#80bc48'}"></em></i><small>${p.benefit>0?num(v/p.benefit*100,1)+'% общего эффекта':'Расчёт по метрикам'}</small></button>`).join('')}</section></div>`
}


function investmentPlot(r,type,n){
 const f=Studio.init(project).finance,rows=Array.from({length:n},(_,i)=>Studio.investment(r,{...f,horizon:i+1}));
 const keys=type==='npv'?[['NPV','npv']]:type==='returns'?[['IRR','irr'],['MIRR','mirr']]:[['PI','pi']];
 return plot(plotNames[type],keys.map(([name,key],i)=>({name,color:['#69a73d','#607fae'][i],values:rows.map(v=>key==='irr'?v.irr.value:v[key])})),false,1,type==='returns'?'percent':type==='pi'?'index':'rub');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-invest-graph]');if(!b)return;const key=b.dataset.investGraph;if(!visiblePlots().includes(key))project.ux.plots=[...visiblePlots(),key];U.finance='overview';persist();render();requestAnimationFrame(()=>document.querySelector('[data-plot-key="'+key+'"]')?.scrollIntoView({block:'center'}))});
