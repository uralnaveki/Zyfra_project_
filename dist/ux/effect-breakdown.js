/* One ledger of mutually exclusive financial streams, using the actual cash-flow periods. */
(function(root){
const spec=[
 ['over','Перелив годной упаковки','material',['perf_overfill','fill_mean','fill_headmass'],'Снижение лишнего объёма × стоимость смеси × сокращаемая доля'],
 ['filled','Наполненный брак и повторный выпуск','material',['perf_reject','ops_mech','ops_defect_delay','fill_reject','code_reject','fill_code'],'Избежанный повторный выпуск × стоимость наполненной единицы × сокращаемая доля'],
 ['empty','Повреждение пустой тары','material',['ops_mech','ops_empty'],'Избежанные повреждения до розлива × стоимость пустой тары'],
 ['spill','Отдельный пролив','material',['ops_mech','ops_spill'],'Снижение отдельного пролива × стоимость смеси × сокращаемая доля'],
 ['residual','Остатки при переходах','material',['ops_residual','ops_transitions','balance_residual'],'Снижение остатков × стоимость смеси × сокращаемая доля'],
 ['water','Вода и стоки','resources',['ops_water_excess','ops_mech','cip_water','perf_water'],'Избежанные очистки и избыточная вода × тариф'],
 ['energy','Электроэнергия','resources',['ops_idle_power','ops_idle_hours','ut_electric','perf_energy'],'Отключаемая мощность × сокращённые часы × охват × тариф'],
 ['upside','Маржа дополнительного выпуска','upside',['ops_mech','ops_detect','ops_response','ops_repair','ops_wait_pack','ops_wait_product','ops_planned_org','fill_stops','perf_downtime','fill_change'],'Возвращённое время × скорость узкого места × реализация мощности × маржа'],
 ['staff','Прекращающиеся расходы на персонал','staff',['ops_collect','ops_reconcile','ops_report','ops_coordinate'],'Фактически сокращаемые ставки и выплаты минус замещение, по датам']
];
function build(p,r,period){
 const b=r.settings?.base||p.model.base,w=period.rows.reduce((s,m)=>s+m.days*m.ramp,0),avoid=b.avoidable/100;
 const custom=(r.studioEffects||[]).map(x=>{const e=period.rows.reduce((a,m)=>{const z=root.Studio.effect(p,x.metric,m.days);return a+(z.valid?z.value*m.ramp:0)},0);return {id:'custom:'+x.metric.id,title:x.metric.name,group:x.metric.effect.type==='downtime'?'upside':['water','energy'].includes(x.metric.effect.type)?'resources':['material','reject'].includes(x.metric.effect.type)?'material':'control',ids:[x.metric.id],formula:x.formula||'По настроенной связи метрики',value:e,monthly:x.value||0};});
 const sum=(group)=>period.rows.reduce((s,m)=>s+(m[group]||0),0);
 const customSum=group=>custom.filter(x=>x.group===group).reduce((s,x)=>s+x.value,0);
 const customMonthly=group=>custom.filter(x=>x.group===group).reduce((s,x)=>s+x.monthly,0);
 const daily={over:r.overFull*avoid,filled:r.filledFull*avoid,empty:r.emptyFull,spill:r.spillFull*avoid,residual:r.residualFull*avoid,water:r.waterSaved*b.water,energy:r.energySaved*b.electricity,upside:r.extraProfit-customMonthly('upside')/r.days};
 const rows=spec.map(([id,title,group,ids,formula])=>({id,title,group,ids,formula,value:id==='staff'?sum('staff'):((daily[id]||0)*w),monthly:id==='staff'?r.staffMonthly:((daily[id]||0)*r.days)}));
 rows.push(...custom);
 for(const group of ['material','resources','staff','upside']){const total=sum(group),subtotal=rows.filter(x=>x.group===group).reduce((s,x)=>s+x.value,0),delta=total-subtotal;if(Math.abs(delta)>.01)rows.push({id:'reconcile:'+group,title:'Прочие учтённые изменения',group,ids:[],formula:'Разница с денежным потоком (требует уточнения детализации)',value:delta,monthly:null});}
 return rows;
}
root.MetricEconomics={build,spec};if(typeof module!=='undefined')module.exports=root.MetricEconomics;
})(typeof window==='undefined'?globalThis:window);
