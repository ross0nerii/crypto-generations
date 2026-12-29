import test from 'node:test';import assert from 'node:assert/strict';import {validAddress,queryURL,extract,summarize,fetchHistory,SAMPLE_ADDRESS,LIMIT} from '../docs/core.mjs';import {ERAS,eraFor} from '../docs/eras.mjs';
const addr=SAMPLE_ADDRESS.toLowerCase(),other='0x'+'b'.repeat(40);const hash=n=>'0x'+n.toString(16).padStart(64,'0');
function raw(n,date,from=other,to=addr){return {hash:hash(n),timeStamp:String(new Date(date).getTime()/1000),from,to,blockNumber:String(n),isError:'0',txreceipt_status:'1'};}
const payload=result=>({status:'1',result});const rows=[raw(1,'2017-12-01T00:00:00Z'),raw(2,'2020-06-01T00:00:00Z',addr,other),raw(3,'2024-01-03T00:00:00Z')];
test('validates addresses and rejects URL injection',()=>{assert.equal(validAddress(addr),true);assert.equal(validAddress(addr+'&sort=desc'),false);assert.throws(()=>queryURL('abc','asc'));assert.throws(()=>queryURL(addr,'random'));});
test('ascending request is Ethereum normal transaction API',()=>{let u=new URL(queryURL(addr,'asc'));assert.match(u.pathname,/mainnet\/evm\/1/);assert.equal(u.searchParams.get('sort'),'asc');assert.equal(u.searchParams.get('action'),'txlist');assert.equal(u.searchParams.get('offset'),String(LIMIT));});
test('classifies year boundaries',()=>{assert.equal(ERAS.length,8);for(let y=2015;y<=2026;y++)assert.ok(eraFor(y));assert.equal(eraFor(2020).badge,'DeFi Summer Veteran');});
test('extract checks actual address and hash',()=>{assert.equal(extract(payload(rows),addr)[1].direction,'out');assert.throws(()=>extract(payload([raw(1,'2020-01-01',other,other)]),addr));assert.throws(()=>extract(payload([{...rows[0],hash:'javascript:alert(1)'}]),addr));});
test('detects no history separately from API errors',()=>{assert.deepEqual(extract({status:'0',message:'No transactions found',result:[]},addr),[]);assert.throws(()=>extract({status:'0',message:'NOTOK',result:'rate limited'},addr));});
test('deduplicates and sorts, only marks years with records',()=>{let x=summarize(extract(payload(rows),addr),extract(payload([rows[2]]),addr),addr);assert.equal(x.oldest.year,2017);assert.equal(x.newest.year,2024);assert.equal(x.observedCount,3);assert.equal(x.observedYears,3);assert.equal(x.chapters.find(r=>r.era.start===2022).tx,undefined);});
test('empty ledger no invented passport',()=>assert.equal(summarize([],[],addr),null));
test('failed tx still dated but explicitly flagged',()=>{let tx=extract(payload([{...rows[0],isError:'1'}]),addr)[0];assert.equal(tx.failed,true);});
test('small address requests one page',async()=>{let calls=0;let x=await fetchHistory(addr,{fetcher:async()=>{calls++;return {ok:true,json:async()=>payload(rows)};}});assert.equal(calls,1);assert.equal(x.observedCount,3);assert.equal(x.sampled,false);});
test('busy address requests recent sample and marks partial coverage',async()=>{const early=Array.from({length:100},(_,i)=>raw(i+1,'2017-12-01T00:00:00Z'));let calls=[];let x=await fetchHistory(addr,{fetcher:async(url)=>{const s=new URL(url).searchParams.get('sort');calls.push(s);return{ok:true,json:async()=>payload(s==='asc'?early:[raw(1000,'2026-01-01T00:00:00Z')])};}});assert.deepEqual(calls,['asc','desc']);assert.equal(x.observedCount,101);assert.equal(x.sampled,true);});
test('rate limit not a zero result',async()=>{await assert.rejects(fetchHistory(addr,{fetcher:async()=>({ok:false,status:429})}),/rate limited/);});

