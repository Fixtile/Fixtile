const CFG=window.FIXTILE_CONFIG||{},SKEY='fixtile.admin';
function configError(){
  if(!CFG.url||!CFG.key)return 'Not configured: add your Supabase URL and publishable key to assets/config.js.';
  let role='';try{role=JSON.parse(atob(CFG.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).role}catch(e){}
  if(role==='service_role'||CFG.key.startsWith('sb_secret_'))return 'STOP: config.js holds a SECRET key. Remove it and rotate that key in Supabase.';
}
const session=()=>{try{return JSON.parse(localStorage.getItem(SKEY))}catch(e){return null}};
async function call(path,{method='GET',body,token,headers={}}={}){
  const file=body instanceof Blob;
  const r=await fetch(CFG.url+path,{method,headers:{apikey:CFG.key,...(token&&{Authorization:'Bearer '+token}),...(body&&{'Content-Type':file?body.type:'application/json'}),...headers},body:body&&(file?body:JSON.stringify(body))});
  const text=await r.text();let data=null;try{data=JSON.parse(text)}catch(e){}
  if(!r.ok)throw new Error(data?.message||data?.msg||data?.error_description||'Request failed ('+r.status+')');
  return data;
}
const keep=d=>localStorage.setItem(SKEY,JSON.stringify({access:d.access_token,refresh:d.refresh_token,until:Date.now()+d.expires_in*1000}));
async function api(path,opts={}){
  let s=session();
  if(s&&Date.now()>s.until-60000){
    try{keep(await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh}}));s=session()}catch(e){s=null;localStorage.removeItem(SKEY)}
  }
  if(!s){location.replace('login.html');throw new Error('Please log in again')}
  return call(path,{...opts,token:s.access});
}
async function login(email,password){
  keep(await call('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}}));
  if(await api('/rest/v1/rpc/is_admin',{method:'POST',body:{}})!==true){await logout();throw new Error('This account is not an administrator')}
}
async function logout(){try{await call('/auth/v1/logout?scope=local',{method:'POST',token:session()?.access})}catch(e){}localStorage.removeItem(SKEY)}

