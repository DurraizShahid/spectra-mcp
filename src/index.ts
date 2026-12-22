import {Server} from "@modelcontextprotocol/sdk/server/index.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {ListToolsRequestSchema,CallToolRequestSchema} from "@modelcontextprotocol/sdk/types.js";
import {CdpBridge} from "./tools/cdp.js";
import {listTargets,inspectPage,requireOrigin} from "./inspect.js";

const origin=requireOrigin(process.env.SPECTRA_ORIGIN??"");
const bridge=new CdpBridge(Number(process.env.SPECTRA_CDP_PORT??9222));
const server=new Server({name:"spectra-mcp",version:"0.1.0"},{capabilities:{tools:{}}});
server.setRequestHandler(ListToolsRequestSchema,async()=>({tools:[
  {name:"spectra_list_targets",description:"List page IDs for the explicitly configured local debugging origin.",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},
  {name:"spectra_inspect_runtime",description:"Read bounded browser runtime metadata and viewport geometry for an exact page ID. No scripts supplied by callers, credentials, page text or input actions.",inputSchema:{type:"object",properties:{targetId:{type:"string",minLength:1,maxLength:256}},required:["targetId"],additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}}
]}));
server.setRequestHandler(CallToolRequestSchema,async request=>{
  try{
    let result:unknown;
    if(request.params.name==="spectra_list_targets")result=await listTargets(bridge,origin);
    else if(request.params.name==="spectra_inspect_runtime"){
      const id=request.params.arguments?.targetId;
      if(typeof id!=="string"||id.length<1||id.length>256)throw Error("Exact targetId required");
      result=await inspectPage(bridge,origin,id);
    }else throw Error("Unknown tool");
    return {content:[{type:"text",text:JSON.stringify(result)}]};
  }catch(e){return {isError:true,content:[{type:"text",text:e instanceof Error?e.message:"Inspection failed"}]};}
});
await server.connect(new StdioServerTransport());
