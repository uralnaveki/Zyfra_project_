(function(root){
function apply(p){
 if(p.id!=='madanir'||p.profile!=='dairy'||p.workflow.scenarioCostVersion===1)return false;
 const f=p.workflow,keys=[...new Set(root.Workflow.drivers.flatMap(d=>d.keys))];p.model.cases.forEach((c,i)=>keys.forEach(k=>c[k]=root.SEED.cases[i][k]));
 for(const d of root.Workflow.derive(p).chosen){f.features[d.id]??={enabled:true,ready:false};f.features[d.id].assumed=true;}
 const oldDays=[15,21,10,23,38,4,11,4];p.budgets.forEach(b=>{const days=b.plan?b.roles.map(r=>b.plan.rows.filter(x=>x.roleId===r.id&&x.counted!==false).reduce((n,x)=>n+x.days,0)):b.roles.map(r=>r.days);if(days.every((n,i)=>Math.abs(n-oldDays[i])<1e-6)){b.roles.forEach((r,i)=>{r.days=root.SEED.roles[i].days;r.allocation=[...root.SEED.roles[i].allocation];});b.phases=[...root.SEED.phases];delete b.plan;}
 if(!b.licenseConfirmed&&b.license===0){b.license=3000000;b.licenseBasis='Расчётный пример из обсуждения с Сергеем, 18:51. Цена нового пакета не согласована.';}b.serviceEnabled??=true;b.supportPeriod??=3;b.supportStart??='project';});
 f.scenarioCostVersion=1;f.revision=(f.revision||0)+1;return true;
}
root.applyMadanirScenarioPreset=apply;if(typeof module!=='undefined')module.exports=apply;
})(typeof window==='undefined'?globalThis:window);
