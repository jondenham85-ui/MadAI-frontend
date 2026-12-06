const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const config=fs.readFileSync(path.join(root,'supabase/config.toml'),'utf8');
const app=fs.readFileSync(path.join(root,'supabase/functions/madsi-api/app.mjs'),'utf8');

test('MADSI API gateway leaves public health and signed webhook routes reachable',()=>{
  assert.match(config,/\[functions\.madsi-api\][\s\S]*?verify_jwt\s*=\s*false/);
  const health=app.indexOf("if(path==='/health'&&req.method==='GET')");
  const webhook=app.indexOf("if(path==='/stripe/webhook'&&req.method==='POST')");
  const auth=app.indexOf("const authorization=req.headers.get('authorization')||''");
  assert.ok(health>=0&&webhook>=0&&auth>=0);
  assert.ok(health<auth&&webhook<auth);
});

test('customer API routes still enforce a valid Supabase bearer session in application code',()=>{
  const auth=app.indexOf("const authorization=req.headers.get('authorization')||''");
  assert.ok(auth>=0);
  assert.match(app.slice(auth,auth+900),/Authentication required/);
  assert.match(app.slice(auth,auth+1500),/db\.auth\.getUser/);
});
