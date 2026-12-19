'use strict';
(() => {
 const db=window.supabase.createClient(window.BLC_SUPABASE_URL,window.BLC_SUPABASE_ANON_KEY);
 const el=id=>document.getElementById(id),form=el('activationForm');
 const fields=['honorific','preferred_name','first_name','middle_name','last_name','date_of_birth','anniversary_date','phone','home_phone','street_address','city','state','postal_code','spouse_name_text'];
 const editable=fields.filter(f=>!['first_name','last_name','date_of_birth'].includes(f));
 const memberId=new URLSearchParams(location.search).get('member');
 let profile=null,owner=null,busy=false;
 const msg=s=>{el('activationStatus').textContent=s;};
 async function call(body){const {data,error}=await db.functions.invoke('member-profile-review',{body});if(error){let detail;try{detail=await error.context?.json();}catch{}throw new Error(detail?.error||error.message||'Request failed');}if(!data?.success)throw new Error(data?.error||'Request failed');return data;}
 function setAdmin(r) {

    el('reviewMember').textContent =
        `${r.name} — BLC-${String(r.member_number).padStart(6, '0')}`;

    el('reviewState').textContent =
        'Profile review: ' + r.review_status;

    el('reviewRecipient').textContent =
        'Verified login email: ' +
        (r.recipient || 'Unavailable');

    el('confirmRequest').checked = false;

    const emailStatus = r.email_delivery_status;
    const pending = r.review_status === 'pending';

    const request = el('requestReview');
    const cancel = el('cancelReview');
    const note = el('manualEmailNote');
    const draft = el('openReviewEmail');

    draft.hidden = true;
    draft.removeAttribute('href');

    request.textContent = 'Send Profile Review Email';

    request.disabled =
        !r.recipient ||
        (
            pending &&
            !['not_sent', 'failed'].includes(emailStatus)
        );

    cancel.disabled = !pending;

    note.hidden = false;

    if (pending && emailStatus === 'accepted') {

        note.textContent =
            'Email accepted by delivery provider on ' +
            new Date(r.email_sent_at).toLocaleString() +
            '. Awaiting member review.';

    } else if (pending && emailStatus === 'failed') {

        note.textContent =
            'Email submission failed. Correct the issue and retry.';

    } else if (
        pending &&
        ['sending', 'uncertain'].includes(emailStatus)
    ) {

        note.textContent =
            'Email submission status requires verification. Check provider activity before retrying.';

    } else if (pending) {

        note.textContent =
            'Review request recorded. No automatic email submission has been recorded.';

    } else if (r.review_status === 'completed') {

        note.textContent =
            'Previous profile review completed.';

    } else {

        note.textContent =
            'Verify the member and select Send Profile Review Email.';

    }

    el('reviewAdmin').hidden = false;

}
 async function load(){form.hidden=true;el('reviewAdmin').hidden=true;el('reviewLogin').hidden=true;profile=null;owner=null;
  try{const {data,error}=await db.auth.getUser();if(error||!data?.user){el('reviewLogin').hidden=false;msg('Sign in with your existing account.');return;}owner=data.user.id;
   if(memberId){const result=await call({action:'status',memberId});setAdmin(result.review);msg('Review request management.');return;}
   const result=await call({action:'preview'});profile=result.profile;
   fields.forEach(f=>{form.elements[f].value=profile[f]??'';});form.elements.mobile_unavailable.checked=!!profile.mobile_unavailable;form.elements.phone.disabled=!!profile.mobile_unavailable;
   form.elements.spouse_name_text.readOnly=!!profile.spouse_linked;el('activationEmail').value=profile.email||'';el('activationHousehold').value=profile.household_name_text||'Managed by the church office';el('activationMemberId').textContent='Member ID: BLC-'+String(profile.member_number).padStart(6,'0');el('activationMembershipStatus').textContent='Membership: '+profile.membership_status;el('confirmProfile').checked=false;form.elements.birthday_media_consent.value=profile.birthday_media_consent===true?'yes':profile.birthday_media_consent===false?'no':'';form.hidden=false;msg('Review your information and confirm when ready.');
  }catch(e){msg(e.message);}
 }
 el('reviewLoginForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const f=e.currentTarget;const b=f.querySelector('button');b.disabled=true;try{const {error}=await db.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});if(error)throw error;f.reset();await load();}catch(err){msg(err.message);}finally{busy=false;b.disabled=false;}});
 async function adminAction(action){if(busy||!memberId)return;if(action==='request'&&!el('confirmRequest').checked){msg('Verify the member and confirm the request.');return;}if(action==='cancel'&&!confirm('Cancel this outstanding review request?'))return;busy=true;el('requestReview').disabled=true;el('cancelReview').disabled=true;try{const result=await call({action,memberId,confirmed:true});setAdmin(result.review);msg(action==='request'?'Profile review email accepted by the delivery provider. Awaiting member review.':'Request cancelled.');}catch(e){msg(e.message);try{setAdmin((await call({action:'status',memberId})).review);}catch{el('reviewAdmin').hidden=true;}}finally{busy=false;}}
 el('requestReview').addEventListener('click',()=>adminAction('request'));el('cancelReview').addEventListener('click',()=>adminAction('cancel'));
 form.elements.mobile_unavailable.addEventListener('change',()=>{if(form.elements.mobile_unavailable.checked)form.elements.phone.value='';form.elements.phone.disabled=form.elements.mobile_unavailable.checked;});
 form.addEventListener('submit',async e=>{e.preventDefault();if(busy||!profile||!el('confirmProfile').checked)return;busy=true;el('completeActivation').disabled=true;try{const {data,error}=await db.auth.getUser();if(error||data?.user?.id!==owner)throw new Error('Session changed. Please sign in again.');const choice=form.elements.birthday_media_consent.value;if(!['yes','no'].includes(choice))throw new Error('Choose Yes or No for birthday media.');const payload={};editable.forEach(f=>{payload[f]=form.elements[f].value.trim();});payload.mobile_unavailable=form.elements.mobile_unavailable.checked;const done=await call({action:'complete',profile:payload,updated_at:profile.updated_at,confirmed:true,birthday_media_consent:choice==='yes'});if(!done.profile?.completed)throw new Error('Review not confirmed');form.reset();form.hidden=true;msg('Your profile review is complete. Opening the church portal…');location.replace('portal.html');}catch(err){msg(err.message);}finally{busy=false;el('completeActivation').disabled=false;}});
 db.auth.getSession().then(load).catch(()=>msg('Unable to verify your session.'));
})();
