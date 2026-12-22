import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {CdpBridge} from "../dist/tools/cdp.js";
import {ExactPage} from "../dist/tools/exact-cdp-page.js";
import {listTargets} from "../dist/inspect.js";
const executable=process.env.SPECTRA_CHROMIUM_PATH;if(!executable)throw Error("Set SPECTRA_CHROMIUM_PATH");
const html=await readFile(new URL("../dashboard/index.html",import.meta.url));const profile=await mkdtemp(path.join(tmpdir(),"spectra-viewer-fixture-"));
const server=createServer((_req,res)=>{res.setHeader("content-type","text/html");res.end(html);});
server.listen(0,"127.0.0.1");await once(server,"listening");const origin="http://127.0.0.1:"+server.address().port;
const browser=spawn(executable,["--headless=new","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"--no-first-run","--disable-background-networking",origin],{stdio:"ignore",windowsHide:true});
try{
 let port;for(let i=0;i<100&&!port;i++){try{port=Number((await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0]);}catch{await delay(100);}}
 assert.ok(port);const bridge=new CdpBridge(port);let target;for(let i=0;i<30&&!target;i++){try{target=(await listTargets(bridge,origin))[0]}catch{}if(!target)await delay(200);}
 assert.ok(target);const page=await ExactPage.open(target.id,origin,bridge);
 try{
  let ready=false;for(let i=0;i<30&&!ready;i++){const r=await page.call("Runtime.evaluate",{expression:"Boolean(document.getElementById('demo')&&document.readyState==='complete')",returnByValue:true});ready=r.result.value;if(!ready)await delay(100);}
  assert.ok(ready);
  const r=await page.call("Runtime.evaluate",{expression:"(()=>{document.getElementById('demo').click();const g=document.getElementById('graph').getContext('2d');const b=g.getImageData(0,0,1100,580).data;return {rows:document.querySelectorAll('#rows tr').length,metrics:document.querySelectorAll('.metric').length,pixels:b.some(x=>x!==0)};})()",returnByValue:true});
  assert.ok(r.result.value.rows>=6);assert.ok(r.result.value.metrics>=2);assert.ok(r.result.value.pixels);console.log(JSON.stringify({status:"pass",...r.result.value}));
 }finally{page.close();}
}finally{if(browser.exitCode===null){browser.kill();await Promise.race([once(browser,"exit"),delay(3000)]);}server.close();await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{});}
