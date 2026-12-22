import type {ExactPage} from "./exact-cdp-page.js";
export type ViewportGeometry={width:number;height:number;dpr:number;scroll_x:number;scroll_y:number;scale:number;offset_x:number;offset_y:number};
export type ImageGeometry={width:number;height:number};
export const VIEWPORT_GEOMETRY="({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,scroll_x:scrollX,scroll_y:scrollY,scale:visualViewport?.scale??1,offset_x:visualViewport?.offsetLeft??0,offset_y:visualViewport?.offsetTop??0})";
export function mapImagePoint(image:ImageGeometry,v:ViewportGeometry,x:number,y:number){
 if(![image.width,image.height,v.width,v.height].every(n=>Number.isInteger(n)&&n>0&&n<=8192)||!Number.isFinite(v.dpr)||v.dpr<=0||v.scale!==1||v.offset_x!==0||v.offset_y!==0)throw Error("Unsupported screenshot or visual viewport geometry");
 if(Math.abs(image.width/image.height/(v.width/v.height)-1)>.015)throw Error("Screenshot and viewport aspect ratio differ");
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=image.width||y>=image.height)throw Error("Point outside captured image");
 return {x:Math.min(v.width-1,Math.floor((x+.5)*v.width/image.width)),y:Math.min(v.height-1,Math.floor((y+.5)*v.height/image.height))};
}
export async function readViewport(page:ExactPage):Promise<ViewportGeometry>{const tree=await page.call("Page.getFrameTree"),world=await page.call("Page.createIsolatedWorld",{frameId:tree.frameTree.frame.id,worldName:"SpectraGeometry"});const r=await page.call("Runtime.evaluate",{expression:VIEWPORT_GEOMETRY,contextId:world.executionContextId,returnByValue:true,silent:true});if(r.exceptionDetails||!r.result?.value)throw Error("Viewport geometry unavailable");return r.result.value;}
export const sameViewport=(a:ViewportGeometry,b:ViewportGeometry)=>["width","height","dpr","scroll_x","scroll_y","scale","offset_x","offset_y"].every(k=>a[k as keyof ViewportGeometry]===b[k as keyof ViewportGeometry]);
export function canvasSurfaces(){
 const result=[];const walker=document.createTreeWalker(document,NodeFilter.SHOW_ELEMENT);let scanned=0;
 for(let el=walker.nextNode();el&&scanned++<20000&&result.length<24;el=walker.nextNode()){
  if(!(el instanceof HTMLCanvasElement))continue;const r=el.getBoundingClientRect(),s=getComputedStyle(el);
  if(r.width<=0||r.height<=0||r.bottom<=0||r.right<=0||r.left>=innerWidth||r.top>=innerHeight||s.display==="none"||s.visibility!=="visible")continue;
  if(el.closest("[data-private],[aria-hidden=true]"))continue;
  result.push({tag:"canvas",x:r.x,y:r.y,width:r.width,height:r.height,backing_width:el.width,backing_height:el.height});
 }
 return result;
}
