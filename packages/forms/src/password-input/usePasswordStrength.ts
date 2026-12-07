import { onMounted, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { createPasswordAssessment, createPasswordWorkerEstimator, type PasswordStrengthEstimator } from '@palmui/forms';
import { useStoreSnapshot } from '@palmui/vue-core';
import type { PasswordInputProps } from './types.js';

type Options=Pick<PasswordInputProps,'showStrength'|'strengthDebounce'|'strengthEstimator'|'userInputs'>;
export function usePasswordStrength(value:MaybeRefOrGetter<string>,options:MaybeRefOrGetter<Readonly<Options>>){
  const assessment=createPasswordAssessment();
  const state=useStoreSnapshot(assessment);
  let worker:ReturnType<typeof createPasswordWorkerEstimator>|undefined;
  const defaultEstimator:PasswordStrengthEstimator=(password,context)=>{
    worker??=createPasswordWorkerEstimator(()=>new Worker(new URL('./estimate.worker.ts',import.meta.url),{type:'module'}));
    return worker.estimate(password,{...context,generation:0});
  };
  onMounted(()=>{
    watch([()=>toValue(value),()=>toValue(options).showStrength,()=>toValue(options).strengthEstimator,()=>toValue(options).strengthDebounce,()=>[...(toValue(options).userInputs??[])]],
      ([password,enabled,estimator,debounce,userInputs])=>{
        assessment.evaluate(password,{enabled,estimator:estimator??defaultEstimator,debounce,userInputs});
        if(enabled===false||estimator){worker?.dispose();worker=undefined;}
      },{immediate:true,flush:'sync'});
  });
  onScopeDispose(()=>{assessment.destroy();worker?.dispose();worker=undefined;});
  return state;
}
