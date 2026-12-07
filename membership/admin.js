'use strict';
let roster=[], households=[],selectedId=null;
const displayName=m=>[m.honorific,m.first_name,m.last_name].filter(Boolean).join(' ');
function linkButton(label,fn){const b=document.createElement('button');b.type='button';b.className='secondary linkbutton';b.textContent=label;b.addEventListener('click',fn);return b;}
function textRow(container,label,value){const p=document.createElement('p');const strong=document.createElement('strong');strong.textContent=label+': ';p.append(strong,document.createTextNode(value||'—'));container.append(p);}
async function refreshAdmin(){const user=await currentUser();const {data:staff,error:roleError}=user?await client.from('blc_staff_permissions').select('permission').eq('auth_user_id',user.id).eq('permission','members_edit').maybeSingle():{data:null};const authorized=!!staff;byId('loginPanel').classList.toggle('hidden',!!user);byId('dashboard').classList.toggle('hidden',!authorized);byId('signOut').classList.toggle('hidden',!user);if(roleError)return notify(roleError.message,true);if(user&&!authorized)return notify('This account is not authorized to edit church member records. Use the Staff Portal for your available tools.',true);if(authorized)await loadMembers();}
async function loadMembers(){
 const [mr,hr]=await Promise.all([
  client.from('blc_members').select('id,member_number,first_name,last_name,honorific,preferred_name,email,phone,membership_status,date_of_birth,anniversary_date,street_address,city,state,postal_code,spouse_name_text,household_name_text,spouse_member_id,household_id').order('last_name').limit(1000),
  client.from('blc_households').select('id,household_name').order('household_name').limit(1000)
 ]);
 if(mr.error)return notify(mr.error.message,true);if(hr.error)return notify(hr.error.message,true);
 roster=mr.data||[];households=hr.data||[];
 const requested=new URLSearchParams(location.search).get('member');
 if(requested && /^[0-9a-f-]{36}$/i.test(requested) && roster.some(m=>m.id===requested)){
   selectedId=requested;history.replaceState(null,'',location.pathname);
 }
 byId('total').textContent=roster.length;byId('pending').textContent=roster.filter(x=>x.membership_status==='pending').length;byId('active').textContent=roster.filter(x=>x.membership_status==='active').length;
 fillChoices();renderMembers();if(selectedId)openCard(selectedId);
}
function fillSelect(id,items,chosen,excludeId){const sel=byId(id);sel.replaceChildren(new Option('Not linked / unassigned',''));for(const m of items){if(m.id===excludeId)continue;sel.add(new Option(m.household_name||displayName(m),m.id));}sel.value=chosen||'';}
function fillChoices(){fillSelect('addSpouse',roster,'',null);fillSelect('addHousehold',households,'',null);}
function renderMembers(){const search=byId('search').value.trim().toLowerCase(),status=byId('filter').value;const filtered=roster.filter(m=>(status==='all'||m.membership_status===status)&&[m.first_name,m.last_name,m.email,m.phone].join(' ').toLowerCase().includes(search));byId('resultsNote').textContent=`Showing ${filtered.length} of ${roster.length} loaded profiles.`;const tbody=byId('memberRows');tbody.replaceChildren();for(const m of filtered){const tr=document.createElement('tr'),name=document.createElement('td');name.append(linkButton(`${displayName(m)} (BLC-${String(m.member_number).padStart(6,'0')})`,()=>openCard(m.id)));appendMinorBadge(name,m.date_of_birth);const contact=document.createElement('td');contact.textContent=[m.email,m.phone].filter(Boolean).join(' • ');const status=document.createElement('td');status.textContent=m.membership_status;const action=document.createElement('td');const select=document.createElement('select');select.setAttribute('aria-label',`Status for ${displayName(m)}`);for(const opt of ['pending','active','inactive','visitor']){const option=new Option(opt,opt);option.selected=opt===m.membership_status;select.add(option);}select.addEventListener('change',async()=>{select.disabled=true;const {error}=await client.from('blc_members').update({membership_status:select.value}).eq('id',m.id);if(error)notify(error.message,true);else notify('Member status updated.');await loadMembers();});action.append(select);tr.append(name,contact,status,action);tbody.append(tr);}}
function openCard(id){const m=roster.find(x=>x.id===id);if(!m)return notify('Member is outside the current directory page.',true);selectedId=id;byId('profileCard').classList.remove('hidden');byId('cardTitle').textContent=displayName(m);appendMinorBadge(byId('cardTitle'),m.date_of_birth);const d=byId('cardDetails');d.replaceChildren();textRow(d,'Member ID',`BLC-${String(m.member_number).padStart(6,'0')}`);textRow(d,'Contact',[m.email,m.phone].filter(Boolean).join(' • '));textRow(d,'Home address',[m.street_address,m.city,m.state,m.postal_code].filter(Boolean).join(', '));textRow(d,'Status',m.membership_status);textRow(d,'Date of birth',m.date_of_birth);textRow(d,'Wedding anniversary',m.anniversary_date);const links=byId('cardLinks');links.replaceChildren();const spouse=roster.find(x=>x.id===m.spouse_member_id);if(spouse){links.append(linkButton('Spouse: '+displayName(spouse),()=>openCard(spouse.id)));}else{textRow(links,'Spouse',m.spouse_name_text||'Not linked');}
 const household=households.find(x=>x.id===m.household_id);if(household)links.append(linkButton('Household: '+household.household_name,()=>showHousehold(household.id)));else textRow(links,'Household',m.household_name_text||'Not assigned');
 const form = byId('editForm');

for (const field of [
    'honorific',
    'first_name',
    'last_name',
    'preferred_name',
    'email',
    'phone',
    'date_of_birth',
    'anniversary_date',
    'street_address',
    'city',
    'state',
    'postal_code',
    'spouse_name_text'
]) {
    form.elements[field].value = m[field] || '';
}
                      
form.elements.new_household_name.value='';syncMinorCheckbox(form);fillSelect('editSpouse',roster,m.spouse_member_id,m.id);fillSelect('editHousehold',households,m.household_id,null);byId('householdMembers').replaceChildren();
  if (typeof window.blcLoadBirthdayImage === 'function') {

    window.blcLoadBirthdayImage(id);

}
   byId('profileCard').scrollIntoView({behavior:'smooth',block:'start'});}
