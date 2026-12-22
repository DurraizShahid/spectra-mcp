import {CdpBridge} from "./tools/cdp.js";
import {ExactPage} from "./tools/exact-cdp-page.js";
import {readViewport} from "./tools/browser-visual-coordinates.js";

export function requireOrigin(input:string){
  const url=new URL(input);
  if(!["http:","https:"].includes(url.protocol)||url.origin!==input)throw Error("Set SPECTRA_ORIGIN to a single exact HTTP(S) origin (no path).");
  return url.origin;
}
export async function listTargets(bridge:CdpBridge,origin:string){
  requireOrigin(origin);
  return (await bridge.listTargets()).filter(t=>{try{return t.type==="page"&&new URL(t.url).origin===origin;}catch{return false;}}).map(t=>({id:t.id,origin}));
}
const METADATA="({origin:location.origin,readyState:document.readyState,documentType:document.contentType,elementCount:document.getElementsByTagName('*').length,canvasCount:document.getElementsByTagName('canvas').length,iframeCount:document.getElementsByTagName('iframe').length})";
export async function inspectPage(bridge:CdpBridge,origin:string,targetId:string){
  requireOrigin(origin);
  const page=await ExactPage.open(targetId,origin,bridge);
  try{
    const generation=await page.document();
    const tree=await page.call("Page.getFrameTree");
    const world=await page.call("Page.createIsolatedWorld",{frameId:tree.frameTree.frame.id,worldName:"SpectraInspection"});
    const result=await page.call("Runtime.evaluate",{expression:METADATA,contextId:world.executionContextId,returnByValue:true,silent:true});
    const value=result.result?.value;
    if(result.exceptionDetails||!value||value.origin!==origin)throw Error("Runtime metadata unavailable");
    const viewport=await readViewport(page);
    if(await page.document()!==generation)throw Error("Document changed during inspection");
    return {targetId,origin,document:{readyState:value.readyState,documentType:value.documentType,elementCount:value.elementCount,canvasCount:value.canvasCount,iframeCount:value.iframeCount},viewport};
  }finally{page.close();}
}
