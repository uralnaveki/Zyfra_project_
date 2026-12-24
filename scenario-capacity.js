/* Finite-resource batch schedule under explicitly editable example assumptions. */
(function(root){
function schedule(v,a,batch){
 const n=id=>Number(v[id]),count=k=>Math.max(1,Math.min(20,Math.round(a[k]||1))),make=k=>Array(count(k)).fill(0),prep=make('prepTanks'),ferm=make('fermentTanks'),buffer=make('bufferTanks'),fillers=make('fillers'),cold=make('coldSlots');
 const first=arr=>arr.indexOf(Math.min(...arr));let hotFree=0,coolFree=0,cip=[],rows=[];
 // Reserve first free interval of the shared CIP station, not simply its last end.
 function wash(earliest,duration,asset){let start=earliest;for(let t of cip.slice().sort((a,b)=>a.start-b.start)){if(start+duration<=t.start+1e-8)break;if(start<t.end)start=t.end}let r={asset,start,end:start+duration};cip.push(r);return r.end}
 const holdRaw=Math.max(n('raw_time')*60,n('raw_wait')),receiving=n('mix_milk')/n('rec_flow')*60,hotTime=batch.retained/n('recipe_density')*1000/n('heat_flow')*60+n('heat_downtime'),ferment=n('fer_time')*60+n('fer_wait'),coolTime=n('cool_time'),blend=n('fl_mix')+n('cool_hold'),fillTime=batch.packs/n('fill_speed')+n('fill_stops'),horizon=a.horizonHours*60;
 for(let i=0;i<Math.max(1,Math.min(100,Math.round(a.simulationBatches)));i++){
  let pi=first(prep),fi=first(ferm),bi=first(buffer),li=first(fillers),ci=first(cold),events=[];
  // Independently supplied batch is released after the same receipt/storage lead time.
  const start=Math.max(receiving+holdRaw,prep[pi]),mixEnd=start+n('mix_time'),hotStart=Math.max(mixEnd,hotFree,ferm[fi]),hotEnd=hotStart+hotTime,ferEnd=hotEnd+ferment;
  const coolStart=Math.max(ferEnd,coolFree,buffer[bi]),coolEnd=coolStart+coolTime,fillDuration=fillTime+n('fill_change');
  const fillStart=Math.max(coolEnd+blend,fillers[li],cold[ci]-fillDuration),fillEnd=fillStart+fillDuration,coldEnd=fillEnd+n('wh_coolingtime');
  prep[pi]=wash(hotEnd,a.prepCipMin,'Подготовка '+(pi+1));hotFree=wash(hotEnd,batch.cipMinutes*(1+(a.cipRepeat||0)),'ПОУ');ferm[fi]=wash(coolEnd,a.fermentCipMin,'Ферментатор '+(fi+1));coolFree=wash(coolEnd,a.coolerCipMin,'Охладитель');buffer[bi]=wash(fillEnd,a.prepCipMin,'Буфер '+(bi+1));fillers[li]=wash(fillEnd,a.fillerCipMin,'Фасовка '+(li+1));cold[ci]=coldEnd;
  events=[['Подготовка',start,hotStart],['ПОУ + охлаждение до закваски',hotStart,hotEnd],['Сквашивание / ожидание охлаждения',hotEnd,coolStart],['Первое охлаждение',coolStart,coolEnd],['Буфер / наполнитель / ожидание',coolEnd,fillStart],['Фасовка',fillStart,fillEnd],['Доохлаждение упаковок',fillEnd,coldEnd]];
  rows.push({batch:i+1,start:start/60,end:coldEnd/60,within:coldEnd<=horizon+1e-8,waitMinutes:Math.max(0,hotStart-mixEnd)+Math.max(0,coolStart-ferEnd)+Math.max(0,fillStart-(coolEnd+blend)),events:events.map(([name,s,e])=>({name,start:s/60,end:e/60}))});
 }
 let complete=rows.filter(r=>r.within),waits=rows.reduce((s,r)=>s+r.waitMinutes,0),resources=[['Подготовка',prep],['ПОУ',[hotFree]],['Ферментаторы',ferm],['Охладитель',[coolFree]],['Буфер',buffer],['Фасовка',fillers],['Холодильная камера',cold]];
 // The waiting-time diagnostic identifies a constraint of this schedule, not a proven factory bottleneck.
 const hotWait=rows.reduce((s,r)=>s+Math.max(0,r.events[1].start-r.events[0].end),0),coolWait=rows.reduce((s,r)=>s+Math.max(0,r.events[3].start-r.events[2].end),0); // explicit zeros retained only for interval representation
 const occupancies=[['ПОУ + санитарная обработка',hotTime+batch.cipMinutes],['Ферментация', (hotTime+ferment+coolTime+a.fermentCipMin)/ferm.length],['Фасовка',(fillTime+n('fill_change')+a.fillerCipMin)/fillers.length],['Первое охлаждение',coolTime+a.coolerCipMin],['CIP-станция',batch.cipMinutes+a.prepCipMin*2+a.fermentCipMin+a.coolerCipMin+a.fillerCipMin],['Холодильная камера',n('wh_coolingtime')/cold.length]];
 occupancies.sort((x,y)=>y[1]-x[1]);return {rows,cip:cip.map(x=>({...x,start:x.start/60,end:x.end/60})),completeBatches:complete.length,nominalKg:complete.length*batch.nominal,firstEnd:rows[0]?.end||0,waitHours:waits/60,constraint:occupancies[0][0],horizon:a.horizonHours,assumed:'Партии одинаковые, собственная поставка каждой партии; ограниченная общая CIP-станция; транспорт и трубопроводы отдельно не моделируются.'};
}
if(typeof module!=='undefined')module.exports={schedule};else root.CapacityModel={schedule};
})(typeof window==='undefined'?globalThis:window);
