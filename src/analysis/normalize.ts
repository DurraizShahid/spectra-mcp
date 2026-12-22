import ts from "typescript";
import {MAX_SOURCE_BYTES} from "../analyze-source.js";
export function normalizeJavaScript(source:string){
 if(typeof source!=="string"||Buffer.byteLength(source)>MAX_SOURCE_BYTES)throw Error("Source exceeds 512 KiB");
 const file=ts.createSourceFile("artifact.js",source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);let folded=0;
 const transform:ts.TransformerFactory<ts.SourceFile>=ctx=>root=>{
  const visit:ts.Visitor=node=>{
   const n=ts.visitEachChild(node,visit,ctx);
   if(ts.isBinaryExpression(n)&&n.operatorToken.kind===ts.SyntaxKind.PlusToken){
    if(ts.isStringLiteral(n.left)&&ts.isStringLiteral(n.right)&&n.left.text.length+n.right.text.length<=4096){folded++;return ctx.factory.createStringLiteral(n.left.text+n.right.text);}
    if(ts.isNumericLiteral(n.left)&&ts.isNumericLiteral(n.right)){const v=Number(n.left.text)+Number(n.right.text);if(Number.isFinite(v)&&v>=0){folded++;return ctx.factory.createNumericLiteral(v);}}
   }return n;
  };return ts.visitNode(root,visit) as ts.SourceFile;
 };
 const result=ts.transform(file,[transform]);
 try{const text=ts.createPrinter({newLine:ts.NewLineKind.LineFeed}).printFile(result.transformed[0]);if(Buffer.byteLength(text)>MAX_SOURCE_BYTES*2)throw Error("Normalized source limit");return {source:text,foldedExpressions:folded,method:"AST pretty printing and literal-only addition folding; no execution, alias resolution or arbitrary decoder emulation"};}finally{result.dispose();}
}
