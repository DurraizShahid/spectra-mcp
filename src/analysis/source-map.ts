const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export function decodeVlq(segment:string){
 const values:number[]=[];let acc=0,shift=0;
 for(const ch of segment){const n=alphabet.indexOf(ch);if(n<0||shift>30)throw Error("Malformed source map VLQ");acc+=(n&31)*2**shift;if(n&32){shift+=5;continue;}values.push(acc%2?-(Math.floor(acc/2)):Math.floor(acc/2));acc=0;shift=0;}
 if(shift)throw Error("Truncated source map VLQ");return values;
}
export function analyzeSourceMap(input:string,line?:number,column?:number){
 if(typeof input!=="string"||Buffer.byteLength(input)>512*1024)throw Error("Source map exceeds 512 KiB");
 const m=JSON.parse(input);if(m.version!==3||!Array.isArray(m.sources)||!Array.isArray(m.names)||typeof m.mappings!=="string"||m.sections)throw Error("Only flat version-3 source maps supported");
 if(m.sources.length>10000||m.names.length>100000)throw Error("Source map index limit");
 const sources=m.sources.map((x:unknown)=>typeof x==="string"?x.split(/[?#]/)[0].slice(0,300):"<invalid>");
 const names=m.names.map((x:unknown)=>typeof x==="string"?x.slice(0,150):"<invalid>");
 let src=0,origLine=0,origCol=0,symbol=0,segments=0,mapped=0,best:unknown=null,bestCol=-1;const counts=new Map<number,number>();
 for(const [i,row] of m.mappings.split(";").entries()){
  let gen=0;for(const part of row.split(",")){if(!part)continue;if(++segments>100000)throw Error("Source map segment limit");const a=decodeVlq(part);if(![1,4,5].includes(a.length))throw Error("Invalid source map segment");gen+=a[0];if(gen<0)throw Error("Invalid generated column");
   if(a.length===1){if(i===line&&column!==undefined&&gen<=column&&gen>=bestCol){best=null;bestCol=gen;}continue;}
   src+=a[1];origLine+=a[2];origCol+=a[3];if(src<0||src>=sources.length||origLine<0||origCol<0)throw Error("Invalid original location");
   let name:string|undefined;if(a.length===5){symbol+=a[4];if(symbol<0||symbol>=names.length)throw Error("Invalid name index");name=names[symbol];}
   mapped++;counts.set(src,(counts.get(src)??0)+1);
   if(i===line&&column!==undefined&&gen<=column&&gen>=bestCol){bestCol=gen;best={generatedLine:i,generatedColumn:gen,source:sources[src],originalLine:origLine,originalColumn:origCol,name};}
  }
 }
 return {version:3,sourceCount:sources.length,nameCount:names.length,segments,mapped,sourceSummary:[...counts].slice(0,200).map(([i,count])=>({source:sources[i],segments:count})),lookup:best,units:"zero-based lines and columns; closest preceding segment on the same line; source content not returned"};
}
