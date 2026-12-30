import {demoSpec,beginEncounter,boardSnapshot,envelope,applyVtt,abortEncounter,dmBoardPrompt,path} from './vtt.js';
const E=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const B=(text,fn,cls='quiet')=>{const b=E('button',text,cls);b.type='button';b.onclick=fn;return b};
export function renderVtt(c,el,{run,save,derive,notify,getCurrent,getAdapter}){
 el.replaceChildren(E('h2','战术地图 · P7'),E('p','单英雄训练遭遇；四方向网格、5 尺近战。AI 提议，规则引擎裁定。','note'));
 const snaps=async(c)=>{const h=c.characters.find(h=>h.id===c.vtt?.tokens.find(t=>t.side==='hero')?.id);return h?{[h.id]:(await derive(h)).snapshot}:{}};
 if(c.vtt?.status!=='active'){
  const h=c.characters.find(x=>x.engine==='wasm'&&x.currentHP>0);if(h&&!c.play?.combat)el.append(B('开始原创训练遭遇',()=>run(async()=>{const r=await derive(h);await save(beginEncounter(getCurrent(),demoSpec(h.id),{[h.id]:r.snapshot}))}),''));else el.append(E('p','先创建一名有生命值的 WASM 角色，并结束其他战斗。','note'));
 }
 if(!c.vtt)return;const v=c.vtt,b=boardSnapshot(c),active=b.tokens.find(t=>t.id===b.active);
 el.append(E('h3',v.grid.title),E('p',v.status==='active'?'当前：'+active.name+' · 移动剩余 '+(active.speed-v.used)+' 尺 · '+(b.acted?'动作已用':'动作可用'):({victory:'胜利',defeat:'英雄倒下',aborted:'已中止'})[v.status],'note'));
 const commit=(command,role)=>run(async()=>{const current=getCurrent();await save(applyVtt(current,envelope(current,command),role,await snaps(current)))});
 const board=E('div',undefined,'vtt-grid');board.style.gridTemplateColumns='repeat('+v.grid.width+',minmax(0,1fr))';board.setAttribute('aria-label','战斗棋盘');
 for(let y=0;y<v.grid.height;y++)for(let x=0;x<v.grid.width;x++){const t=v.tokens.find(t=>t.cell.x===x&&t.cell.y===y&&t.hp>0),blocked=v.grid.blocked.some(p=>p.x===x&&p.y===y),p={x,y};const cell=B('',()=>{if(v.status!=='active'||active.side!=='hero')return;if(t?.side==='enemy')commit({type:'attack',actor:active.id,target:t.id},'player');else if(!t)commit({type:'move',actor:active.id,to:p},'player')},'vtt-cell'+(blocked?' wall':''));cell.setAttribute('aria-label',t?t.name+' '+x+','+y:blocked?'墙 '+x+','+y:'格 '+x+','+y);if(t){const token=E('span',t.name.slice(0,1),'vtt-token '+t.side);token.title=t.name+' HP '+t.hp+'/'+t.maxHP;cell.append(token)}if(blocked)cell.disabled=true;if(v.status!=='active'||active.side!=='hero'||t?.side==='hero')cell.disabled=true;board.append(cell)}el.append(board);
 const roster=E('div',undefined,'vtt-roster');for(const t of b.tokens)roster.append(E('div',t.name+' · HP '+t.hp+'/'+t.maxHP+' · ('+t.cell.x+','+t.cell.y+')',t.id===b.active?'vtt-current':'note'));el.append(roster);
 const adapter=getAdapter();if(adapter){el.append(B(adapter.isBound(b)?'重新同步枭熊':'绑定当前枭熊场景',()=>run(async()=>{if(adapter.isBound(b))await adapter.publish(boardSnapshot(getCurrent()));else{if(!confirm('在当前 GM 场景生成原创训练棋子及障碍格；建议使用空白场景。继续？'))return;await adapter.bind(boardSnapshot(getCurrent()))}notify('枭熊棋盘已同步')})))}else el.append(E('p','独立模式：使用本地棋盘；安装 Owlbear 扩展后可启用真实 SDK 同步。','note'));
 if(v.status==='active'){
  if(active.side==='hero')el.append(B('结束英雄回合',()=>commit({type:'endTurn',actor:active.id},'player'),''));
  else{
   el.append(E('h3','AI DM · 免费 GPT 手动模式'));const prompt=E('textarea');prompt.rows=6;prompt.readOnly=true;prompt.value=dmBoardPrompt(c);prompt.setAttribute('aria-label','AI 地图提示词');el.append(prompt,B('复制 AI 指令',()=>navigator.clipboard.writeText(prompt.value).then(()=>notify('已复制')).catch(()=>{prompt.select();notify('请手动复制')})));
   const response=E('textarea');response.rows=5;response.placeholder='粘贴 GPT 返回的 JSON';response.setAttribute('aria-label','AI 地图响应');el.append(response,B('校验并执行 AI 行动',()=>run(async()=>{const current=getCurrent();await save(applyVtt(current,response.value,'dm',await snaps(current)))}),''));
   // Deterministic local test opponent. No AI claim.
   el.append(B('本地训练对手（不使用 AI）',()=>run(async()=>{const current=getCurrent(),w=current.vtt,a=w.tokens.find(t=>t.id===w.turn),hero=w.tokens.find(t=>t.side==='hero');let cmd;if(Math.abs(a.cell.x-hero.cell.x)+Math.abs(a.cell.y-hero.cell.y)===1&&!current.play.combat.action)cmd={type:'attack',actor:a.id,target:hero.id};else if(!current.play.combat.action){const options=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:hero.cell.x+dx,y:hero.cell.y+dy})).map(p=>path(w,a.id,p)).filter(Boolean).sort((x,y)=>x.length-y.length);const r=options[0],steps=Math.min(Math.floor((a.speed-w.used)/5),r?.length-1||0);cmd=steps>0?{type:'move',actor:a.id,to:r[steps]}:{type:'endTurn',actor:a.id}}else cmd={type:'endTurn',actor:a.id};await save(applyVtt(current,envelope(current,cmd),'dm',await snaps(current)))})));
  }
  el.append(B('中止遭遇',()=>run(async()=>{if(confirm('结束当前训练遭遇？'))await save(abortEncounter(getCurrent(),await snaps(getCurrent())))}),'danger quiet'))
 }
 const log=E('details');log.open=true;log.append(E('summary','地图行动日志（'+v.log.length+'）'),...v.log.slice(-20).map(t=>E('p',t,'note')));el.append(log)
}
