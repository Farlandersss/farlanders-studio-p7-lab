// Original demonstration, created for Farlanders Studio.
export const EXAMPLE={format:'farlanders-module',schema:1,id:'lantern-tides',version:'1.0.0',title:'潮灯之约',author:'Farlanders Studio',description:'一座沿海小岛在潮雾中失去了引航灯。调查、做出选择，找回灯塔的光。',world:'雾弦群岛独立奇幻世界。每个港湾的引航灯都由潮汐晶石维持。今晚大潮来临，灯塔却熄灭了。',start:'pier',
flags:[{id:'clue',label:'得知灯塔故障原因',initial:false},{id:'crystal',label:'拿到晶石',initial:false}],
quests:[{id:'relight',title:'重燃潮灯',description:'调查失落晶石，并在大潮之前恢复引航灯。'}],
npcs:[{id:'keeper',name:'守灯人 · 伊汀',description:'熟悉潮汐，担心今晚的返航船只。'},{id:'mechanic',name:'修造师 · 洛羽',description:'懂得晶石导流装置，随身携带工具。'}],
scenes:[
{id:'pier',title:'雾港码头',location:'雾弦岛 · 南岸',text:'浓雾吞没海面。守灯人伊汀望着不再发光的塔顶，向你请求帮助。',x:20,y:78,npcs:['keeper'],choices:[
{id:'accept',label:'接受委托，去修造铺调查',to:'workshop',conditions:[{kind:'quest',id:'relight',value:'inactive'}],effects:[{kind:'quest',id:'relight',value:'active'}],result:'伊汀交给你一张灯塔维修图。'},
{id:'refuse',label:'暂不接受，离开码头',to:'away',conditions:[{kind:'quest',id:'relight',value:'inactive'}],effects:[],result:'你将决定留给下一次旅程。'}]},
{id:'workshop',title:'旧钟修造铺',location:'港口 · 东街',text:'洛羽拆开了破损的导流器。晶石并未消失，而是被潮水冲进了潮洞。',x:27,y:35,npcs:['mechanic'],choices:[{id:'investigate',label:'记录线索，前往潮洞',to:'cave',conditions:[],effects:[{kind:'flag',id:'clue',value:true}],result:'你知道了晶石的位置。'}]},
{id:'cave',title:'回声潮洞',location:'岛北 · 潮间带',text:'波涛退去，露出一颗微微发亮的晶石。岩壁上留有通往灯塔的旧石阶。',x:72,y:32,npcs:[],choices:[{id:'take',label:'取回晶石，登上灯塔',to:'tower',conditions:[{kind:'flag',id:'clue',value:true}],effects:[{kind:'flag',id:'crystal',value:true}],result:'你将晶石妥善收好。'},{id:'leave',label:'判断风险太高，返回港口',to:'away',conditions:[],effects:[{kind:'quest',id:'relight',value:'failed'}],result:'任务未完成，但你安全返回。'}]},
{id:'tower',title:'沉默灯塔',location:'岛北 · 高崖',text:'灯塔顶层的导流槽在潮声中震动。只要放回晶石，光就会重新亮起。',x:74,y:72,npcs:['keeper'],choices:[{id:'light',label:'嵌入晶石，重燃潮灯',to:'end',conditions:[{kind:'flag',id:'crystal',value:true},{kind:'quest',id:'relight',value:'active'}],effects:[{kind:'quest',id:'relight',value:'completed'}],result:'灯光穿透潮雾，远处传来归航船的钟声。'}]},
{id:'end',title:'归航的光',location:'雾弦岛 · 灯塔',text:'晨曦中，船只平安驶入港湾。伊汀与洛羽向你致谢。',x:89,y:87,npcs:['keeper','mechanic'],choices:[]},
{id:'away',title:'未尽的旅程',location:'雾港 · 归途',text:'你沿着海岸离开。灯塔的故事仍等待下一位旅人。',x:8,y:92,npcs:[],choices:[]}
]};
