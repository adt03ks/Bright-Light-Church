'use strict';
(() => {
 const db=window.supabase.createClient(window.BLC_SUPABASE_URL,window.BLC_SUPABASE_ANON_KEY);
 const el=id=>document.getElementById(id),form=el('activationForm');
 const fields=['honorific','preferred_name','first_name','middle_name','last_name','date_of_birth','anniversary_date','phone','home_phone','street_address','city','state','postal_code','spouse_name_text'];
 let profile=null, owner=null, busy=false;
 const message=s=>{el('activationStatus').textContent=s;};
 async function request(body){
  const {data,error}=await db.functions.invoke('member-activation',{body});
  if(error){let detail;try{detail=await error.context?.json();}catch{}throw new Error(detail?.error||error.message||'Activation request failed');}
  if(data?.error)throw new Error(data.error);return data;
 }
 async function load(){
  form.hidden=true;el('activationHelp').hidden=true;profile=null;owner=null;
  try{
   const {data,error}=await db.auth.getUser();if(error||!data?.user)throw new Error('Please open the secure link from your invitation email.');
   const result=await request({action:'preview'});
   const p=result.profile;if(!p)throw new Error('No active invitation found.');
   owner=data.user.id;profile=p;
   fields.forEach(f=>{form.elements[f].value=p[f]??'';});
   form.elements.mobile_unavailable.checked=!!p.mobile_unavailable;
   form.elements.phone.disabled=!!p.mobile_unavailable;
   el('activationEmail').value=p.email;el('activationHousehold').value=p.household_name_text||'Managed by the church office';
   el('activationMemberId').textContent='Member ID: BLC-'+String(p.member_number).padStart(6,'0');
   el('activationMembershipStatus').textContent='Membership: '+p.membership_status;
   form.elements.password.value='';form.elements.confirm_password.value='';el('confirmProfile').checked=false;form.elements.birthday_media_consent.value=p.birthday_media_consent===true?'yes':p.birthday_media_consent===false?'no':'';
   message('Your invitation has been verified. Please review your profile.');form.hidden=false;
  }catch(e){message(e.message);el('activationHelp').hidden=false;}
 }
 form.elements.mobile_unavailable.addEventListener('change',()=>{if(form.elements.mobile_unavailable.checked)form.elements.phone.value='';form.elements.phone.disabled=form.elements.mobile_unavailable.checked;});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!profile)return;const pw=form.elements.password.value;const choice=form.elements.birthday_media_consent.value;if(!['yes','no'].includes(choice)){message('Choose Yes or No for birthday media.');return;}
  if(pw.length<12||pw!==form.elements.confirm_password.value){message('Use at least 12 characters and make sure both passwords match.');return;}
  if(!el('confirmProfile').checked)return;
  busy=true;el('completeActivation').disabled=true;
  let passwordSaved=false;
  try{
   const {data,error}=await db.auth.getUser();if(error||data?.user?.id!==owner)throw new Error('Your session changed. Reopen the invitation.');
   // Recheck authorization before touching the password; server revalidates at finalization too.
   const current=await request({action:'preview'});if(current.profile.updated_at!==profile.updated_at)throw new Error('The profile has changed. Reload and review the current information.');
   if(choice==='yes'){const dob=form.elements.date_of_birth.value;const now=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=t=>Number(now.find(x=>x.type===t).value);const [y,m,d]=(dob||'').split('-').map(Number);let age=part('year')-y-((part('month')<m||(part('month')===m&&part('day')<d))?1:0);if(!dob||!Number.isFinite(age)||age<18)throw new Error('To select Yes, enter an adult birthdate; otherwise choose No or contact the church office.');}
   const updated=await db.auth.updateUser({password:pw});if(updated.error)throw updated.error;
   passwordSaved=true;
   const payload={};fields.forEach(f=>{payload[f]=form.elements[f].value.trim();});payload.mobile_unavailable=form.elements.mobile_unavailable.checked;
   const done=await request({action:'complete',profile:payload,updated_at:profile.updated_at,birthday_media_consent:choice==='yes'});if(!done.profile?.completed)throw new Error('Account linking could not be confirmed.');
   form.reset();form.hidden=true;message('Your membership account is activated. Opening your member portal…');location.replace('portal.html');
  }catch(e){message((passwordSaved?'Your password was saved, but membership linking is not complete. ':'')+e.message);}
  finally{busy=false;el('completeActivation').disabled=false;}
 });
 el('retryActivation').addEventListener('click',load);
 // getSession waits for the SDK to process the authentication redirect.
 db.auth.getSession().then(load).catch(()=>{message('Unable to verify your invitation.');el('activationHelp').hidden=false;});
})();
