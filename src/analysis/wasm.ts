import {createHash} from "node:crypto";
import {decodeBinary} from "./binary.js";
const sections=["custom","type","import","function","table","memory","global","export","start","element","code","data","data-count","tag"];
export function inspectWasm(encoded:string){
 const b=decodeBinary(encoded);if(b.length<8||b.readUInt32LE(0)!==0x6d736100||b.readUInt32LE(4)!==1)throw Error("Expected WebAssembly v1 binary");
 let p=8;const table:{id:number;name:string;offset:number;size:number}[]=[];
 while(p<b.length){if(table.length>=256)throw Error("Too many Wasm sections");const id=b[p++];let size=0,shift=0,terminated=false;for(let i=0;i<5;i++){if(p>=b.length)throw Error("Truncated section");const n=b[p++];size+=(n&127)*2**shift;shift+=7;if(!(n&128)){terminated=true;break;}}if(!terminated||!Number.isSafeInteger(size)||size>b.length-p)throw Error("Invalid Wasm section size");table.push({id,name:sections[id]??"unknown",offset:p,size});p+=size;}
 if(!WebAssembly.validate(b))throw Error("Invalid WebAssembly module");
 const mod=new WebAssembly.Module(b);
 return {format:"Wasm",sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length,sections:table,imports:WebAssembly.Module.imports(mod).slice(0,200),exports:WebAssembly.Module.exports(mod).slice(0,200),executed:false};
}
