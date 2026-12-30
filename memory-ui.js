import {addCard,removeCard,tagIndex} from './memory.js';
import {memoryTask} from './memory-client.js';
const e=(tag,text,cls)=>{let n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const b=(text,fn)=>{const n=e('button',text,'quiet');n.type='button';n.onclick=fn;return n};
const label=(t,n)=>{const x=e('label',t);x.append(n);return x};
const option=(value,text)=>{const x=e('option',text);x.value=value;return x};
const labels={public:'公开事实',unknown:'待解谜题',private:'主持人秘密'};
const kinds={card:'记忆卡',journal:'战役日志',turn:'DM 回合',fact:'DM 事实'};
export function renderMemory(c,root,{run,save,notify}){
 root.replaceChildren(e('h2','长期记忆'),e('p','将关键事件、NPC、地点和线索整理成记忆卡；用标签关联实体。公开记录可按行动检索，秘密不进入 AI 索引。旧战役日志按原协议视为公开。','note'));
 const search=e('section',undefined,'dm-section'),q=e('input');q.id='memory-query';q.placeholder='输入 NPC、地点或线索';const results=e('div');results.id='memory-results';
 const go=()=>run(async()=>{if(!q.value.trim())throw Error('请输入关键词');const hits=await memoryTask({op:'search',campaign:c,query:q.value});results.replaceChildren(e('p',hits.length+' 条相关证据（词项匹配）','note'));for(const x of hits){const a=e('article',undefined,'fact-row');a.append(e('strong',kinds[x.source]+' · '+labels[x.kind]),e('p',x.text,'story-text'),e('small','来源 '+x.id+' / 片段 '+(x.part+1)+' · '+x.at+' · 标签 '+x.tags.join('、'),'note'));results.append(a)}});
 search.append(e('h3','检索公开历史'),label('检索词',q),b('搜索记忆',go),results);q.onkeydown=x=>{if(x.key==='Enter'){x.preventDefault();go()}};root.append(search);
 const editor=e('section',undefined,'dm-section');const kind=e('select');kind.id='memory-kind';for(const [k,v] of Object.entries(labels))kind.append(option(k,v));const text=e('textarea');text.id='memory-text';text.rows=3;text.maxLength=3000;const tags=e('input');tags.id='memory-tags';tags.placeholder='潮灯, Aster, 守卫（逗号分隔）';const pin=e('input');pin.type='checkbox';pin.id='memory-pin';pin.style.width='20px';pin.style.minHeight='20px';kind.onchange=()=>{pin.disabled=kind.value==='private';if(pin.disabled)pin.checked=false};
 editor.append(e('h3','创建记忆卡'),label('可见性',kind),label('内容（事实、事件或人工摘要）',text),label('实体标签',tags),label('优先固定到 AI 上下文（预算不足可能省略）',pin),b('保存记忆卡',()=>run(async()=>{await save(addCard(c,{kind:kind.value,text:text.value,tags:tags.value.split(/[,，、]/),pinned:pin.checked}));notify('记忆卡已保存')})));root.append(editor);
 const graph=tagIndex(c);const entities=e('section',undefined,'dm-section');entities.append(e('h3','公开实体标签与关联'),e('p','关联表示同一张卡上出现的标签，不代表推断的关系。点击标签检索。','note'));const chips=e('div',undefined,'actions');for(const x of graph.tags.slice(0,40))chips.append(b(x.tag+' · '+x.count,()=>{q.value=x.tag;go()}));entities.append(chips);for(const x of graph.links.slice(0,20))entities.append(e('p',x.tags.join(' ↔ ')+' · '+x.count+' 张卡','note'));root.append(entities);
 const cards=e('section',undefined,'dm-section');cards.append(e('h3','记忆卡 · '+(c.memory?.cards.length??0)),e('p','最近 50 张；秘密仍保存在完整 JSON 备份中。','note'));
 for(const x of [...(c.memory?.cards??[])].reverse().slice(0,50)){const a=e('article',undefined,'fact-row');const summary=e('details');summary.open=x.kind!=='private';summary.append(e('summary',labels[x.kind]+(x.pinned?' · 固定':'')+' · '+x.tags.join('、')),e('p',x.text,'story-text'),e('small',x.id,'note'),b('删除记忆卡',()=>run(async()=>{if(confirm('确认删除这张卡？'))await save(removeCard(c,x.id))})));a.append(summary);cards.append(a)}root.append(cards)
}
