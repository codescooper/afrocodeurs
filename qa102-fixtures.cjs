const {PrismaClient}=require('@prisma/client');
const {PrismaPg}=require('@prisma/adapter-pg');
const bcrypt=require('bcryptjs');
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
const prefix='qa102_20261030_';
(async()=>{
 const mode=process.argv[2];
 if(mode==='create') {
  const password=randomUUID()+'Aa1!'; const hash=await bcrypt.hash(password,12); const users=[];
  for(let i=0;i<2;i++)users.push(await db.user.create({data:{username:prefix+i,email:prefix+i+'@example.test',name:'TEST SECURITE PR102 '+i,passwordHash:hash,emailVerified:new Date()},select:{id:true,email:true,username:true}}));
  console.log(JSON.stringify({users,password,vapidPublic:process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY||null,pushConfigured:Boolean(process.env.VAPID_PUBLIC_KEY&&process.env.VAPID_PRIVATE_KEY)}));
 } else if(mode==='reset-token') {
  const user=await db.user.findUniqueOrThrow({where:{username:prefix+'0'},select:{email:true}});
  const token=randomBytes(32).toString('hex');
  await db.verificationToken.create({data:{token,identifier:'reset:'+user.email,expires:new Date(Date.now()+300000)}});
  console.log(JSON.stringify({token}));
 } else if(mode==='inspect') {
  const users=await db.user.findMany({where:{username:{startsWith:prefix}},select:{id:true,sessionVersion:true}});
  const push=await db.pushSubscription.findMany({where:{userId:{in:users.map(u=>u.id)}},select:{endpoint:true}});
  console.log(JSON.stringify({users,pushCount:push.length,pushHosts:push.map(s=>new URL(s.endpoint).hostname)}));
 } else if(mode==='cleanup') {
  const users=await db.user.findMany({where:{username:{startsWith:prefix}},select:{id:true,email:true}});
  const ids=users.map(u=>u.id); const conv=await db.conversation.findMany({where:{members:{some:{userId:{in:ids}}}},include:{members:{select:{userId:true}}}});
  for(const c of conv) if(c.members.every(m=>ids.includes(m.userId))) await db.conversation.delete({where:{id:c.id}});
  await db.auditLog.deleteMany({where:{actorId:{in:ids}}});
  await db.verificationToken.deleteMany({where:{identifier:{in:users.map(u=>'reset:'+u.email)}}});
  await db.authRateLimit.deleteMany({where:{key:{in:users.map(u=>createHash('sha256').update(u.email.toLowerCase()).digest('hex'))}}});
  await db.user.deleteMany({where:{id:{in:ids}}});
  console.log(JSON.stringify({removed:ids.length,remaining:await db.user.count({where:{username:{startsWith:prefix}}})}));
 } else throw Error('Unknown QA mode');
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.$disconnect());
