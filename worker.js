import {makeRules} from './rules.js';
import {loadWasm} from './wasm.js';
let wasm,rules,initPromise;
async function init(){
 if(!initPromise)initPromise=(async()=>{const p=await fetch('./srd521.json');if(!p.ok)throw Error('规则包加载失败');const pack=await p.json();rules=makeRules(pack);let failure=null;try{wasm=await loadWasm()}catch(e){failure=e.message}return {wasm:!!wasm,classes:rules.classes,count:rules.count,failure,attribution:pack.manifest.attribution}})();
 return initPromise;
}
let queue=Promise.resolve();
self.onmessage=({data:m})=>{queue=queue.then(async()=>{try{const info=await init();let value;if(m.op==='init')value=info;else if(m.engine==='wasm'){if(!wasm)throw Error('WASM 不可用；原角色状态未改动');value=wasm(m.payload)}else if(m.engine==='ts'){if(m.payload.op!=='build')throw Error('备用内核只支持表驱动构筑');value=rules.build(m.payload)}else throw Error('未知规则后端');self.postMessage({id:m.id,ok:true,value})}catch(e){self.postMessage({id:m.id,ok:false,error:e.message||String(e)})}})};
