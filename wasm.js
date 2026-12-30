export async function loadWasm(){
 const {default:init}=await import('./farlanders_wasm.js');
 const e=await init();const encoder=new TextEncoder(),decoder=new TextDecoder();
 return v=>{const b=encoder.encode(JSON.stringify(v));const p=e.allocate(b.length);new Uint8Array(e.memory.buffer,p,b.length).set(b);let n;
 try{n=e.run()}catch(err){let message='';try{message=decoder.decode(new Uint8Array(e.memory.buffer,e.panic_ptr(),e.panic_len()))}catch{}throw Error(message||err.message)}
 const result=JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer,e.output_ptr(),n)));if(!result.ok)throw Error(result.error);return result.result};
}
