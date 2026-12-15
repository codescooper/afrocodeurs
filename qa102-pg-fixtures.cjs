const {Client}=require('pg');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const client=new Client({connectionString:process.env.DATABASE_URL});
const usernames=['qa102_20261030_0','qa102_20261030_1'];
(async()=>{
 await client.connect(); const mode=process.argv[2];
 if(mode==='config') {
  const subscriptionCount=Number((await client.query('SELECT COUNT(*) AS n FROM "PushSubscription"')).rows[0].n);
  console.log(JSON.stringify({vapidPublic:process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY||null,pushConfigured:Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY),subscriptionCount}));
 } else if(mode==='create') {
  const users=[]; await client.query('BEGIN');
  for(let i=0;i<2;i++){
   const result=await client.query('INSERT INTO "User" ("id","username","email","name","passwordHash","emailVerified","updatedAt") VALUES ($1,$2,$3,$4,$5,NOW(),NOW()) RETURNING "id","email","username"', ['qa102_'+randomUUID(),usernames[i],usernames[i]+'@example.test','TEST SECURITE PR102 '+i,fixtureInput.hash]);
   users.push(result.rows[0]);
  }
  await client.query('COMMIT');
  console.log(JSON.stringify({users,password:fixtureInput.password,vapidPublic:process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY||null,pushConfigured:Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY)}));
 } else if(mode==='reset-token') {
  const user=(await client.query('SELECT "email" FROM "User" WHERE "username"=$1',[usernames[0]])).rows[0];
  const token=randomBytes(32).toString('hex');
  await client.query('INSERT INTO "VerificationToken" ("identifier","token","expires") VALUES ($1,$2,$3)',['reset:'+user.email,token,new Date(Date.now()+300000)]);
  console.log(JSON.stringify({token}));
 } else if(mode==='inspect') {
  const users=(await client.query('SELECT "id","sessionVersion" FROM "User" WHERE "username"=ANY($1)',[usernames])).rows;
  const push=(await client.query('SELECT "endpoint" FROM "PushSubscription" WHERE "userId"=ANY($1)',[users.map(u=>u.id)])).rows;
  console.log(JSON.stringify({users,pushCount:push.length,pushHosts:push.map(s=>new URL(s.endpoint).hostname)}));
 } else if(mode==='cleanup') {
  const users=(await client.query('SELECT "id","email" FROM "User" WHERE "username"=ANY($1)',[usernames])).rows; const ids=users.map(u=>u.id);
  await client.query('BEGIN');
  await client.query('DELETE FROM "Conversation" c WHERE c."type"=\'DIRECT\' AND EXISTS (SELECT 1 FROM "ConversationMember" m WHERE m."conversationId"=c."id" AND m."userId"=ANY($1)) AND NOT EXISTS (SELECT 1 FROM "ConversationMember" m WHERE m."conversationId"=c."id" AND NOT (m."userId"=ANY($1)))',[ids]);
  await client.query('DELETE FROM "AuditLog" WHERE "actorId"=ANY($1)',[ids]);
  await client.query('DELETE FROM "VerificationToken" WHERE "identifier"=ANY($1)',[users.map(u=>'reset:'+u.email)]);
  const table=(await client.query('SELECT to_regclass(\'"AuthRateLimit"\') AS name')).rows[0].name;
  if(table)await client.query('DELETE FROM "AuthRateLimit" WHERE "key"=ANY($1)',[users.map(u=>createHash('sha256').update(u.email.toLowerCase()).digest('hex'))]);
  await client.query('DELETE FROM "User" WHERE "id"=ANY($1)',[ids]); await client.query('COMMIT');
  console.log(JSON.stringify({removed:ids.length,remaining:Number((await client.query('SELECT COUNT(*) AS n FROM "User" WHERE "username"=ANY($1)',[usernames])).rows[0].n)}));
 } else throw Error('Unknown QA mode');
})().catch(async e=>{await client.query('ROLLBACK').catch(()=>{});console.error(e.message);process.exitCode=1}).finally(()=>client.end());
