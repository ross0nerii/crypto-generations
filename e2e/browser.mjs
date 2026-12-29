// Uses Playwright installed only in CI. The browser test mocks the API so it is deterministic.
import {chromium} from 'playwright';import assert from 'node:assert/strict';
const base=process.env.TEST_URL||'http://127.0.0.1:8080';const address='0x'+'b'.repeat(40),other='0x'+'a'.repeat(40);
const tx={hash:'0x'+'1'.repeat(64),timeStamp:'1590969600',from:address,to:other,blockNumber:'10100000',isError:'0',txreceipt_status:'1'};
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});try{
 for(const viewport of [{width:1440,height:1000},{width:390,height:844},{width:320,height:740}]){
  const page=await browser.newPage({viewport,acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const domain of ['https://api.routescan.io/**','https://block-explorer-api.mainnet.zksync.io/**','https://api.etherscan.io/**']){
  await page.route(domain,route=>{const url=new URL(route.request().url());const failed=url.pathname.includes('/5000/');const row=url.pathname.includes('/43114/')?{...tx,timeStamp:'1640995200'}:tx;
   return route.fulfill({status:failed?503:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({status:'1',result:url.searchParams.get('address')===address?[row]:[]})});});
  }
  await page.goto(base);await page.locator('.chapter').last().waitFor();assert.equal(await page.locator('.chapter').count(),8);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'no horizontal page overflow');
  await page.locator('#address').fill(address);await page.locator('#scan').click();await page.locator('#result').waitFor({state:'visible'});assert.equal(await page.locator('#generation').innerText(),'Class of 2020');assert.equal(await page.locator('.personal-marker').count(),2);assert.equal(await page.locator('.chain-row').count(),4);assert.match(await page.locator('#scope').innerText(),/provisional/);
  const download=page.waitForEvent('download');await page.locator('#download').click();assert.equal((await download).suggestedFilename(),'crypto-generations-2020.png');
  await page.locator('#language').click();assert.equal(await page.locator('html').getAttribute('lang'),'ja');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Japanese no overflow');await page.locator('#language').click();
  await page.locator('#address').fill(other);await page.locator('#scan').click();await page.getByText('No activity confirmed.',{exact:false}).waitFor();assert.equal(await page.locator('#result').isVisible(),false);assert.equal(await page.locator('#download').isEnabled(),false);assert.deepEqual(errors,[]);await page.close();console.log(`${viewport.width}×${viewport.height}: UI pass`);
 }
}finally{await browser.close();}
