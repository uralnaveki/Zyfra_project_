const industryNames={'Рыба':'Переработка рыбы и морепродуктов','Хлеб':'Производство хлеба и хлебобулочных изделий','Мясо':'Переработка мяса и производство мясной продукции','Птица':'Переработка мяса птицы','Молочное производство':'Производство молочной продукции','Кондитерские':'Производство кондитерских изделий','Масложировые':'Масложировая промышленность','Плодоовощные':'Переработка овощей и фруктов','Мука':'Мукомольное производство','Крупы':'Производство круп','Макароны':'Производство макаронных изделий','Крахмал':'Производство крахмала и крахмалопродуктов','Майонезы':'Производство майонезов и соусов','Общие системы':'Общепроизводственные системы',...Object.fromEntries(['Сахар','Пиво','Кофе','Чай','Мороженое','Напитки'].map((v,i)=>[v,'Производство '+['сахара','пива','кофе','чая','мороженого','напитков'][i]]))};
function industryTitle(s){return Object.hasOwn(industryNames,s)?industryNames[s]:s}
overview=function(){return `<section class="brand-entrance"><div class="entrance-inner"><div class="entrance-brand"><img src="brand/zyfra-official-dark.svg" alt="Цифра"></div><h1>Техмониторинг</h1><p>Проектирование решений для промышленности</p><div class="entrance-actions"><button class="btn primary" data-u-go="projects">Перейти к проектам</button><button class="btn glass" data-flow-new>Создать проект</button><a class="btn glass" href="guide/zyfra-user-guide.docx" download="Конструктор_проектов_Руководство_пользователя.docx">Руководство пользователя</a></div></div><div class="entrance-decor" aria-hidden="true"><img src="brand/zyfra-official-dark.svg" alt=""></div><div class="entrance-foot"><button class="text-button" data-action="load">Открыть проект из файла</button><a href="downloads/zyfra-project-source.zip" download>Исходный код</a></div></section>`};
function chooseScope(ids){const s=studioBootstrap(),ops=Studio.operations(project);uxRemember();s.scopeConfigured=ids.size!==ops.length;s.scopeRules=s.scopeConfigured?Object.fromEntries(ops.map(n=>[n.id,ids.has(n.id)])):{};clearFilters();uxChanged();render()}
function currentScope(){return new Set(Studio.operations(project).filter(n=>Studio.inScope(project,n.id)).map(n=>n.id))}
function branch(ids,id,on){for(const n of Studio.operations(project))if(UX.inside(project,n.id,id))on?ids.add(n.id):ids.delete(n.id)}
function applyScope(id,on){const ids=currentScope();branch(ids,id,on);chooseScope(ids)};
let pendingScope;
function openStagePicker(){
 pendingScope=currentScope();
 const ops=Studio.operations(project);
 uxDrawer('Выберите этапы',`<div class="ux-actions"><input type="search" data-find-stage placeholder="Поиск по названию" aria-label="Поиск этапа"><button class="btn" data-bulk="yes">Выбрать все</button><button class="btn" data-bulk="no">Снять выбор</button></div><p>Выбор процесса включает его операции. Снимите отметки с ненужных.</p><div class="stage-list">${ops.map(n=>`<div data-stage-row="${esc(n.id)}" style="--depth:${Math.min(4,UX.ancestors(project,n.id).length-1)}"><label><input type="checkbox" data-stage="${esc(n.id)}"><span>${esc(n.name||n.id)}<small>${esc(Studio.path(project,n.id).split(' / ').slice(0,-1).join(' / '))}</small></span></label><button class="text-button" data-only="${esc(n.id)}">Только этот</button></div>`).join('')}</div><div class="ux-drawer-bottom"><b id="stage-count"></b><button class="btn primary" data-commit-stages>Применить</button></div>`);
 showScope()
};
function showScope(){const ops=Studio.operations(project);for(const input of document.querySelectorAll('[data-stage]')){
 const id=input.dataset.stage,all=ops.filter(n=>UX.inside(project,n.id,id)),count=all.filter(n=>pendingScope.has(n.id)).length;
 input.checked=pendingScope.has(id);input.indeterminate=count>0&&count<all.length
}document.querySelector('#stage-count').textContent='Выбрано: '+pendingScope.size+' из '+ops.length}
document.addEventListener('input',e=>{if(e.target.matches('[data-find-stage]'))for(const row of document.querySelectorAll('[data-stage-row]'))row.hidden=!row.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase())});
document.addEventListener('change',e=>{if(e.target.matches('[data-stage]')){branch(pendingScope,e.target.dataset.stage,e.target.checked);showScope()}});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.jump){persist();project=projects.find(p=>p.id===d.jump);installProjectData();persist();uxGo('finance')}
 if(d.only||d.bulk){pendingScope=new Set(d.bulk==='yes'?Studio.operations(project).map(n=>n.id):[]);if(d.only)branch(pendingScope,d.only,true);showScope()}
 if('commitStages'in d){closeDrawer();chooseScope(pendingScope)}
 if(d.isolate){const ids=new Set();branch(ids,d.isolate,true);chooseScope(ids)}
 if('resetFilters'in d){clearFilters();render()}
});
function clearFilters(){Object.assign(StudioUI,{operation:'all',kind:'all',groupFilter:'all',selected:false,scopeOnly:false,query:'',assetFilter:'',omit:'',stateFilter:'',skipKind:'',skipStage:'',limit:60,favoritesOnly:false})}
function moreFilters(){
 const opts=(key,label,values)=>`<label>${label}<select data-u-metric-filter="${key}"><option value="">Все</option>${values.map(([v,l])=>`<option value="${esc(v)}" ${StudioUI[key]===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;
 const count=['assetFilter','skipKind','skipStage','stateFilter','omit'].filter(k=>StudioUI[k]).length;
 return `<details class="filter-extra" data-u-details="advanced" ${count?'open':''}><summary>Дополнительные фильтры и исключения${count?' · '+count:''}</summary><div class="extra-grid">
 ${opts('assetFilter','Оборудование',[...new Set(studioBootstrap().metrics.filter(m=>!m.deletedAt&&m.asset).map(m=>m.asset))].sort().map(a=>[a,a]))}
 ${opts('stateFilter','Состояние',[['missing','Нет исходного значения'],['check','Проверить привязку'],['unused','Не выбраны в решение'],['known','Есть исходное значение']])}
 ${opts('skipKind','Исключить источник',['sensor','lab','manual','calc','demo'].map(k=>[k,stKind(k)]))}
 ${opts('skipStage','Исключить этап',Studio.operations(project).map(n=>[n.id,Studio.path(project,n.id)]))}
 </div></details>`
}
function extraMatch(m){const f=StudioUI,v=stCurrent(m),missing=v==null||v==='';return (!f.assetFilter||m.asset===f.assetFilter)&&(!f.skipKind||m.kind!==f.skipKind)&&(!f.skipStage||!UX.relates(project,m,f.skipStage))&&(!f.stateFilter||({missing,known:!missing,unused:!m.selected,check:m.bindingReview||m.linkStatus==='review'})[f.stateFilter])}

