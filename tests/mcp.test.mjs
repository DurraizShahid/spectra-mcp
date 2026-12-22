import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {WebSocketServer} from "ws";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {fileURLToPath} from "node:url";

test("stdio MCP reverse engineering: script discovery, AST, passive resources and denied scope",async()=>{
 const origin="http://fixture.test",source="export function run(){return helper();} function helper(){return 1;}";
 const fixture=createServer((req,res)=>{res.setHeader("content-type","application/json");res.end(JSON.stringify([{id:"fixture",type:"page",url:origin+"/",title:"fixture",webSocketDebuggerUrl:"ws://127.0.0.1:"+fixture.address().port+"/devtools/page/fixture"}]));});
 const wss=new WebSocketServer({server:fixture,path:"/devtools/page/fixture"});
 let sourceRequests=0;
 wss.on("connection",ws=>ws.on("message",raw=>{
  const m=JSON.parse(raw.toString());let result;
  if(m.method==="Page.getFrameTree")result={frameTree:{frame:{id:"frame"}}};
  else if(m.method==="Page.createIsolatedWorld")result={executionContextId:1};
  else if(m.method==="Debugger.enable"){
   for(const [scriptId,url] of [["1",origin+"/app.js?private=SECRET"],["2","https://other.test/private.js"]]){
    ws.send(JSON.stringify({method:"Debugger.scriptParsed",params:{scriptId,url,length:source.length,isModule:true,sourceMapURL:"app.js.map",executionContextAuxData:{frameId:"frame"}}}));
   }
   result={};
  }else if(m.method==="Debugger.disable")result={};
  else if(m.method==="Debugger.getScriptSource"){sourceRequests++;assert.equal(m.params.scriptId,"1");result={scriptSource:source};}
  else if(m.method==="Runtime.evaluate"){
   const value=m.params.expression.includes("performance.timeOrigin")?{origin,document:123}:{origin,total:2,entries:[{name:origin+"/api?secret=SECRET",type:"fetch",duration:5,transferSize:300},{name:"https://other.test/hidden",type:"script"}]};
   result={result:{value}};
  }else {ws.send(JSON.stringify({id:m.id,error:{message:"fixture disallows this method"}}));return;}
  ws.send(JSON.stringify({id:m.id,result}));
 }));
 fixture.listen(0,"127.0.0.1");await once(fixture,"listening");
 const client=new Client({name:"spectra-test",version:"0.2.0"});
 const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("../dist/index.js",import.meta.url))],env:{SPECTRA_ORIGIN:origin,SPECTRA_CDP_PORT:String(fixture.address().port)}});
 async function call(name,args={}){const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,r.content[0].text);return JSON.parse(r.content[0].text);}
 try{
  await client.connect(transport);
  const tools=await client.listTools();assert.equal(tools.tools.length,14);assert.ok(tools.tools.filter(t=>t.name!=="spectra_capture_breakpoint").every(t=>t.annotations?.readOnlyHint));assert.equal(tools.tools.find(t=>t.name==="spectra_capture_breakpoint").annotations.readOnlyHint,false);
  assert.deepEqual(await call("spectra_list_targets"),[{id:"fixture",origin}]);
  const inv=await call("spectra_inventory_scripts",{targetId:"fixture"});assert.equal(inv.artifacts.length,1);assert.equal(inv.artifacts[0].path,"/app.js");assert.ok(!JSON.stringify(inv).includes("SECRET"));
  const analysis=await call("spectra_analyze_script",{targetId:"fixture",path:"/app.js"});assert.ok(analysis.artifact.syntacticCallEdges.some(e=>e.callee==="helper"));assert.equal(sourceRequests,1);
  const map=await call("spectra_map_resources",{targetId:"fixture"});assert.equal(map.resources[0].path,"/api");assert.equal(map.externalCount,1);assert.ok(!JSON.stringify(map).includes("SECRET"));
  assert.ok((await call("spectra_analyze_source",{source})).functions.includes("run"));
  const cfg=await call("spectra_control_flow",{source:"function run(x){if(x)return 1;return 0;}"});assert.ok(cfg.edges.some(e=>e.type==="true"));
  const normalized=await call("spectra_normalize_js",{source:"const x=1+2;"});assert.equal(normalized.foldedExpressions,1);
  const denied=await client.callTool({name:"spectra_analyze_script",arguments:{targetId:"fixture",path:"/private.js"}});assert.equal(denied.isError,true);assert.equal(sourceRequests,1);
  const unknown=await client.callTool({name:"spectra_inventory_scripts",arguments:{targetId:"unknown"}});assert.equal(unknown.isError,true);
 }finally{await client.close();for(const ws of wss.clients)ws.terminate();wss.close();fixture.close();}
});
