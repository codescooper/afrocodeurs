const {execFileSync}=require('node:child_process');
const {readFileSync,writeFileSync}=require('node:fs');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const origin='https://afrocodeurs.org';
const data=JSON.parse(readFileSync('E:/Awema-Temp/BEJ/qa102-fixtures.json','utf8'));
const source=readFileSync(__dirname+'/qa102-pg-fixtures.cjs','utf8');
const results={checks:[],push:{},cleanup:null};
function fixture(mode){return JSON.parse(execFileSync('ssh',['-o','BatchMode=yes','kvm4','sudo -n docker exec -i awema-production-afro-web-1 node - '+mode],{input:source,encoding:'utf8'}));}
function pass(text){results.checks.push(text);console.log('PASS '+text);}
async function session(ctx){return (await (await ctx.request.get(origin+'/api/auth/session')).json())??{};}
async function apiLogin(ctx,email,password){
 const csrf=await (await ctx.request.get(origin+'/api/auth/csrf')).json();
 await ctx.request.post(origin+'/api/auth/callback/credentials',{form:{email,password,csrfToken:csrf.csrfToken,callbackUrl:origin+'/dashboard'},headers:{'X-Auth-Return-Redirect':'1'}});
 return session(ctx);
}
(async()=>{
 let browser;const contexts=[];
 try {
  browser=await chromium.launch({headless:true,channel:'chrome',ignoreDefaultArgs:['--disable-background-networking']});
  async function context(options={}){const ctx=await browser.newContext(options);contexts.push(ctx);return ctx;}
  const legacy=await context({storageState:'E:/Awema-Temp/BEJ/qa102-legacy-state.json'});
  assert.equal((await session(legacy)).user,undefined);pass('pre-deployment legacy session rejected');
  const first=await context(),second=await context();const page=await first.newPage();page.setDefaultTimeout(45000);
  await page.goto(origin+'/login');await page.locator('[name=email]').fill(data.users[0].email);await page.locator('[name=password]').fill(data.password);
  await page.getByRole('button',{name:'Se connecter',exact:true}).click();await page.waitForURL('**/dashboard');
  assert.equal((await session(first)).user.id,data.users[0].id);
  assert.equal((await apiLogin(second,data.users[0].email,data.password)).user.id,data.users[0].id);pass('login form and direct Auth.js login create valid independent sessions');
  const token=fixture('reset-token').token;const anonymous=await context();const reset=await anonymous.newPage();reset.setDefaultTimeout(45000);
  const nextPassword=randomUUID()+'Aa1!',finalPassword=randomUUID()+'Aa1!';
  await reset.goto(origin+'/reset-password?token='+token);await reset.locator('[name=password]').fill(nextPassword);
  await reset.getByRole('button',{name:'Réinitialiser le mot de passe',exact:true}).click();await reset.getByText('Mot de passe réinitialisé.',{exact:false}).waitFor();
  assert.equal((await session(first)).user,undefined);assert.equal((await session(second)).user,undefined);
  assert.equal(fixture('inspect').users.find(u=>u.id===data.users[0].id).sessionVersion,1);pass('password reset revokes both old real session cookies');
  assert.equal((await apiLogin(first,data.users[0].email,data.password)).user,undefined);
  assert.equal((await apiLogin(first,data.users[0].email,nextPassword)).user.id,data.users[0].id);
  assert.equal((await apiLogin(second,data.users[0].email,nextPassword)).user.id,data.users[0].id);pass('old password rejected and new password accepted');
  await reset.goto(origin+'/reset-password?token='+token);await reset.locator('[name=password]').fill(finalPassword);
  await reset.getByRole('button',{name:'Réinitialiser le mot de passe',exact:true}).click();await reset.getByText('Lien invalide ou expiré.',{exact:false}).waitFor();pass('reset token cannot be reused');
  await page.goto(origin+'/dashboard/settings');await page.locator('[name=currentPassword]').fill(nextPassword);await page.locator('[name=newPassword]').fill(finalPassword);
  await page.getByRole('button',{name:'Changer le mot de passe',exact:true}).click();await page.waitForURL('**/login?passwordChanged=1');
  await page.getByRole('status').filter({hasText:'Mot de passe mis à jour'}).waitFor();assert.equal((await session(second)).user,undefined);
  assert.equal(fixture('inspect').users.find(u=>u.id===data.users[0].id).sessionVersion,2);pass('settings password change signs out this browser and revokes the other session');
  assert.equal((await apiLogin(first,data.users[0].email,finalPassword)).user.id,data.users[0].id);
  const rejected=await first.request.post(origin+'/api/push/subscribe',{data:{endpoint:'https://127.0.0.1:8443/internal',keys:{p256dh:'x',auth:'x'}}});assert.equal(rejected.status(),400);pass('unsafe push endpoint rejected over authenticated HTTP');
  const config=fixture('config');assert.equal(config.pushConfigured,true);assert.ok(config.vapidPublic);pass('VAPID runtime configuration enabled');

  const profile='E:/Awema-Temp/BEJ/qa102-push-profile-'+randomUUID();
  const recipient=await chromium.launchPersistentContext(profile,{headless:true,channel:'chrome',ignoreDefaultArgs:['--disable-background-networking']});contexts.push(recipient);results.push.profile=profile;
  await recipient.grantPermissions(['notifications'],{origin});
  assert.equal((await apiLogin(recipient,data.users[1].email,data.password)).user.id,data.users[1].id);
  const pushPage=await recipient.newPage();pushPage.setDefaultTimeout(45000);await pushPage.goto(origin+'/dashboard/notifications');
  await pushPage.evaluate(()=>{const subscribe=PushManager.prototype.subscribe;PushManager.prototype.subscribe=async function(...args){try{return await subscribe.apply(this,args);}catch(error){window.__qaPushError={name:error.name,message:error.message};throw error;}};});
  await pushPage.getByRole('button',{name:'Activer les notifications push',exact:true}).click();
  try {await pushPage.waitForFunction(()=>document.body.textContent.includes('Activées sur cet appareil')||document.body.textContent.includes("Impossible d'activer les notifications push")||document.body.textContent.includes('Service push indisponible'),{},{timeout:45000});}
  catch {results.push.browserProvisioning='timeout';}
  results.push.browserError=await pushPage.evaluate(()=>window.__qaPushError??null);
  const subscribed=await pushPage.getByText('Activées sur cet appareil',{exact:false}).count();
  if(!subscribed){results.push.deliveryVerified=false;console.log('PUSH_BROWSER_UNAVAILABLE '+JSON.stringify(results.push));return;}
  const state=fixture('inspect');assert.equal(state.pushCount,1);pass('real browser subscription accepted and stored for the dedicated recipient');
  const worker=recipient.serviceWorkers().find(w=>w.url().endsWith('/sw.js'));assert.ok(worker);
  await worker.evaluate(()=>{self.__qaPushMessages=[];self.addEventListener('push',event=>{try{self.__qaPushMessages.push(event.data.json());}catch{}});});
  const conversation=await (await first.request.post(origin+'/api/messages/direct',{data:{recipientId:data.users[1].id}})).json();assert.ok(conversation.conversation?.id);
  const marker='TEST SECURITE PR102 '+randomUUID().slice(0,8);
  const sent=await first.request.post(origin+'/api/messages/'+conversation.conversation.id,{data:{body:marker}});assert.equal(sent.status(),201);
  const received=await (await recipient.request.get(origin+'/api/messages/'+conversation.conversation.id)).json();assert.ok(received.messages.some(m=>m.body===marker));
  const notices=await (await recipient.request.get(origin+'/api/notifications')).json();assert.ok(notices.notifications.some(n=>n.body.includes(marker)));pass('test message and in-app notification received only by dedicated test account');
  let delivered=false;for(let i=0;i<20;i++){if(await worker.evaluate(marker=>self.__qaPushMessages.some(m=>m.body?.includes(marker)),marker)){delivered=true;break;}await pushPage.waitForTimeout(1500);}
  results.push.deliveryVerified=delivered;
  if(delivered)pass('real encrypted Web Push received by the production service worker');else console.log('PUSH_DELIVERY_NOT_OBSERVED');
  await pushPage.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){await fetch('/api/push/unsubscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});await sub.unsubscribe();}for(const n of await reg.getNotifications())n.close();});
 } finally {
  for(const ctx of contexts)await ctx.close().catch(()=>{});if(browser)await browser.close();
  results.cleanup=fixture('cleanup');assert.equal(results.cleanup.remaining,0);
  writeFileSync('E:/Awema-Temp/BEJ/qa102-results.json',JSON.stringify(results,null,2));console.log('CLEANUP '+JSON.stringify(results.cleanup));
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1});
