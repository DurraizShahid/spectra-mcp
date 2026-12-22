type ElementPosition={role:string;label:string;x:number;y:number};
export function trackElements(before:unknown,after:unknown){
 function unique(value:unknown){
  const groups=new Map<string,ElementPosition[]>();if(!Array.isArray(value))return new Map<string,ElementPosition|null>();
  for(const e of value.slice(0,80)){if(!e||typeof e.role!=="string"||typeof e.label!=="string"||!e.label.trim()||!Number.isFinite(e.x)||!Number.isFinite(e.y))continue;const key=JSON.stringify([e.role,e.label]);const items=groups.get(key)??[];items.push({role:e.role,label:e.label,x:e.x,y:e.y});groups.set(key,items);}
  return new Map([...groups].map(([k,v])=>[k,v.length===1?v[0]:null]));
 }
 const a=unique(before),b=unique(after),moved:unknown[]=[],appeared:unknown[]=[],disappeared:unknown[]=[];
 for(const [k,v] of b){if(!v)continue;const old=a.get(k);if(!old){if(!a.has(k))appeared.push(v);continue;}if(Math.abs(v.x-old.x)>=2||Math.abs(v.y-old.y)>=2)moved.push({role:v.role,label:v.label,from:{x:old.x,y:old.y},to:{x:v.x,y:v.y}});}
 for(const [k,v] of a)if(v&&!b.has(k))disappeared.push(v);
 return {moved:moved.slice(0,20),appeared:appeared.slice(0,20),disappeared:disappeared.slice(0,20),method:"unique semantic labels in bounded snapshots; not pixel tracking"};
}
