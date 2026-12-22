import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {CdpBridge} from "../dist/tools/cdp.js";
import {listTargets,requireOrigin} from "../dist/inspect.js";
import {mapImagePoint} from "../dist/tools/browser-visual-coordinates.js";
import {trackElements} from "../dist/tools/browser-element-tracking.js";
test("local discovery and explicit origin filtering",async()=>{
 const server=createServer((req,res)=>{assert.equal(req.url,"/json/list");res.setHeader("content-type","application/json");res.end(JSON.stringify([{id:"a",type:"page",title:"private title",url:"http://fixture.test/a"},{id:"b",type:"page",url:"https://other.test"},{id:"c",type:"worker",url:"http://fixture.test"}]));});
 server.listen(0,"127.0.0.1");await once(server,"listening");
 try{const bridge=new CdpBridge(server.address().port);assert.deepEqual(await listTargets(bridge,"http://fixture.test"),[{id:"a",origin:"http://fixture.test"}]);assert.throws(()=>requireOrigin("http://fixture.test/a"));assert.throws(()=>requireOrigin("file:///tmp"));}finally{server.close();await once(server,"close");}
});
test("viewport image mapping rejects mismatched geometry",()=>{
 const v={width:400,height:300,dpr:2,scroll_x:0,scroll_y:0,scale:1,offset_x:0,offset_y:0};
 assert.deepEqual(mapImagePoint({width:800,height:600},v,400,300),{x:200,y:150});
 assert.throws(()=>mapImagePoint({width:800,height:800},v,400,300));
});
test("semantic element movement uses unique labels",()=>{
 assert.equal(trackElements([{role:"button",label:"Open",x:0,y:0}],[{role:"button",label:"Open",x:3,y:5}]).moved.length,1);
});
