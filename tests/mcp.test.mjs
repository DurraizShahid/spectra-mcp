import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {WebSocketServer} from "ws";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {fileURLToPath} from "node:url";

test("stdio MCP tools inspect a local CDP fixture and refuse an unknown target",async()=>{
 const origin="http://fixture.test";
 const fixture=createServer((req,res)=>{
  res.setHeader("content-type","application/json");
  res.end(JSON.stringify([{id:"fixture",type:"page",url:origin+"/",title:"fixture",webSocketDebuggerUrl:"ws://127.0.0.1:"+fixture.address().port+"/devtools/page/fixture"}]));
 });
 const wss=new WebSocketServer({server:fixture,path:"/devtools/page/fixture"});
 wss.on("connection",ws=>ws.on("message",raw=>{
  const m=JSON.parse(raw.toString());let result;
  if(m.method==="Page.getFrameTree")result={frameTree:{frame:{id:"frame"}}};
  else if(m.method==="Page.createIsolatedWorld")result={executionContextId:1};
  else if(m.method==="Runtime.evaluate"){
   const e=m.params.expression;
   const value=e.includes("performance.timeOrigin")?{origin,document:123}:e.includes("elementCount")?{origin,readyState:"complete",documentType:"text/html",elementCount:12,canvasCount:1,iframeCount:0}:{width:800,height:600,dpr:1,scroll_x:0,scroll_y:0,scale:1,offset_x:0,offset_y:0};
   result={result:{value}};
  }else {ws.send(JSON.stringify({id:m.id,error:{message:"fixture disallows this method"}}));return;}
  ws.send(JSON.stringify({id:m.id,result}));
 }));
 fixture.listen(0,"127.0.0.1");await once(fixture,"listening");
 const client=new Client({name:"spectra-test",version:"0.1.0"});
 const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL("../dist/index.js",import.meta.url))],env:{SPECTRA_ORIGIN:origin,SPECTRA_CDP_PORT:String(fixture.address().port)}});
 try{
  await client.connect(transport);
  const tools=await client.listTools();
  assert.deepEqual(tools.tools.map(t=>t.name),["spectra_list_targets","spectra_inspect_runtime"]);
  assert.ok(tools.tools.every(t=>t.annotations?.readOnlyHint));
  const list=await client.callTool({name:"spectra_list_targets",arguments:{}});
  assert.deepEqual(JSON.parse(list.content[0].text),[{id:"fixture",origin}]);
  const result=await client.callTool({name:"spectra_inspect_runtime",arguments:{targetId:"fixture"}});
  assert.ok(!result.isError);
  const data=JSON.parse(result.content[0].text);assert.equal(data.document.elementCount,12);assert.equal(data.viewport.width,800);
  const denied=await client.callTool({name:"spectra_inspect_runtime",arguments:{targetId:"unknown"}});assert.equal(denied.isError,true);
 }finally{
  await client.close();for(const ws of wss.clients)ws.terminate();wss.close();fixture.close();
 }
});
