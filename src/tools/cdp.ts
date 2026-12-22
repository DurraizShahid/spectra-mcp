import http from "node:http";
export interface BrowserTarget { id:string; title:string; type:string; url:string; webSocketDebuggerUrl?:string }
/** Local-only CDP target discovery, adapted from the original bridge. */
export class CdpBridge {
  private targetFlight: Promise<BrowserTarget[]> | null = null;
  constructor(private readonly port=9222) {
    if(!Number.isInteger(port)||port<1||port>65535) throw new Error("Invalid CDP port");
  }
  getPort(){return this.port;}
  async isPortOpen(){try{await this.listTargets();return true;}catch{return false;}}
  async listTargets():Promise<BrowserTarget[]>{
    if(this.targetFlight)return this.targetFlight;
    const request=new Promise<BrowserTarget[]>((resolve,reject)=>{
      const req=http.get({hostname:"127.0.0.1",port:this.port,path:"/json/list",timeout:2000},res=>{
        if(res.statusCode!==200){res.resume();reject(new Error("CDP discovery failed"));return;}
        let bytes=0;const chunks:Buffer[]=[];
        res.on("data",(chunk:Buffer)=>{bytes+=chunk.length;if(bytes>1024*1024){res.destroy(new Error("CDP discovery response too large"));return;}chunks.push(chunk);});
        res.on("error",reject);
        res.on("end",()=>{try{const value=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!Array.isArray(value))throw new Error("Invalid discovery response");resolve(value.filter((x:unknown):x is BrowserTarget=>!!x&&typeof x==="object"&&typeof (x as BrowserTarget).id==="string"&&typeof (x as BrowserTarget).url==="string"&&typeof (x as BrowserTarget).type==="string").slice(0,250));}catch(e){reject(e);}});
      });
      req.on("error",reject);req.on("timeout",()=>req.destroy(new Error("CDP discovery timeout")));
    });
    this.targetFlight=request;
    try{return await request;}finally{if(this.targetFlight===request)this.targetFlight=null;}
  }
}
export const cdpBridge=new CdpBridge();
