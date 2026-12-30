import {newModule,validateModule,diagnoseModule,newAdventure,evaluateAdventure,advanceAdventure,enabled,copy,STATUSES,publicSandbox} from './modules.js';
import {listModules,getModule,saveModule,deleteModule} from './db.js';
import {EXAMPLE} from './example-module.js';
import {SANDBOX_EXAMPLE} from './sandbox-example.js';
const $=id=>document.getElementById(id);
const E=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const button=(name,fn,cls='quiet')=>{const b=E('button',name,cls);b.type='button';b.onclick=fn;return b};
const option=(value,label)=>{const o=E('option',label);o.value=value;return o};
const id=(prefix)=>prefix+'-'+crypto.randomUUID().slice(0,8);
const questLabels={inactive:'未开始',active:'进行中',completed:'已完成',failed:'失败'};
function download(data,filename){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=E('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function field(label,obj,key,{type='text',options,max=160,change,readOnly=false}={}){
 const w=E('label',label);let input;if(options){input=E('select');for(const [value,name] of options)input.append(option(value,name));input.value=String(obj[key]);input.onchange=()=>{obj[key]=type==='boolean'?input.value==='true':input.value;change?.()}}else{input=E(type==='textarea'?'textarea':'input');if(type==='textarea')input.rows=3;else if(type==='number'||type==='minutes'){input.type='number';input.min=0;input.max=type==='minutes'?1440:100}else input.type='text';input.maxLength=max;input.value=obj[key]??(type==='minutes'?0:'');input.readOnly=readOnly;input.oninput=()=>{obj[key]=(type==='number'||type==='minutes')?Number(input.value):input.value;change?.()}}
 input.setAttribute('aria-label',label);w.append(input);return w
}
function selectList(title,actual,items,onChange){const div=E('fieldset');div.append(E('legend',title));for(const n of items){const label=E('label',undefined,'check-row'),i=E('input');i.type='checkbox';i.setAttribute('aria-label',n.name??n.title);i.checked=actual.includes(n.id);i.onchange=()=>{onChange(i.checked?[...actual,n.id]:actual.filter(x=>x!==n.id));};label.append(i,E('span',n.name??n.title));div.append(label)}if(!items.length)div.append(E('p','先添加 NPC。','note'));return div}
function map(m,seen,current){const box=E('div',undefined,'scene-map');const nodes=m.scenes.filter(x=>!seen||seen.includes(x.id));const coords=new Map(nodes.map(x=>[x.id,x]));
 // CSS line segments using normalized coordinates inside square graph.
 for(const s of nodes)for(const c of s.choices){const to=coords.get(c.to);if(!to||to.id===s.id)continue;const line=E('div',undefined,'map-edge'),dx=to.x-s.x,dy=to.y-s.y;line.style.left=s.x+'%';line.style.top=s.y+'%';line.style.width=Math.hypot(dx,dy)+'%';line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';box.append(line)}
 for(const s of nodes){const pin=E('div',s.title,'map-pin'+(s.id===current?' current':''));pin.style.left=s.x+'%';pin.style.top=s.y+'%';pin.title=s.location;box.append(pin)}return box
}
export function initWorkshop({db,run,notify,startCampaign}){
 let record=null,draft=null,section='general',selected=null,dirty=false;
 const touch=()=>{dirty=true;const x=$('draft-status');if(x)x.textContent='未保存草稿'};
 const confirmDiscard=()=>!dirty||confirm('草稿尚未保存，确定放弃？');
 const refresh=async()=>{const rows=await listModules(db);$('module-list').replaceChildren();for(const r of rows){const card=E('article',undefined,'module-card');card.append(E('h2',r.package.title),E('p',r.package.description||'无简介','note'),E('p',r.package.author+' · v'+r.package.version+' · '+r.package.scenes.length+' 场景','note'));const a=E('div',undefined,'module-actions');a.append(button('编辑',()=>run(async()=>{if(!confirmDiscard())return;record=await getModule(db,r.id);draft=copy(record.package);dirty=false;section='general';selected=null;render()})),button('开始冒险',()=>run(async()=>{if(!confirmDiscard())return;const fresh=await getModule(db,r.id);if(!fresh)throw Error('模组已不存在');dirty=false;draft=null;record=null;render();await startCampaign(fresh.package)}),''));card.append(a);$('module-list').append(card)}if(!rows.length)$('module-list').append(E('p','还没有模组。可载入示例，或创建原创故事。','note'))};
 function begin(m){if(!confirmDiscard())return;record=null;draft=copy(m);dirty=true;section='general';selected=null;render()}
 $('new-module').onclick=()=>begin(newModule());
 $('demo-module').onclick=()=>begin(EXAMPLE);
 $('sandbox-module').onclick=()=>begin(SANDBOX_EXAMPLE);
 $('module-import').onchange=()=>run(async()=>{const f=$('module-import').files[0];if(!f)return;try{if(f.size>2*1024*1024)throw Error('模组文件超过 2 MB');const p=JSON.parse(await f.text());validateModule(p);begin(p)}finally{$('module-import').value=''}});
 function changeTab(t){section=t;selected=null;render()}
 function editList(key,title,create,edit){
  const wrap=E('div');const list=E('div',undefined,'module-actions');for(const n of draft[key])list.append(button(n.title??n.name??n.label,()=>{selected=n.id;render()},selected===n.id?'':'quiet'));list.append(button('＋ '+title,()=>{const n=create();draft[key].push(n);selected=n.id;touch();render()}));wrap.append(list);
  const item=draft[key].find(x=>x.id===selected);if(item){const sub=E('section',undefined,'editor-sub');sub.append(E('p','ID：'+item.id,'note'));edit(sub,item);sub.append(button('删除'+title,()=>{if(!confirm('删除此项？引用仍需手动修复。'))return;draft[key]=draft[key].filter(x=>x.id!==item.id);selected=null;touch();render()},'danger quiet'));wrap.append(sub)}else wrap.append(E('p','选择或新增'+title+'。','note'));return wrap
 }
 function opsEditor(c,key,title){const block=E('div',undefined,'ops-editor');block.append(E('h3',title));for(const [i,op] of c[key].entries()){
  const row=E('div',undefined,'op-row');
  row.append(field('类型',op,'kind',{options:[['flag','标记'],['quest','任务']],change:()=>{op.id=op.kind==='flag'?draft.flags[0]?.id??'':draft.quests[0]?.id??'';op.value=op.kind==='flag'?true:'active';touch();render()}}));
  row.append(field('引用',op,'id',{options:(op.kind==='flag'?draft.flags:draft.quests).map(x=>[x.id,x.label??x.title]),change:touch}));
  row.append(field('值',op,'value',{type:op.kind==='flag'?'boolean':'text',options:op.kind==='flag'?[['true','是'],['false','否']]:STATUSES.map(v=>[v,questLabels[v]]),change:touch}));
  row.append(button('删除',()=>{c[key].splice(i,1);touch();render()},'danger quiet'));block.append(row)}
 block.append(button('＋ '+title,()=>{if(!draft.flags.length&&!draft.quests.length){notify('先创建标记或任务',true);return}const flag=draft.flags[0];c[key].push(flag?{kind:'flag',id:flag.id,value:true}:{kind:'quest',id:draft.quests[0].id,value:'active'});touch();render()}));return block
 }
 function editScene(w,s){
  const g=E('div',undefined,'form-grid');g.append(field('场景标题',s,'title',{change:touch}),field('地点',s,'location',{change:touch}),field('地图 X（0–100）',s,'x',{type:'number',change:touch}),field('地图 Y（0–100）',s,'y',{type:'number',change:touch}));w.append(g,field('场景叙事',s,'text',{type:'textarea',max:10000,change:touch}),selectList('本场景 NPC',s.npcs,draft.npcs,v=>{s.npcs=v;touch();render()}));
  const choices=E('div');choices.append(E('h3','剧情选项'));for(const c of s.choices){const d=E('details',undefined,'choice-editor');d.open=true;d.append(E('summary',c.label||'未命名选项'));
   const g=E('div',undefined,'form-grid');g.append(field('选项文字',c,'label',{change:touch}),...(draft.sandbox?[field('行动耗时（分钟）',c,'minutes',{type:'minutes',change:touch})]:[]),field('目标场景',c,'to',{options:draft.scenes.map(x=>[x.id,x.title]),change:touch}));d.append(g,field('结果叙事',c,'result',{type:'textarea',max:4000,change:touch}),opsEditor(c,'conditions','触发条件'),opsEditor(c,'effects','执行效果'),button('删除选项',()=>{s.choices=s.choices.filter(x=>x.id!==c.id);touch();render()},'danger quiet'));choices.append(d)}
  choices.append(button('＋ 剧情选项',()=>{s.choices.push({id:id('choice'),label:'继续',to:s.id,conditions:[],effects:[],result:''});touch();render()}));w.append(choices)
 }
 function render(){
  $('module-editor').hidden=!draft;if(!draft)return;
  const head=$('editor-head');head.replaceChildren(E('h2',draft.title),E('p',dirty?'未保存草稿':'已保存 · r'+record.revision,'note'));head.lastChild.id='draft-status';const tabs=E('div',undefined,'tabs');for(const [k,n] of [['general','基础信息'],['scenes','场景与分支'],['npcs','NPC'],['quests','任务'],['flags','标记']]){const b=button(n,()=>changeTab(k));b.setAttribute('aria-selected',String(k===section));tabs.append(b)}head.append(tabs);
  const f=$('editor-fields');f.replaceChildren();
  if(section==='general'){const g=E('div',undefined,'form-grid');g.append(field('模组标题',draft,'title',{change:touch}),field('作者',draft,'author',{change:touch}),field('版本',draft,'version',{max:32,change:touch}),field('起始场景',draft,'start',{options:draft.scenes.map(s=>[s.id,s.title]),change:touch}));if(draft.sandbox)f.append(E('p','沙盒配置：'+draft.sandbox.events.length+' 个时间事件、'+draft.sandbox.secrets.length+' 条秘密。高级配置通过 JSON 导入与导出编辑。','note'));f.append(g,field('简介',draft,'description',{type:'textarea',max:4000,change:touch}),field('世界观',draft,'world',{type:'textarea',max:10000,change:touch}),E('p','模组 ID：'+draft.id,'note'))}
  if(section==='scenes')f.append(editList('scenes','场景',()=>({id:id('scene'),title:'新场景',location:'未命名地点',text:'',x:50,y:50,npcs:[],choices:[]}),editScene));
  if(section==='npcs')f.append(editList('npcs','NPC',()=>({id:id('npc'),name:'新 NPC',description:''}),(w,n)=>w.append(field('NPC 名称',n,'name',{change:touch}),field('描述',n,'description',{type:'textarea',max:4000,change:touch}))));
  if(section==='quests')f.append(editList('quests','任务',()=>({id:id('quest'),title:'新任务',description:''}),(w,n)=>w.append(field('任务标题',n,'title',{change:touch}),field('任务目标',n,'description',{type:'textarea',max:4000,change:touch}))));
  if(section==='flags')f.append(editList('flags','标记',()=>({id:id('flag'),label:'新标记',initial:false}),(w,n)=>w.append(field('标记名称',n,'label',{change:touch}),field('初始值',n,'initial',{type:'boolean',options:[['true','是'],['false','否']],change:touch}))));
  $('editor-map').replaceChildren();if(section==='scenes')$('editor-map').append(E('h3','场景拓扑（保存或切换后刷新）'),map(draft,null,draft.start));
  const actions=$('editor-actions');actions.replaceChildren(button('校验模组',()=>{try{validateModule(draft);const warnings=diagnoseModule(draft);notify('模组校验通过'+(warnings.length?'\n提示：'+warnings.join('；'):''))}catch(e){notify(e.message,true)}}),button('保存模组',()=>run(async()=>{validateModule(draft);record=await saveModule(db,record?.id??crypto.randomUUID(),draft,record?.revision??null);draft=copy(record.package);dirty=false;render();await refresh();const warnings=diagnoseModule(draft);notify('模组已保存 · r'+record.revision+(warnings.length?'\n提示：'+warnings.join('；'):''))}),''),button('导出模组',()=>{try{validateModule(draft);download(draft,draft.id+'.json');notify('模组 JSON 已生成')}catch(e){notify(e.message,true)}}),button('关闭编辑器',()=>{if(confirmDiscard()){draft=null;record=null;dirty=false;render()}}));
  if(record)actions.append(button('删除模组',()=>run(async()=>{if(!confirm('删除模组库中的模板？既有战役不受影响。'))return;await deleteModule(db,record.id,record.revision);record=null;draft=null;dirty=false;render();await refresh();notify('模板已删除')}),'danger quiet'))
 }
 return {refresh,open:async()=>{await refresh();render()},hasDirty:()=>dirty}
}
export function renderStory(c,el,onChoice){
 el.replaceChildren();if(!c.adventure){el.append(E('h2','自由战役'),E('p','此战役没有绑定剧情模组。可在模组工坊选择一个模板，创建独立的新战役。','note'));return}
 const a=c.adventure,m=a.definition,p=evaluateAdventure(a),s=m.scenes.find(x=>x.id===p.sceneId);
 el.append(E('p',m.title+' · v'+m.version,'eyebrow'),E('h2',s.title),E('p',s.location,'note'));if(p.lastResult)el.append(E('p',p.lastResult,'story-result'));el.append(E('p',s.text,'story-text'));
 const n=m.npcs.filter(n=>s.npcs.includes(n.id));if(n.length){const block=E('div',undefined,'npc-strip');block.append(E('h3','在场人物'));for(const npc of n){const d=E('article');d.append(E('strong',npc.name),E('p',npc.description,'note'));block.append(d)}el.append(block)}
 if(m.sandbox){const w=publicSandbox(m,p),block=E('section',undefined,'quest-card');block.append(E('h3','世界时间'),E('p','第 '+(Math.floor(w.minutes/1440)+1)+' 天 · '+String(Math.floor(w.minutes%1440/60)).padStart(2,'0')+':'+String(w.minutes%60).padStart(2,'0'),'note'));for(const t of w.events)block.append(E('p',t));if(w.revealed.length){block.append(E('h3','已揭露线索'));for(const t of w.revealed)block.append(E('p',t))}el.append(block)}
 const choices=E('div',undefined,'story-choices');for(const c of s.choices){const b=button(c.label,()=>onChoice(c.id),'');if(c.minutes)b.title='耗时 '+c.minutes+' 分钟';if(!enabled(p,c)){b.disabled=true;b.append(E('small',' 尚未满足条件'))}choices.append(b)}if(!s.choices.length)choices.append(E('p','此路线到达结局。','story-result'));el.append(choices);
 const quests=m.quests.filter(q=>p.quests[q.id]!=='inactive');if(quests.length){el.append(E('h3','任务进度'));for(const q of quests){const d=E('article',undefined,'quest-card');d.append(E('strong',q.title+' · '+questLabels[p.quests[q.id]]),E('p',q.description,'note'));el.append(d)}}
 el.append(E('h3','已探索地图'),map(m,p.visited,p.sceneId),E('p','已探索 '+p.visited.length+' 个场景 · '+a.history.length+' 次选择','note'));
 if(m.world){const d=E('details');d.append(E('summary','世界观'),E('p',m.world,'story-text'));el.append(d)} 
}
