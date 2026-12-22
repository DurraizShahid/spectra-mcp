import {test} from "node:test";import assert from "node:assert/strict";import {WebSocketServer} from "ws";import {once} from "node:events";import {ExactPage,closeExactPagePool,exactPagePoolStats} from "../dist/tools/exact-cdp-page.js";
test("exact page leases reuse connections, isolate origins, reject concurrent leases and preserve dedicated domains",async()=>{
 const wss=new WebSocketServer({host:"127.0.0.1",port:0});await once(wss,"listening");const port=wss.address().port;let connections=0;
 wss.on("connection",ws=>{connections++;ws.on("message",b=>{const m=JSON.parse(b.toString());ws.send(JSON.stringify({id:m.id,result:{result:{value:{origin:"https://fixture.test",document:123}}}}));});});
 const bridge={getPort:()=>port,listTargets:async()=>[{id:"abc",type:"page",title:"Fixture",url:"https://fixture.test/",webSocketDebuggerUrl:"ws://127.0.0.1:"+port+"/devtools/page/abc"}]};
 try{const first=await ExactPage.open("abc","https://fixture.test",bridge,{reuse:true});assert.equal(await first.document(),123);await assert.rejects(ExactPage.open("abc","https://fixture.test",bridge,{reuse:true}),/leased/);await assert.rejects(first.call("Page.startScreencast"),/dedicated/);first.close(true);
 const second=await ExactPage.open("abc","https://fixture.test",bridge,{reuse:true});assert.equal(await second.document(),123);assert.equal(connections,1);assert.deepEqual(exactPagePoolStats(),{channels:1,leased:1});await assert.rejects(first.document(),/unavailable/);second.close(false);
 const third=await ExactPage.open("abc","https://fixture.test",bridge,{reuse:true});assert.equal(connections,2);third.close(true);await assert.rejects(ExactPage.open("abc","https://other.test",bridge,{reuse:true}),/Exact CDP/);
 }finally{closeExactPagePool();for(const ws of wss.clients)ws.terminate();await new Promise(r=>wss.close(r));}
});

test("global exact-page revocation invalidates dedicated and reusable leases and in-flight lookup",async()=>{
 const {closeAllExactPages}=await import("../dist/tools/exact-cdp-page.js");
 const wss=new WebSocketServer({host:"127.0.0.1",port:0});await once(wss,"listening");const port=wss.address().port,origin="https://fixture.test";
 wss.on("connection",ws=>ws.on("message",b=>{const m=JSON.parse(b.toString());ws.send(JSON.stringify({id:m.id,result:{result:{value:{origin,document:123}}}}));}));
 const targets=[{id:"abc",type:"page",title:"Fixture",url:origin+"/",webSocketDebuggerUrl:"ws://127.0.0.1:"+port+"/devtools/page/abc"}];
 const bridge={getPort:()=>port,listTargets:async()=>targets};
 try{
 const pooled=await ExactPage.open("abc",origin,bridge,{reuse:true}),dedicated=await ExactPage.open("abc",origin,bridge);
 let release;const delayed={getPort:()=>port,listTargets:()=>new Promise(r=>{release=r;})};const opening=ExactPage.open("abc",origin,delayed);const rejected=assert.rejects(opening,/revoked/);
 closeAllExactPages();release(targets);await rejected;
 await assert.rejects(pooled.document(),/unavailable/);await assert.rejects(dedicated.document(),/unavailable/);
 const fresh=await ExactPage.open("abc",origin,bridge);assert.equal(await fresh.document(),123);fresh.close();
 }finally{closeAllExactPages();for(const ws of wss.clients)ws.terminate();await new Promise(r=>wss.close(r));}
});
