import {ERAS,eraFor} from './eras.mjs';
export const API='https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api';
export const EXPLORER='https://etherscan.io';
export const SAMPLE_ADDRESS='0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
export const LIMIT=100;
export const validAddress = value => /^0x[0-9a-f]{40}$/i.test(String(value).trim());
export function queryURL(address,sort,offset=LIMIT){
 if(!validAddress(address)||!['asc','desc'].includes(sort)||!Number.isInteger(offset)||offset<1||offset>LIMIT) throw Error('Invalid query');
 const q=new URLSearchParams({module:'account',action:'txlist',address:address.toLowerCase(),startblock:'0',endblock:'99999999',page:'1',offset:String(offset),sort});
 return `${API}?${q}`;
}
export function extract(payload,address){
 if(payload?.status==='0'&&Array.isArray(payload.result)&&payload.result.length===0&&/no (transactions|records)/i.test(payload.message||''))return [];
 if(payload?.status!=='1'||!Array.isArray(payload.result))throw Error('The data provider could not complete this request. Try again shortly.');
 const a=address.toLowerCase();
 return payload.result.map(tx=>{
  const ts=Number(tx.timeStamp), timestamp=new Date(ts*1000), from=String(tx.from||'').toLowerCase(), to=String(tx.to||'').toLowerCase();
  if(!/^0x[0-9a-f]{64}$/i.test(tx.hash)||!Number.isFinite(ts)||ts<1438214400||ts>Date.now()/1000+86400||![from,to].includes(a))throw Error('Unexpected transaction data. Please retry.');
  return {hash:tx.hash.toLowerCase(),timestamp:timestamp.toISOString(),year:timestamp.getUTCFullYear(),from,to,block:String(tx.blockNumber),direction:from===a?'out':'in',failed:tx.isError==='1'||tx.txreceipt_status==='0'};
 });
}
export function summarize(first,last,address){
 if(!validAddress(address))throw Error('Invalid address');
 const seen=new Map([...first,...last].map(t=>[t.hash,t]));
 const txs=[...seen.values()].sort((a,b)=>a.timestamp.localeCompare(b.timestamp)||Number(a.block)-Number(b.block));
 if(!txs.length)return null;
 const oldest=txs[0], newest=txs.at(-1), era=eraFor(oldest.year);
 if(!era)throw Error('Date outside archive scope');
 const chapters=ERAS.map(e=>({era:e,tx:txs.find(t=>t.year>=e.start&&t.year<=e.end),count:txs.filter(t=>t.year>=e.start&&t.year<=e.end).length}));
 return {address,oldest,newest,era,chapters,observedCount:txs.length,observedYears:new Set(txs.map(t=>t.year)).size,spanDays:Math.floor((new Date(newest.timestamp)-new Date(oldest.timestamp))/86400000),sampled:first.length>=LIMIT||last.length>=LIMIT,txs};
}
export async function fetchHistory(address,{signal,fetcher=fetch}={}){
 if(!validAddress(address))throw Error('Enter a valid Ethereum address.');
 async function request(sort){const r=await fetcher(queryURL(address,sort),{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error(r.status===429?'The explorer is rate limited. Try again in a minute.':'The explorer is temporarily unavailable.');return extract(await r.json(),address);}
 const first=await request('asc');
 if(first.length<LIMIT)return summarize(first,[],address); // earliest page complete according to API
 const last=await request('desc');
 if(!last.length)throw Error('The explorer returned inconsistent data. Please retry.');
 return summarize(first,last,address);
}
export const formatDate = (timestamp,locale='en-US')=>new Intl.DateTimeFormat(locale,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(timestamp));
