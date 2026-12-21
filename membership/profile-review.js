'use strict';
(() => {
 const db=window.supabase.createClient(window.BLC_SUPABASE_URL,window.BLC_SUPABASE_ANON_KEY);
 const el=id=>document.getElementById(id),form=el('activationForm');
 const fields=['honorific','preferred_name','first_name','middle_name','last_name','anniversary_date','phone','home_phone','street_address','city','state','postal_code','spouse_name_text'];
 const editable=fields.filter(f=>!['first_name','last_name'].includes(f));
 const memberId=new URLSearchParams(location.search).get('member');
 let profile=null,owner=null,busy=false;
 const msg=s=>{el('activationStatus').textContent=s;};
 async function call(body){const {data,error}=await db.functions.invoke('member-profile-review',{body});if(error){let detail;try{detail=await error.context?.json();}catch{}throw new Error(detail?.error||error.message||'Request failed');}if(!data?.success)throw new Error(data?.error||'Request failed');return data;}
 function setAdmin(r){
  el('reviewMember').textContent=`${r.name} — BLC-${String(r.member_number).padStart(6,'0')}`;
  el('reviewState').textContent='Profile review: '+r.review_status;
  el('reviewRecipient').textContent='Verified login email: '+(r.recipient||'unavailable — verify before contacting');
  el('confirmRequest').checked=false;el('requestReview').disabled=r.review_status==='pending'||!r.recipient;
  el('cancelReview').disabled=r.review_status!=='pending';
  const link=el('openReviewEmail'),ready=r.review_status==='pending'&&!!r.recipient;
  link.hidden=!ready;el('manualEmailNote').hidden=!ready;link.removeAttribute('href');
  if(ready){const subject='A New Year, A Renewed Connection | Bright Light Church';const body=`Dear ${r.name},\n\nExciting changes are here at Bright Light Church – Anahuac! Please sign in with your existing account to review and confirm your membership information as we prepare for the new year. No new account or password is required.\n\nReview your profile: https://brightlightchurch.org/membership/profile-review.html\n\nThank you for being a part of our church family.\n\nBright Light Church – Anahuac\nhttps://brightlightchurch.org`;link.href='mailto:'+encodeURIComponent(r.recipient)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);}
  el('reviewAdmin').hidden=false;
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

 async function load(){form.hidden=true;el('reviewAdmin').hidden=true;el('reviewLogin').hidden=true;profile=null;owner=null;
  try{const {data,error}=await db.auth.getUser();if(error||!data?.user){el('reviewLogin').hidden=false;msg('Sign in with your existing account.');return;}owner=data.user.id;
   if(memberId){const result=await call({action:'status',memberId});setAdmin(result.review);msg('Review request management.');return;}
   const result=await call({action:'preview'});profile=result.profile;
   fields.forEach(f=>{form.elements[f].value=profile[f]??'';});form.elements.mobile_unavailable.checked=!!profile.mobile_unavailable;form.elements.phone.disabled=!!profile.mobile_unavailable;
   form.elements.spouse_name_text.readOnly=!!profile.spouse_linked;el('activationEmail').value=profile.email||'';el('activationHousehold').value=profile.household_name_text||'Managed by the church office';el('activationMemberId').textContent='Member ID: BLC-'+String(profile.member_number).padStart(6,'0');el('activationMembershipStatus').textContent='Membership: '+profile.membership_status;el('confirmProfile').checked=false;form.elements.birthday_media_consent.value=profile.birthday_media_consent===true?'yes':profile.birthday_media_consent===false?'no':'defer';loadBirthday(profile);syncBirthdayOptions();form.hidden=false;msg('Review your information and confirm when ready.');
  }catch(e){msg(e.message);}
 }
 el('reviewLoginForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const f=e.currentTarget;const b=f.querySelector('button');b.disabled=true;try{const {error}=await db.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});if(error)throw error;f.reset();await load();}catch(err){msg(err.message);}finally{busy=false;b.disabled=false;}});
 async function adminAction(action){if(busy||!memberId)return;if(action==='request'&&!el('confirmRequest').checked){msg('Verify the member and confirm the request.');return;}if(action==='cancel'&&!confirm('Cancel this outstanding review request?'))return;busy=true;el('requestReview').disabled=true;el('cancelReview').disabled=true;try{const result=await call({action,memberId,confirmed:true});setAdmin(result.review);msg(action==='request'?'Request recorded. Send the email draft to notify the member.':'Request cancelled.');}catch(e){msg(e.message);try{setAdmin((await call({action:'status',memberId})).review);}catch{el('reviewAdmin').hidden=true;}}finally{busy=false;}}
 el('requestReview').addEventListener('click',()=>adminAction('request'));el('cancelReview').addEventListener('click',()=>adminAction('cancel'));
 form.elements.mobile_unavailable.addEventListener('change',()=>{if(form.elements.mobile_unavailable.checked)form.elements.phone.value='';form.elements.phone.disabled=form.elements.mobile_unavailable.checked;});
 form.addEventListener('submit',async e=>{e.preventDefault();if(busy||!profile||!el('confirmProfile').checked)return;busy=true;el('completeActivation').disabled=true;try{const {data,error}=await db.auth.getUser();if(error||data?.user?.id!==owner)throw new Error('Session changed. Please sign in again.');const choice=form.elements.birthday_media_consent.value||'defer';if(!['yes','no','defer'].includes(choice))throw new Error('Choose your birthday publication preference.');const payload={};editable.forEach(f=>{payload[f]=form.elements[f].value.trim();});payload.mobile_unavailable=form.elements.mobile_unavailable.checked;Object.assign(payload,birthdayPayload());const done=await call({action:'complete',profile:payload,updated_at:profile.updated_at,confirmed:true,birthday_media_consent:choice==='defer'?null:choice==='yes'});if(!done.profile?.completed)throw new Error('Review not confirmed');form.reset();form.hidden=true;msg('Your profile review is complete. Opening the church portal…');location.replace('portal.html');}catch(err){msg(err.message);}finally{busy=false;el('completeActivation').disabled=false;}});
 db.auth.getSession().then(load).catch(()=>msg('Unable to verify your session.'));
})();
