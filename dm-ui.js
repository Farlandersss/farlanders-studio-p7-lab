import {memoryTask} from './memory-client.js';
import {getDM,beginTurn,cancelTurn,addFact,removeFact,prompt,preview,commitTurn,actor} from './dm.js';
const $=id=>document.getElementById(id);
const e=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const b=(text,fn,cls='quiet')=>{const n=e('button',text,cls);n.type='button';n.onclick=fn;return n};
const opt=(value,label)=>{const n=e('option',label);n.value=value;return n};
const label=(name,node)=>{const n=e('label',name);node.setAttribute('aria-label',name);n.append(node);return n};
const kinds={public:'已确认公开事实',unknown:'待解之谜',private:'主持人秘密（仅本机）'};
const kindNames={ability:'能力检定',save:'豁免检定',skill:'技能检定'};
const modes={normal:'普通',advantage:'优势',disadvantage:'劣势'};
export function renderDM(c,root,{run,save,derive,notify,getCurrent}){
 root.replaceChildren();const d=getDM(c);
 const title=e('div',undefined,'panehead');title.append(e('h2','AI DM 工作台'),e('span','手动桥接','tag'));root.append(title,e('p','无需 API 密钥。复制本回合公开上下文给 ChatGPT 或其他 AI，将其 JSON 回复粘贴回来。AI 不直接改存档。','note'));
 const turn=e('section',undefined,'dm-section');turn.append(e('h3','本回合'));
 async function snap(c){const h=actor(c);return h?(await derive(h)).snapshot:null}
 if(!d.pending){
  const role=e('select');role.id='dm-actor';role.append(opt('','无指定角色（叙事）'));for(const h of c.characters)role.append(opt(h.id,h.name));if(c.characters.length)role.value=c.characters[0].id;
  const intent=e('textarea');intent.rows=3;intent.maxLength=2000;intent.id='dm-intent';intent.placeholder='例如：我调查潮洞附近的岩壁。';
  turn.append(label('行动角色',role),label('玩家行动意图',intent),b('生成 DM 请求',()=>run(async()=>{const n=beginTurn(c,intent.value,role.value||null);await save(n);notify('请求已保存；打开公开上下文即可复制')}),''));
 }else{
  const p=d.pending;turn.append(e('p','行动：'+p.intent,'story-text'),e('p','请求 '+p.id.slice(0,8)+' · 修订 '+p.revision,'note'));
  if(c.revision!==p.revision){turn.append(e('p','战役在请求生成后已修改。原回复不再有效，请取消后重新生成。','error'),b('取消旧请求',()=>run(async()=>{await save(cancelTurn(c));notify('已取消旧请求')})));root.append(turn)}else{
   const out=e('textarea');out.rows=8;out.readOnly=true;out.id='dm-prompt';out.placeholder='点击生成公开上下文';
   const budget=e('select');budget.id='dm-budget';for(const v of [4000,8000,16000,32000,64000,128000])budget.append(opt(String(v),v.toLocaleString()+' 字节'));budget.value='16000';const stats=e('p','预算为完整复制内容的 UTF-8 字节数；Token 仅为本地估算。','note');stats.id='dm-budget-stats';budget.onchange=()=>{out.value='';stats.textContent='预算已调整，请重新生成上下文。'};
   const raw=e('textarea');raw.rows=7;raw.maxLength=30000;raw.id='dm-response';raw.placeholder='在这里粘贴 AI 返回的 JSON';
   const result=e('div',undefined,'dm-preview');result.id='dm-preview';const commit=b('确认提交',()=>run(async()=>{
    const active=getCurrent();if(active.id!==c.id||active.revision!==c.revision||raw.value!==reviewed)throw Error('回复或战役已改变；请重新预览');
    const next=commitTurn(active,raw.value,await snap(active));await save(next);const last=getDM(next).turns.at(-1);notify(last.roll?'已提交检定：'+last.roll.total+' / DC '+last.roll.dc+' · '+(last.roll.success?'成功':'失败'):'DM 回合已提交');
   }),'');commit.id='dm-commit';commit.disabled=true;let reviewed=null;
   raw.oninput=()=>{reviewed=null;commit.disabled=true;result.replaceChildren()};
   turn.append(label('上下文预算',budget),b('生成公开上下文',()=>run(async()=>{out.value='';const v=await memoryTask({op:'prompt',campaign:c,snapshot:await snap(c),budget:Number(budget.value)});out.value=v.text;const z=v.stats;stats.textContent=z.inputBytes.toLocaleString()+' / '+z.budget.toLocaleString()+' 字节 · 估算 '+z.estimatedTokens+' Token（非模型实测） · 来源 '+z.sentSources+'/'+z.publicSources+' · 固定卡 '+z.pinnedSent+'/'+z.pinnedSources;notify('公开上下文已准备，可复制到外部 AI')}),''),stats,
    label('公开上下文（可复制）',out),b('复制上下文',async()=>{if(!out.value){notify('请先生成公开上下文',true);return}try{await navigator.clipboard.writeText(out.value);notify('已复制公开上下文')}catch{out.focus();out.select();notify('剪贴板不可用，请手动复制选中文字')}}),
    e('p','仅发送下方预览中的公开内容。记忆检索与战役日志视为公开；历史原档、未探索场景、未公开标记和本机秘密不主动发送。','note'),label('DM JSON 回复',raw),
    b('验证并预览',()=>run(async()=>{reviewed=null;commit.disabled=true;result.replaceChildren();const v=preview(c,raw.value,await snap(c));const a=v.proposal.action;result.append(e('h3','待确认提案'),e('p',v.proposal.narration,'story-text'),e('p',a.type==='narrate'?'仅叙事':a.type==='choose'?'剧情选择：'+a.choiceId:kindNames[a.kind]+' · '+a.key+' · DC '+a.dc+' · '+modes[a.mode]+' · 修正 '+v.modifier+'（'+v.source+'）','note'));if(a.type==='check')result.append(e('p','尚未掷骰；点击确认后本地生成并保存一次。DC 与优势/劣势由玩家确认。','note'));if(v.proposal.facts.length){result.append(e('h3','拟新增公开事实'));for(const f of v.proposal.facts)result.append(e('p',f,'story-text'))}reviewed=raw.value;commit.disabled=false;notify('验证通过，尚未写入存档')}),''),
    result,commit,b('取消请求',()=>run(async()=>{await save(cancelTurn(c));notify('已取消请求')})));
  }
 }
 if(!root.contains(turn))root.append(turn);
 const memory=e('section',undefined,'dm-section');memory.append(e('h3','战役事实与秘密'),e('p','公开事实和待解之谜按预算进入请求；秘密只保留本机。导出完整战役 JSON 会包含秘密，请勿直接发给 AI。','note'));
 const kind=e('select');kind.id='dm-fact-kind';for(const [k,v] of Object.entries(kinds))kind.append(opt(k,v));const fact=e('textarea');fact.id='dm-fact';fact.rows=2;fact.maxLength=500;memory.append(label('信息类别',kind),label('事实或谜题',fact),b('保存记录',()=>run(async()=>{await save(addFact(c,kind.value,fact.value));notify('信息已保存')}),''));
 for(const k of Object.keys(kinds)){const group=e('details');group.open=k!=='private';const rows=d.facts.filter(f=>f.kind===k);group.append(e('summary',kinds[k]+' · '+rows.length));for(const f of rows){const x=e('div',undefined,'fact-row');x.append(e('p',f.text,'story-text'),b('删除',()=>run(async()=>{if(!confirm('删除这条记录？'))return;await save(removeFact(c,f.id))}),'danger quiet'));group.append(x)}memory.append(group)}
 root.append(memory);
 const logs=e('section',undefined,'dm-section');logs.append(e('h3','DM 回合记录 · '+d.turns.length));for(const t of [...d.turns].reverse().slice(0,20)){const row=e('article',undefined,'dm-turn');row.append(e('strong','玩家：'+t.intent),e('p',t.narration,'story-text'));if(t.roll)row.append(e('p','骰子 '+t.roll.dice.join(' / ')+' → '+t.roll.selected+' + ('+t.roll.modifier+') = '+t.roll.total+' / DC '+t.roll.dc+' · '+(t.roll.success?'成功':'失败'),'story-result'));row.append(e('p',new Date(t.at).toLocaleString(),'note'));logs.append(row)}root.append(logs)
}
