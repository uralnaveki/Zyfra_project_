/* Agreed Madanir scope. Apply once, retaining subsequent user selections and all numeric inputs. */
(function(root){
const registerVersion=4;
const ids=['perf_reject','perf_overfill','ops_mech','ops_empty','ops_spill','ops_residual','ops_transitions','ops_detect','ops_response','ops_wait_pack','ops_wait_product','ops_planned_org','ops_collect','ops_reconcile','ops_report','ops_coordinate','ops_water_excess','ops_idle_power','ops_idle_hours'];
function apply(p){
 if(p.id!=='madanir'||p.profile!=='dairy'||p.workflow.madanirSelectionVersion===1)return false;
 const f=p.workflow,before=f.selected.join('|');f.selected=[...new Set([...f.selected,...ids])];
 f.madanirSelectionVersion=1;
 for(const d of root.Workflow.drivers)if(d.metrics.some(id=>f.selected.includes(id))){f.features[d.id]??={enabled:true,ready:false};}
 if(before!==f.selected.join('|')){f.generated=false;f.revision=(f.revision||0)+1;}
 return true;
}
/* Restore the agreed project selection once in the actual editable register.
   The workflow list is derived from this register, so changing only that list
   would be lost on the next synchronization. */
function restore(p){
 if(p.id!=='madanir'||p.profile!=='dairy'||p.workflow?.catalogDetached||!p.studio?.migrated||p.workflow.madanirRegisterSelectionVersion===registerVersion)return false;
 const f=p.workflow,s=p.studio;let changed=false;
 for(const id of ids){
  const m=s.metrics.find(x=>x.id===id);if(!m)continue;
  if(m.deletedAt){delete m.deletedAt;changed=true;}
  if(!m.selected){m.selected=true;changed=true;}
  if(!root.Studio.eligible(p,m)){
   const op=[...(m.operations||[]),...(m.usedBy||[])].find(id=>root.Studio.operations(p).some(n=>n.id===id));
   if(op&&s.scopeConfigured){s.scopeRules??={};s.scopeRules[op]=true;changed=true;}
  }
 }
 root.Studio.sync(p);
 for(const d of root.Workflow.drivers)if(d.metrics.some(id=>f.selected.includes(id)))f.features[d.id]??={enabled:true,ready:false};
 const complete=ids.every(id=>f.selected.includes(id));
 if(complete)f.madanirRegisterSelectionVersion=registerVersion;
 if(changed){f.revision=(f.revision||0)+1;if(f.generated)f.planNeedsReview=true;}
 return changed||complete;
}
/* Recover only the reported corrupted 102/102 state, once per existing demo.
   Do not reset arbitrary user selections, or affect another enterprise. */
function recoverScope(p){
 const f=p.workflow,s=p.studio;if(p.id!=='madanir'||p.profile!=='dairy'||f?.catalogDetached||!s?.migrated||f.madanirScopeRecoveryVersion===1)return false;
 const live=s.metrics.filter(m=>!m.deletedAt),eligible=live.filter(m=>root.Studio.eligible(p,m));
 const active=eligible.filter(m=>m.selected);
 f.madanirScopeRecoveryVersion=1;
 if(eligible.length!==102||active.length!==102||!ids.every(id=>live.some(m=>m.id===id)))return false;
 // Roll back the accidental mass selection; all register rows and numeric data remain.
 const agreed=new Set(ids);
 for(const m of live)m.selected=agreed.has(m.id);
 s.scopeConfigured=false;s.scopeRules={};
 root.Studio.sync(p);
 f.revision=(f.revision||0)+1;if(f.generated)f.planNeedsReview=true;
 return true;
}
root.recoverMadanirScope=recoverScope;
root.MADANIR_REGISTER_SELECTION_VERSION=registerVersion;
root.MADANIR_METRIC_IDS=Object.freeze([...ids]);
root.applyMadanirMetricPreset=apply;
root.restoreMadanirMetricPreset=restore;
if(typeof module!=='undefined')module.exports={ids,apply,restore};
})(typeof window==='undefined'?globalThis:window);
