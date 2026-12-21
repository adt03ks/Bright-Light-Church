'use strict';
(() => {
 const db=window.supabase.createClient(window.BLC_SUPABASE_URL,window.BLC_SUPABASE_ANON_KEY);
 const form=document.getElementById('birthdayPreferenceForm');
 const status=document.getElementById('preferenceStatus');
 const btn=document.getElementById('saveBirthdayPreference');
 let owner=null,busy=false;
 const msg=s=>{status.textContent=s;};
 async function load(){
   form.hidden=true;owner=null;
   const {data,error}=await db.auth.getUser();
   if(error||!data?.user){msg('Sign in through the member portal, then return here.');return;}
   owner=data.user.id;
   const result=await db.rpc('blc_my_birthday_consent');
   if(result.error){msg('Unable to load your preference. A verified linked account is required.');return;}
   const p=result.data;
   form.elements.birthday_media_consent.value=p.choice===true?'yes':p.choice===false?'no':'';
   form.querySelector('[value="yes"]').disabled=p.eligible!==true;
   if(p.eligible!==true&&form.elements.birthday_media_consent.value==='yes')form.elements.birthday_media_consent.value='';
   form.hidden=false;
   msg(p.eligible!==true?'Public publication requires a recorded birthday and confirmed adult eligibility. A birth year is not required if staff confirm adult eligibility. You can still decline publication.':p.choice===null?'Choose your birthday media preference.':p.show_publicly?'Your current preference permits public publication.':'Your birthday is not enabled for public publication.');
 }
 form.addEventListener('submit',async ev=>{
   ev.preventDefault();if(busy||!owner)return;
   const choice=form.elements.birthday_media_consent.value;
   if(!['yes','no'].includes(choice))return;
   busy=true;btn.disabled=true;
   try{
     const {data,error}=await db.auth.getUser();
     if(error||data?.user?.id!==owner)throw Error('Your session changed. Sign in again.');
     const r=await db.rpc('blc_my_birthday_consent',{p_allow:choice==='yes'});
     if(r.error)throw r.error;
     await load();
     msg(choice==='yes'?'Preference saved. Your birthday may be publicly celebrated when eligible.':'Preference saved. Your birthday is excluded from the public calendar. Contact the church office to remove previously published posts or images.');
   }catch(e){msg(e.message||'Unable to save your preference.');}
   finally{busy=false;btn.disabled=false;}
 });
 db.auth.getSession().then(load).catch(()=>msg('Unable to verify your session.'));
})();