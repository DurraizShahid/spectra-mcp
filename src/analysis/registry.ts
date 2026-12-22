import {analyzeSourceMap} from "./source-map.js";
import {inspectBinary} from "./binary.js";
import {inspectWasm} from "./wasm.js";
import {normalizeJavaScript} from "./normalize.js";
import {analyzeControlFlow} from "./control-flow.js";
import {analyzeHar,analyzeProtocol} from "./protocol.js";
import {trackElements} from "./semantic-diff.js";
export type Analyzer={name:string;description:string;properties:Record<string,object>;required:string[];run:(args:Record<string,unknown>)=>unknown};
const text={type:"string",maxLength:524288};const binary={type:"string",maxLength:1398104};
function string(a:Record<string,unknown>,k:string){if(typeof a[k]!=="string")throw Error(k+" required");return a[k] as string;}
function coord(a:Record<string,unknown>,k:string){if(a[k]===undefined)return;const v=a[k];if(typeof v!=="number"||!Number.isSafeInteger(v)||v<0)throw Error("Invalid "+k);return v;}
export function createAnalyzers(origin:string):Analyzer[]{
 return [
 {name:"spectra_decode_source_map",description:"Decode supplied source map v3 and resolve a generated location.",properties:{sourceMap:text,line:{type:"integer",minimum:0},column:{type:"integer",minimum:0}},required:["sourceMap"],run:a=>analyzeSourceMap(string(a,"sourceMap"),coord(a,"line"),coord(a,"column"))},
 {name:"spectra_inspect_binary",description:"Identify ELF, PE and thin Mach-O headers, fingerprints and entropy; no execution.",properties:{base64:binary},required:["base64"],run:a=>inspectBinary(string(a,"base64"))},
 {name:"spectra_inspect_wasm",description:"Validate Wasm and enumerate sections and import/export symbols without instantiation.",properties:{base64:binary},required:["base64"],run:a=>inspectWasm(string(a,"base64"))},
 {name:"spectra_normalize_js",description:"Format JavaScript and fold literal-only addition expressions without execution.",properties:{source:text},required:["source"],run:a=>normalizeJavaScript(string(a,"source"))},
 {name:"spectra_control_flow",description:"Approximate structured JavaScript control-flow graph and function regions.",properties:{source:text},required:["source"],run:a=>analyzeControlFlow(string(a,"source"))},
 {name:"spectra_analyze_har",description:"Summarize same-origin operations and statuses from supplied HAR metadata.",properties:{har:text},required:["har"],run:a=>analyzeHar(string(a,"har"),origin)},
 {name:"spectra_analyze_protocol",description:"Correlate JSON-RPC request, response and event metadata from an authorized supplied trace.",properties:{messages:text},required:["messages"],run:a=>analyzeProtocol(string(a,"messages"))},
 {name:"spectra_semantic_diff",description:"Compare supplied semantic element snapshots by unique roles, labels and positions.",properties:{before:{type:"array",maxItems:80},after:{type:"array",maxItems:80}},required:["before","after"],run:a=>{if(!Array.isArray(a.before)||!Array.isArray(a.after)||a.before.length>80||a.after.length>80)throw Error("Expected two bounded snapshots");return trackElements(a.before,a.after);}}
 ];
}
