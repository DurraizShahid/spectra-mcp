import ts from "typescript";
import {createHash} from "node:crypto";

export const MAX_SOURCE_BYTES=512*1024;
const cap=100;
const safeName=(s:string)=>s.replace(/[\u0000-\u001f\u007f]/g,"").slice(0,160);
function moduleName(s:string){return safeName(s.split(/[?#]/)[0]);}
export function analyzeSource(source:string){
 if(typeof source!=="string"||Buffer.byteLength(source)>MAX_SOURCE_BYTES)throw Error("Source exceeds 512 KiB");
 const file=ts.createSourceFile("artifact.js",source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
 const imports=new Set<string>(),exports=new Set<string>(),functions=new Set<string>(),classes=new Set<string>(),edges=new Map<string,{caller:string;callee:string}>();
 let visited=0,truncated=false;
 const add=(set:Set<string>,name:string)=>{if(set.size<cap)set.add(safeName(name));else truncated=true;};
 const name=(n:ts.Node|undefined):string|undefined=>n&&ts.isIdentifier(n)?n.text:undefined;
 const callName=(n:ts.Expression):string|undefined=>ts.isIdentifier(n)?n.text:ts.isPropertyAccessExpression(n)?[callName(n.expression),n.name.text].filter(Boolean).join("."):undefined;
 const stack:{node:ts.Node;owner:string}[]=[{node:file,owner:"<module>"}];
 while(stack.length){
  const {node:n,owner}=stack.pop()!;if(++visited>40000){truncated=true;break;}
  let next=owner;
  if(ts.isImportDeclaration(n)&&ts.isStringLiteral(n.moduleSpecifier))add(imports,moduleName(n.moduleSpecifier.text));
  if(ts.isExportDeclaration(n)){
   if(n.moduleSpecifier&&ts.isStringLiteral(n.moduleSpecifier))add(imports,moduleName(n.moduleSpecifier.text));
   if(n.exportClause&&ts.isNamedExports(n.exportClause))for(const e of n.exportClause.elements)add(exports,e.name.text);
   else if(!n.exportClause)add(exports,"*");
  }
  if(ts.isExportAssignment(n))add(exports,"default");
  if(ts.canHaveModifiers(n)&&ts.getModifiers(n)?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)){
   if(ts.isVariableStatement(n))for(const d of n.declarationList.declarations){const v=name(d.name);if(v)add(exports,v);}
   else if(ts.isFunctionDeclaration(n)||ts.isClassDeclaration(n))add(exports,name(n.name)??"default");
  }
  if(ts.isClassDeclaration(n)||ts.isClassExpression(n)){const c=name(n.name);if(c)add(classes,c);}
  if(ts.isFunctionDeclaration(n)||ts.isFunctionExpression(n)||ts.isArrowFunction(n)||ts.isMethodDeclaration(n)){
   const named=ts.isArrowFunction(n)?undefined:name(n.name);
   const parent=n.parent;
   const binding=(ts.isVariableDeclaration(parent)||ts.isPropertyAssignment(parent))?name(parent.name):undefined;
   const pos=file.getLineAndCharacterOfPosition(n.getStart(file));
   next=safeName(named??binding??("<anonymous:"+String(pos.line+1)+">"));add(functions,next);
  }
  if(ts.isCallExpression(n)){
   if(n.expression.kind===ts.SyntaxKind.ImportKeyword&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))add(imports,moduleName(n.arguments[0].text));
   if(ts.isIdentifier(n.expression)&&n.expression.text==="require"&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))add(imports,moduleName(n.arguments[0].text));
   const callee=callName(n.expression);
   if(callee){const edge={caller:next,callee:safeName(callee)};if(edges.size<cap)edges.set(JSON.stringify(edge),edge);else truncated=true;}
  }
  const children:ts.Node[]=[];n.forEachChild(c=>{children.push(c);});for(let i=children.length-1;i>=0;i--)stack.push({node:children[i],owner:next});
 }
 return {sha256:createHash("sha256").update(source).digest("hex"),bytes:Buffer.byteLength(source),lines:source?source.split(/\r\n|\n|\r/).length:0,imports:[...imports],exports:[...exports],functions:[...functions],classes:[...classes],syntacticCallEdges:[...edges.values()],visitedNodes:Math.min(visited,40000),truncated,limitations:"Syntax-derived edges, not resolved runtime calls; no execution or literal values returned."};
}