import {CHAINS,chainFor,txLink,fetchNetworks,combineHistories} from '../docs/core.mjs';
test('selected chain determines API, links and optional key',()=>{
 assert.equal(CHAINS.length,9);assert.match(queryURL(addr,'asc',1,43114),/evm\/43114/);
 assert.equal(new URL(queryURL(addr,'asc',1,324)).hostname,'block-explorer-api.mainnet.zksync.io');
 assert.throws(()=>queryURL(addr,'asc',1,8453),/key required/);
 assert.equal(new URL(queryURL(addr,'asc',1,8453,'test-key')).searchParams.get('chainid'),'8453');
 assert.equal(txLink({chainId:8453,hash:hash(1)}),'https://basescan.org/tx/'+hash(1));
});
test('network scan dates across chains, preserves duplicate hashes on distinct chains, and distinguishes errors',async()=>{
 const r=await fetchNetworks(addr,{ids:[1,43114,5000,324,8453],spacing:0,fetcher:async url=>{
  if(url.includes('5000'))return {ok:false,status:503};
  if(url.includes('43114'))return {ok:true,json:async()=>payload([raw(1,'2021-01-01')])};
  if(url.includes('zksync'))return {ok:true,json:async()=>payload([])};
  return {ok:true,json:async()=>payload([raw(1,'2017-01-01')])};
 }});
 assert.deepEqual(r.reports.map(x=>x.state),['ok','ok','error','empty','key']);
 assert.equal(r.result.oldest.year,2017);assert.equal(r.result.observedCount,2);assert.equal(r.result.activeChains,2);assert.equal(r.result.partial,true);
});
test('all no-history returns null, never a fictional passport',async()=>{
 const r=await fetchNetworks(addr,{ids:[1,324],spacing:0,fetcher:async()=>({ok:true,json:async()=>payload([])})});
 assert.equal(r.result,null);assert.deepEqual(r.reports.map(x=>x.state),['empty','empty']);
});
test('missing latest page preserves first evidence and flags partial scan',async()=>{
 const early=Array.from({length:100},(_,i)=>raw(i+1,'2017-12-01T00:00:00Z'));
 const r=await fetchNetworks(addr,{ids:[1],spacing:0,fetcher:async url=>url.includes('sort=asc')?{ok:true,json:async()=>payload(early)}:{ok:false,status:503}});
 assert.equal(r.result.oldest.year,2017);assert.equal(r.result.partial,true);
});

test('local timeout on latest page preserves verified earliest rows',async()=>{
 const early=Array.from({length:100},(_,i)=>raw(i+1,'2017-12-01T00:00:00Z'));
 const r=await fetchNetworks(addr,{ids:[1],spacing:0,timeout:30,fetcher:async(url,{signal})=>{
  if(url.includes('sort=asc'))return {ok:true,json:async()=>payload(early)};
  return new Promise((resolve,reject)=>{if(signal.aborted)reject(new DOMException('Aborted','AbortError'));else signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')),{once:true});});
 }});
 assert.equal(r.result.oldest.year,2017);assert.equal(r.result.observedCount,100);assert.equal(r.result.partial,true);assert.equal(r.reports[0].state,'ok');assert.equal(r.reports[0].history.latestUnavailable,true);
});
test('explicit cancellation still cancels the entire network scan',async()=>{
 const controller=new AbortController();const early=Array.from({length:100},(_,i)=>raw(i+1,'2017-12-01T00:00:00Z'));
 await assert.rejects(fetchNetworks(addr,{ids:[1],spacing:0,signal:controller.signal,fetcher:async url=>{
  if(url.includes('sort=asc'))return {ok:true,json:async()=>payload(early)};
  controller.abort();throw new DOMException('Aborted','AbortError');
 }}),{name:'AbortError'});
});
