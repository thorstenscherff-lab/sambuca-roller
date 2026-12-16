'use strict';
(()=>{
 const cfg=window.SCOOTER_BOARD||{};
 const url=String(cfg.url||'').trim().replace(/\/+$/,'');
 const key=String(cfg.publicKey||'').trim();
 const enabled=/^https:\/\/[a-z\d-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(key);
 const invalid=!enabled&&!!(key||url);
 const clean=name=>name.normalize('NFC').trim().replace(/\s+/gu,' ');
 const valid=name=>/^[A-Za-z0-9À-ÖØ-öø-ÿĀ-ž ._’'-]{2,24}$/u.test(name)&&/[A-Za-z0-9À-ÖØ-öø-ÿĀ-ž]/u.test(name);
 async function rpc(action,body){
  if(!enabled)throw Error('offline');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{
   const res=await fetch(url+'/rest/v1/rpc/sr_'+action,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'omit'});
   if(!res.ok)throw Error('unavailable');
   return await res.json()
  }finally{clearTimeout(timer)}
 }
 function begin(version){
  const token=enabled?rpc('start',{p_version:version}).catch(()=>null):null;
  return async(row)=>{
   const id=await token;
   if(!id)throw Error('no_run');
   if(await rpc('submit',{p_run:id,p_name:row.name,p_score:row.score,p_duration_ms:row.duration,p_deliveries:row.done,p_earned:row.cash})!==true)throw Error('not_saved')
  }
 }
 async function top(){
  const rows=await rpc('top',{});
  if(!Array.isArray(rows))throw Error('unavailable');
  return rows.filter(o=>typeof o.player_name==='string'&&Number.isInteger(o.score)).slice(0,10)
 }
 window.Scores={begin,valid,clean,enabled,invalid,top};
})();
