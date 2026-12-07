import { onMounted, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { createPasswordAssessment, createPasswordWorkerEstimator, type PasswordStrengthEstimator } from '@palmui/forms';
import { useStoreSnapshot } from '@palmui/vue-core';
import type { PasswordInputProps } from './types.js';

type Options=Pick<PasswordInputProps,'showStrength'|'strengthDebounce'|'strengthEstimator'|'userInputs'>;
export function usePasswordStrength(value:MaybeRefOrGetter<string>,options:MaybeRefOrGetter<Readonly<Options>>){
  const assessment=createPasswordAssessment();
  const state=useStoreSnapshot(assessment);
  let worker:ReturnType<typeof createPasswordWorkerEstimator>|undefined;
  let disposed=false;
  const defaultEstimator:PasswordStrengthEstimator=async(password,context)=>{
    // A lazy, self-contained worker constructor survives dependency prebundling
    // and downstream bundlers without relying on a relative URL in their cache.
    const { default: EstimatorWorker }=await import('./estimate.worker?worker&inline');
    if(disposed||context.signal.aborted)throw new DOMException('Password estimate canceled','AbortError');
    worker??=createPasswordWorkerEstimator(()=>new EstimatorWorker());
    return worker.estimate(password,{...context,generation:0});
  };
  onMounted(()=>{
    watch([()=>toValue(value),()=>toValue(options).showStrength,()=>toValue(options).strengthEstimator,()=>toValue(options).strengthDebounce,()=>[...(toValue(options).userInputs??[])]],
      ([password,enabled,estimator,debounce,userInputs])=>{
        assessment.evaluate(password,{enabled,estimator:estimator??defaultEstimator,debounce,userInputs});
        if(enabled===false||estimator){worker?.dispose();worker=undefined;}
      },{immediate:true,flush:'sync'});
  });
  onScopeDispose(()=>{disposed=true;assessment.destroy();worker?.dispose();worker=undefined;});
  return state;
}
