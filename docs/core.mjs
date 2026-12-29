import {ERAS,eraFor} from './eras.mjs';
export const API='https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api';
export const EXPLORER='https://etherscan.io';
export const SAMPLE_ADDRESS='0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
export const LIMIT=100;
const route=(id)=>`https://api.routescan.io/v2/network/mainnet/evm/${id}/etherscan/api`;
export const CHAINS=Object.freeze([
 {id:1,name:'Ethereum',short:'ETH',api:route(1),explorer:'https://etherscan.io',source:'Routescan'},
 {id:43114,name:'Avalanche',short:'AVAX',api:route(43114),explorer:'https://snowtrace.io',source:'Routescan'},
 {id:5000,name:'Mantle',short:'MNT',api:route(5000),explorer:'https://explorer.mantle.xyz',source:'Routescan'},
 {id:324,name:'ZKsync Era',short:'ZKS',api:'https://block-explorer-api.mainnet.zksync.io/api',explorer:'https://explorer.zksync.io',source:'ZKsync'},
 ...[[42161,'Arbitrum One','ARB','https://arbiscan.io'],[10,'Optimism','OP','https://optimistic.etherscan.io'],[8453,'Base','BASE','https://basescan.org'],[137,'Polygon','POL','https://polygonscan.com'],[56,'BNB Chain','BNB','https://bscscan.com']].map(([id,name,short,explorer])=>({id,name,short,explorer,api:'https://api.etherscan.io/v2/api',source:'Etherscan',requiresKey:true}))
].map(Object.freeze));
export const chainFor=id=>CHAINS.find(c=>c.id===Number(id));
export const txLink=tx=>`${chainFor(tx.chainId??1).explorer}/tx/${tx.hash}`;
export const addressLink=(address,chainId=1)=>`${chainFor(chainId).explorer}/address/${address}`;

