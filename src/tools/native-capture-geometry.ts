export type NativeCaptureGeometry={window_handle:number;origin_x:number;origin_y:number;capture_width:number;capture_height:number;image_width:number;image_height:number;scale:number;aligned:true};
export function parseNativeCaptureGeometry(text:string,handle:number|undefined):NativeCaptureGeometry|undefined{
 const line=text.split(/\r?\n/).find(l=>l.startsWith("capture_geometry: "));if(!line)return;
 try{const v=JSON.parse(line.slice("capture_geometry: ".length));if(v.aligned!==true||!Number.isSafeInteger(v.window_handle)||v.window_handle<=0||handle!==undefined&&v.window_handle!==handle)return;
 if(![v.origin_x,v.origin_y,v.capture_width,v.capture_height,v.image_width,v.image_height].every(Number.isSafeInteger)||![v.capture_width,v.capture_height,v.image_width,v.image_height].every(n=>n>0&&n<=32768)||!Number.isFinite(v.scale)||v.scale<=0||v.scale>1||Math.abs(v.image_width-v.capture_width*v.scale)>2||Math.abs(v.image_height-v.capture_height*v.scale)>2)return;
 return v as NativeCaptureGeometry;}catch{return;}
}
export function nativeImageToScreen(g:NativeCaptureGeometry,x:number,y:number){
 if(!g.aligned||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=g.image_width||y>=g.image_height)throw Error("Point outside calibrated window image");
 return {x:g.origin_x+Math.min(g.capture_width-1,Math.round(x/g.scale)),y:g.origin_y+Math.min(g.capture_height-1,Math.round(y/g.scale))};
}
