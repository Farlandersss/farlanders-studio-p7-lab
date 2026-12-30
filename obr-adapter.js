// Independent SDK adapter. Only touches items explicitly tagged to the bound encounter.
// OBR and buildShape are dependency-injected, so transport semantics can be unit tested.
const TAG='studio.farlanders.vtt';
const getTag=i=>i.metadata?.[TAG];
const equal=(a,b)=>a?.campaignId===b?.campaignId&&a?.encounterId===b?.encounterId;
const same=(a,b)=>a.x===b.x&&a.y===b.y;
const pos=(cell,dpi,origin)=>({x:origin.x+(cell.x+.5)*dpi,y:origin.y+(cell.y+.5)*dpi});
const cell=(p,dpi,origin)=>({x:Math.floor((p.x-origin.x)/dpi),y:Math.floor((p.y-origin.y)/dpi)});
const near=(a,b)=>Math.abs(a.x-b.x)<.01&&Math.abs(a.y-b.y)<.01;
const ensure=(b,m)=>{if(!b)throw Error(m)};
export function makeOwlbearAdapter(OBR,buildShape,{getSnapshot,onMove,report=()=>{}}){
 let bound=null,disposed=false,queue=Promise.resolve(),timer;
 const serial=fn=>{const task=queue.then(()=>{ensure(!disposed,'适配器已关闭');return fn()});queue=task.catch(()=>{});return task};
 async function verify(s){
  ensure(bound&&equal(s,bound),'当前战役未绑定；请先连接空白场景');
  ensure(await OBR.player.getRole()==='GM'&&await OBR.scene.isReady(),'需要当前场景的 GM 权限');
  const mark=(await OBR.scene.getMetadata())[TAG];ensure(equal(mark,bound)&&mark.dpi===bound.dpi&&same(mark.origin,bound.origin),'场景或绑定参数已变更；停止同步');
  ensure(await OBR.scene.grid.getType()==='SQUARE'&&await OBR.scene.grid.getDpi()===bound.dpi,'地图网格已变化；停止同步');
 }
 function desired(s){const base={campaignId:s.campaignId,encounterId:s.encounterId};return [
 ...s.grid.blocked.map(p=>({k:'wall:'+p.x+','+p.y,cell:p,role:'wall',name:'不可通行',color:'#45434a',size:.94,layer:'DRAWING',locked:true,visible:true})),
 ...s.tokens.map(t=>({k:'token:'+t.id,cell:t.cell,role:'token',tokenId:t.id,name:t.name+' · HP '+t.hp+'/'+t.maxHP,color:t.side==='hero'?'#447bba':'#ad5354',size:.78,layer:'CHARACTER',locked:t.side!=='hero'||s.active!==t.id||s.status!=='active'||t.hp<=0,visible:t.hp>0})),
 ].map(d=>({...d,tag:{...base,k:d.k,role:d.role,tokenId:d.tokenId??null}}))}
 async function syncNow(s){
  await verify(s);const want=desired(s),existing=(await OBR.scene.items.getItems()).filter(i=>equal(getTag(i),s)),byKey=new Map();
  for(const i of existing){const k=getTag(i).k;ensure(!byKey.has(k),'检测到重复棋子标识；请人工检查场景');byKey.set(k,i)}
  const updates=[],adds=[];
  for(const d of want){const current=byKey.get(d.k),position=pos(d.cell,bound.dpi,bound.origin);if(current){if(!near(current.position,position)||current.name!==d.name||current.locked!==d.locked||current.visible!==d.visible)updates.push({current,d,position});continue}
   const item=buildShape().shapeType(d.role==='token'?'CIRCLE':'RECTANGLE').width(bound.dpi*d.size).height(bound.dpi*d.size).fillColor(d.color).strokeColor('#e4d9c5').strokeWidth(2).name(d.name).layer(d.layer).position(position).metadata({[TAG]:d.tag}).locked(d.locked).visible(d.visible).build();adds.push(item)
  }
  // Never delete unrelated scene items; remove only stale tagged items in this encounter.
  const stale=existing.filter(i=>!want.some(d=>d.k===getTag(i).k));if(stale.length)await OBR.scene.items.deleteItems(stale.map(i=>i.id));
  if(adds.length)await OBR.scene.items.addItems(adds);
  if(updates.length){const byId=new Map(updates.map(u=>[u.current.id,u]));await OBR.scene.items.updateItems(updates.map(u=>u.current),items=>{for(const i of items){const u=byId.get(i.id);if(u){i.position=u.position;i.name=u.d.name;i.locked=u.d.locked;i.visible=u.d.visible}}})}
 }
 async function scanNow(){
  const s=getSnapshot();if(!s||!bound||!equal(s,bound))return;await verify(s);
  const items=(await OBR.scene.items.getItems()).filter(i=>equal(getTag(i),s)&&getTag(i).role==='token');
  const moved=items.filter(i=>{const t=s.tokens.find(t=>t.id===getTag(i).tokenId);return t&&!near(i.position,pos(t.cell,bound.dpi,bound.origin))});
  if(moved.length===1){const item=moved[0],t=s.tokens.find(t=>t.id===getTag(item).tokenId),to=cell(item.position,bound.dpi,bound.origin);
   if(t.side==='hero'&&t.id===s.active&&s.status==='active'&&t.hp>0&&!same(to,t.cell)){try{await onMove({protocol:'farlanders-vtt/1',campaignId:s.campaignId,revision:s.revision,encounterId:s.encounterId,seq:s.seq,command:{type:'move',actor:t.id,to}});report('移动已由本地引擎确认')}catch(e){report('移动拒绝：'+e.message,true)}}
  }else if(moved.length>1)report('一次只接受一个棋子的移动；恢复权威位置',true);
  const latest=getSnapshot();if(latest&&equal(latest,bound))await syncNow(latest)
 }
 const unsub=OBR.scene.items.onChange(()=>{clearTimeout(timer);timer=setTimeout(()=>serial(scanNow).catch(e=>report(e.message,true)),180)});
 return {
  async bind(s,origin={x:0,y:0}){return serial(async()=>{
   ensure(s&&s.protocol==='farlanders-board/1'&&Number.isFinite(origin.x)&&Number.isFinite(origin.y),'棋盘或原点无效');
   ensure(await OBR.player.getRole()==='GM'&&await OBR.scene.isReady(),'仅 GM 且场景已准备好');
   const dpi=await OBR.scene.grid.getDpi();ensure(Number.isFinite(dpi)&&dpi>0&&await OBR.scene.grid.getType()==='SQUARE','需要正方形网格');
   const metadata=await OBR.scene.getMetadata(),old=metadata[TAG];ensure(!old||equal(old,s),'该场景已绑定其他遭遇；新建空白场景');
   bound={campaignId:s.campaignId,encounterId:s.encounterId,dpi,origin};await OBR.scene.setMetadata({[TAG]:{...bound}});await syncNow(s);report('已绑定地图；可拖动当前英雄棋子')
  })},
  publish(s){return serial(()=>{const latest=getSnapshot();ensure(latest&&equal(latest,s),'当前战役已变更；停止旧同步');return syncNow(latest)})},scan(){return serial(scanNow)},isBound(s){return !!bound&&equal(bound,s)},dispose(){disposed=true;clearTimeout(timer);unsub()}
 }
}
