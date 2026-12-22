import ts from "typescript";
import {MAX_SOURCE_BYTES} from "../analyze-source.js";
type N={id:number;kind:string;line:number};type E={from:number;to:number;type:string};
export function analyzeControlFlow(source:string){
 if(typeof source!=="string"||Buffer.byteLength(source)>MAX_SOURCE_BYTES)throw Error("Source exceeds 512 KiB");
 const file=ts.createSourceFile("artifact.js",source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 const nodes:N[]=[],edges:E[]=[];let truncated=false;
 const add=(kind:string,node?:ts.Node)=>{if(nodes.length>=500){truncated=true;return -1;}const id=nodes.length;nodes.push({id,kind,line:node?file.getLineAndCharacterOfPosition(node.getStart(file)).line+1:0});return id;};
 const edge=(from:number,to:number,type="next")=>{if(from>=0&&to>=0&&edges.length<1000)edges.push({from,to,type});else truncated=true;};
 function sequence(stmts:readonly ts.Statement[],next:number,exit:number,loop?:{breakTo:number;continueTo:number}):number{
  let entry=next;for(let i=stmts.length-1;i>=0;i--)entry=statement(stmts[i],entry,exit,loop);return entry;
 }
 function statement(s:ts.Statement,next:number,exit:number,loop?:{breakTo:number;continueTo:number}):number{
  if(ts.isBlock(s))return sequence(s.statements,next,exit,loop);
  const id=add(ts.SyntaxKind[s.kind],s);if(id<0)return next;
  if(ts.isIfStatement(s)){edge(id,statement(s.thenStatement,next,exit,loop),"true");edge(id,s.elseStatement?statement(s.elseStatement,next,exit,loop):next,"false");}
  else if(ts.isWhileStatement(s)||ts.isForStatement(s)||ts.isForInStatement(s)||ts.isForOfStatement(s)){edge(id,statement(s.statement,id,exit,{breakTo:next,continueTo:id}),"loop");edge(id,next,"exit");}
  else if(ts.isDoStatement(s)){const body=statement(s.statement,id,exit,{breakTo:next,continueTo:id});edge(id,body,"loop");edge(id,next,"exit");return body;}
  else if(ts.isReturnStatement(s)||ts.isThrowStatement(s))edge(id,exit,"terminate");
  else if(ts.isContinueStatement(s)&&loop&&!s.label)edge(id,loop.continueTo,"continue");
  else if(ts.isBreakStatement(s)&&loop&&!s.label)edge(id,loop.breakTo,"break");
  else{if(ts.isTryStatement(s)||ts.isSwitchStatement(s)||ts.isLabeledStatement(s))truncated=true;edge(id,next);}
  return id;
 }
 const regions:{name:string;entry:number;exit:number}[]=[];
 const make=(name:string,body:readonly ts.Statement[])=>{const e=add("exit"),root=add("entry");edge(root,sequence(body,e,e));regions.push({name,entry:root,exit:e});};
 make("<module>",file.statements);const stack:ts.Node[]=[file];let visited=0;
 while(stack.length&&regions.length<50&&visited++<40000){const n=stack.pop()!;if((ts.isFunctionDeclaration(n)||ts.isFunctionExpression(n)||ts.isMethodDeclaration(n)||ts.isArrowFunction(n))&&n.body&&ts.isBlock(n.body)){const pos=file.getLineAndCharacterOfPosition(n.getStart(file));make(("name" in n&&n.name&&ts.isIdentifier(n.name)?n.name.text:"<anonymous:"+String(pos.line+1)+">"),n.body.statements);}n.forEachChild(c=>{stack.push(c);});}
 return {regions,nodes,edges,truncated:truncated||stack.length>0,limitations:"Approximate structured CFG; try/switch/labels, indirect calls and exception semantics are not resolved."};
}
