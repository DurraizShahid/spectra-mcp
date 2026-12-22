import {createHash} from "node:crypto";
const MAX=1024*1024;
export function decodeBinary(encoded:string){
 if(typeof encoded!=="string"||encoded.length>Math.ceil(MAX/3)*4||encoded.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))throw Error("Expected bounded base64 binary");
 const buf=Buffer.from(encoded,"base64");if(buf.length>MAX||buf.toString("base64")!==encoded)throw Error("Noncanonical or oversized binary");return buf;
}
export function inspectBinary(encoded:string){
 const b=decodeBinary(encoded);
 const base={sha256:createHash("sha256").update(b).digest("hex"),bytes:b.length};let format="unknown";let headers:Record<string,unknown>={};
 if(b.length>=20&&b.subarray(0,4).equals(Buffer.from([0x7f,69,76,70]))){
  const bits=b[4]===1?32:b[4]===2?64:0;const little=b[5]===1;if(!bits||![1,2].includes(b[5])||b.length<(bits===64?64:52))throw Error("Invalid ELF identification/header");
  format="ELF";const u16=(p:number)=>little?b.readUInt16LE(p):b.readUInt16BE(p);
  headers={bits,endianness:little?"little":"big",objectType:u16(16),machine:u16(18),programHeaders:u16(bits===64?56:44),sectionHeaders:u16(bits===64?60:48)};
 }else if(b.length>=64&&b.toString("ascii",0,2)==="MZ"){
  const off=b.readUInt32LE(60);if(off>b.length-24||b.readUInt32LE(off)!==0x4550)throw Error("Invalid PE signature");
  format="PE";headers={machine:b.readUInt16LE(off+4),sections:b.readUInt16LE(off+6),optionalHeaderBytes:b.readUInt16LE(off+20),characteristics:b.readUInt16LE(off+22)};
 }else if(b.length>=28){
  const magic=b.readUInt32BE(0);if([0xfeedface,0xfeedfacf,0xcefaedfe,0xcffaedfe].includes(magic)){
   const little=magic===0xcefaedfe||magic===0xcffaedfe;const bits=(magic===0xfeedfacf||magic===0xcffaedfe)?64:32;if(bits===64&&b.length<32)throw Error("Truncated Mach-O header");const u32=(p:number)=>little?b.readUInt32LE(p):b.readUInt32BE(p);format="Mach-O";headers={bits,endianness:little?"little":"big",cpuType:u32(4),cpuSubtype:u32(8),fileType:u32(12),loadCommands:u32(16),loadCommandBytes:u32(20)};
  }
 }
 const hist=new Array<number>(256).fill(0);for(const x of b)hist[x]++;
 const entropy=b.length?-hist.reduce((s,n)=>n?s+n/b.length*Math.log2(n/b.length):s,0):0;
 return {...base,format,headers,entropyBitsPerByte:Math.round(entropy*1000)/1000,limitations:"Header and fingerprint analysis, not disassembly or execution."};
}
