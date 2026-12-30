export class RuleClient{
 constructor(){this.worker=new Worker('./worker.js',{type:'module'});this.seq=0;this.pending=new Map();this.worker.onmessage=({data})=>{const p=this.pending.get(data.id);if(!p)return;clearTimeout(p.timer);this.pending.delete(data.id);data.ok?p.resolve(data.value):p.reject(Error(data.error))};this.worker.onerror=e=>this.fail(Error(e.message||'规则 Worker 崩溃'));this.worker.onmessageerror=()=>this.fail(Error('Worker 消息解码失败'))}
 fail(e){this.worker.terminate();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(e)}this.pending.clear();this.closed=true}
 request(op,engine,payload){if(this.closed)return Promise.reject(Error('规则 Worker 已停止，请刷新'));return new Promise((resolve,reject)=>{const id=++this.seq;const timer=setTimeout(()=>this.fail(Error('规则 Worker 超时，请刷新')),90000);this.pending.set(id,{resolve,reject,timer});this.worker.postMessage({id,op,engine,payload})})}
}
