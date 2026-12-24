/* One UI command layer; old handlers continue serving the shared input attributes. */
const uxDetailState=new Map();let uxLastDocumentKey=null,uxRenderedDetailKey=null;
function uxCaptureDetails(){if(!uxRenderedDetailKey)return;document.querySelectorAll('#main details').forEach((d,i)=>uxDetailState.set(uxRenderedDetailKey+'|'+(d.dataset.uDetails||d.dataset.valueOpen||d.querySelector('summary')?.textContent||i),d.open));}
function uxRestoreDetails(){uxRenderedDetailKey=project.id+'|'+active()+'|'+page;document.querySelectorAll('#main details').forEach((d,i)=>{const k=project.id+'|'+active()+'|'+page+'|'+(d.dataset.uDetails||d.dataset.valueOpen||d.querySelector('summary')?.textContent||i);if(uxDetailState.has(k))d.open=uxDetailState.get(k);});}
function uxPolish(){const substitutions=[['Продукт и упаковка','Потери материалов и упаковки'],['Меньше расход продукта и упаковки','Меньше потерь при производстве и фасовке'],['Стоимость продукта до розлива','Стоимость смеси до розлива']];const walker=document.createTreeWalker(document.getElementById('main'),NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){if(n.parentElement.closest('script,style,svg'))continue;for(const [a,b]of substitutions)n.nodeValue=n.nodeValue.replaceAll(a,b);}}
// Keep the initial branded splash visible after the workspace is ready.
let uxLoadingScheduled=false;
function uxFinishLoading(){
 if(uxLoadingScheduled||!document.body.classList.contains('ux-loading'))return;
 uxLoadingScheduled=true;
 setTimeout(()=>document.body.classList.remove('ux-loading'),window.matchMedia('(prefers-reduced-motion: reduce)').matches?150:2700);
}
render=function(){const oldList=document.querySelector(".metric-scroll"),scrollState=oldList&&[oldList.dataset.filterKey,oldList.scrollTop,oldList.scrollLeft];uxCaptureDetails();if(page==='drivers')page='team';if(page==='scenarios')page='effects';if(page==='proposal')page='documents';if(project.deletedAt&&!['overview','projects'].includes(page))page='projects';uxInit();techCache=null;document.body.classList.add('ux-app');document.body.classList.toggle('ux-home',page==='overview');document.body.classList.toggle('ux-process-page',page==='process'&&!stEditingBpmn&&process.nodes.length>0);document.querySelector('.workspace>header').innerHTML=uxTop();document.title=(uxSteps.find(x=>x[0]===page)?.[1]||'Проекты')+' · Цифра';const pages={overview,projects:projectsPage,process:processPage,metrics:metricsPage,solution:solutionPage,team:teamPage,finance:financePage,effects:effectsPage,documents:proposalPage};try{$('main').innerHTML=(pages[page]||overview)();uxRestoreDetails();uxPolish();const nextList=document.querySelector(".metric-scroll");if(scrollState&&nextList&&nextList.dataset.filterKey===scrollState[0]){nextList.scrollTop=scrollState[1];nextList.scrollLeft=scrollState[2];}bindPlots();const dk=project.id+'|'+documentView;if(documentView!==null&&dk!==uxLastDocumentKey)requestAnimationFrame(()=>window.scrollTo(0,0));uxLastDocumentKey=dk;}catch(err){console.error(err);$('main').innerHTML='<div class="ux-panel"><h1>Не удалось показать раздел</h1><p>Сохранённые данные остаются в проекте. Вернитесь к проектам или отмените последнее изменение.</p><button class="btn" data-u-undo>Отменить изменение</button><button class="btn" data-u-go="projects">Проекты</button></div>';}$('footer-state').textContent=page==='overview'?'':project.company.name;queueMicrotask(()=>{if(stEditingBpmn&&document.getElementById('st-bpmn-editor'))stMountEditor();else if(page==='process')uxMountBpmn();if(page==='metrics'&&document.getElementById('st-map-canvas'))stMapMount();});uxFinishLoading();uxSaveRoute();};
const uiRouteKey='zyfra-ui-route-v1';
function uxRoute(id){return id==='drivers'?'team':id==='scenarios'?'effects':id==='proposal'?'documents':id;}
function uxRouteState(){try{return JSON.parse(localStorage.getItem(uiRouteKey)||'{}')}catch{return {}}}
function uxSaveRoute(){if(!uxSteps.some(([id])=>id===page))return;try{const q=uxRouteState();q[project.id]={page,month:U.month,count:U.count,unit:U.unit,period:U.period,origin:U.origin,finance:U.finance};localStorage.setItem(uiRouteKey,JSON.stringify(q))}catch{}}
function uxResumePage(){return uxRouteState()[project.id]?.page||'process'}
function uxGo(id){uxCaptureDetails();documentView=null;page=uxRoute(id);closeDrawer();const route={projectId:project.id,page};if(history.state?.projectId!==route.projectId||history.state?.page!==page)history.pushState(route,'','#'+page);uxSaveRoute();render();window.scrollTo(0,0);}
goFlow=uxGo;
function uxHistory(){const target=uxRoute(location.hash.slice(1)||'overview');if(!['overview','projects',...uxSteps.map(x=>x[0])].includes(target))return;const pid=history.state?.projectId,other=projects.find(p=>p.id===pid&&!p.deletedAt);if(other&&other!==project){persist();project=other;installProjectData()}documentView=null;page=target;closeDrawer();uxSaveRoute();render();}
window.addEventListener('popstate',uxHistory);window.addEventListener('hashchange',()=>{if(page!==uxRoute(location.hash.slice(1)))uxHistory()});
function uxClick(e){let b=e.target.closest('[data-u-go],[data-u-theme],[data-u-undo],[data-u-scope-all],[data-u-scope-none],[data-u-scope-editor],[data-u-scope],[data-u-open-process],[data-u-metrics],[data-u-add],[data-u-bpmn-fit],[data-u-import],[data-u-manual],[data-u-trash],[data-u-view],[data-u-library-apply],[data-u-library-more],[data-u-finance],[data-u-drill],[data-u-phase],[data-u-people],[data-u-person-add],[data-u-person-delete],[data-u-capacity-cell],[data-u-calendar],[data-u-calendar-import],[data-u-month-shift],[data-u-reestimate],[data-u-plan-confirm],[data-u-origin],[data-u-period],[data-u-effect-detail],[data-u-goal],[data-u-staff-open],[data-u-questions],[data-u-pilot-export]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();const d=b.dataset;
if(d.uGo!==undefined)return uxGo(d.uGo);
if(d.uTheme!==undefined){document.body.classList.toggle('dark');localStorage.setItem('zyfra-theme',document.body.classList.contains('dark')?'dark':'light');render();return;}
if(d.uUndo!==undefined){closeDrawer();return uxUndo();}
if(d.uScopeAll!==undefined||d.uScopeNone!==undefined){return chooseScope(new Set(d.uScopeAll!==undefined?Studio.operations(project).map(n=>n.id):[]));}
if(d.uScopeEditor!==undefined)return openStagePicker();
if(d.uScope!==undefined)return applyScope(d.uScope,d.uOn==='true');
if(d.uOpenProcess!==undefined){processId=d.uOpenProcess||null;U.focus=processId;return render();}
if(d.uBpmnFit!==undefined)return uxViewer?.get('canvas').zoom('fit-viewport','auto');
if(d.uMetrics!==undefined){clearFilters();StudioUI.operation=d.uMetrics;StudioUI.limit=60;return uxGo('metrics');}
if(d.uAdd!==undefined){U.libraryPicked.clear();U.libraryTarget=d.uAdd||(StudioUI.operation==="all"?"":StudioUI.operation);U.libraryQuery="";return uxLibrary();}
if(d.uImport!==undefined)return uxImportGuide();
if(d.uManual!==undefined){StudioUI.operation=U.libraryTarget||StudioUI.operation;return stEditor();}
if(d.uTrash!==undefined){StudioUI.tab='trash';const rows=studioBootstrap().metrics.filter(m=>m.deletedAt);uxDrawer('Удалённые метрики',rows.length?stMetricTable(rows):'<p>Удалённых метрик нет.</p>');StudioUI.tab='project';return;}
if(d.uView!==undefined){StudioUI.view=d.uView;return render();}
if(d.uLibraryApply!==undefined)return uxLibraryApply();
if(d.uLibraryMore!==undefined){U.libraryLimit+=40;return uxLibrary();}
if(d.uFinance!==undefined){U.finance=d.uFinance;return render();}
if(d.uDrill!==undefined){if(d.uDrill==='effects')return uxGo('effects');U.finance=d.uDrill==='operating'?'operating':d.uDrill==='cost'?'cost':'overview';if(d.uDrill==='payback'){if(!visiblePlots().includes('balance'))project.ux.plots=['balance',...visiblePlots()];render();document.querySelector('.plots')?.scrollIntoView({block:'center'});return}return render();}
if(d.uPhase!==undefined)return uxPhase(+d.uPhase);
if(d.uPeople!==undefined)return uxPeople();
if(d.uPersonAdd!==undefined){uxRemember();UX.plan(project).people.push({id:Studio.uid('person'),name:'Новый специалист',role:M.roles[0][1],availability:100,off:[]});uxChanged(false);render();return uxPeople();}
if(d.uPersonDelete!==undefined){uxRemember();const q=UX.plan(project);q.people=q.people.filter(p=>p.id!==d.uPersonDelete);q.rows.forEach(r=>{if(r.assignees)delete r.assignees[d.uPersonDelete];});uxChanged(false);render();return uxPeople();}
if(d.uCapacityCell!==undefined)return uxCapacityDetail(d.uCapacityCell,d.uId,+d.uMonth);
if(d.uCalendar!==undefined)return uxCalendar();
if(d.uCalendarImport!==undefined){stCalendarDraft=clone(UX.plan(project).holidays);return stCalendarFile();}
if(d.uMonthShift!==undefined){U.month=Math.max(0,Math.min(120-U.count,U.month+Number(d.uMonthShift)));return render();}
if(d.uReestimate!==undefined){uxDrawer('Пересчитать состав работ',`<p>Будет создан новый план по выбранным функциям. Сначала можно сохранить текущий проект в файл. Последнее действие также можно отменить.</p><button class="btn primary" data-u-reestimate-confirm>Пересчитать план</button><button class="btn" data-action="close">Оставить текущий</button>`);return;}
if(d.uPlanConfirm!==undefined){if(UX.capacity(project).errors.length)return toast('Исправьте ошибки ресурсного плана');project.workflow.planNeedsReview=false;uxChanged(false);return render();}
if(d.uOrigin!==undefined){U.origin=d.uOrigin;return render();}
if(d.uPeriod!==undefined){U.period=+d.uPeriod;return render();}
if(d.uEffectDetail!==undefined)return uxEffectDetail(d.uEffectDetail);
if(d.uGoal!==undefined){goalFilter='all';uxGo('solution');document.getElementById('goal-'+d.uGoal)?.scrollIntoView({block:'start'});return;}
if(d.uStaffOpen!==undefined){uxGo('effects');const el=document.querySelector('[data-u-details="staff"]');el.open=true;el.scrollIntoView({block:'start'});return;}
if(d.uQuestions!==undefined)return uxDrawer('Что уточнить у заказчика',`<ol>${uxQuestions().map(q=>`<li>${esc(q)}</li>`).join('')}</ol><button class="btn" data-u-questions-export>Скачать список</button>`);
if(d.uPilotExport!==undefined){const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.json_to_sheet(uxPilotRows().map(m=>({'Метрика':m.name,'Этап':m.stage,'Единица':m.unit,'До':m.before,'Цель':m.after,'Источник':m.source,'Ответственный':m.owner,'Условия':m.conditions}))),'Проверка эффекта');XLSX.writeFile(w,'План_проверки_эффекта.xlsx');}
}
document.addEventListener('click',uxClick,true);
document.addEventListener('click',e=>{if(e.target.closest('[data-u-baseline]')){const s=clone(project);delete s.ux.undo;delete s.ux.baseline;s.workflow.documents=[];s.comparisons=[];project.ux.baseline=s;uxChanged(false);render();return;}if(e.target.closest('[data-u-reestimate-confirm]')){e.stopImmediatePropagation();uxRemember();project.workflow.estimateMode='auto';buildEstimate(false);closeDrawer();render();}if(e.target.closest('[data-u-questions-export]'))download('Вопросы_заказчику.txt',uxQuestions().join('\n\n'),'text/plain');},true);
function uxValidNumber(el){const n=Number(el.value);return el.value!==''&&Number.isFinite(n)&&(!el.hasAttribute('min')||n>=+el.min)&&(!el.hasAttribute('max')||n<=+el.max)&&(el.step!=='1'||Number.isInteger(n));}
document.addEventListener('change',e=>{const el=e.target,d=el.dataset;const own=Object.keys(d).some(k=>k.startsWith('u'));if(!own)return;e.stopImmediatePropagation();if(el.type==='number'&&!uxValidNumber(el)){toast('Проверьте значение и допустимый диапазон');el.value=el.defaultValue;el.setAttribute('aria-invalid','true');return;}
if(d.uFocus!==undefined)return uxFocusOperation(el.value);

if(d.uMetricFilter!==undefined){StudioUI[d.uMetricFilter]=el.type==='checkbox'?el.checked:el.value;StudioUI.limit=60;return render();}
if(d.uLibrary!==undefined){if(d.uLibrary==='target'&&U.libraryTarget&&U.libraryTarget!==el.value)U.libraryPicked.clear();U['library'+({sector:'Sector',target:'Target',suggested:'Suggested'}[d.uLibrary])]=el.type==='checkbox'?el.checked:el.value;U.libraryLimit=40;return uxLibrary();}
if(d.uLibraryPick!==undefined){if(el.checked)U.libraryPicked.add(d.uLibraryPick);else U.libraryPicked.delete(d.uLibraryPick);const apply=document.querySelector('[data-u-library-apply]');if(apply){apply.previousElementSibling.textContent="Выбрано: "+U.libraryPicked.size;apply.disabled=!U.libraryPicked.size||!U.libraryTarget;apply.textContent='Добавить в проект';}return;}
if(d.uHorizon!==undefined){U.horizon=+el.value;Studio.init(project).finance.horizon=U.horizon;uxChanged(false);return render();}
if(d.uChart!==undefined){U.chart=el.value;return render();}
if(d.uFinanceSetting!==undefined){uxRemember();Studio.init(project).finance[d.uFinanceSetting]=+el.value;uxChanged(false);return render();}
if(d.uSensitivity!==undefined){U[d.uSensitivity]=+el.value;document.getElementById('ux-sensitivity').innerHTML=uxSensitivity(result());return;}
if(d.uPlanFirstMonth!==undefined){if(!/^\d{4}-\d{2}$/.test(el.value)){el.value=el.defaultValue;return;}const start=UX.plan(project).start;U.month=Math.max(0,Math.min(120-U.count,(+el.value.slice(0,4)-+start.slice(0,4))*12+(+el.value.slice(5,7)-+start.slice(5,7))));return render();}
if(d.uPlanCount!==undefined){U.count=+el.value;U.month=Math.min(U.month,120-U.count);return render();}
if(d.uPlanUnit!==undefined){U.unit=el.value;return render();}
if(d.uGanttAssignments!==undefined){U.assignments=el.checked;return render();}
if(d.uHours!==undefined||d.uHourRate!==undefined){uxRemember();const b=project.budgets[active()],q=UX.plan(project),id=d.uHours||d.uHourRate,k=+d.uPhaseId,r=b.roles.find(r=>r.id===id),ph=UX.phases(project)[k],scale=b.base.effortScale/100;if(d.uHours!==undefined){if(scale<=0){el.value=el.defaultValue;return toast('Сначала установите ненулевой объём работ');}const rows=q.rows.filter(x=>x.phase===k&&x.roleId===id&&x.counted!==false),days=+el.value/q.dayHours/scale;if(!rows.length)q.rows.push({id:Studio.uid('work'),name:ph.name,phase:k,role:M.roles[b.roles.indexOf(r)][1],roleId:id,start:ph.start,end:ph.end,days,rate:r.rate,counted:true});else{const total=rows.reduce((s,x)=>s+x.days,0);rows.forEach((x,j)=>x.days=total?days*x.days/total:j?0:days);}}else{r.rate=+el.value*q.dayHours;q.rows.filter(x=>x.roleId===id).forEach(x=>x.rate=r.rate);}project.workflow.estimateMode='manual';project.workflow.planNeedsReview=false;uxChanged(false);render();const tr=el.closest('tr');if(tr){const now=UX.phases(project)[k],rr=now.rows.filter(x=>x.roleId===id);tr.lastElementChild.textContent=rub(rr.reduce((s,x)=>s+x.days*x.rate,0)*scale);el.defaultValue=el.value;el.removeAttribute('aria-invalid');const expanded=document.querySelector('#drawer details[open]');if(expanded){uxPhase(k);document.querySelector('#drawer details')?.setAttribute('open','');}}return;}
if(d.uAssignee!==undefined){const q=UX.plan(project),row=q.rows.find(r=>r.id===d.uRow);if(!row)return;const current=Object.entries(row.assignees||{}).filter(([id])=>id!==d.uAssignee).reduce((s,[id,v])=>s+Number(v),0);if(current+Number(el.value)>100.00001){toast('Сумма назначений не может превышать 100%');return uxPhase(+d.uPhaseId);}uxRemember();row.assignees??={};row.assignees[d.uAssignee]=+el.value;el.defaultValue=el.value;el.removeAttribute('aria-invalid');uxChanged(false);render();return;}
if(d.uPerson!==undefined){const p=UX.plan(project).people.find(p=>p.id===d.uPerson);if(!p)return;const k=d.uPersonKey;let v=el.value;if(k==='availability')v=+v;if(k==='role'&&UX.plan(project).rows.some(r=>(r.assignees?.[p.id]||0)>0&&r.role!==v)){el.value=p[k];return toast('Сначала снимите назначения специалиста в прежней роли');}if(k==='off'){v=v.split(/[\s,;]+/).filter(Boolean);if(v.some(x=>!stValidDate(x))){el.value=(p.off||[]).join(', ');return toast('Даты отсутствия: ГГГГ-ММ-ДД');}}uxRemember();p[k]=v;uxChanged(false);render();return;}
if(d.uDayHours!==undefined){uxRemember();const q=UX.plan(project),old=q.dayHours,next=+el.value;q.rows.forEach(r=>{r.days*=old/next;r.rate*=next/old;});project.budgets[active()].roles.forEach(r=>r.rate*=next/old);q.dayHours=next;project.workflow.estimateMode='manual';uxChanged(false);render();return;}
if(d.uHolidays!==undefined){const dates=el.value.split(/[\s,;]+/).filter(Boolean);if(dates.some(d=>!stValidDate(d.replace(/^\+/,'')))){el.value=(UX.plan(project).holidays||[]).join('\n');return toast('Проверьте даты исключений');}uxRemember();UX.plan(project).holidays=[...new Set(dates)];project.workflow.estimateMode='manual';uxChanged(false);render();return;}
if(d.uStart!==undefined){if(!stValidDate(el.value))return;const yf=M.groups.flatMap(g=>g.fields).find(f=>f.key==='year'),year=+el.value.slice(0,4);if(yf&&(year<yf.min||year>yf.max)){toast('Год старта: от '+yf.min+' до '+yf.max);return uxCalendar();}uxRemember();const q=UX.plan(project),shift=Date.parse(el.value)-Date.parse(q.start),iso=t=>new Date(t).toISOString().slice(0,10);q.rows.forEach(r=>{r.start=iso(Date.parse(r.start)+shift);r.end=iso(Date.parse(r.end)+shift);});q.start=el.value;project.model.base.year=+el.value.slice(0,4);project.model.base.month=+el.value.slice(5,7);project.workflow.estimateMode='manual';uxChanged(false);render();return;}
if(d.uPilotOwner!==undefined){uxRemember();UX.init(project).pilotOwner=el.value.slice(0,160);uxChanged(false);return render();}
if(d.uPeriodInput!==undefined){U.period=+el.value;return render();}
},true);
let uxSearchTimer;document.addEventListener('input',e=>{const el=e.target;if(!el.hasAttribute('data-u-search')&&!el.hasAttribute('data-u-library-search'))return;const library=el.hasAttribute('data-u-library-search'),value=el.value,pos=el.selectionStart;clearTimeout(uxSearchTimer);uxSearchTimer=setTimeout(()=>{if(library){U.libraryQuery=value;U.libraryLimit=40;uxLibrary();}else{StudioUI.query=value;render();}const n=document.querySelector(library?'[data-u-library-search]':'[data-u-search]');n?.focus();n?.setSelectionRange(pos,pos);},180);});
document.addEventListener('change',e=>{if(e.target.matches('[data-path],[data-value-target],[data-st-selected],[data-st-phase],[data-st-capacity],[data-staff-index],[data-commercial-key],[data-flow-assumed],[data-flow-ready],[data-support-start],[data-support-period],[data-service-enabled],[data-confirm-license],[data-payment-row],[data-metric-path]'))uxRemember();},true);
for(const p of projects)if(p!==project&&p.id==='madanir'&&p.studio?.migrated){UX.migrate(p);if(restoreMadanirMetricPreset(p))saveProjects();}
if(localStorage.getItem('zyfra-theme')==='dark')document.body.classList.add('dark');
if(uxSteps.some(([id])=>id===location.hash.slice(1)))page=location.hash.slice(1);
if(!['overview','projects',...uxSteps.map(x=>x[0]),'scenarios','proposal'].includes(page))page='overview';
history.replaceState({projectId:project.id,page},'','#'+page);render();

