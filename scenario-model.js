/* Physical balances for a synthetic stirred fruit-yoghurt batch. Not a safety or kinetics model. */
(function(root){
const derived={perf_heat:'Внешнее тепло процесса с потерями и теплом приводов + тепло выбранного CIP-контура. Оценка, не общий счетчик завода.',cip_energy:'Тепло нагрева принятых объемов растворов и части воды + потери контура. Параметры и границы условные, это не показание счетчика.',perf_nominal:'Принятые упаковки × номинал / 1000.',perf_released:'Номинальный выпуск, если учебные правила не требуют удержания; это не заводской допуск.',perf_physicalyield:'Физическая масса принятых упаковок / весь вход × 100.',balance_gap:'Вход − учтенные потери − независимо измеренная масса всех упаковок − измеренный остаток.',cip_total_minutes:'Сумма всех фаз выбранной программы CIP.',product_protein:'Масса белка после однородных потерь и внесения наполнителя / масса продукта × 100.',product_fat:'Масса жира после однородных потерь и внесения наполнителя / масса продукта × 100.',product_snf:'Масса молочных сухих обезжиренных веществ после потерь / масса продукта × 100.',
 rec_filter:'Давление до фильтра − давление после фильтра.',mix_protein:'Сумма массы белка всех молочных компонентов / масса основы × 100.',mix_fat:'Сумма массы жира всех молочных компонентов / масса основы × 100.',mix_snf:'Сумма СОМО молочных компонентов / масса основы × 100.',mix_dry:'СОМО основы + жир основы.',fl_ratio:'Наполнитель / (основа после потерь + наполнитель) × 100.',
 heat_time:'Эффективный объем / фактический расход × 3600. Только номинальное время.',heat_energy:'Масса основы × cp × (температура нагрева − температура молока в сырьевом танке) / 3600. До учета регенерации.',hom_outtemp:'Температура входа + (P1 − Pвыхода) × 10⁶ / (плотность × cp × 1000). Адиабатическая оценка.',cool_in:'Температура завершения сквашивания для выбранного маршрута.',cool_rate:'(Температура входа − выхода) / длительность охлаждения.',fill_temp:'Тепловое смешение основы и наполнителя при одинаковой принятой теплоемкости. Без теплообмена с помещением.',
 fill_count:'Округление вниз: доступная масса / средняя масса упаковки.',cip_velocity:'Расход CIP / площадь внутреннего сечения трубы. Только заполненная труба.',ut_electric:'Фоновый остаток + отдельные приводы, запайка и воздух + гомогенизация + технологический и складской холод. Расшифровка в энергетическом балансе.',perf_input:'Все внесенные молочные компоненты + наполнитель.',perf_good:'Масса всех полных упаковок минус заданная отбраковка. До решения о выпуске.',perf_loss:'Вход − учтенные потери − все упаковки − остаток. Проверка замкнутости модели, не доказательство точности измерений.',perf_yield:'Номинальная масса принятых упаковок / весь вход × 100. Перелив не улучшает товарный выход.',perf_overfill:'Принятые упаковки × max(средняя масса − номинал, 0) / 1000.',perf_downtime:'Сумма заданных остановок подачи, теплового участка и фасовки. В модели они последовательны.',perf_cycle:'Приемка + max(хранение сырья, ожидание допуска) + смешивание + тепловой проход + сквашивание + задержка охлаждения + охлаждение + ожидание фасовки + добавки + фасовка + переналадка + остановки + доохлаждение упаковок. Одна партия, без перекрытия операций и без CIP.',perf_reject:'Заданная доля отбраковки × число всех упаковок, с округлением до штуки.',perf_energy:'Оценка электричества партии / номинальный товарный выпуск × 1000.',perf_water:'Вода на один CIP / номинальный товарный выпуск × 1000. Только вклад CIP, не весь расход завода.',perf_cost:'Заданные цены сырья, добавок, упаковки и электричества / номинальный товарный выпуск × 1000. Без труда, пара, воды, амортизации и логистики.',perf_plan:'Номинальный товарный выпуск / план партии × 100.',wh_remaining:'max(срок годности × 24 − возраст в часах, 0) / (срок годности × 24) × 100. Не прогноз пригодности.'};
const direct=new Set([...(typeof module!=='undefined'?require('./energy-model.js'):root.EnergyModel).ids,'hom_outpressure','heat_coolout','cip_pre_minutes','cip_time','cip_mid_minutes','cip_acid_minutes','cip_final_minutes','cip_disinfect_minutes','cip_cool_minutes','balance_measured','balance_residual','mix_milk','mix_cream','mix_skim','mix_powder','rec_protein','rec_fat','rec_snf','recipe_skimp','recipe_creamf','recipe_powderp','mix_loss','fl_mass','fl_loss','fl_temp','heat_vol','heat_flow','heat_temp','rec_temp','recipe_density','hom_p1','hom_temp','fer_temp','fer_time','cool_out','cool_time','fill_mean','fill_nominal','fill_speed','fill_reject','rec_flow','raw_wait','mix_time','cool_hold','fl_mix','fill_stops','fill_change','heat_downtime','raw_pump','cip_flow','cip_diameter','cip_water','qc_shelf','wh_time','qc_temp','raw_time','fer_wait','wh_coolingtime']);
function calculate(v,a,config){
 const E=typeof module!=='undefined'?require('./energy-model.js'):root.EnergyModel;a={...E.defaults,...a};
 const n=id=>Number(v[id]),alerts=[];
 function issue(id,message,severity='review'){alerts.push({id,message,severity})}
 for(let[k,x]of Object.entries(a))if(k.startsWith('eng_')&&!E.valid(k,x)){issue('ut_electric','Некорректный параметр энергетической модели: '+k,'invalid');a[k]=E.defaults[k]}
 const milk=n('mix_milk'),cream=n('mix_cream'),skim=n('mix_skim'),powder=n('mix_powder');
 // Protein-concentrate branch is inactive for this yoghurt snapshot; never quietly add it.
 const base=milk+cream+skim+powder;
 if(base<=0)issue('mix_milk','В партии отсутствует молочная основа.','invalid');
 const pMass=(milk*n('rec_protein')+cream*a.creamProtein+skim*n('recipe_skimp')+powder*n('recipe_powderp'))/100;
 const fMass=(milk*n('rec_fat')+cream*n('recipe_creamf')+skim*a.skimFat+powder*a.powderFat)/100;
 const sMass=(milk*n('rec_snf')+cream*a.creamSNF+skim*a.skimSNF+powder*a.powderSNF)/100;
 const retained=Math.max(0,base-n('mix_loss')),ratio=base>0?retained/base:0;
 const prefill=retained+n('fl_mass'),input=base+n('fl_mass');
 const available=Math.max(0,prefill-n('fl_loss'));
 const compP=prefill>0?(pMass*ratio+n('fl_mass')*a.fillerProtein/100)/prefill*100:0;
 const compF=prefill>0?(fMass*ratio+n('fl_mass')*a.fillerFat/100)/prefill*100:0;
 const compSNF=prefill>0?sMass*ratio/prefill*100:0;
 const packs=Math.max(0,Math.floor(available*1000/n('fill_mean')));
 const rejectCount=Math.min(packs,Math.round(packs*n('fill_reject')/100)),goodPacks=packs-rejectCount;
 const packedAll=packs*n('fill_mean')/1000,rejectKg=rejectCount*n('fill_mean')/1000,good=packedAll-rejectKg;
 const remainder=available-packedAll,loss=n('mix_loss')+n('fl_loss');
 const hold=n('heat_vol')/n('heat_flow')*3600;
 const heat=retained*a.cp*Math.max(0,n('heat_temp')-n('raw_temp'))/3600;
 const pressureDrop=Math.max(0,n('hom_p1')-n('hom_outpressure')/10);
 const homoE=retained/n('recipe_density')*pressureDrop/3.6/a.pumpEfficiency;
 const outHomo=n('hom_temp')+pressureDrop*1000/(n('recipe_density')*a.cp);
 const fillTemp=prefill>0?(retained*n('cool_out')+n('fl_mass')*n('fl_temp'))/prefill:0;
 const preCold=retained*a.cp*Math.max(0,n('heat_temp')-n('heat_coolout'))/3600;
 const cold=retained*a.cp*Math.max(0,n('fer_temp')-n('cool_out'))/3600+prefill*a.cp*Math.max(0,fillTemp-n('qc_temp'))/3600;
 const afterCold=retained*a.cp*Math.max(0,n('fer_temp')-n('cool_out'))/3600,packCold=prefill*a.cp*Math.max(0,fillTemp-n('qc_temp'))/3600;
 const recoveredHeat=Math.min(heat*a.regeneration,preCold),preResidual=Math.max(0,preCold-recoveredHeat);
 const energy=E.run(v,a,{milk,retained,prefill,packs,hotHours:retained/n('recipe_density')*1000/n('heat_flow'),fillHours:packs/n('fill_speed')/60,cipMinutes:n('cip_pre_minutes')+n('cip_time')+n('cip_mid_minutes')+n('cip_acid_minutes')+n('cip_final_minutes')+n('cip_disinfect_minutes')+n('cip_cool_minutes')});
 const electric=a.baseElectric+homoE+(preResidual*a.preCoolChilledFraction+afterCold)/energy.cop+packCold/energy.roomCop+energy.extraElectric;
 const externalHeat=Math.max(0,heat-recoveredHeat-retained/n('recipe_density')*pressureDrop/3.6+energy.extraHeat);
 const nominal=goodPacks*n('fill_nominal')/1000,cipMinutes=n('cip_pre_minutes')+n('cip_time')+n('cip_mid_minutes')+n('cip_acid_minutes')+n('cip_final_minutes')+n('cip_disinfect_minutes')+n('cip_cool_minutes');
 const idle=n('raw_pump')+n('heat_downtime')+n('fill_stops');
 const reception=milk/n('rec_flow')*60,hot=retained/n('recipe_density')/ (n('heat_flow')/1000)*60,filling=packs/n('fill_speed');
 const cycle=(reception+Math.max(n('raw_time')*60,n('raw_wait'))+n('mix_time')+hot+n('fer_time')*60+n('fer_wait')+n('cool_time')+n('cool_hold')+n('fl_mix')+filling+n('fill_change')+idle+n('wh_coolingtime'))/60;
 const ingredients=milk*a.milkPrice+cream*a.creamPrice+skim*a.skimPrice+powder*a.powderPrice+n('fl_mass')*a.fillerPrice;
 const cost=ingredients+packs*a.packPrice+electric*a.electricPrice;
 const out={perf_heat:externalHeat+energy.cipHeat,cip_energy:energy.cipHeat,product_protein:compP,product_fat:compF,product_snf:compSNF,rec_filter:n('rec_filterin')-n('rec_filterout'),mix_protein:base?pMass/base*100:0,mix_fat:base?fMass/base*100:0,mix_snf:base?sMass/base*100:0,mix_dry:base?(sMass+fMass)/base*100:0,fl_ratio:prefill?n('fl_mass')/prefill*100:0,heat_time:hold,heat_energy:heat,hom_outtemp:outHomo,cool_in:n('fer_temp'),cool_rate:(n('fer_temp')-n('cool_out'))/n('cool_time'),fill_temp:fillTemp,fill_count:packs,cip_velocity:n('cip_flow')/3600/(Math.PI*(n('cip_diameter')/1000)**2/4),ut_electric:electric,perf_input:input,perf_good:good,perf_loss:input-loss-packedAll-remainder,perf_yield:input?nominal/input*100:0,perf_nominal:nominal,perf_physicalyield:input?good/input*100:0,cip_total_minutes:cipMinutes,balance_gap:input-n('mix_loss')-n('fl_loss')-n('balance_measured')-n('balance_residual'),perf_overfill:goodPacks*Math.max(0,n('fill_mean')-n('fill_nominal'))/1000,perf_downtime:idle,perf_cycle:cycle,perf_reject:rejectKg,perf_energy:nominal?electric/nominal*1000:0,perf_water:nominal?n('cip_water')/nominal*1000:0,perf_cost:nominal?cost/nominal*1000:0,perf_plan:a.planKg?nominal/a.planKg*100:0,wh_remaining:n('qc_shelf')?Math.max(0,n('qc_shelf')*24-n('wh_time'))/(n('qc_shelf')*24)*100:0};
 const all={...v,...out};
 for(const [id,m]of Object.entries(config.values)){
  if(!active(id,config))continue;
  const c=m.corridor,x=Number(all[id]);
  if(c&&((c.lo!=null&&x<c.lo-1e-8)||(c.hi!=null&&x>c.hi+1e-8)))issue(id,'За учебным коридором: '+(m.name||id),c.severity||'review');
 }
 if(n('heat_temp')<90||hold<a.processHoldMinimum)issue('heat_temp','Нагрев / номинальная выдержка ниже выбранного учебного режима. Нужна проверка партии.','hold');
 if(n('hom_p2')>=n('hom_p1'))issue('hom_p2','P2 не может быть выше или равно P1 в этом двухступенчатом примере.','hold');
 if(n('rec_protein')>n('rec_snf')||n('rec_fat')+n('rec_snf')>100)issue('rec_snf','Несогласованный состав молока.','invalid');
 if(sMass+fMass>base+1e-7||pMass>sMass+1e-7)issue('mix_snf','Несогласованный состав компонентов: белок ≤ СОМО, СОМО + жир ≤ масса.','invalid');
 if(n('mix_loss')>base||n('fl_loss')>prefill)issue('mix_loss','Заданные потери больше имеющейся массы.','invalid');
 if(n('mix_milk')>n('rec_mass'))issue('mix_milk','На партию задано больше молока, чем в учебной принятой поставке. Учтите остатки / другую поставку.');
 if(n('rec_filterin')<n('rec_filterout'))issue('rec_filter','Выходное давление фильтра выше входного: проверьте точки и знаки.');
 if(Math.abs(n('hom_flow')-n('heat_flow'))>n('heat_flow')*.05)issue('hom_flow','Для выбранной полнопоточной схемы расходы ПОУ и гомогенизатора не согласованы.');
 if(n('raw_pumpflow')<n('heat_flow')*n('recipe_density')/1000)issue('raw_pumpflow','Подача сырья меньше заданного расхода ПОУ; расход нужно согласовать.');
 if(n('heat_water')<=n('heat_temp'))issue('heat_water','Греющая среда не горячее продукта: заданный нагрев не подтверждается.','hold');
 if(n('cool_supplytemp')>=n('cool_out'))issue('cool_supplytemp','Хладоноситель не холоднее выхода продукта: охлаждение требует проверки.');
 if(n('cool_returntemp')<n('cool_supplytemp'))issue('cool_returntemp','На охлаждении возврат хладоносителя холоднее подачи: проверьте точки.');
 const coolantPower=n('cool_coldflow')*a.coolantDensity*a.coolantCp*Math.max(0,n('cool_returntemp')-n('cool_supplytemp'))/3600;
 const coldPower=retained*a.cp*Math.max(0,n('fer_temp')-n('cool_out'))/(n('cool_time')*60);
 if(coldPower>coolantPower*1.05)issue('cool_coldflow','Теплоотвод по расходу и нагреву хладоносителя не покрывает выбранное охлаждение.','hold');
 if(coldPower>n('ut_coldpower'))issue('ut_coldpower','Требуемая средняя мощность первого охлаждения выше заданной доступной мощности.');
 if(Math.abs(compP-n('qc_protein'))>.15)issue('qc_protein','Белок по балансу расходится с учебной пробой более чем на 0,15 п.п.; этот порог — допущение примера.');
 if(Math.abs(compF-n('qc_fat'))>.15)issue('qc_fat','Жир по балансу расходится с учебной пробой более чем на 0,15 п.п.; проверьте рецепт / пробу.');
 if(n('fill_mean')<n('fill_nominal'))issue('fill_mean','Средняя доза ниже номинала. Это предупреждение, а не полный метрологический тест.','hold');
 if(n('wh_time')>=n('qc_shelf')*24)issue('wh_time','Учебный срок годности истек.','hold');
 const bad={cip_phase:['Не завершен','Не проверено'],cip_swab:['Не соответствует','Не проверено'],qc_yeast:['Не соответствует','Не проверено'],rec_safety:['Не соответствует','Не проверено'],fl_spec:['Не соответствует','Не проверено'],ut_water:['Не соответствует','Не проверено'],ut_airquality:['Не соответствует','Не проверено'],ut_contact:['Нет допуска','Не проверено'],qc_taste:['Есть отклонение'],rec_organ:['Есть отклонение'],rec_docs:['Документы не подтверждены'],wh_trace:['Связь партий не подтверждена'],rec_antibiotic:['Обнаружено','Не проверено'],qc_pathogen:['Обнаружено','Не проверено'],qc_contaminant:['Обнаружено','Не проверено'],cip_residue:['Обнаружено','Не проверено'],fill_leak:['Негерметично','Не проверено'],qc_release:['На удержании','Решение не принято'],cip_release:['Нет допуска','Не проверено'],cip_rinse:['Не подтверждено'],check_rejectconfirm:['Не подтверждено'],fer_phcal:['Калибровка просрочена'],ut_calib:['Калибровка просрочена'],heat_valvefeedback:['Возврат','Нет подтверждения'],fl_allergen:['Не подтвержден'],fill_label:['Не соответствует'],fer_end:['Не завершено']};
 for(const[id,arr]of Object.entries(bad))if(active(id,config)&&arr.includes(v[id]))issue(id,'Нет подтверждения контроля: '+(config.values[id].name||id),'hold');

 if(n('cip_time')<a.minCipAlkMin)issue('cip_time','Щелочная фаза короче выбранной учебной программы. Санитарный допуск требует проверки.','hold');
 if(n('cip_acid_minutes')<a.minCipAcidMin)issue('cip_acid_minutes','Кислотная фаза короче выбранной учебной программы.','hold');
 for(let id of ['cip_pre_minutes','cip_mid_minutes','cip_final_minutes','cip_disinfect_minutes'])if(n(id)<=0)issue(id,'Не выполнена обязательная фаза учебной программы CIP.','hold');
 if(n('wh_coolingtime')<=0&&fillTemp>n('qc_temp'))issue('wh_coolingtime','Доохлаждение до температуры выпуска не может иметь нулевую длительность.','invalid');
 if(n('cool_coldflow')<=0&&n('fer_temp')>n('cool_out'))issue('cool_coldflow','Нет потока хладоносителя во время заданного охлаждения.','hold');
 if(n('ut_air')<=0)issue('ut_air','Нет воздуха для пневматики. Работа соответствующих аппаратов не подтверждена.','hold');
 if(n('raw_level')<=0&&milk>0)issue('raw_level','При начале подачи сырьевой танк пуст. Задание партии не подтверждено.','hold');
 if(a.rawTankKg*n('raw_level')/100<milk)issue('raw_level','Запас в сырьевом танке ниже заданной массы молока. Проверьте поступления.','hold');
 if(base/n('recipe_density')*1000>a.prepTankLitres)issue('mix_milk','Объем основы превышает принятую вместимость смесительного танка.','invalid');
 if(retained/n('recipe_density')*1000>a.fermentTankLitres)issue('mix_milk','Объем основы превышает принятую вместимость одного ферментатора.','invalid');
 if(prefill/n('recipe_density')*1000>a.bufferTankLitres)issue('fl_mass','Объем партии превышает принятую вместимость буфера.','invalid');
 if(Math.abs(n('heat_coolout')-n('fer_starttemp'))>1)issue('heat_coolout','Выход ПОУ не согласован с температурой внесения культуры; допуск 1 °C — учебный.','hold');
 if(n('hom_outpressure')/10>=n('hom_p1'))issue('hom_outpressure','Давление выхода не ниже P1. Перепад гомогенизатора не согласован.','invalid');
 if(Math.abs(out.balance_gap)>a.balanceToleranceKg)issue('balance_gap','Независимые взвешивания не сходятся в пределах заданного учебного допуска.');
 for(let[id,p,limit]of energy.powers)if(p>limit)issue(id,'Требуемая мощность '+p.toFixed(2)+' кВт выше принятого предела '+limit+' кВт. Режим не подтвержден; нужен паспорт привода.','hold');
 if(n('mix_rpm')<=0&&base>0)issue('mix_rpm','Мешалка не работает: однородность приготовленной смеси не подтверждена.','hold');
 if(n('cip_flow')<=0||n('cip_pumpspeed')<=0)issue('cip_flow','Нет подтвержденной циркуляции CIP.','hold');
 if(n('wh_air')>n('qc_temp')+.01&&fillTemp>n('qc_temp'))issue('wh_air','Воздух камеры теплее заданной конечной температуры продукта: такое доохлаждение не подтверждается.','hold');
 if(n('mix_temp')>n('hom_temp')+1)issue('mix_temp','Смесь горячее следующей точки: дополнительное охлаждение / повторный нагрев не описаны выбранным маршрутом.','hold');
 if(Math.abs(n('fill_sealtemp')-n('seal_actualzones'))>5)issue('seal_actualzones','Фактическая температура инструмента отличается от уставки более чем на учебные 5 °C.');
 if(Math.abs(n('cool_supplytemp')-n('ut_coldtemp'))>1)issue('cool_supplytemp','Подача к аппарату отличается от общей подачи холода; проверьте контур и точки измерения.');
 if(n('ut_coldtemp')>=a.eng_condensing-a.eng_evapApproach)issue('ut_coldtemp','Температуры холодильного цикла несогласованы.','invalid');
 const holdNeeded=alerts.some(x=>['hold','invalid'].includes(x.severity));
 out.perf_released=holdNeeded?0:nominal;all.perf_released=out.perf_released;
 const valid=!alerts.some(x=>x.severity==='invalid');
 const scheduler=typeof module!=='undefined'?require('./scenario-capacity.js'):root.CapacityModel;
 const capacity=scheduler.schedule(v,a,{retained,prefill,packs,nominal,cipMinutes});
 return {energy,nominal,recoveredHeat,coolantPower,externalHeat,preCold,afterCold,packCold,cipMinutes,capacity,values:all,alerts,valid,input,base,good,packs,goodPacks,rejectKg,remainder,loss,protein:compP,fat:compF,snf:compSNF,heat,electric,cycle,yield:out.perf_yield,overfill:out.perf_overfill,cold,coldPower,cost,holdNeeded,review:alerts.length,status:!valid?'Несогласованные данные':holdNeeded?'На удержании · пример':alerts.length?'Есть замечания':'Учебные проверки пройдены'};
}
function active(id,c){let m=c.values[id];return !c.inactiveStages.includes(m.stage)&&!c.inactiveMetrics.includes(id)&&!c.inactiveAssets.includes(m.asset)}

const dependencies={raw_rpm:['ut_electric','perf_energy'],mix_rpm:['ut_electric','perf_energy','perf_heat'],fer_rpm:['ut_electric','perf_energy','perf_heat'],cip_pumpspeed:['ut_electric','perf_energy'],mix_temp:['perf_heat'],heat_water:['perf_heat'],fer_jackettemp:['perf_heat'],cip_alktemp:['cip_energy','perf_heat'],cip_acidtemp:['cip_energy','perf_heat'],cip_pretemp:['cip_energy','perf_heat'],seal_actualzones:['ut_electric'],wh_air:['ut_electric'],raw_temp:['heat_energy','ut_electric'],hom_outpressure:['hom_outtemp','ut_electric'],balance_measured:['balance_gap'],balance_residual:['balance_gap'],cip_time:['cip_total_minutes'],cip_pre_minutes:['cip_total_minutes'],cip_acid_minutes:['cip_total_minutes'],cip_mid_minutes:['cip_total_minutes'],cip_final_minutes:['cip_total_minutes'],cip_disinfect_minutes:['cip_total_minutes'],cip_cool_minutes:['cip_total_minutes'],
 rec_filterin:['rec_filter'],rec_filterout:['rec_filter'],rec_fat:['mix_fat','mix_dry','product_fat'],rec_protein:['mix_protein','product_protein'],rec_snf:['mix_snf','mix_dry','product_snf'],recipe_skimp:['mix_protein','product_protein'],recipe_creamf:['mix_fat','mix_dry','product_fat'],recipe_powderp:['mix_protein','product_protein'],
 mix_milk:['mix_protein','mix_fat','mix_snf','product_protein','product_fat','product_snf','perf_input','perf_good','perf_cycle'],mix_cream:['mix_protein','mix_fat','product_protein','product_fat','perf_input','perf_good'],mix_skim:['mix_protein','mix_fat','product_protein','product_fat','perf_input','perf_good'],mix_powder:['mix_protein','mix_snf','product_protein','product_snf','perf_input','perf_good'],mix_loss:['product_protein','product_fat','product_snf','perf_good','perf_yield'],fl_mass:['fl_ratio','product_protein','product_fat','product_snf','fill_temp','perf_input','perf_good'],fl_loss:['perf_good','perf_yield','fill_count'],fl_temp:['fill_temp','ut_electric'],
 heat_vol:['heat_time'],heat_flow:['heat_time','perf_cycle'],heat_temp:['heat_energy'],rec_temp:['heat_energy'],recipe_density:['hom_outtemp','ut_electric','perf_cycle'],hom_p1:['hom_outtemp','ut_electric','perf_energy'],hom_temp:['hom_outtemp'],
 fer_temp:['cool_in','cool_rate','ut_electric'],fer_time:['perf_cycle'],fer_wait:['perf_cycle'],cool_out:['cool_rate','fill_temp','ut_electric'],cool_time:['cool_rate','perf_cycle'],qc_temp:['ut_electric','perf_energy'],
 fill_mean:['fill_count','perf_good','perf_overfill','perf_cycle'],fill_nominal:['perf_overfill'],fill_speed:['perf_cycle'],fill_reject:['perf_reject','perf_good','perf_yield','perf_overfill'],rec_flow:['perf_cycle'],raw_time:['perf_cycle'],raw_wait:['perf_cycle'],mix_time:['perf_cycle'],cool_hold:['perf_cycle'],fl_mix:['perf_cycle'],fill_stops:['perf_downtime','perf_cycle'],fill_change:['perf_cycle'],heat_downtime:['perf_downtime','perf_cycle'],raw_pump:['perf_downtime','perf_cycle'],wh_coolingtime:['perf_cycle'],
 cip_flow:['cip_velocity'],cip_diameter:['cip_velocity'],cip_water:['perf_water'],qc_shelf:['wh_remaining'],wh_time:['wh_remaining']};
const qualitativeTargets={reception:['fer_ph','qc_lab'],rawstore:['qc_lab','qc_taste'],mix:['qc_viscosity','qc_syneresis'],protein:['qc_protein','qc_viscosity'],heat:['qc_lab','qc_viscosity','qc_syneresis'],homo:['qc_viscosity','qc_syneresis'],bake:['qc_taste'],lactase:['lac_res'],ferment:['fer_ph','fer_acid','qc_viscosity','qc_lab'],mature:['mat_acid','mat_gas'],flavour:['qc_taste','qc_viscosity'],cool:['qc_acid','qc_viscosity'],fill:['fill_leak','fill_mean'],quality:['qc_release'],warehouse:['qc_release','wh_return'],cip:['cip_swab','cip_residue'],utilities:['heat_temp','cool_out'],performance:[]};

const api={calculate,derived,direct,active,dependencies,qualitativeTargets};if(typeof module!=='undefined')module.exports=api;else root.ScenarioModel=api;
})(typeof window==='undefined'?globalThis:window);
