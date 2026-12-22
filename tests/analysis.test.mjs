import {test} from "node:test";
import assert from "node:assert/strict";
import {analyzeSource} from "../dist/analyze-source.js";
test("static analysis builds imports, exports, symbols and syntactic edges without execution",()=>{
 const result=analyzeSource("import {x} from './module.js'; export function main(){ return helper(x()); } const helper=(a)=>a; class Engine { run(){ return main(); } }");
 assert.deepEqual(result.imports,["./module.js"]);
 assert.ok(result.exports.includes("main"));
 assert.ok(result.functions.includes("helper"));
 assert.ok(result.classes.includes("Engine"));
 assert.ok(result.syntacticCallEdges.some(e=>e.caller==="main"&&e.callee==="helper"));
 assert.match(result.sha256,/^[a-f0-9]{64}$/);
 assert.throws(()=>analyzeSource("a".repeat(524289)),/512 KiB/);
});
test("module name query data and unrelated literal values are not returned",()=>{
 const data=analyzeSource("import x from './client.js?private=SECRET'; const token='PRIVATE_LITERAL'; export const run=()=>x();");
 assert.deepEqual(data.imports,["./client.js"]);assert.ok(!JSON.stringify(data).includes("PRIVATE_LITERAL"));assert.ok(!JSON.stringify(data).includes("SECRET"));
});