export const validAddress = value => /^0x[0-9a-f]{40}$/i.test(String(value).trim());
export function queryURL(address,sort,offset=LIMIT,chainId=1,key=''){
 if(!validAddress(address)||!['asc','desc'].includes(sort)||!Number.isInteger(offset)||offset<1||offset>LIMIT) throw Error('Invalid query');
 const chain=chainFor(chainId);if(!chain)throw Error('Unsupported network');if(chain.requiresKey&&!key)throw Error('Explorer API key required');
 const q=new URLSearchParams({module:'account',action:'txlist',address:address.toLowerCase(),startblock:'0',endblock:'999999999',page:'1',offset:String(offset),sort});
 if(chain.requiresKey){q.set('chainid',String(chain.id));q.set('apikey',key);}
 return `${chain.api}?${q}`;
}
export function extract(payload,address,chainId=1){
 if(payload?.status==='0'&&Array.isArray(payload.result)&&payload.result.length===0&&/no (transactions|records)/i.test(payload.message||''))return [];
 if(payload?.status!=='1'||!Array.isArray(payload.result))throw Error(/rate limit/i.test(String(payload?.result))?'Explorer rate limited':/api key|subscription|free tier|plan/i.test(String(payload?.result))?'API key or plan does not permit this network':'Explorer returned an error');
 const a=address.toLowerCase();
 return payload.result.map(tx=>{
  const ts=Number(tx.timeStamp), timestamp=new Date(ts*1000), from=String(tx.from||'').toLowerCase(), to=String(tx.to||'').toLowerCase();
  if(!/^0x[0-9a-f]{64}$/i.test(tx.hash)||!Number.isFinite(ts)||ts<1438214400||ts>Date.now()/1000+86400||![from,to].includes(a))throw Error('Unexpected transaction data. Please retry.');
  return {chainId,hash:tx.hash.toLowerCase(),timestamp:timestamp.toISOString(),year:timestamp.getUTCFullYear(),from,to,block:String(tx.blockNumber),direction:from===a?'out':'in',failed:tx.isError==='1'||tx.txreceipt_status==='0'};
 });
}
export function summarize(first,last,address){
 if(!validAddress(address))throw Error('Invalid address');
 const seen=new Map([...first,...last].map(t=>[`${t.chainId??1}:${t.hash}`,t]));
 const txs=[...seen.values()].sort((a,b)=>a.timestamp.localeCompare(b.timestamp)||Number(a.block)-Number(b.block));
 if(!txs.length)return null;
 const oldest=txs[0], newest=txs.at(-1), era=eraFor(oldest.year);
 if(!era)throw Error('Date outside archive scope');
 const chapters=ERAS.map(e=>({era:e,tx:txs.find(t=>t.year>=e.start&&t.year<=e.end),count:txs.filter(t=>t.year>=e.start&&t.year<=e.end).length}));
 return {address,oldest,newest,era,chapters,observedCount:txs.length,observedYears:new Set(txs.map(t=>t.year)).size,spanDays:Math.floor((new Date(newest.timestamp)-new Date(oldest.timestamp))/86400000),sampled:first.length>=LIMIT||last.length>=LIMIT,txs};
}
export async function fetchHistory(address,{signal,fetcher=fetch,chainId=1,key='',beforeRequest=async()=>{}}={}){
 if(!validAddress(address))throw Error('Enter a valid Ethereum address.');
 async function request(sort){await beforeRequest();if(signal?.aborted)throw new DOMException('Aborted','AbortError');const r=await fetcher(queryURL(address,sort,LIMIT,chainId,key),{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error(r.status===429?'The explorer is rate limited. Try again in a minute.':'The explorer is temporarily unavailable.');return extract(await r.json(),address,chainId);}
 const first=await request('asc');
 if(first.length<LIMIT)return summarize(first,[],address); // earliest page complete according to API
 try{const last=await request('desc');
 if(!last.length)throw Error('The explorer returned inconsistent data. Please retry.');
 return summarize(first,last,address);}catch(e){return {...summarize(first,[],address),latestUnavailable:true};}
}
export const formatDate = (timestamp,locale='en-US')=>new Intl.DateTimeFormat(locale,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(timestamp));

// Preserve an honest partial result if a provider is unavailable.
export function combineHistories(address, reports){
 const txs=reports.flatMap(r=>r.history?.txs??[]);
 const result=summarize(txs,[],address);
 if(!result)return null;
 return {...result,sampled:reports.some(r=>r.history?.sampled),partial:reports.some(r=>r.state==='error'||r.state==='key'||r.history?.latestUnavailable),reports,
  activeChains:reports.filter(r=>r.state==='ok').length,checkedChains:reports.filter(r=>['ok','empty'].includes(r.state)).length};
}
export async function fetchNetworks(address,{ids=CHAINS.filter(c=>!c.requiresKey).map(c=>c.id),key='',signal,fetcher=fetch,onProgress=()=>{},spacing=650,timeout=16000}={}){
 if(!validAddress(address))throw Error('Enter a valid EVM address.');
 const chains=[...new Set(ids)].map(chainFor).filter(Boolean);
 const reports=chains.map(chain=>({chain,state:chain.requiresKey&&!key?'key':'pending'}));
 onProgress(reports.slice());
 const slots=new Map();
 const waitForSlot=async(source)=>{
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  const now=Date.now(),start=Math.max(now,slots.get(source)||0);
  slots.set(source,start+spacing);
  if(start>now)await new Promise(r=>setTimeout(r,start-now));
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 };
 await Promise.all(reports.map(async (report)=>{
  if(report.state==='key')return;
  const {chain}=report;
  const local=new AbortController(),localSignal=local.signal;
  const abort=()=>local.abort();if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,timeout);
  try{
   const history=await fetchHistory(address,{signal:localSignal,fetcher,chainId:chain.id,key,beforeRequest:()=>waitForSlot(chain.source)});
   report.history=history;report.state=history?'ok':'empty';if(history?.latestUnavailable)report.message='Earliest sample verified; latest page unavailable';
  }catch(e){report.state='error';report.message=localSignal.aborted?'Request timed out':e instanceof TypeError?'Network unavailable':e.message;}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
  onProgress(reports.slice());
 }));
 if(signal?.aborted)throw new DOMException('Aborted','AbortError');
 return {reports,result:combineHistories(address,reports)};
}
