import pathlib,subprocess,json,os,hashlib,urllib.request
backup=pathlib.Path('/opt/afrocodeurs/backups/pr102-20261030T051455Z')
inspect=json.loads(subprocess.check_output(['docker','inspect','awema-production-afro-web-1']))[0]
assert inspect['Config']['Image']=='afrocodeurs-web:pr102-268fc5c-20261030t051455z'
assert inspect['State']['Health']['Status']=='healthy'
code="const c=require('crypto');const e=c.createECDH('prime256v1');e.setPrivateKey(Buffer.from(process.env.VAPID_PRIVATE_KEY,'base64url'));const p=e.getPublicKey().toString('base64url');console.log(JSON.stringify({keyPairMatches:p===process.env.VAPID_PUBLIC_KEY,clientKeyMatches:p===process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY}))"
keys=json.loads(subprocess.check_output(['docker','exec','awema-production-afro-web-1','node','-e',code]))
assert all(keys.values())
health=json.load(urllib.request.urlopen('https://afrocodeurs.org/api/health',timeout=20))
assert health['status']=='ok'
checks=json.loads((backup/'verification.json').read_text())
assert checks['push']['deliveryVerified'] is True and checks['cleanup']['remaining']==0
dump=subprocess.check_output(['docker','exec','awema-production-afro-db-1','sh','-c','exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc'])
assert len(dump)>1000
subprocess.run(['docker','exec','-i','awema-production-afro-db-1','pg_restore','--list'],input=dump,stdout=subprocess.DEVNULL,check=True)
path=backup/'database-after-verification.dump'
fd=os.open(path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
with os.fdopen(fd,'wb') as stream: stream.write(dump)
record={'image':inspect['Config']['Image'],'health':health,'pushKeyChecks':keys,'testAccountsRemaining':0,'realPushDeliveryVerified':True,'postVerificationDumpSha256':hashlib.sha256(dump).hexdigest()}
(backup/'final-verification.json').write_text(json.dumps(record,indent=2))
os.chmod(backup/'final-verification.json',0o600)
print(json.dumps(record))
