import {test} from "node:test";import assert from "node:assert/strict";
import {decodeVlq,analyzeSourceMap} from "../dist/analysis/source-map.js";
import {inspectWasm} from "../dist/analysis/wasm.js";
import {inspectBinary} from "../dist/analysis/binary.js";
import {normalizeJavaScript} from "../dist/analysis/normalize.js";
import {analyzeControlFlow} from "../dist/analysis/control-flow.js";
import {analyzeHar,analyzeProtocol} from "../dist/analysis/protocol.js";
import {trackElements} from "../dist/analysis/semantic-diff.js";
test("source map VLQ and generated-to-original mapping",()=>{
 assert.deepEqual(decodeVlq("ACDE"),[0,1,-1,2]);assert.throws(()=>decodeVlq("g"));
 const result=analyzeSourceMap(JSON.stringify({version:3,sources:["original.js"],names:[],mappings:"AAAA;AACA"}),1,0);
 assert.equal(result.lookup.originalLine,1);assert.equal(result.lookup.source,"original.js");
 assert.throws(()=>analyzeSourceMap(JSON.stringify({version:3,sources:[],names:[],mappings:"AAAA"})));
});
test("Wasm header and validated module metadata without instance",()=>{
 const fixture=Buffer.from("0061736d010000000105016000017f030201000707010372756e00000a06010400412a0b","hex");
 const m=inspectWasm(fixture.toString("base64"));assert.equal(m.exports[0].name,"run");assert.equal(m.executed,false);
 assert.throws(()=>inspectWasm(Buffer.from("0061736d0100000001ff","hex").toString("base64")));
});
test("PE ELF Mach-O header recognition and malformed bounds",()=>{
 const elf=Buffer.alloc(64);elf.set([127,69,76,70,2,1]);elf.writeUInt16LE(62,18);
 assert.equal(inspectBinary(elf.toString("base64")).headers.machine,62);
 const pe=Buffer.alloc(128);pe.write("MZ");pe.writeUInt32LE(64,60);pe.writeUInt32LE(0x4550,64);pe.writeUInt16LE(0x8664,68);assert.equal(inspectBinary(pe.toString("base64")).format,"PE");
 const mach=Buffer.alloc(32);mach.writeUInt32LE(0xfeedfacf);assert.equal(inspectBinary(mach.toString("base64")).format,"Mach-O");assert.throws(()=>inspectBinary("****"));
});
test("literal-only normalization and bounded structured control flow",()=>{
 const normalized=normalizeJavaScript("const name='a'+'b'; const n=1+2; const y=unknown();");
 assert.equal(normalized.foldedExpressions,2);assert.match(normalized.source,/unknown\(\)/);
 const cfg=analyzeControlFlow("function f(x){while(x){if(x>1)break;x--;continue;}return x;}");
 assert.ok(cfg.regions.some(r=>r.name==="f"));for(const type of ["true","false","loop","break","continue","terminate"])assert.ok(cfg.edges.some(e=>e.type===type),type);
});
test("HAR redacts query/body/header and protocol analysis suppresses params/results",()=>{
 const h=analyzeHar(JSON.stringify({log:{entries:[{request:{url:"https://fixture.test/api?token=SECRET",method:"GET",headers:[{value:"PRIVATE"}]},response:{status:200,content:{text:"BODY"}},time:6},{request:{url:"https://other.test/private"}}]}}),"https://fixture.test");
 assert.equal(h.operations[0].path,"/api");assert.equal(h.excluded,1);assert.ok(!JSON.stringify(h).match(/SECRET|PRIVATE|BODY/));
 const p=analyzeProtocol(JSON.stringify([{id:1,method:"Page.getFrameTree",params:{private:"SECRET"}},{id:1,result:{private:"SECRET"}},{method:"Page.event",params:{private:"SECRET"}}]));assert.equal(p.paired,1);assert.equal(p.pending,0);assert.ok(!JSON.stringify(p).includes("SECRET"));
});
test("transferred semantic tracker reports displacement, labels and missing elements",()=>{
 const r=trackElements([{role:"button",label:"A",x:0,y:0}],[{role:"button",label:"A",x:12,y:0},{role:"button",label:"B",x:2,y:2}]);assert.equal(r.moved.length,1);assert.equal(r.appeared.length,1);
});
