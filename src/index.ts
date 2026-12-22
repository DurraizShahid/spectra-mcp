import {Server} from "@modelcontextprotocol/sdk/server/index.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {ListToolsRequestSchema,CallToolRequestSchema} from "@modelcontextprotocol/sdk/types.js";
import {CdpBridge} from "./tools/cdp.js";
import {listTargets,requireOrigin,inventoryScripts,analyzeLoadedScript,mapResources} from "./inspect.js";
import {analyzeSource} from "./analyze-source.js";
import {createAnalyzers} from "./analysis/registry.js";
import {captureBreakpoint} from "./analysis/debugger.js";

const origin=requireOrigin(process.env.SPECTRA_ORIGIN??"");
const bridge=new CdpBridge(Number(process.env.SPECTRA_CDP_PORT??9222));
const server=new Server({name:"spectra-mcp",version:"0.3.0"},{capabilities:{tools:{}}});
const target={type:"string" as const,minLength:1,maxLength:256};
const tool=(name:string,description:string,properties:Record<string,object>,required:string[]=[])=>({name,description,inputSchema:{type:"object" as const,properties,required,additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}});
const analyzers=createAnalyzers(origin);
const tools=[
 tool("spectra_list_targets","Discover exact page IDs within the configured authorized origin.",{}),
 tool("spectra_inventory_scripts","Inventory loaded same-origin JavaScript artifacts and source-map presence.",{targetId:target},["targetId"]),
 tool("spectra_analyze_script","Read one unambiguous loaded script and return SHA-256, AST symbols, imports, exports and syntactic call edges.",{targetId:target,path:{type:"string",maxLength:2048}},["targetId","path"]),
 tool("spectra_analyze_source","Analyze supplied JavaScript source offline without execution.",{source:{type:"string",maxLength:524288}},["source"]),
 tool("spectra_map_resources","Map passively observed same-origin resource paths and timing, without request replay.",{targetId:target},["targetId"]),
 ...analyzers.map(a=>tool(a.name,a.description,a.properties,a.required)),
 {...tool("spectra_capture_breakpoint","Capture a bounded same-origin breakpoint stack, optionally step over once, then resume. Requires an authorized disposable browser.",{targetId:target,path:{type:"string",maxLength:2048},line:{type:"integer",minimum:0},mode:{type:"string",enum:["capture","step-over"]}},["targetId","path","line"]),annotations:{readOnlyHint:false,destructiveHint:false,openWorldHint:false}}
];
server.setRequestHandler(ListToolsRequestSchema,async()=>({tools}));
server.setRequestHandler(CallToolRequestSchema,async request=>{
 try{
  const args=request.params.arguments??{};
  const spec=tools.find(t=>t.name===request.params.name);
  if(!spec||Object.keys(args).some(k=>!(k in spec.inputSchema.properties)))throw Error("Unknown tool or argument");
  let result:unknown;
  const analyzer=analyzers.find(a=>a.name===request.params.name);
  if(analyzer)result=await analyzer.run(args);
  else if(request.params.name==="spectra_analyze_source"){if(typeof args.source!=="string")throw Error("Source required");result=analyzeSource(args.source);}
  else if(request.params.name==="spectra_list_targets")result=await listTargets(bridge,origin);
  else{
   const id=args.targetId;if(typeof id!=="string"||id.length<1||id.length>256)throw Error("Exact targetId required");
   if(request.params.name==="spectra_inventory_scripts")result=await inventoryScripts(bridge,origin,id);
   else if(request.params.name==="spectra_analyze_script"){if(typeof args.path!=="string")throw Error("Exact script path required");result=await analyzeLoadedScript(bridge,origin,id,args.path);}
   else if(request.params.name==="spectra_map_resources")result=await mapResources(bridge,origin,id);
   else if(request.params.name==="spectra_capture_breakpoint"){if(typeof args.path!=="string"||typeof args.line!=="number"||(args.mode!==undefined&&args.mode!=="capture"&&args.mode!=="step-over"))throw Error("Invalid breakpoint arguments");result=await captureBreakpoint(bridge,origin,id,args.path,args.line,args.mode==="step-over"?"step-over":"capture");}
   else throw Error("Unknown tool");
  }
  return {content:[{type:"text",text:JSON.stringify(result)}]};
 }catch(e){return {isError:true,content:[{type:"text",text:e instanceof Error?e.message:"Analysis failed"}]};}
});
await server.connect(new StdioServerTransport());
