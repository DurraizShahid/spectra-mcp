function bounded(input:string){if(typeof input!=="string"||Buffer.byteLength(input)>512*1024)throw Error("Capture exceeds 512 KiB");return JSON.parse(input);}
function pathOnly(s:unknown,origin:string){if(typeof s!=="string")return;try{const u=new URL(s);if(u.origin===origin&&!u.username&&!u.password)return u.pathname.slice(0,300);}catch{}}
export function analyzeHar(input:string,origin:string){
 const capture=bounded(input);if(!Array.isArray(capture?.log?.entries))throw Error("Expected HAR log.entries");
 const entries=capture.log.entries;const groups=new Map<string,{method:string;path:string;status:number;count:number;totalMs:number}>();let excluded=0;
 for(const e of entries.slice(0,1000)){const path=pathOnly(e?.request?.url,origin);if(!path){excluded++;continue;}const method=typeof e.request.method==="string"&&/^[A-Z]{1,16}$/.test(e.request.method)?e.request.method:"OTHER";const status=Number.isInteger(e?.response?.status)&&e.response.status>=0&&e.response.status<=599?e.response.status:0;const k=JSON.stringify([method,path,status]);const v=groups.get(k)??{method,path,status,count:0,totalMs:0};v.count++;if(Number.isFinite(e.time)&&e.time>=0)v.totalMs+=Math.min(e.time,1e7);groups.set(k,v);}
 return {origin,operations:[...groups.values()].slice(0,300),excluded,truncated:entries.length>1000||groups.size>300,limitations:"Caller-supplied HAR metadata only; no request/response headers, bodies, query parameters, or replay."};
}
export function analyzeProtocol(input:string){
 const messages=bounded(input);if(!Array.isArray(messages))throw Error("Expected array of JSON-RPC messages");
 const methods=new Map<string,{method:string;requests:number;events:number}>();const pending=new Set<string>();let paired=0,errors=0,unmatched=0;
 for(const m of messages.slice(0,2000)){if(!m||typeof m!=="object")continue;const id=typeof m.id==="string"||typeof m.id==="number"?String(m.id).slice(0,120):undefined;const method=typeof m.method==="string"&&/^[\w.$:-]{1,100}$/.test(m.method)?m.method:undefined;
  if(method){const stat=methods.get(method)??{method,requests:0,events:0};if(id!==undefined){stat.requests++;pending.add(id);}else stat.events++;methods.set(method,stat);}
  else if(id!==undefined&&("result" in m||"error" in m)){if(pending.delete(id))paired++;else unmatched++;if("error" in m)errors++;}
 }
 return {methods:[...methods.values()].slice(0,200),paired,errors,unmatchedResponses:unmatched,pending:pending.size,truncated:messages.length>2000||methods.size>200,limitations:"Metadata-only JSON-RPC correlation; no params, results, error payloads or message replay."};
}
