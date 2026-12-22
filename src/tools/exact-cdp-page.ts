import {WebSocket} from "ws";
import {cdpBridge,type BrowserTarget} from "./cdp.js";
export type CdpEvent={method:string;params:Record<string,any>;sessionId?:string};
type Pending={resolve:(x:any)=>void;reject:(e:Error)=>void;timer:NodeJS.Timeout};
type Channel={ws:WebSocket;seq:number;pending:Map<number,Pending>;lease?:ExactPage;idle?:NodeJS.Timeout;pooled:boolean;key:string;failed:boolean};
const pool=new Map<string,Channel>(),opening=new Set<string>(),channels=new Set<Channel>();let generation=0;
const MAX=8,IDLE=15000;
function dispose(c:Channel){
 if(c.idle)clearTimeout(c.idle);if(pool.get(c.key)===c)pool.delete(c.key);
 if(c.failed)return;c.failed=true;channels.delete(c);
 for(const p of c.pending.values()){clearTimeout(p.timer);p.reject(Error("CDP connection closed; command not replayed"));}c.pending.clear();
 const lease=c.lease;c.lease=undefined;try{lease?.onClose();}catch{}
 c.ws.terminate();
}
async function connect(url:string,key:string,pooled:boolean):Promise<Channel>{
 const ws=new WebSocket(url,{handshakeTimeout:3000,maxPayload:16*1024*1024,perMessageDeflate:false});
 const c:Channel={ws,seq:0,pending:new Map(),pooled,key,failed:false};channels.add(c);
 ws.on("close",()=>dispose(c));ws.on("error",()=>dispose(c));
 ws.on("message",raw=>{try{const m=JSON.parse(raw.toString());if(Number.isInteger(m.id)){const v=c.pending.get(m.id);if(!v)return;c.pending.delete(m.id);clearTimeout(v.timer);m.error?v.reject(Error("CDP command failed: "+String(m.error.message).slice(0,150))):v.resolve(m.result);}else if(typeof m.method==="string")c.lease?.onEvent(m);}catch{}});
 try{await new Promise<void>((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject);ws.once("close",()=>reject(Error("CDP closed before connection")));});return c;}catch(e){dispose(c);throw e;}
}
export function closeExactPagePool(){generation++;for(const c of pool.values())dispose(c);}
export function closeAllExactPages(){generation++;for(const c of channels)dispose(c);}
export function exactPagePoolStats(){return {channels:pool.size,leased:[...pool.values()].filter(c=>c.lease).length};}
export class ExactPage{
 private closed=false;
 onEvent:(e:CdpEvent)=>void=()=>{};onClose:()=>void=()=>{};
 private constructor(readonly target:BrowserTarget,readonly origin:string,private channel:Channel){}
 static async open(id:string,origin:string,bridge=cdpBridge,options:{reuse?:boolean}={}){
  const epoch=generation;const u=new URL(origin);if(u.origin!==origin||!["http:","https:"].includes(u.protocol))throw Error("Exact HTTP(S) origin required");
  const t=(await bridge.listTargets()).find(t=>t.id===id&&t.type==="page");if(!t?.webSocketDebuggerUrl||new URL(t.url).origin!==origin)throw Error("Exact CDP page and origin required");
  const w=new URL(t.webSocketDebuggerUrl);if(w.protocol!=="ws:"||!["127.0.0.1","localhost","[::1]"].includes(w.hostname)||Number(w.port)!==bridge.getPort()||w.pathname!=="/devtools/page/"+id||w.username||w.password)throw Error("Nonlocal or mismatched CDP endpoint");
  if(epoch!==generation)throw Error("CDP access revoked during lookup");
  const key=JSON.stringify([w.href,origin]);let c:Channel|undefined;
  if(options.reuse){
   c=pool.get(key);if(c&&(c.failed||c.ws.readyState!==WebSocket.OPEN)){dispose(c);c=undefined;}
   if(c?.lease||opening.has(key))throw Error("Exact page already leased; no concurrent mutation");
   if(c?.idle){clearTimeout(c.idle);c.idle=undefined;}
   if(!c){if(pool.size+opening.size>=MAX)throw Error("Exact page pool capacity reached");opening.add(key);try{c=await connect(w.href,key,true);if(epoch!==generation){dispose(c);throw Error("CDP pool revoked during connection");}pool.set(key,c);}finally{opening.delete(key);}}
  }else c=await connect(w.href,key,false);
  if(epoch!==generation){dispose(c);throw Error("CDP access revoked during connection");}
  const p=new ExactPage(t,origin,c);c.lease=p;return p;
 }
 call(method:string,params:Record<string,unknown>={},sessionId?:string):Promise<any>{
  const c=this.channel;if(this.closed||c.lease!==this||c.failed||c.ws.readyState!==WebSocket.OPEN||c.pending.size>=32)return Promise.reject(Error("CDP unavailable or busy"));
  // Reusable leases are limited to stateless command families. Stateful domains use dedicated connections.
  if(c.pooled&&(sessionId||!["Runtime.evaluate","Page.getFrameTree","Page.createIsolatedWorld","DOM.getNodeForLocation"].includes(method)))return Promise.reject(Error("Command requires dedicated CDP connection"));
  if(!["Runtime.evaluate","Page.getFrameTree","Page.createIsolatedWorld","Debugger.enable","Debugger.disable","Debugger.getScriptSource","Debugger.setBreakpoint","Debugger.removeBreakpoint","Debugger.resume","Debugger.stepOver"].includes(method))return Promise.reject(Error("CDP command outside read-only analysis scope"));
  const id=++c.seq;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{c.pending.delete(id);reject(Error("CDP command timed out; not replayed"));dispose(c);},8000);c.pending.set(id,{resolve,reject,timer});c.ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}),e=>{if(e){clearTimeout(timer);c.pending.delete(id);reject(e);dispose(c);}});});
 }
 async document(){const r=await this.call("Runtime.evaluate",{expression:"({origin:location.origin,document:performance.timeOrigin})",returnByValue:true,silent:true});const v=r.result?.value;if(r.exceptionDetails||v?.origin!==this.origin||!Number.isFinite(v.document))throw Error("Page origin or document changed");return v.document as number;}
 close(reusable=false){if(this.closed)return;this.closed=true;const c=this.channel;if(c.lease!==this)return;c.lease=undefined;this.onEvent=()=>{};this.onClose=()=>{};if(!reusable||!c.pooled||c.failed||c.pending.size){dispose(c);return;}c.idle=setTimeout(()=>dispose(c),IDLE);c.idle.unref();}
}