/* Register reversible parameter edits before the original model handlers run. */
document.addEventListener('submit',e=>{if(['st-metric-form','st-effect-form'].includes(e.target.id))uxRemember();},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-st-delete],[data-st-restore],[data-st-map-pick],[data-staff-add],[data-staff-remove],[data-payment-add],[data-payment-remove],[data-st-action="import-commit"],[data-st-action="select-visible"]');if(b)uxRemember();},true);

document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input[type=number]')&&!e.target.closest('form')){e.preventDefault();e.target.blur();}});

// Validate legacy input controls before their model handlers; restore the prior value on rejection.
document.addEventListener('change',e=>{const el=e.target;if(!el.matches('input[type=number],input[type=date]')||!el.matches('[data-path],[data-st-phase],[data-st-capacity],[data-value-target],[data-metric-path],[data-staff-index],[data-commercial-key],[data-payment-row]'))return;if(el.type==='number'&&!uxValidNumber(el)||el.type==='date'&&!stValidDate(el.value)){e.stopImmediatePropagation();el.value=el.defaultValue;toast('Проверьте значение и допустимый диапазон');return;}if(el.dataset.stPhaseKey==='end'){const ph=UX.phases(project)[+el.dataset.stPhase];if(ph&&el.value<ph.start){e.stopImmediatePropagation();el.value=el.defaultValue;toast('Окончание должно быть не раньше начала');}}},true);
