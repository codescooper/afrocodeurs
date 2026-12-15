const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async () => {
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://afrocodeurs.org/constellation',{waitUntil:'networkidle'});
  const links=page.locator('[data-venture-link]');
  const count=await links.count();
  console.log('Public ventures:',count);
  if(!count) throw new Error('No public ventures found');
  const slug=await links.first().getAttribute('data-venture-link');
  await links.first().click();
  const dialog=page.getByRole('dialog');
  await dialog.waitFor();
  const background=await dialog.evaluate(e=>getComputedStyle(e).backgroundColor);
  if(background==='rgba(0, 0, 0, 0)') throw new Error('Transparent dialog');
  console.log('Mobile overlay opaque:',background);
  await dialog.getByRole('button',{name:'Fermer',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  await page.goto('https://afrocodeurs.org/constellation/'+slug,{waitUntil:'networkidle'});
  const title=await page.locator('h1').first().innerText();
  console.log('Detail:',title);
  const token=title.split(/\s+/).find(x=>x.length>3)||title;
  for(const path of ['/constellation?q=','/search?q=']) {
   const response=await page.goto('https://afrocodeurs.org'+path+encodeURIComponent(token),{waitUntil:'networkidle'});
   if(response.status()!==200) throw new Error('Search HTTP '+response.status());
   if(!await page.locator('a[href="/constellation/'+slug+'"]').count() && !await page.locator('[data-venture-link="'+slug+'"]').count()) throw new Error('Missing search result '+path);
   console.log('Search OK:',path,token);
  }
  console.log('Client errors:',errors);
  if(errors.length) throw new Error('Client exceptions');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
