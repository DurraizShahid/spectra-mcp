import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {CdpBridge} from "../dist/tools/cdp.js";
import {listTargets,inventoryScripts,analyzeLoadedScript,mapResources} from "../dist/inspect.js";
import {captureBreakpoint} from "../dist/analysis/debugger.js";

const executable=process.env.SPECTRA_CHROMIUM_PATH;
if(!executable)throw Error("Set SPECTRA_CHROMIUM_PATH to a Chromium executable");
const profile=await mkdtemp(path.join(tmpdir(),"spectra-fixture-"));
const js="export function start(){\n  const value=helper();\n  return value;\n}\nfunction helper(){return 42;}\nsetInterval(start,200);";
const server=createServer((req,res)=>{
 if(req.url==="/app.js"){res.setHeader("content-type","application/javascript");res.end(js);}
 else {res.setHeader("content-type","text/html");res.end('<!doctype html><title>Spectra Lab</title><script type="module" src="/app.js"></script>');}
});
server.listen(0,"127.0.0.1");await once(server,"listening");
const origin="http://127.0.0.1:"+server.address().port;
const browser=spawn(executable,["--headless=new","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"--no-first-run","--no-default-browser-check","--disable-background-networking",origin],{stdio:"ignore",windowsHide:true});
try{
 let port;
 for(let i=0;i<100&&!port;i++){try{port=Number((await readFile(path.join(profile,"DevToolsActivePort"),"utf8")).split(/\r?\n/)[0]);}catch{await delay(100);}}
 assert.ok(port,"Browser debug port ready");
 const bridge=new CdpBridge(port);
 let target,inventory;
 for(let i=0;i<30;i++){
  try{target=(await listTargets(bridge,origin))[0];if(target){inventory=await inventoryScripts(bridge,origin,target.id);if(inventory.artifacts.some(a=>a.path==="/app.js"))break;}}catch{}
  await delay(200);
 }
 assert.ok(target&&inventory.artifacts.some(a=>a.path==="/app.js"),"Live script inventory");
 const analysis=await analyzeLoadedScript(bridge,origin,target.id,"/app.js");
 assert.ok(analysis.artifact.exports.includes("start"));
 assert.ok(analysis.artifact.syntacticCallEdges.some(e=>e.caller==="start"&&e.callee==="helper"));
 const resources=await mapResources(bridge,origin,target.id);
 assert.ok(resources.resources.some(r=>r.path==="/app.js"));
 const capture=await captureBreakpoint(bridge,origin,target.id,"/app.js",1,"step-over");
 assert.ok(capture.hit,"Expected live breakpoint hit");assert.ok(capture.stack.some(f=>f.functionName==="start"));assert.ok(Array.isArray(capture.stepped)&&capture.stepped.length>0,"Expected step-over event");
 console.log(JSON.stringify({breakpoint:capture.hit,frames:capture.stack,stepOver:capture.stepped}));
 console.log(JSON.stringify({status:"pass",script:"/app.js",functions:analysis.artifact.functions,resourceCount:resources.resources.length},null,2));
}finally{
 if(browser.exitCode===null){browser.kill();await Promise.race([once(browser,"exit"),delay(3000)]);}
 server.close();await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>{console.error("Could not remove disposable profile:",profile);});
}
