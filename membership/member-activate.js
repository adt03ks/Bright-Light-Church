'use strict';
(() => {
 const db=window.supabase.createClient(window.BLC_SUPABASE_URL,window.BLC_SUPABASE_ANON_KEY);
 const el=id=>document.getElementById(id),form=el('activationForm');
 const fields=['honorific','preferred_name','first_name','middle_name','last_name','anniversary_date','phone','home_phone','street_address','city','state','postal_code','spouse_name_text'];
 let profile=null, owner=null, busy=false;
 const message=s=>{el('activationStatus').textContent=s;};
 async function request(body){
  const {data,error}=await db.functions.invoke('member-activation',{body});
  if(error){let detail;try{detail=await error.context?.json();}catch{}throw new Error(detail?.error||error.message||'Activation request failed');}
  if(data?.error)throw new Error(data.error);return data;
 }

 // A birthday can be blank or a valid month/day with an optional actual year.
 const birthdayMonth=form.elements.birth_month, birthdayDay=form.elements.birth_day, birthdayYear=form.elements.birth_year;
 const todayISO=()=>{const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=t=>parts.find(x=>x.type===t)?.value;return `${part('year')}-${part('month')}-${part('day')}`;};
 const pad=n=>String(n).padStart(2,'0');
 const leap=y=>(y%4===0&&y%100!==0)||y%400===0;
 const daysInMonth=(m,y)=>m===2?(leap(y)?29:28):[4,6,9,11].includes(m)?30:31;
 function updateBirthdayDays(){
   const prior=birthdayDay.value;const m=Number(birthdayMonth.value);const y=Number(birthdayYear.value)||2000;
   birthdayDay.replaceChildren(new Option('Not provided',''));
   for(let i=1;m>=1&&m<=12&&i<=daysInMonth(m,y);i++)birthdayDay.add(new Option(String(i),String(i)));
   // Do not silently convert February 29 to another date if a non-leap year is entered.
   if(prior && ![...birthdayDay.options].some(o=>o.value===prior)){birthdayDay.add(new Option(prior+' (invalid for selected year)',prior));}
   birthdayDay.value=prior;
 }
 function birthdayPayload(){
   const m=birthdayMonth.value,d=birthdayDay.value,y=birthdayYear.value.trim();
   if(!m&&!d&&!y)return {birth_month:'',birth_day:'',date_of_birth:''};
   if(!m||!d)throw new Error('Enter both birthday month and day, or leave all birthday fields blank.');
   const mm=Number(m),dd=Number(d),year=y?Number(y):2000;
   if(!Number.isInteger(mm)||mm<1||mm>12||!Number.isInteger(dd)||dd<1||dd>daysInMonth(mm,year))throw new Error('Select a valid birthday month and day.');
   if(y&&(!/^\d{4}$/.test(y)||year<1||year>Number(todayISO().slice(0,4))))throw new Error('Enter a valid four-digit birth year or leave it blank.');
   const full=y?`${y}-${pad(mm)}-${pad(dd)}`:'';
   if(full&&full>todayISO())throw new Error('Birthdate cannot be in the future.');
   return {birth_month:String(mm),birth_day:String(dd),date_of_birth:full};
 }
 function loadBirthday(p){
   const known=p.date_of_birth?.split('-')||[];
   birthdayMonth.disabled=false;birthdayDay.disabled=false;birthdayYear.readOnly=false;
   birthdayMonth.value=String(p.birth_month??(known[1]?Number(known[1]):''));birthdayYear.value=known[0]||'';
   updateBirthdayDays();birthdayDay.value=String(p.birth_day??(known[2]?Number(known[2]):''));
   // Members may fill missing information. Existing birthday corrections go through staff.
   birthdayMonth.disabled=!!birthdayMonth.value;birthdayDay.disabled=!!birthdayDay.value;birthdayYear.readOnly=!!p.date_of_birth;
   birthdayYear.max=todayISO().slice(0,4);
 }
 function syncBirthdayOptions(){
   let eligible=false;
   try{const p=birthdayPayload();if(p.date_of_birth){const [y,m,d]=p.date_of_birth.split('-').map(Number);const adultYear=y+18;eligible=`${String(adultYear).padStart(4,'0')}-${pad(m)}-${pad(Math.min(d,daysInMonth(m,adultYear)))}`<=todayISO();}else if(p.birth_month&&p.birth_day&&profile?.birthday_adult_verified===true){eligible=Number(p.birth_month)===Number(profile.birth_month)&&Number(p.birth_day)===Number(profile.birth_day);}}catch{}
   const yes=form.querySelector('[name="birthday_media_consent"][value="yes"]');
   const defer=form.querySelector('[name="birthday_media_consent"][value="defer"]');
   yes.disabled=!eligible;defer.disabled=false;defer.closest('label').hidden=false;
   if(!eligible&&yes.checked)defer.checked=true;
   document.getElementById('birthdayEligibilityNote').textContent=eligible?'Choose Yes, No, or Not now. Birthday publication is optional.':'You can complete your account without birthday information or publication consent. Public birthday announcements require confirmed adult eligibility; minors remain private pending guardian consent procedures.';
 }
 [birthdayMonth,birthdayDay,birthdayYear].forEach(control=>control.addEventListener('change',()=>{updateBirthdayDays();syncBirthdayOptions();}));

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
   form.elements.password.value='';form.elements.confirm_password.value='';el('confirmProfile').checked=false;form.elements.birthday_media_consent.value=p.birthday_media_consent===true?'yes':p.birthday_media_consent===false?'no':'defer';loadBirthday(p);syncBirthdayOptions();
   message('Your invitation has been verified. Please review your profile.');form.hidden=false;
  }catch(e){message(e.message);el('activationHelp').hidden=false;}
 }
 
 form.elements.mobile_unavailable.addEventListener('change',()=>{if(form.elements.mobile_unavailable.checked)form.elements.phone.value='';form.elements.phone.disabled=form.elements.mobile_unavailable.checked;});
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!profile)return;const pw=form.elements.password.value;const choice=form.elements.birthday_media_consent.value||'defer';if(!['yes','no','defer'].includes(choice)){message('Choose your birthday publication preference.');return;}
  if(pw.length<12||pw!==form.elements.confirm_password.value){message('Use at least 12 characters and make sure both passwords match.');return;}
  if(!el('confirmProfile').checked)return;
  busy=true;el('completeActivation').disabled=true;
  let passwordSaved=false;
  try{
   const {data,error}=await db.auth.getUser();if(error||data?.user?.id!==owner)throw new Error('Your session changed. Reopen the invitation.');
   // Recheck authorization before touching the password; server revalidates at finalization too.
   const current=await request({action:'preview'});if(current.profile.updated_at!==profile.updated_at)throw new Error('The profile has changed. Reload and review the current information.');
   syncBirthdayOptions();if(choice!==form.elements.birthday_media_consent.value)throw new Error('Choose an available birthday preference.');
   const birth=birthdayPayload();
   const updated=await db.auth.updateUser({password:pw});if(updated.error)throw updated.error;
   passwordSaved=true;
   const payload={};fields.forEach(f=>{payload[f]=form.elements[f].value.trim();});payload.mobile_unavailable=form.elements.mobile_unavailable.checked;Object.assign(payload,birth);
   const done=await request({action:'complete',profile:payload,updated_at:profile.updated_at,birthday_media_consent:choice==='defer'?null:choice==='yes'});if(!done.profile?.completed)throw new Error('Account linking could not be confirmed.');
   form.reset();form.hidden=true;message('Your membership account is activated. Opening your member portal…');location.replace('portal.html');
  }catch(e){message((passwordSaved?'Your password was saved, but membership linking is not complete. ':'')+e.message);}
  finally{busy=false;el('completeActivation').disabled=false;}
 });
 el('retryActivation').addEventListener('click',load);
 // getSession waits for the SDK to process the authentication redirect.
 db.auth.getSession().then(load).catch(()=>{message('Unable to verify your invitation.');el('activationHelp').hidden=false;});
})();
