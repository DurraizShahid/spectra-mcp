import {CdpBridge} from "./tools/cdp.js";
import {ExactPage} from "./tools/exact-cdp-page.js";
import {analyzeSource,MAX_SOURCE_BYTES} from "./analyze-source.js";
export function requireOrigin(input:string){
 const url=new URL(input);
 if(!["http:","https:"].includes(url.protocol)||url.origin!==input)throw Error("Set SPECTRA_ORIGIN to one exact HTTP(S) origin (no path).");
 return url.origin;
}
export async function listTargets(bridge:CdpBridge,origin:string){
 requireOrigin(origin);
 return (await bridge.listTargets()).filter(t=>{try{return t.type==="page"&&new URL(t.url).origin===origin;}catch{return false;}}).map(t=>({id:t.id,origin}));
}
function sameOriginPath(input:unknown,origin:string):string|undefined{
 if(typeof input!=="string"||input.length>4096)return;
 try{const u=new URL(input);return u.origin===origin&&!u.username&&!u.password?u.pathname:undefined;}catch{return;}
}
type Script={id:string;path:string;size:number|null;hash:string|null;module:boolean;sourceMapPresent:boolean};
async function scripts<T>(bridge:CdpBridge,origin:string,targetId:string,fn:(page:ExactPage,entries:Script[])=>Promise<T>){
 requireOrigin(origin);
 const page=await ExactPage.open(targetId,origin,bridge);
 const found=new Map<string,Script>();let enabled=false,overflow=false;
 try{
  const before=await page.document();
  const frames=await page.call("Page.getFrameTree");const root=frames.frameTree.frame.id;
  page.onEvent=e=>{
   if(e.method!=="Debugger.scriptParsed")return;
   const p=e.params;const path=sameOriginPath(p.url,origin);
   if(!path||typeof p.scriptId!=="string"||p.scriptId.length>256)return;
   // Exclude known child-frame contexts, eval/script-sourceURL and failed parse reports.
   if(p.executionContextAuxData?.frameId&&p.executionContextAuxData.frameId!==root)return;
   if(p.hasSourceURL===true)return;
   if(found.size>=250){overflow=true;return;}
   found.set(p.scriptId,{id:p.scriptId,path,size:Number.isSafeInteger(p.length)&&p.length>=0?p.length:null,hash:typeof p.hash==="string"&&/^[0-9a-f]{32,128}$/i.test(p.hash)?p.hash:null,module:p.isModule===true,sourceMapPresent:typeof p.sourceMapURL==="string"&&p.sourceMapURL.length>0});
  };
  await page.call("Debugger.enable");enabled=true;
  if(await page.document()!==before)throw Error("Document changed during script discovery");
  if(overflow)throw Error("Script inventory exceeds 250 entries; use a smaller authorized fixture.");
  const result=await fn(page,[...found.values()]);
  if(await page.document()!==before)throw Error("Document changed during script analysis");
  return result;
 }finally{if(enabled)try{await page.call("Debugger.disable");}catch{}page.close();}
}
export function inventoryScripts(bridge:CdpBridge,origin:string,id:string){
 return scripts(bridge,origin,id,async(_page,entries)=>({origin,artifacts:entries.map(({id:_id,...meta})=>meta),scope:"Loaded same-origin scripts; query strings and inline/eval sources excluded where detectable."}));
}
export function analyzeLoadedScript(bridge:CdpBridge,origin:string,id:string,path:string){
 if(!path.startsWith("/")||path.length>2048||path.includes("?")||path.includes("#"))throw Error("Supply an exact script path from inventory");
 return scripts(bridge,origin,id,async(page,entries)=>{
  const candidates=entries.filter(e=>e.path===path);
  if(candidates.length!==1)throw Error("Script path is missing or ambiguous");
  const entry=candidates[0];
  if(entry.size===null||entry.size>MAX_SOURCE_BYTES)throw Error("Unknown or oversized script");
  const result=await page.call("Debugger.getScriptSource",{scriptId:entry.id});
  if(typeof result.scriptSource!=="string")throw Error("JavaScript source unavailable");
  return {origin,path,artifact:analyzeSource(result.scriptSource)};
 });
}
const RESOURCES="({origin:location.origin,entries:performance.getEntriesByType('resource').slice(0,500).map(e=>({name:e.name,type:e.initiatorType,duration:e.duration,transferSize:e.transferSize,encodedBodySize:e.encodedBodySize})),total:performance.getEntriesByType('resource').length})";
export async function mapResources(bridge:CdpBridge,origin:string,id:string){
 requireOrigin(origin);
 const page=await ExactPage.open(id,origin,bridge);
 try{
  const before=await page.document();
  const tree=await page.call("Page.getFrameTree");
  const world=await page.call("Page.createIsolatedWorld",{frameId:tree.frameTree.frame.id,worldName:"SpectraResourceAnalysis"});
  const r=await page.call("Runtime.evaluate",{expression:RESOURCES,contextId:world.executionContextId,returnByValue:true,silent:true});
  const v=r.result?.value;
  if(r.exceptionDetails||v?.origin!==origin||!Array.isArray(v.entries))throw Error("Resource timing unavailable");
  const resources=new Map<string,{path:string;type:string;count:number;durationMs:number;transferBytes:number}>();
  let external=0;
  const numeric=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)&&x>=0?Math.min(x,1e12):0;
  for(const entry of v.entries.slice(0,500)){
   const path=sameOriginPath(entry?.name,origin);
   if(!path){external++;continue;}
   const type=typeof entry.type==="string"&&/^[a-zA-Z0-9_-]{1,32}$/.test(entry.type)?entry.type:"other";
   const key=JSON.stringify([path,type]);
   const item=resources.get(key)??{path,type,count:0,durationMs:0,transferBytes:0};
   item.count++;item.durationMs+=numeric(entry.duration);item.transferBytes+=numeric(entry.transferSize);resources.set(key,item);
  }
  if(await page.document()!==before)throw Error("Document changed during resource analysis");
  return {origin,resources:[...resources.values()],externalCount:external,truncated:Number(v.total)>500,limitations:"Performance Resource Timing observations only; no headers, bodies, methods, query strings, or request replay."};
 }finally{page.close();}
}
