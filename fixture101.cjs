const {PrismaClient}=require('@prisma/client');
const {PrismaPg}=require('@prisma/adapter-pg');
const bcrypt=require('bcryptjs');
const {randomUUID}=require('crypto');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
(async()=>{
 const prefix='qa101_20261028_';
 if(process.argv.includes('inspect')) {
  const venture=await db.communityVenture.findUnique({where:{slug:'qa101-20261028'},select:{name:true,needs:true,pendingChanges:true,revision:true,status:true}});
  const collaborations=await db.ventureCollaboration.findMany({where:{venture:{slug:'qa101-20261028'}},select:{status:true,revision:true,history:true,message:true}});
  console.log(JSON.stringify({venture,collaborations}));return;
 }
 if(process.argv.includes('cleanup')) {
  const users=await db.user.findMany({where:{username:{startsWith:prefix}},select:{id:true}});
  const ids=users.map(x=>x.id);
  await db.auditLog.deleteMany({where:{actorId:{in:ids}}});
  await db.user.deleteMany({where:{id:{in:ids}}});
  console.log(JSON.stringify({cleaned:ids.length}));return;
 }
 const password=randomUUID()+'Aa1!';
 const hash=await bcrypt.hash(password,12);
 const users=[];
 for(let i=0;i<2;i++)users.push(await db.user.create({data:{username:prefix+i,email:prefix+i+'@example.test',name:'TEST TEMPORAIRE PR101 '+i,passwordHash:hash,emailVerified:new Date(),role:'USER'},select:{id:true,email:true}}));
 const venture=await db.communityVenture.create({data:{ownerId:users[0].id,name:'TEST TEMPORAIRE PR101',slug:'qa101-20261028',summary:'Fiche temporaire de recette, supprimée après les vérifications.',description:'Cette fiche temporaire de recette vérifie les modifications de présentation et les collaborations entre deux comptes de test dédiés. Elle sera supprimée dès la fin des contrôles.',country:'CI',sector:'SERVICES',websiteUrl:'https://example.org',needs:['tests'],status:'PUBLISHED',searchText:'test temporaire pr101 tests'},select:{id:true,slug:true}});
 console.log(JSON.stringify({users,password,venture}));
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.$disconnect());