function showHousehold(id){const h=households.find(x=>x.id===id);if(!h)return;const container=byId('householdMembers');container.replaceChildren();const heading=document.createElement('h3');heading.textContent=h.household_name;container.append(heading);const people=roster.filter(m=>m.household_id===id);for(const p of people){const div=document.createElement('div');div.className='family-row';div.append(linkButton(displayName(p),()=>openCard(p.id)));appendMinorBadge(div,p.date_of_birth);div.append(document.createTextNode(' — '+p.membership_status));container.append(div);}if(!people.length)textRow(container,'Members','No linked members currently loaded');container.scrollIntoView({behavior:'smooth',block:'nearest'});}
async function householdFor(form){const name=form.elements.new_household_name.value.trim();if(!name)return {id:form.elements.household_id.value||null};if(name.length<3||name.length>160)throw new Error('Household name must have 3–160 characters.');const match=households.find(h=>h.household_name.trim().toLowerCase()===name.toLowerCase());if(match)return {id:match.id};const {data,error}=await client.from('blc_households').insert({household_name:name}).select('id').single();if(error)throw error;return {id:data.id};}
byId('loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;const {error}=await client.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});if(error)return notify(error.message,true);notify('Signed in.');await refreshAdmin();});

byId('addForm').addEventListener('submit', async e => {
    e.preventDefault();

    const form = e.currentTarget;

    try {
        validateMinor(form);

        const { id } = await householdFor(form);

        const payload = {
            ...memberPayload(form),
            membership_status: 'active',
            household_id: id,
            spouse_member_id:
                form.elements.spouse_member_id.value || null
        };

        payload.honorific =
            form.elements.honorific.value.trim() || null;

        const { error } = await client
            .from('blc_members')
            .insert(payload);

        if (error) throw error;

        form.reset();

        notify('Member added.');

        await loadMembers();

    } catch (err) {
        notify(err.message, true);
    }
});


byId('editForm').addEventListener('submit', async e => {
    e.preventDefault();

    if (!selectedId) return;

    const form = e.currentTarget;

    try {
        validateMinor(form);

        const { id } = await householdFor(form);

        const m = roster.find(x => x.id === selectedId);

        const payload = {
            ...memberPayload(form),
            household_id: id,
            spouse_member_id:
                form.elements.spouse_member_id.value || null
        };

        payload.honorific =
            form.elements.honorific.value.trim() || null;

        delete payload.member_since;
        delete payload.household_name_text;

        const { error } = await client
            .from('blc_members')
            .update(payload)
            .eq('id', m.id);

        if (error) throw error;

        notify(
            'Profile updated successfully. ' +
            'Spouse links are one-way until the other ' +
            'spouse profile is also linked.'
        );

        await loadMembers();

    } catch (err) {
        notify(err.message, true);
    }
});

attachMinorForm(byId('addForm'));attachMinorForm(byId('editForm'));byId('closeCard').addEventListener('click',()=>{selectedId=null;byId('profileCard').classList.add('hidden');});byId('search').addEventListener('input',renderMembers);byId('filter').addEventListener('change',renderMembers);byId('refresh').addEventListener('click',loadMembers);byId('signOut').addEventListener('click',async()=>{await client.auth.signOut();selectedId=null;byId('profileCard').classList.add('hidden');notify('Signed out.');await refreshAdmin();});
byId('addHouseholdMember').addEventListener(
    'click',
    () => {

        const member = roster.find(
            m => m.id === selectedId
        );

        if (!member) {
            notify(
                'Please select a member first.',
                true
            );
            return;
        }

        if (!member.household_id) {
            notify(
                'Assign this member to a household ' +
                'and save the profile first.',
                true
            );
            return;
        }

        const household = households.find(
            h => h.id === member.household_id
        );

        if (!household) {
            notify(
                'Unable to locate the household.',
                true
            );
            return;
        }

        const form = byId('addForm');

        form.reset();

        fillSelect(
            'addHousehold',
            households,
            household.id,
            null
        );

        fillSelect(
            'addSpouse',
            roster,
            '',
            null
        );

        form.elements.new_household_name.value = '';

        selectedId = null;

        byId('profileCard')
            .classList.add('hidden');

        form.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });

        form.elements.first_name.focus({
            preventScroll: true
        });

        notify(
            'Adding a new member to the ' +
            household.household_name +
            '. Complete the member information ' +
            'and select Add member.'
        );

    }
);
refreshAdmin();
