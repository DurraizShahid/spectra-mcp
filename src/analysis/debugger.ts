import {CdpBridge} from "../tools/cdp.js";
import {ExactPage,type CdpEvent} from "../tools/exact-cdp-page.js";
import {requireOrigin} from "../inspect.js";
function safePath(url:unknown,origin:string){
 if(typeof url!=="string")return;try{const u=new URL(url);if(u.origin===origin&&!u.username&&!u.password)return u.pathname;}catch{}
}
export async function captureBreakpoint(bridge:CdpBridge,origin:string,targetId:string,scriptPath:string,line:number,mode:"capture"|"step-over"="capture"){
 requireOrigin(origin);if(!scriptPath.startsWith("/")||scriptPath.startsWith("//")||scriptPath.includes("?")||scriptPath.includes("#")||scriptPath.length>2048||!Number.isInteger(line)||line<0||line>100000)throw Error("Invalid script path or zero-based line");
 const page=await ExactPage.open(targetId,origin,bridge);
 const scripts=new Map<string,string>();let breakpoint:string|undefined;let enabled=false,paused=false;let waiter:((e:CdpEvent)=>void)|undefined;
 function nextPause(ms:number){return new Promise<CdpEvent|undefined>(resolve=>{const timer=setTimeout(()=>{waiter=undefined;resolve(undefined);},ms);waiter=e=>{clearTimeout(timer);waiter=undefined;resolve(e);};});}
 function summarize(e:CdpEvent){const frames=Array.isArray(e.params.callFrames)?e.params.callFrames.slice(0,30):[];return frames.flatMap((frame:any)=>{const p=scripts.get(frame.location?.scriptId);return p?[{functionName:typeof frame.functionName==="string"?frame.functionName.slice(0,160):"",path:p,line:frame.location.lineNumber,column:frame.location.columnNumber}]:[];});}
 try{
  const before=await page.document();
  const root=(await page.call("Page.getFrameTree")).frameTree.frame.id;
  page.onEvent=e=>{
   if(e.method==="Debugger.scriptParsed"){const p=safePath(e.params.url,origin);if(p&&e.params.hasSourceURL!==true&&(!e.params.executionContextAuxData?.frameId||e.params.executionContextAuxData.frameId===root)&&scripts.size<250)scripts.set(e.params.scriptId,p);}
   if(e.method==="Debugger.paused"){paused=true;waiter?.(e);}
   if(e.method==="Debugger.resumed")paused=false;
  };
  await page.call("Debugger.enable");enabled=true;
  const ids=[...scripts].filter(([,p])=>p===scriptPath);if(ids.length!==1)throw Error("Script path not loaded or ambiguous");
  const hit=nextPause(5000);
  const bp=await page.call("Debugger.setBreakpoint",{location:{scriptId:ids[0][0],lineNumber:line,columnNumber:0}});breakpoint=bp.breakpointId;
  const event=await hit;if(!event)return {hit:false,reason:"No breakpoint hit within 5 seconds; trigger the function yourself in the authorized lab."};
  if(!Array.isArray(event.params.hitBreakpoints)||!event.params.hitBreakpoints.includes(breakpoint))throw Error("Unexpected debugger pause");
  const stack=summarize(event);let stepped:unknown;
  if(mode==="step-over"){const next=nextPause(2000);await page.call("Debugger.stepOver");const e=await next;stepped=e?summarize(e):null;}
  if(paused)await page.call("Debugger.resume");
  if(await page.document()!==before)throw Error("Document changed during debugging");
  return {hit:true,stack,stepped,units:"zero-based line/column; same-origin call frames only; no scope variables"};
 }finally{
  if(breakpoint)try{await page.call("Debugger.removeBreakpoint",{breakpointId:breakpoint});}catch{}
  if(paused)try{await page.call("Debugger.resume");}catch{}
  if(enabled)try{await page.call("Debugger.disable");}catch{}
  page.close();
 }
}
