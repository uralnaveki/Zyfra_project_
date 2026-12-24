const assert=require('assert'),vm=require('vm'),fs=require('fs'),c={console};c.window=c;vm.createContext(c);for(const f of ['engine.js','seed.js','model.js','workflow-model.js','legacy-catalog.js','metric-preset.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const p=c.ProjectModel.create(c.SEED);p.id='madanir';p.profile='dairy';c.Workflow.init(p);const base=JSON.stringify(p.model),budgets=JSON.stringify(p.budgets);assert(c.applyMadanirMetricPreset(p));assert.equal(p.workflow.selected.length,19);assert.equal(c.Workflow.derive(p).chosen.length,10);assert.equal(c.Workflow.derive(p).ready.length,0);assert.equal(JSON.stringify(p.model),base);assert.equal(JSON.stringify(p.budgets),budgets);assert.equal(p.workflow.generated,false);p.workflow.selected.pop();assert.equal(c.applyMadanirMetricPreset(p),false);assert.equal(p.workflow.selected.length,18);const q=c.ProjectModel.create(c.SEED);q.id='other';q.profile='dairy';c.Workflow.init(q);assert.equal(c.applyMadanirMetricPreset(q),false);assert.equal(q.workflow.selected.length,0);console.log('PASS: 19 согласованных метрик, 10 направлений; численные настройки сохранены; готовность данных не подтверждается автоматически; повторное открытие сохраняет последующий выбор; другие проекты не затронуты.');
for(const f of ['studio-core.js','ux/model.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c);
const {ids}=require('./dist/metric-preset.js');
p.process={nodes:ids.map((id,i)=>({id:'op-'+i,type:'task',name:'Операция '+i}))};
p.studio={migrated:true,scopeConfigured:true,scopeRules:{},metrics:ids.map((id,i)=>c.Studio.newMetric({id,name:id,operations:['op-'+i],selected:false,before:i,after:i+1}))};
p.studio.metrics[0].deletedAt='2026-12-17';p.workflow.selected=[];p.workflow.generated=true;
assert(c.restoreMadanirMetricPreset(p));assert.equal(p.workflow.selected.length,19);assert(p.studio.metrics.every(m=>m.selected&&!m.deletedAt));assert(p.studio.metrics.every((m,i)=>m.before===i&&m.after===i+1));assert(p.workflow.planNeedsReview);p.studio.metrics[0].selected=false;c.Studio.sync(p);assert.equal(c.restoreMadanirMetricPreset(p),false);assert.equal(p.workflow.selected.length,18);assert.equal(c.restoreMadanirMetricPreset(q),false);
console.log('PASS: восстановление 19 метрик в реестре, привязки и охват, повторное открытие не сбрасывает выбор.');

// Version 2 had already marked the stale register as restored; version 3 must repair it.
p.workflow.madanirRegisterSelectionVersion=2;p.studio.scopeRules={};p.studio.scopeConfigured=true;p.studio.metrics.forEach(m=>m.selected=false);c.Studio.sync(p);assert.equal(p.workflow.selected.length,0);const priorModel=JSON.stringify(p.model),priorBudget=JSON.stringify(p.budgets);assert(c.restoreMadanirMetricPreset(p));assert.equal(p.workflow.selected.length,19);assert.equal(JSON.stringify(p.model),priorModel);assert.equal(JSON.stringify(p.budgets),priorBudget);assert(!c.restoreMadanirMetricPreset(p));console.log('PASS: repair of already migrated v2 empty selection and scope; numeric model and budget unchanged.');
// v3 may have been saved with the selection accidentally cleared. Preserve extra user selections and numeric settings.
p.workflow.madanirRegisterSelectionVersion=3;p.studio.metrics.forEach(m=>m.selected=false);
p.studio.metrics.push(c.Studio.newMetric({id:'extra',name:'Extra',operations:['op-0'],before:7,after:9,selected:true}));p.studio.scopeRules={'op-0':true};
c.Studio.sync(p);assert.deepEqual(Array.from(p.workflow.selected),['extra']);
assert(c.restoreMadanirMetricPreset(p));assert.equal(p.workflow.selected.length,20);assert(ids.every(id=>p.workflow.selected.includes(id)));assert(p.workflow.selected.includes('extra'));assert.equal(p.workflow.madanirRegisterSelectionVersion,4);assert.equal(JSON.stringify(p.model),priorModel);assert.equal(JSON.stringify(p.budgets),priorBudget);
p.studio.metrics[0].selected=false;c.Studio.sync(p);assert(!c.restoreMadanirMetricPreset(p));assert.equal(p.workflow.selected.length,19);
console.log('PASS v3 repair restores all 19 agreed metrics plus custom selection, preserves later edits.');

// The reported 102/102 state is a bulk selection within a narrowed scope.
// Recover it without deleting register entries, changing values or affecting other projects.
const affected=c.ProjectModel.create(c.SEED);affected.id='madanir';affected.profile='dairy';c.Workflow.init(affected);
affected.process={nodes:[{id:'visible',type:'task',name:'В охвате'},{id:'outside',type:'task',name:'Вне охвата'}]};
affected.studio={migrated:true,scopeConfigured:true,scopeRules:{visible:true,outside:false},metrics:Array.from({length:190},(_,i)=>c.Studio.newMetric({id:ids[i]||'other-'+i,name:'Метрика '+i,operations:[i<102?'visible':'outside'],legacy:i<180,selected:i<102,before:i,after:i+1}))};
c.Studio.sync(affected);assert.equal(affected.workflow.selected.length,102);const values=affected.studio.metrics.map(m=>[m.before,m.after]);
assert(c.recoverMadanirScope(affected));assert.equal(affected.studio.metrics.length,190);assert.equal(affected.studio.metrics.filter(m=>c.Studio.eligible(affected,m)).length,190);assert.equal(affected.workflow.selected.length,19);assert.deepEqual(affected.studio.metrics.map(m=>[m.before,m.after]),values);
affected.studio.metrics[40].selected=true;c.Studio.sync(affected);assert(!c.recoverMadanirScope(affected));assert.equal(affected.workflow.selected.length,20);
const unrelated=JSON.parse(JSON.stringify(affected));unrelated.id='another';delete unrelated.workflow.madanirScopeRecoveryVersion;assert(!c.recoverMadanirScope(unrelated));
console.log('PASS: targeted 102/102 recovery, 190 register entries preserved, 19 agreed selection, idempotence and project isolation.');
