'use strict';
(()=>{
 const supported=['de','en','it'];
 let saved;
 try{saved=localStorage.getItem('sr7.language')}catch{}
 const lang=[new URLSearchParams(location.search).get('lang'),saved,globalThis.navigator?.language?.slice(0,2),'de'].find(x=>supported.includes(x));
 const t=(de,en,it)=>lang==='en'?en:lang==='it'?it:de;
 window.SR={lang,t};
 if(!document.documentElement)return;
 document.documentElement.lang=lang;
 const el=id=>document.getElementById(id);
 const picker=el('language');
 picker.value=lang;
 picker.onchange=()=>{
   const next=picker.value;
   if(!supported.includes(next))return;
   const dest=new URL(location.href);
   try{localStorage.setItem('sr7.language',next);dest.searchParams.delete('lang')}catch{dest.searchParams.set('lang',next)}
   location.replace(dest.href)
 };
 for(const [id,en,it] of [
  ['language','Language','Lingua'],['audio','Toggle sound','Attiva o disattiva audio'],['ranks','Leaderboard','Classifica'],
  ['help','How to play','Come si gioca'],['stadt','Open map','Apri mappa'],['pause','Pause','Pausa'],
  ['aufheulen','Rev the engine','Sgasa'],['art','Nino, Giulia and Totò at Terrazzo Belvedere','Nino, Giulia e Totò al Terrazzo Belvedere']
 ])if(lang!=='de')el(id).setAttribute('aria-label',t('',en,it));
 el('aufheulen').title=el('aufheulen').getAttribute('aria-label')+' (H)';
 for(const [id,en,it] of [
  ['chase','Chase focus','Focus inseguimento'],['stickhinweis','Drag to steer','Trascina per sterzare'],['laden','Loading …','Caricamento …'],
  ['freeLabel','Free ride','Giro libero'],['osm','OpenStreetMap contributors','Collaboratori di OpenStreetMap']
 ])if(lang!=='de')el(id).textContent=t('',en,it);
})();
