import {test} from "node:test";import assert from "node:assert/strict";import {createServer} from "node:http";import {once} from "node:events";import {WebSocketServer} from "ws";import {CdpBridge} from "../dist/tools/cdp.js";import {captureBreakpoint} from "../dist/analysis/debugger.js";
test("bounded breakpoint stack and step-over stop then remove breakpoint and resume",async()=>{
 const origin="http://fixture.test";const srv=createServer((_req,res)=>res.end(JSON.stringify([{id:"target",url:origin+"/",type:"page",webSocketDebuggerUrl:"ws://127.0.0.1:"+srv.address().port+"/devtools/page/target"}])));
 const wss=new WebSocketServer({server:srv});const commands=[];
 wss.on("connection",ws=>ws.on("message",b=>{const m=JSON.parse(b.toString());commands.push(m.method);let result={};
 const sendPause=(line)=>ws.send(JSON.stringify({method:"Debugger.paused",params:{hitBreakpoints:["bp"],callFrames:[{functionName:"run",location:{scriptId:"1",lineNumber:line,columnNumber:0},scopeChain:[{object:{description:"SECRET"}}]}]}}));
 if(m.method==="Runtime.evaluate")result={result:{value:{origin,document:123}}};
 if(m.method==="Page.getFrameTree")result={frameTree:{frame:{id:"main"}}};
 if(m.method==="Debugger.enable")ws.send(JSON.stringify({method:"Debugger.scriptParsed",params:{scriptId:"1",url:origin+"/app.js",executionContextAuxData:{frameId:"main"}}}));
 if(m.method==="Debugger.setBreakpoint"){result={breakpointId:"bp"};setTimeout(()=>sendPause(1),10);}
 if(m.method==="Debugger.stepOver"){ws.send(JSON.stringify({method:"Debugger.resumed",params:{}}));setTimeout(()=>sendPause(2),10);}
 if(m.method==="Debugger.resume")ws.send(JSON.stringify({method:"Debugger.resumed",params:{}}));
 ws.send(JSON.stringify({id:m.id,result}));}));
 srv.listen(0,"127.0.0.1");await once(srv,"listening");
 try{const result=await captureBreakpoint(new CdpBridge(srv.address().port),origin,"target","/app.js",1,"step-over");assert.equal(result.hit,true);assert.equal(result.stack[0].line,1);assert.equal(result.stepped[0].line,2);assert.ok(commands.includes("Debugger.removeBreakpoint"));assert.ok(commands.includes("Debugger.resume"));assert.ok(!JSON.stringify(result).includes("SECRET"));}finally{for(const ws of wss.clients)ws.terminate();wss.close();srv.close();}
});
