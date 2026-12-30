import {searchCampaign} from './memory.js';
import {promptReport} from './dm.js';
self.onmessage=({data})=>{try{let result;if(data.op==='search')result=searchCampaign(data.campaign,data.query,30);else if(data.op==='prompt')result=promptReport(data.campaign,data.snapshot,data.budget);else throw Error('未知记忆操作');self.postMessage({ok:true,result})}catch(e){self.postMessage({ok:false,error:e.message||String(e)})}};
