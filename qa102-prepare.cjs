const {execFileSync}=require('node:child_process');
const {readFileSync,writeFileSync}=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE);
const assert=require('node:assert/strict');
(async()=>{
 const password=require('node:crypto').randomUUID()+'Aa1!';
 const hash=await require('bcryptjs').hash(password,12);
 const source='const fixtureInput='+JSON.stringify({password,hash})+';\n'+readFileSync(__dirname+'/qa102-pg-fixtures.cjs','utf8');
 const command='sudo -n docker exec -i awema-production-afro-web-1 node - create';
 const data=JSON.parse(execFileSync('ssh',['-o','BatchMode=yes','kvm4',command],{input:source,encoding:'utf8'}));
 writeFileSync('E:/Awema-Temp/BEJ/qa102-fixtures.json',JSON.stringify(data),{mode:0o600});
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 try{
  const context=await browser.newContext(); const page=await context.newPage(); page.setDefaultTimeout(45000);
  await page.goto('https://afrocodeurs.org/login'); await page.locator('[name=email]').fill(data.users[0].email); await page.locator('[name=password]').fill(data.password);
  await page.getByRole('button',{name:'Se connecter',exact:true}).click(); await page.waitForURL('**/dashboard');
  const session=await (await context.request.get('https://afrocodeurs.org/api/auth/session')).json(); assert.equal(session.user.id,data.users[0].id);
  await context.storageState({path:'E:/Awema-Temp/BEJ/qa102-legacy-state.json'});
  const image=execFileSync('ssh',['-o','BatchMode=yes','kvm4',"sudo -n docker inspect --format '{{.Config.Image}}' awema-production-afro-web-1"],{encoding:'utf8'}).trim();
  console.log(JSON.stringify({fixturesCreated:data.users.length,pushConfigured:data.pushConfigured,legacySessionCapturedOn:image}));
 } finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1});
