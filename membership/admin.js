
'use strict';

let roster = [], households = [], selectedId = null;
let canInviteMembers = false, activationVersion = 0, activationBusy = false;

const displayName = m => [
    m.honorific,
    m.first_name,
    m.last_name
].filter(Boolean).join(' ');

function linkButton(label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'secondary linkbutton';
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
}

function textRow(container, label, value) {
    const p = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = label + ': ';
    p.append(strong, document.createTextNode(value || '—'));
    container.append(p);
}

async function refreshAdmin() {
    const user = await currentUser();

    const { data: staff, error: roleError } = user
        ? await client
            .from('blc_staff_permissions')
            .select('permission')
            .eq('auth_user_id', user.id)
            .eq('permission', 'members_edit')
            .maybeSingle()
        : { data: null };

    const authorized = !!staff;

    byId('loginPanel').classList.toggle('hidden', !!user);
    byId('dashboard').classList.toggle('hidden', !authorized);
    byId('signOut').classList.toggle('hidden', !user);

    if (roleError) {
        canInviteMembers = false;
        selectedId = null;
        closeProfileDrawer();
        return notify(roleError.message, true);
    }

    if (user && !authorized) {
        canInviteMembers = false;
        selectedId = null;
        closeProfileDrawer();
        return notify(
            'This account is not authorized to edit church member records. Use the Staff Portal for your available tools.',
            true
        );
    }

    canInviteMembers = false;

    if (authorized) {
        const approval = await client.rpc(
            'blc_can_approve_profile_links'
        );

        canInviteMembers =
            !approval.error && approval.data === true;

        await loadMembers();

    } else {

        selectedId = null;
        roster = [];

        closeProfileDrawer();
        byId('memberActivationPanel').classList.add('hidden');

    }
}

async function loadMembers() {

    const [mr, hr] = await Promise.all([

        client.from('blc_members')
            .select(
                'id,member_number,auth_user_id,email_unavailable,mobile_unavailable,first_name,last_name,honorific,preferred_name,email,phone,membership_status,date_of_birth,anniversary_date,street_address,city,state,postal_code,spouse_name_text,household_name_text,spouse_member_id,household_id'
            )
            .order('last_name')
            .limit(1000),

        client.from('blc_households')
            .select('id,household_name')
            .order('household_name')
            .limit(1000)

    ]);

    if (mr.error) return notify(mr.error.message, true);
    if (hr.error) return notify(hr.error.message, true);

    roster = mr.data || [];
    households = hr.data || [];

    const requested =
        new URLSearchParams(location.search).get('member');

    if (
        requested &&
        /^[0-9a-f-]{36}$/i.test(requested) &&
        roster.some(m => m.id === requested)
    ) {
        selectedId = requested;

        history.replaceState(
            null,
            '',
            location.pathname
        );
    }

    byId('total').textContent = roster.length;

    byId('pending').textContent = roster.filter(
        x => x.membership_status === 'pending'
    ).length;

    byId('active').textContent = roster.filter(
        x => x.membership_status === 'active'
    ).length;

    fillChoices();
    renderMembers();

    if (selectedId) openCard(selectedId);
}

function fillSelect(id, items, chosen, excludeId) {

    const sel = byId(id);

    sel.replaceChildren(
        new Option('Not linked / unassigned', '')
    );

    for (const m of items) {

        if (m.id === excludeId) continue;

        sel.add(
            new Option(
                m.household_name || displayName(m),
                m.id
            )
        );

    }

    sel.value = chosen || '';
}

function fillChoices() {

    fillSelect('addSpouse', roster, '', null);
    fillSelect('addHousehold', households, '', null);

}

/* =========================================
   MEMBERSHIP DIRECTORY NAVIGATION
========================================= */

let selectedMemberLetter = 'All';

const memberAlphabet = [
    'All',
    ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    '#'
];

const memberNameCollator = new Intl.Collator(
    'en-US',
    {
        sensitivity: 'base',
        numeric: true
    }
);

function getMemberLetter(member) {

    const letter = String(member.last_name || '')
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .charAt(0)
        .toUpperCase();

    return /^[A-Z]$/.test(letter) ? letter : '#';

}


/* RETURN TO MEMBER SEARCH */

function returnToMemberSearch() {

    const search = byId('search');

    const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
    ).matches;

    search.scrollIntoView({
        behavior: reduceMotion ? 'instant' : 'smooth',
        block: 'center'
    });

    search.focus({
        preventScroll: true
    });

}


/* CREATE DIRECTORY NAVIGATION */

function initializeMemberNavigation() {
    if (!byId('blcCommunicationGroupsLink')) {
        const link = document.createElement('a');
        link.id='blcCommunicationGroupsLink'; link.href='communication-groups.html'; link.className='report-link'; link.textContent='Manage Ministry & Communication Groups →';
        byId('resultsNote').before(link);
    }

    if (!byId('memberAlphabetNav')) {

        const nav = document.createElement('nav');

        nav.id = 'memberAlphabetNav';

        nav.setAttribute(
            'aria-label',
            'Browse members alphabetically by last name'
        );

        for (const letter of memberAlphabet) {

            const button = document.createElement('button');

            button.type = 'button';
            button.textContent = letter;
            button.dataset.letter = letter;

            button.setAttribute(
                'aria-pressed',
                String(letter === selectedMemberLetter)
            );

            button.setAttribute(
                'aria-label',
                letter === 'All'
                    ? 'Show all members'
                    : letter === '#'
                        ? 'Show other last names'
                        : `Show last names beginning with ${letter}`
            );

            button.addEventListener('click', () => {

                selectedMemberLetter = letter;

                renderMembers();

            });

            nav.append(button);

        }

        byId('resultsNote').before(nav);

    }


    /* ALWAYS-VISIBLE BACK TO TOP BUTTON */

    if (!byId('memberBackToTop')) {

        const backButton = document.createElement('button');

        backButton.type = 'button';

        backButton.id = 'memberBackToTop';

        backButton.textContent = '↑ Back to Top';

        backButton.title = 'Return to member search';

        backButton.addEventListener(
            'click',
            returnToMemberSearch
        );

        byId('dashboard').append(backButton);

    }


    /* HIGHLIGHT SELECTED LETTER */

    byId('memberAlphabetNav')
        .querySelectorAll('button')
        .forEach(button => {

            button.setAttribute(
                'aria-pressed',
                String(
                    button.dataset.letter ===
                    selectedMemberLetter
                )
            );

        });

}


/* =========================================
   RENDER ALPHABETICAL MEMBERSHIP DIRECTORY
========================================= */

function renderMembers() {

    initializeMemberNavigation();

    const search = byId('search')
        .value.trim().toLowerCase();

    const statusFilter = byId('filter').value;


    /* APPLY SEARCH AND FILTERS */

    const filtered = roster.filter(member => {

        const matchesStatus =
            statusFilter === 'all' ||
            member.membership_status === statusFilter;

        const matchesSearch = [
            member.first_name,
            member.last_name,
            member.preferred_name,
            member.honorific,
            member.email,
            member.phone
        ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(search);

        const matchesLetter =
            selectedMemberLetter === 'All' ||
            getMemberLetter(member) ===
            selectedMemberLetter;

        return (
            matchesStatus &&
            matchesSearch &&
            matchesLetter
        );

    });


    /* SORT BY LAST NAME, THEN FIRST NAME */

    filtered.sort((a, b) => {

        const groupOrder =
            memberAlphabet.indexOf(getMemberLetter(a)) -
            memberAlphabet.indexOf(getMemberLetter(b));

        return groupOrder ||

            memberNameCollator.compare(
                String(a.last_name || '').trim(),
                String(b.last_name || '').trim()
            ) ||

            memberNameCollator.compare(
                String(a.first_name || '').trim(),
                String(b.first_name || '').trim()
            ) ||

            memberNameCollator.compare(
                String(a.member_number || ''),
                String(b.member_number || '')
            );

    });


    byId('resultsNote').textContent =
        `Showing ${filtered.length} of ` +
        `${roster.length} loaded profiles.`;

    const tbody = byId('memberRows');

    tbody.replaceChildren();


    /* EMPTY SEARCH RESULTS */

    if (!filtered.length) {

        const row = document.createElement('tr');

        const cell = document.createElement('td');

        cell.colSpan = 4;

        cell.textContent =
            'No members match your current search or filters.';

        row.append(cell);

        tbody.append(row);

        return;

    }


    let previousLetter = null;


    for (const m of filtered) {

        const currentLetter = getMemberLetter(m);


        /* ALPHABETICAL SECTION HEADINGS */

        if (currentLetter !== previousLetter) {

            const headingRow =
                document.createElement('tr');

            headingRow.className =
                'member-letter-heading';

            const headingCell =
                document.createElement('td');

            headingCell.colSpan = 4;

            headingCell.textContent = currentLetter;

            headingRow.append(headingCell);

            tbody.append(headingRow);

            previousLetter = currentLetter;

        }


        /* MEMBER RECORD */

        const tr = document.createElement('tr');

        const name = document.createElement('td');

        name.append(
            linkButton(
                `${displayName(m)} ` +
                `(BLC-${String(m.member_number)
                    .padStart(6, '0')})`,
                () => openCard(m.id)
            )
        );

        appendMinorBadge(name, m.date_of_birth);


        /* CONTACT INFORMATION */

        const contact = document.createElement('td');

        contact.textContent = [
            m.email,
            m.phone
        ].filter(Boolean).join(' • ');


        /* MEMBERSHIP STATUS */

        const status = document.createElement('td');

        status.textContent = m.membership_status;


        /* EXISTING ADMINISTRATIVE ACTIONS */

        const action = document.createElement('td');

        const select = document.createElement('select');

        select.setAttribute(
            'aria-label',
            `Status for ${displayName(m)}`
        );

        for (const opt of [
            'pending',
            'active',
            'inactive',
            'visitor'
        ]) {

            const option = new Option(opt, opt);

            option.selected =
                opt === m.membership_status;

            select.add(option);

        }


        select.addEventListener('change', async () => {

            select.disabled = true;

            const { error } = await client
                .from('blc_members')
                .update({
                    membership_status: select.value
                })
                .eq('id', m.id);

            if (error) {

                notify(error.message, true);

            } else {

                notify('Member status updated.');

            }

            await loadMembers();

        });


        action.append(select);


        /* ACCOUNT LINKING STATUS */

        const account = document.createElement('p');

        account.textContent = m.auth_user_id
            ? 'Account linked'
            : 'Account unlinked';

        action.append(account);


        /* PRESERVE ACCOUNT ACTIVATION */

        if (canInviteMembers && !m.auth_user_id) {

            action.append(
                linkButton('Manage Account Setup', () => {

                    openCard(m.id);

                    scrollProfileDrawerTo(byId('memberActivationPanel'));

                })
            );

        }


        tr.append(
            name,
            contact,
            status,
            action
        );

        tbody.append(tr);

    }

}
// ====================================================
// MEMBER PROFILE DRAWER — preserves directory position
// ====================================================
let profileDrawer = null;
let profileDrawerOrigin = null;
let profileDrawerScroll = null;
let profileDrawerNotice = null;
let profileDrawerMember = null;
let profileTabs = null;
let profileActivity = null;
let profileReviewActions = null;
// Individual messaging — v1. Existing member activation stays separate.
let smsPanel = null, smsOwner = null;
function mountSmsPanel(panel) {
    smsPanel = panel;
    panel.innerHTML = `<h3 class="blc-tab-heading">Individual member communications</h3>
      <p class="blc-tab-description">Send a text with an official church website link. The member’s saved mobile number is used to find and verify their subscribed SlickText contact.</p>
      <div class="blc-sms-status" data-sms="status" role="status" aria-live="polite">Checking access…</div>
      <div data-sms="controls" hidden>
      <div class="blc-sms-card">
      <small>Recipient routing is automatic. The first preview may prepare a private individual contact list in SlickText; it will not send a text or enroll anyone.</small>
      <p><a data-sms="groupsLink" href="communication-groups.html" class="report-link">Manage Ministry &amp; Communication Groups →</a></p>
      <label>Message type<select data-sms="template"><option value="activation">Account activation reminder</option><option value="announcement">Church website announcement</option><option value="custom">Personalized message</option></select></label>
      <label data-sms="customWrap" hidden>Message text<textarea data-sms="custom" rows="4" maxlength="300" placeholder="Write your message"></textarea></label>
      <label>Include a website link<select data-sms="link"><option value="website">Church website</option><option value="portal">Member sign in</option><option value="events">Church calendar</option><option value="giving">Giving</option><option value="watch">Watch services</option><option value="services">Church services</option><option value="contact">Contact the church</option></select></label>
      <button type="button" data-sms="preview">Preview &amp; Verify Recipient</button>
      </div><div class="blc-sms-card" data-sms="confirmation" hidden>
      <h3>Verified message preview</h3><p data-sms="recipient"></p><p data-sms="message" class="blc-sms-message"></p>
      <label class="blc-sms-consent"><input type="checkbox" data-sms="confirm"><span>I verified this is the intended member's number and they have opted in, with applicable guardian authorization.</span></label>
      <button type="button" data-sms="send" disabled>Send Individual Text</button><small>Preview is valid for five minutes. Sending may use SMS credits.</small>
      </div></div>
      <h3 class="blc-tab-heading">Recent message requests</h3><div data-sms="history"></div>
      <button type="button" class="secondary" data-sms="refresh">Refresh message history</button>`;
    const $=k=>panel.querySelector('[data-sms="'+k+'"]');
    let generation=0, previewId=null, busy=false;
    function status(message,error=false){$('status').textContent=message;$('status').dataset.error=String(error);}
    function invalidate(){previewId=null;$('confirmation').hidden=true;$('confirm').checked=false;$('send').disabled=true;}
    function same(id,g){return selectedId===id&&smsOwner===id&&generation===g;}
    function reset(id){generation++;smsOwner=id;busy=false;invalidate();$('controls').hidden=true;$('custom').value='';$('template').value='activation';$('customWrap').hidden=true;$('link').value='website';$('history').replaceChildren();$('preview').disabled=false;$('refresh').disabled=false;for(const k of ['template','custom','link'])$(k).disabled=false;status('Checking communications access…');}
    async function api(body){const {data,error}=await client.functions.invoke('blc-communications-send',{body});if(error){let detail;try{detail=await error.context?.json();}catch{}throw new Error(detail?.error||error.message||'Messaging request failed.');}if(data?.error)throw new Error(data.error);return data;}
    async function history(memberId,initial=false){const g=generation;try{const d=await api({action:'history',member_id:memberId});if(!same(memberId,g))return;$('controls').hidden=!d.eligible_profile;$('history').replaceChildren();for(const r of d.history||[]){const div=document.createElement('div');div.className='blc-sms-history';const h=document.createElement('strong');h.textContent=(r.status==='accepted'?'Provider accepted — delivery not confirmed':r.status==='uncertain'||r.status==='submitting'?'Needs review — do not retry':r.status)+' · '+new Date(r.attempted_at||r.created_at).toLocaleString();const p=document.createElement('p');p.textContent=r.message;div.append(h,p);if(r.campaign_id){const small=document.createElement('small');small.textContent='Campaign ID: '+r.campaign_id;div.append(small);}$('history').append(div);}if(!d.history?.length)$('history').textContent='No individual text requests recorded yet.';if(initial)status(d.eligible_profile?'Member '+d.member_name+' · mobile ending '+d.phone_last_four+'. Preview to check live consent.':'A valid mobile number and active membership are required.',!d.eligible_profile);}catch(e){if(same(memberId,g)){if(initial)$('controls').hidden=true;status(e.message,true);}}}
    panel.blcLoadSms=()=>{const id=selectedId;if(!id)return;$('groupsLink').href='communication-groups.html?member='+encodeURIComponent(id);if(smsOwner!==id){reset(id);void history(id,true);}};
    panel.blcResetSms=()=>{reset(null);};
    for(const key of ['template','custom','link']) $(key).addEventListener('input',()=>{invalidate();$('customWrap').hidden=$('template').value!=='custom';});
    $('confirm').addEventListener('change',()=>{$('send').disabled=busy||!previewId||!$('confirm').checked;});
    $('refresh').addEventListener('click',()=>{if(selectedId===smsOwner&&!busy)void history(smsOwner);});
    $('preview').addEventListener('click',async()=>{if(busy||!selectedId||selectedId!==smsOwner)return;const id=smsOwner;const g=++generation;invalidate();busy=true;$('preview').disabled=true;status('Verifying the saved number and live SlickText subscription…');try{const d=await api({action:'preview',member_id:id,template:$('template').value,custom:$('custom').value,link:$('link').value});if(!same(id,g))return;if(d.preview!=='PASS'||!d.request_id||d.recipient_count!==1)throw new Error('Recipient verification incomplete.');previewId=d.request_id;$('recipient').textContent=d.member_name+' · phone ending '+d.phone_last_four+' · Subscribed';$('message').textContent=d.message;$('confirmation').hidden=false;status('One subscribed recipient verified. Review the message before sending.');}catch(e){if(same(id,g))status(e.message,true);}finally{if(same(id,g)){busy=false;$('preview').disabled=false;}}});
    // Changing any input while preview is pending invalidates that response.
    for(const key of ['template','custom','link']) $(key).addEventListener('input',()=>{if(busy){generation++;busy=false;$('preview').disabled=false;} });
    $('send').addEventListener('click',async()=>{if(busy||!previewId||!$('confirm').checked||!selectedId||selectedId!==smsOwner)return;if(!confirm('Send this verified individual text now?'))return;const id=smsOwner,g=++generation,rid=previewId;busy=true;invalidate();$('preview').disabled=true;for(const k of ['template','custom','link'])$(k).disabled=true;status('Submitting campaign. Do not close or retry while sending…');try{const d=await api({action:'send',member_id:id,request_id:rid,confirm:'SEND VERIFIED INDIVIDUAL TEXT',consent_confirmed:true});if(same(id,g))status(d.message||'Request accepted; delivery not yet confirmed.');else notify('Individual text request completed. Review message history.');}catch(e){if(same(id,g))status(e.message+' Check message history before sending again.',true);else notify('Individual text request requires review. Check message history.',true);}finally{if(same(id,g)){busy=false;$('preview').disabled=false;for(const k of ['template','custom','link'])$(k).disabled=false;await history(id);}}});
}


// Reuse the existing DOM nodes so their IDs, form fields and listeners survive.
function initializeProfileTabs(card, bar) {
    const details = byId('cardDetails');
    const links = byId('cardLinks');
    const account = byId('memberActivationPanel');
    const edit = byId('editForm');
    const family = byId('householdMembers');
    const add = byId('addHouseholdMember');
    const celebration = card.querySelector('.blc-birthday-admin') ||
        byId('birthdayImageInput')?.closest('section');
    const titleRow = byId('cardTitle')?.parentElement;
    // If the live HTML structure differs, retain the original drawer rather than
    // accidentally hide or detach an important form or permission-controlled panel.
    if (![details, links, account, edit, family, titleRow].every(
        node => node && node.parentElement === card
    )) return;
    const editHeading = edit.previousElementSibling;
    const householdHeading = family.previousElementSibling;
    const addWrap = add?.parentElement;
    const confirmLabel = byId('memberActivationConfirmLabel');
    const confirmInput = byId('memberActivationConfirm');
    if (confirmLabel && confirmInput && confirmInput.parentElement === confirmLabel) {
        const copy = document.createElement('span');
        for (const node of Array.from(confirmLabel.childNodes)) {
            if (node !== confirmInput) copy.append(node);
        }
        confirmLabel.append(copy);
    }
    const tabList = document.createElement('div');
    tabList.className = 'blc-profile-tabs';
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', 'Member profile sections');
    const definitions = [
        ['overview', 'Overview'], ['household', 'Household'],
        ['account', 'Account'], ['edit', 'Edit Profile'],
        ['celebrations', 'Celebrations'], ['activity', 'Activity'],
        ['communications', 'Communications']
    ];
    const panels = {}, buttons = {};
    for (const [key, label] of definitions) {
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'blc-profile-tab-' + key;
        button.dataset.tab = key;
        button.textContent = label;
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-controls', 'blc-profile-panel-' + key);
        button.setAttribute('aria-selected', 'false');
        button.tabIndex = -1;
        button.addEventListener('click', () => selectProfileTab(key));
        tabList.append(button);
        buttons[key] = button;
        const panel = document.createElement('section');
        panel.id = 'blc-profile-panel-' + key;
        panel.className = 'blc-profile-tab-panel';
        panel.dataset.tab = key;
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', button.id);
        panel.tabIndex = 0;
        panel.hidden = true;
        panels[key] = panel;
    }
    function heading(panel, text, description) {
        const h = document.createElement('h3');
        h.className = 'blc-tab-heading'; h.textContent = text;
        const p = document.createElement('p');
        p.className = 'blc-tab-description'; p.textContent = description;
        panel.append(h, p);
    }
    heading(panels.overview, 'Member overview', 'Personal information and membership details at a glance.');
    panels.overview.append(details);
    heading(panels.household, 'Household & family', 'View family connections and manage household membership.');
    panels.household.append(links);
    if (householdHeading?.tagName === 'H3' && householdHeading.parentElement === card) panels.household.append(householdHeading);
    panels.household.append(family);
    if (addWrap?.parentElement === card) panels.household.append(addWrap);
    else if (add?.parentElement === card) panels.household.append(add);
    heading(panels.account, 'Account access', 'Review invitations, recovery eligibility and member account status.');
    profileReviewActions = document.createElement('div');
    const restricted = document.createElement('p');
    restricted.className = 'blc-tab-description blc-activation-restricted';
    restricted.textContent = 'Account activation controls are available only to authorized membership activation administrators.';
    panels.account.append(profileReviewActions, account, restricted);
    heading(panels.edit, 'Edit member information', 'Update personal details and save your changes before leaving the profile.');
    if (editHeading?.tagName === 'H3' && editHeading.parentElement === card) {
        // The new section heading replaces the redundant old heading.
        editHeading.hidden = true;
        panels.edit.append(editHeading);
    }
    panels.edit.append(edit);
    heading(panels.celebrations, 'Celebrations & recognition', 'Manage existing birthday announcement media, subject to member consent.');
    if (celebration?.parentElement === card) panels.celebrations.append(celebration);
    else {
        const p = document.createElement('p'); p.textContent = 'Birthday tools are unavailable in this page layout. Check the Overview tab for any existing controls.';
        panels.celebrations.append(p);
    }
    heading(panels.activity, 'Account activity', 'Latest available invitation and activation milestones. This is not a complete historical audit log.');
    profileActivity = document.createElement('div');
    profileActivity.className = 'blc-profile-activity';
    profileActivity.setAttribute('aria-live', 'polite');
    panels.activity.append(profileActivity);
    mountSmsPanel(panels.communications);
    // Keep any newer, unrecognized controls accessible instead of dropping them.
    for (const node of Array.from(card.children)) {
        if (node !== titleRow && !['STYLE', 'SCRIPT', 'LINK'].includes(node.tagName)) panels.overview.append(node);
    }
    titleRow.classList.add('blc-member-heading-row');
    bar.append(titleRow, tabList);
    card.append(...definitions.map(([key]) => panels[key]));
    profileTabs = { panels, buttons, active: null, list: tabList };
    tabList.addEventListener('keydown', event => {
        const keys = definitions.map(([key]) => key);
        const current = keys.indexOf(event.target.dataset.tab);
        if (current < 0) return;
        let next;
        if (event.key === 'ArrowRight') next = (current + 1) % keys.length;
        else if (event.key === 'ArrowLeft') next = (current + keys.length - 1) % keys.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = keys.length - 1;
        else return;
        event.preventDefault();
        selectProfileTab(keys[next]);
        buttons[keys[next]].focus({ preventScroll: true });
    });
    selectProfileTab('overview', false);
}

function selectProfileTab(key, resetScroll = true) {
    if (!profileTabs?.panels[key]) return;
    profileTabs.active = key;
    for (const [name, panel] of Object.entries(profileTabs.panels)) {
        const selected = name === key;
        panel.hidden = !selected;
        profileTabs.buttons[name].setAttribute('aria-selected', String(selected));
        profileTabs.buttons[name].tabIndex = selected ? 0 : -1;
    }
    if (resetScroll && profileDrawer?.open) profileDrawer.scrollTop = 0;
    if (key === "communications") smsPanel?.blcLoadSms?.();
}

function renderProfileActivity(member, result = null, error = null) {
    if (!profileActivity || selectedId !== member.id) return;
    profileActivity.replaceChildren();
    textRow(profileActivity, 'Membership connection', member.auth_user_id ? 'Linked' : 'Not yet linked');
    if (error) { textRow(profileActivity, 'Account activity', error); return; }
    if (!result) { textRow(profileActivity, 'Account activity', canInviteMembers ? 'Checking latest account activity…' : 'Invitation details are restricted to authorized activation administrators.'); return; }
    const i = result.invitation;
    textRow(profileActivity, 'Latest invitation status', i?.status || 'No invitation recorded');
    const date = value => value && !Number.isNaN(Date.parse(value)) ? new Date(value).toLocaleString() : 'Not recorded / unavailable';
    const rows = [
        ['Invitation created', i?.created_at], ['Email request accepted', i?.sent_at],
        ['Church activation deadline', i?.expires_at], ['Latest successful link request', i?.last_link_sent_at],
        ['Email confirmed', result.email_confirmed_at], ['Last recorded sign-in', result.last_sign_in_at],
        ['Setup form first opened', i?.first_preview_at], ['Activation completed', i?.completed_at]
    ];
    for (const [label, value] of rows) textRow(profileActivity, label, date(value));
    const note = document.createElement('p');
    note.className = 'blc-tab-description';
    note.textContent = 'Email request acceptance does not prove inbox delivery. Missing timestamps do not prove a member never attempted setup.';
    profileActivity.append(note);
}

function ensureProfileDrawer() {
    if (profileDrawer) return profileDrawer;
    const card = byId('profileCard');
    const style = document.createElement('style');
    style.id = 'blc-profile-drawer-style';
    style.textContent = `
        html.blc-profile-drawer-open { overflow: hidden; }
        #blcProfileDrawer {
            position: fixed; inset: 0 0 0 auto; margin: 0;
            box-sizing: border-box; width: min(760px, 100vw);
            max-width: 100vw; height: 100vh; height: 100dvh;
            max-height: 100dvh; padding: 0; overflow: auto;
            overscroll-behavior: contain; border: 0;
            border-left: 1px solid #c6a76a;
            background: #0b1b2b; color: #f8f2e6;
            box-shadow: -16px 0 48px #0007;
        }
        #blcProfileDrawer:not([open]) { display: none !important; }
        #blcProfileDrawer::backdrop { background: #06101db3; }
        #blcProfileDrawer .blc-drawer-bar {
            position: sticky; top: 0; z-index: 20;
            display: flex; flex-wrap: wrap; align-items: center;
            justify-content: space-between; gap: 12px;
            padding: 14px 20px; background: #152d46;
            border-bottom: 1px solid #c6a76a;
        }
        #blcProfileDrawer .blc-drawer-title {
            font-size: .85rem; font-weight: 800;
            letter-spacing: .08em; color: #f2d28c;
        }
        #blcProfileDrawer .blc-drawer-close {
            min-height: 44px; padding: 8px 14px;
            border: 1px solid #d2b578; border-radius: 9px;
            background: #243f59; color: #fff4d9;
            cursor: pointer; font: inherit; font-weight: 700;
        }
        #blcProfileDrawer .blc-drawer-close:focus-visible {
            outline: 3px solid #f2d28c; outline-offset: 3px;
        }
        #blcProfileDrawer #profileCard {
            box-sizing: border-box; width: auto; max-width: none;
            min-width: 0; margin: 16px;
        }
        #blcProfileDrawer .blc-drawer-notice {
            flex-basis: 100%; padding: 12px 14px; border-radius: 9px;
            background: #164e3e; color: #e0fff1; overflow-wrap: anywhere;
        }
        #blcProfileDrawer .blc-drawer-notice[data-error="true"] {
            background: #642c39; color: #fff2f3;
        }
        #blcProfileDrawer .blc-drawer-notice[hidden],
        #blcProfileDrawer .blc-profile-tab-panel[hidden],
        #blcProfileDrawer [hidden] { display: none !important; }
        #blcProfileDrawer { width: min(860px, 100vw); }
        #blcProfileDrawer .blc-member-heading-row {
            flex: 1 0 100%; margin: 0; min-width: 0;
        }
        #blcProfileDrawer .blc-member-heading-row h2 {
            color: #fff3dc; margin: 0; font-size: clamp(1.25rem, 3vw, 1.85rem);
            overflow-wrap: anywhere;
        }
        #blcProfileDrawer .blc-member-heading-row #closeCard { display: none; }
        #blcProfileDrawer .blc-profile-tabs {
            display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
            width: 100%; gap: 7px;
        }
        #blcProfileDrawer .blc-profile-tabs button {
            width: 100%; min-width: 0; min-height: 44px; padding: 9px 5px;
            font: inherit; font-size: .87rem; font-weight: 750; line-height: 1.2;
            color: #e6edf8; background: #24435e; border: 1px solid #58718a;
            border-radius: 9px; cursor: pointer; white-space: normal;
            overflow-wrap: anywhere;
        }
        #blcProfileDrawer .blc-profile-tabs button[data-tab="household"] { background: #185345; }
        #blcProfileDrawer .blc-profile-tabs button[data-tab="account"] { background: #51366b; }
        #blcProfileDrawer .blc-profile-tabs button[data-tab="celebrations"] { background: #6c3449; }
        #blcProfileDrawer .blc-profile-tabs button[data-tab="activity"] { background: #1b535c; }
        #blcProfileDrawer .blc-profile-tabs button[aria-selected="true"] {
            color: #102438; background: #efd099; border-color: #fff0c7;
            box-shadow: inset 0 -3px 0 #a17b39;
        }
        #blcProfileDrawer .blc-profile-tabs button:focus-visible,
        #blcProfileDrawer .blc-profile-tab-panel:focus-visible {
            outline: 3px solid #f2d28c; outline-offset: 3px;
        }
        #blcProfileDrawer .blc-profile-tab-panel { min-width: 0; }
        #blcProfileDrawer #memberActivationPanel:not(.hidden) + .blc-activation-restricted { display: none; }
        #blcProfileDrawer .blc-tab-heading {
            color: #f2d28c; font-size: 1.3rem; margin: 0 0 8px;
        }
        #blcProfileDrawer .blc-tab-description { color: #d1dfec; line-height: 1.6; }
        #blcProfileDrawer .blc-profile-activity > p:not(.blc-tab-description) {
            margin: 0; padding: 12px 0; border-bottom: 1px solid #40536a;
            overflow-wrap: anywhere; line-height: 1.5;
        }
        #blcProfileDrawer #memberActivationConfirmLabel:not([hidden]),
        #blcProfileDrawer #editForm .minor-checkbox {
            display: flex !important; flex-wrap: wrap; align-items: center;
            justify-content: flex-start; gap: 10px; text-align: left;
        }
        #blcProfileDrawer #memberActivationConfirmLabel:not([hidden]) {
            flex-wrap: nowrap; align-items: flex-start; min-height: 44px;
            line-height: 1.5; padding: 10px 0;
        }
        #blcProfileDrawer #memberActivationConfirm,
        #blcProfileDrawer #editForm input[type="checkbox"] {
            appearance: auto; flex: 0 0 20px; width: 20px !important;
            height: 20px !important; min-width: 20px; min-height: 20px;
            max-width: 20px; margin: 2px 0 0 !important; padding: 0 !important;
            accent-color: #e8c789;
        }
        #blcProfileDrawer #editForm .minor-checkbox small { flex: 1 0 100%; }

        #blcProfileDrawer .blc-profile-tabs button[data-tab="communications"] {background:#675128; grid-column:1/-1;}
        #blcProfileDrawer .blc-profile-tabs button[data-tab="communications"][aria-selected="true"] {background:#efd099;color:#102438;}
        #blcProfileDrawer .blc-sms-card {background:#18354a;border:1px solid #8b7853;border-radius:14px;padding:18px;margin:16px 0;}
        #blcProfileDrawer .blc-sms-card label {display:block;margin:14px 0;color:#f2d28c;font-weight:700;}
        #blcProfileDrawer .blc-sms-card :is(input:not([type="checkbox"]),select,textarea) {display:block;width:100%;box-sizing:border-box;margin-top:6px;min-height:44px;background:#111f2d;color:#fff5e4;border:1px solid #75899b;border-radius:8px;padding:10px;font:inherit;}
        #blcProfileDrawer .blc-sms-card button {min-height:44px;margin:10px 0;background:#efd099;color:#102438;border-radius:8px;font-weight:750;}
        #blcProfileDrawer .blc-sms-card button:disabled {opacity:.55;cursor:not-allowed;}
        #blcProfileDrawer .blc-sms-card small {display:block;color:#c8d7e4;line-height:1.5;}
        #blcProfileDrawer .blc-sms-status {background:#184a3f;color:#e2fff1;padding:13px;border-radius:9px;overflow-wrap:anywhere;}
        #blcProfileDrawer .blc-sms-status[data-error="true"] {background:#642c39;color:#fff2f3;}
        #blcProfileDrawer .blc-sms-consent {display:flex!important;align-items:flex-start;gap:10px;line-height:1.5;color:#f1f4f7!important;font-weight:500!important;}
        #blcProfileDrawer .blc-sms-consent input {flex:0 0 20px;width:20px!important;height:20px!important;min-width:20px;margin:2px 0!important;padding:0!important;accent-color:#efd099;}
        #blcProfileDrawer .blc-sms-message {white-space:pre-wrap;overflow-wrap:anywhere;color:#fff4df;background:#101e2c;padding:12px;border-radius:8px;}
        #blcProfileDrawer .blc-sms-history {border-bottom:1px solid #465c70;padding:12px 0;overflow-wrap:anywhere;}
        #blcProfileDrawer .blc-sms-history strong {color:#efd099;}
        #blcProfileDrawer .blc-sms-history p {white-space:pre-wrap;color:#dce8f4;}
        @media (min-width: 720px) {
            #blcProfileDrawer .blc-profile-tabs { grid-template-columns: repeat(6, minmax(0, 1fr)); }
        }
        @media (max-width: 640px) {
            #blcProfileDrawer { width: 100vw; border-left: 0; }
            #blcProfileDrawer #profileCard { margin: 8px; }
            #blcProfileDrawer .blc-drawer-bar { padding: 10px 12px; }
        }
    `;
    document.head.append(style);
    const drawer = document.createElement('dialog');
    drawer.id = 'blcProfileDrawer';
    drawer.setAttribute('aria-labelledby', 'cardTitle');
    const bar = document.createElement('div');
    bar.className = 'blc-drawer-bar';
    const title = document.createElement('span');
    title.className = 'blc-drawer-title';
    title.textContent = 'BRIGHT LIGHT · MEMBER PROFILE';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'blc-drawer-close';
    close.textContent = 'Close profile ×';
    close.autofocus = true;
    close.addEventListener('click', () => {
        selectedId = null;
        closeProfileDrawer();
    });
    profileDrawerNotice = document.createElement('div');
    profileDrawerNotice.className = 'blc-drawer-notice';
    profileDrawerNotice.setAttribute('role', 'status');
    profileDrawerNotice.setAttribute('aria-live', 'polite');
    profileDrawerNotice.hidden = true;
    bar.append(title, close, profileDrawerNotice);
    card.before(drawer);
    drawer.append(bar, card);
    drawer.addEventListener('cancel', event => {
        event.preventDefault();
        selectedId = null;
        closeProfileDrawer();
    });
    profileDrawer = drawer;
    initializeProfileTabs(card, bar);
    return drawer;
}

function showProfileDrawer(memberId) {
    const drawer = ensureProfileDrawer();
    const changed = profileDrawerMember !== memberId;
    if (changed) {
        profileDrawerMember = memberId;
        smsPanel?.blcResetSms?.();
        profileDrawerNotice.hidden = true;
        profileDrawerNotice.textContent = '';
        selectProfileTab('overview', false);
    }
    if (!drawer.open) {
        profileDrawerOrigin = document.activeElement;
        profileDrawerScroll = { x: window.scrollX, y: window.scrollY };
        document.documentElement.classList.add('blc-profile-drawer-open');
        drawer.showModal();
        drawer.scrollTop = 0;
    } else if (changed) {
        drawer.scrollTop = 0;
    }
}

function scrollProfileDrawerTo(element) {
    if (!profileDrawer?.open || !element) return;
    const panel = element.closest('.blc-profile-tab-panel');
    if (panel?.dataset.tab && profileTabs?.active !== panel.dataset.tab) selectProfileTab(panel.dataset.tab);
    const bar = profileDrawer.querySelector('.blc-drawer-bar');
    const top = profileDrawer.scrollTop + element.getBoundingClientRect().top -
        profileDrawer.getBoundingClientRect().top - (bar?.offsetHeight || 0) - 12;
    profileDrawer.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
}

function closeProfileDrawer() {
    ++activationVersion;
    smsPanel?.blcResetSms?.();
    byId('profileCard').classList.add('hidden');
    if (!profileDrawer?.open) return;
    profileDrawer.close();
    document.documentElement.classList.remove('blc-profile-drawer-open');
    if (profileDrawerOrigin?.isConnected) {
        profileDrawerOrigin.focus({ preventScroll: true });
    } else if (byId('search')) {
        byId('search').focus({ preventScroll: true });
    }
    if (profileDrawerScroll) {
        window.scrollTo({ left: profileDrawerScroll.x, top: profileDrawerScroll.y, behavior: 'instant' });
    }
    profileDrawerMember = null;
    profileDrawerOrigin = null;
    profileDrawerScroll = null;
    if (profileDrawerNotice) {
        profileDrawerNotice.hidden = true;
        profileDrawerNotice.textContent = '';
    }
}

// Keep activation outcomes attached to the member and action that produced them.
function showActivationOutcome(member, message, error = false) {
    if (profileDrawer?.open && selectedId === member.id) {
        profileDrawerNotice.textContent = displayName(member) + ' — ' + message;
        profileDrawerNotice.dataset.error = String(error);
        profileDrawerNotice.hidden = false;
    } else {
        notify(displayName(member) + ' — ' + message, error);
    }
}

function openCard(id) {

    const m = roster.find(x => x.id === id);

    if (!m) {
        return notify(
            'Member is outside the current directory page.',
            true
        );
    }

    selectedId = id;

    ensureProfileDrawer();
    void refreshMemberActivation(m);

    byId('profileCard').classList.remove('hidden');

    byId('cardTitle').textContent = displayName(m);

    appendMinorBadge(
        byId('cardTitle'),
        m.date_of_birth
    );

    const d = byId('cardDetails');

    d.replaceChildren();

    textRow(
        d,
        'Member ID',
        `BLC-${String(m.member_number).padStart(6, '0')}`
    );

    textRow(
        d,
        'Contact',
        [m.email, m.phone].filter(Boolean).join(' • ')
    );

    textRow(
        d,
        'Home address',
        [
            m.street_address,
            m.city,
            m.state,
            m.postal_code
        ].filter(Boolean).join(', ')
    );

    textRow(d, 'Status', m.membership_status);
    textRow(d, 'Date of birth', m.date_of_birth);
    textRow(d, 'Wedding anniversary', m.anniversary_date);

    const links = byId('cardLinks');

    links.replaceChildren();
    profileReviewActions?.replaceChildren();
if (
    typeof canInviteMembers !== 'undefined' &&
    canInviteMembers &&
    m.auth_user_id &&
    m.membership_status === 'active'
) {
    (profileReviewActions || links).append(
        linkButton('Request Profile Review', () => {
            window.location.href =
                'profile-review.html?member=' +
                encodeURIComponent(m.id);
        })
    );
}
    const spouse = roster.find(
        x => x.id === m.spouse_member_id
    );

    if (spouse) {

        links.append(
            linkButton(
                'Spouse: ' + displayName(spouse),
                () => openCard(spouse.id)
            )
        );

    } else {

        textRow(
            links,
            'Spouse',
            m.spouse_name_text || 'Not linked'
        );

    }

    const household = households.find(
        x => x.id === m.household_id
    );

    if (household) {

        links.append(
            linkButton(
                'Household: ' + household.household_name,
                () => showHousehold(household.id)
            )
        );

    } else {

        textRow(
            links,
            'Household',
            m.household_name_text || 'Not assigned'
        );

    }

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

    form.elements.new_household_name.value = '';

    syncMinorCheckbox(form);

    fillSelect(
        'editSpouse',
        roster,
        m.spouse_member_id,
        m.id
    );

    fillSelect(
        'editHousehold',
        households,
        m.household_id,
        null
    );

    byId('householdMembers').replaceChildren();
    if (household) showHousehold(household.id, false);
    else textRow(byId('householdMembers'), 'Household', 'No linked household. Assign one in Edit Profile.');

    if (typeof window.blcLoadBirthdayImage === 'function') {

        window.blcLoadBirthdayImage(id);

    }

    showProfileDrawer(m.id);

}

function showHousehold(id, navigate = true) {

    const h = households.find(x => x.id === id);

    if (!h) return;

    const container = byId('householdMembers');

    container.replaceChildren();

    const heading = document.createElement('h3');

    heading.textContent = h.household_name;

    container.append(heading);

    const people = roster.filter(
        m => m.household_id === id
    );

    for (const p of people) {

        const div = document.createElement('div');

        div.className = 'family-row';

        div.append(
            linkButton(
                displayName(p),
                () => openCard(p.id)
            )
        );

        appendMinorBadge(div, p.date_of_birth);

        div.append(
            document.createTextNode(
                ' — ' + p.membership_status
            )
        );

        container.append(div);

    }

    if (!people.length) {

        textRow(
            container,
            'Members',
            'No linked members currently loaded'
        );

    }

    if (navigate) scrollProfileDrawerTo(container);

}

async function householdFor(form) {

    const name =
        form.elements.new_household_name.value.trim();

    if (!name) {

        return {
            id: form.elements.household_id.value || null
        };

    }

    if (name.length < 3 || name.length > 160) {

        throw new Error(
            'Household name must have 3–160 characters.'
        );

    }

    const match = households.find(
        h =>
            h.household_name.trim().toLowerCase() ===
            name.toLowerCase()
    );

    if (match) return { id: match.id };

    const { data, error } = await client
        .from('blc_households')
        .insert({ household_name: name })
        .select('id')
        .single();

    if (error) throw error;

    return { id: data.id };

}

byId('loginForm').addEventListener('submit', async e => {

    e.preventDefault();

    const f = e.currentTarget;

    const { error } = await client.auth.signInWithPassword({

        email: f.elements.email.value.trim(),
        password: f.elements.password.value

    });

    if (error) return notify(error.message, true);

    notify('Signed in.');

    await refreshAdmin();

});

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

        delete payload.member_since;

        if (payload.email?.trim()) {
            payload.email_unavailable = false;
        }

        if (payload.phone?.trim()) {
            payload.mobile_unavailable = false;
        }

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
    const target = roster.find(x => x.id === selectedId);

    try {

        validateMinor(form);

        const m = target;
        if (!m) throw new Error('Select a member before saving.');

        const payload = {

            ...memberPayload(form),

            spouse_member_id:
                form.elements.spouse_member_id.value || null

        };

        payload.honorific =
            form.elements.honorific.value.trim() || null;

        delete payload.member_since;
        delete payload.household_name_text;

        if (payload.email?.trim()) {
            payload.email_unavailable = false;
        }

        if (payload.phone?.trim()) {
            payload.mobile_unavailable = false;
        }

        const { id } = await householdFor(form);
        payload.household_id = id;

        const { error } = await client
            .from('blc_members')
            .update(payload)
            .eq('id', m.id);

        if (error) throw error;

        showActivationOutcome(m,
            'Profile updated successfully. ' +
            'Spouse links are one-way until the other ' +
            'spouse profile is also linked.'
        );

        await loadMembers();

    } catch (err) {

        if (target) showActivationOutcome(target, 'Profile update: ' + err.message, true);
        else notify(err.message, true);

    }

});

attachMinorForm(byId('addForm'));
attachMinorForm(byId('editForm'));

byId('closeCard').addEventListener('click', () => {

    selectedId = null;

    closeProfileDrawer();

});

byId('search').addEventListener('input', renderMembers);

byId('filter').addEventListener('change', renderMembers);

byId('refresh').addEventListener('click', loadMembers);

byId('signOut').addEventListener('click', async () => {

    await client.auth.signOut();

    selectedId = null;

    closeProfileDrawer();

    notify('Signed out.');

    await refreshAdmin();

});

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

        closeProfileDrawer();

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


// ====================================================
// MEMBER ACCOUNT ACTIVATION
// The Edge Function independently verifies each request.
// ====================================================

async function activationRequest(body) {

    const { data, error } = await client.functions.invoke(

        'member-activation',

        { body }

    );

    if (error) {

        let detail;

        try {

            detail = await error.context?.json();

        } catch {}

        throw new Error(
            detail?.error ||
            error.message ||
            'Activation request failed'
        );

    }

    if (data?.error) {

        throw new Error(data.error);

    }

    return data;

}

function activationEligible(m) {

    if (

        !m ||

        m.auth_user_id ||

        m.membership_status !== 'active' ||

        m.email_unavailable ||
        !(m.first_name || '').trim() ||
        !(m.last_name || '').trim() ||

        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            (m.email || '').trim()
        )

    ) return false;

    if (m.date_of_birth) {

        const d = new Date(
            m.date_of_birth + 'T12:00:00'
        );

        const now = new Date();

        const adult = new Date(

            now.getFullYear() - 18,

            now.getMonth(),

            now.getDate(),

            23, 59, 59

        );

        if (d > adult) return false;

    }

    return !roster.some(

        x =>

            x.id !== m.id &&

            (x.email || '').trim().toLowerCase() ===
            m.email.trim().toLowerCase()

    );

}


// ====================================================
// INTELLIGENT MEMBER ACTIVATION STATUS
// ====================================================

async function refreshMemberActivation(m) {
    const version = ++activationVersion;
    const panel = byId('memberActivationPanel');
    const send = byId('sendMemberActivation');
    const cancel = byId('cancelMemberActivation');
    const checkbox = byId('memberActivationConfirm');
    const label = byId('memberActivationConfirmLabel');
    const status = byId('memberActivationStatus');
    panel.classList.toggle('hidden', !canInviteMembers);
    checkbox.checked = false;
    send.disabled = true;
    send.hidden = true;
    send.dataset.ready = 'no';
    send.dataset.action = '';
    label.hidden = true;
    cancel.hidden = true;
    cancel.disabled = activationBusy;
    byId('memberActivationEmail').textContent = 'Email on file: ' + (m.email || 'Not available');
    status.textContent = 'Checking member account status…';
    renderProfileActivity(m);
    if (!canInviteMembers) return;
    if (m.auth_user_id) status.textContent = 'Account linked. Member may sign in using existing credentials.';
    try {
        const result = await activationRequest({action:'status',member_id:m.id});
        if (version !== activationVersion || selectedId !== m.id) return;
        renderProfileActivity(m, result);
        if (m.auth_user_id) { status.textContent = 'Account linked. Member may sign in using existing credentials.'; return; }
        const {invitation,account_status,can_recover,recovery_mode,email_confirmed_at,last_sign_in_at}=result;
        const messages = {
            linked:'Account linked. No invitation needed.',
            new_account:'Ready for individual account setup invitation.',
            existing_verified:'Existing verified account detected. Review the account-linking process.',
            existing_unverified:'Existing unverified account detected. Review the previous invitation.',
            account_conflict:'Authentication account conflict. Administrative review required.',
            missing_email:'Add an individual email address before activation.',
            invalid_email:'Correct the email address on file.',
            missing_name:'Save first and last names before inviting.',
            shared_email:'This email is shared with another profile. Review required.',
            inactive:'Only active members are eligible for account activation.',
            minor:'Guardian account workflow required.',
            adult_verification_required:'Review eligibility with church administration.'
        };
        const active=invitation && ['prepared','sent'].includes(invitation.status);
        let message=messages[account_status] || 'Account status unavailable. Administrative review required.';
        if(invitation?.status==='prepared') {
            status.textContent='Invitation preparation pending. Review before sending again.';
            return;
        }
        if(account_status==='linked') {status.textContent=messages.linked;return;}
        if(can_recover===true && ['new_window','refresh_link'].includes(recovery_mode)) {
            message = email_confirmed_at
                ? 'Email verified; membership setup is incomplete. Send a fresh secure link to resume.'
                : 'Previously invited; email verification is incomplete. Send a fresh secure link.';
            send.textContent=email_confirmed_at?'Resume Account Setup':'Resend Activation Email';
            send.dataset.action='recover';
        } else if(account_status==='new_account' && !active) {
            send.textContent='Send Activation Email';
            send.dataset.action='send';
        } else if(active && invitation.status==='sent') {
            message='Invitation sent. Recovery is not currently available; review the account before resending.';
        }
        if(invitation) {
            message += ' Previous invitation: ' + invitation.status + '.';
            if(invitation.expires_at) message += ' Church activation deadline: ' + new Date(invitation.expires_at).toLocaleString() + '.';
            if(invitation.first_preview_at) message += ' Setup form opened: ' + new Date(invitation.first_preview_at).toLocaleString() + '.';
            if(invitation.last_link_sent_at) message += ' Latest link requested successfully: ' + new Date(invitation.last_link_sent_at).toLocaleString() + '.';
        }
        if(last_sign_in_at) message += ' Last recorded sign-in: ' + new Date(last_sign_in_at).toLocaleString() + '.';
        if(send.dataset.action && !activationEligible(m)) {
            message += ' Verify this member’s eligibility and individual email before continuing.';
            send.dataset.action='';
        }
        status.textContent=message;
        cancel.hidden=invitation?.status!=='sent';
        if(send.dataset.action) {
            send.hidden=false;
            label.hidden=false;
            send.dataset.ready='yes';
        }
    } catch(e) {
        if(version===activationVersion && selectedId===m.id) {
            renderProfileActivity(m, null, 'Unable to load invitation activity: ' + e.message);
            status.textContent=m.auth_user_id ? 'Account linked. Invitation activity unavailable.' : e.message;
            send.disabled=true;
            send.hidden=true;
            send.dataset.ready='no';
            send.dataset.action='';
        }
    }
}

byId('memberActivationConfirm').addEventListener('change', () => {
    byId('sendMemberActivation').disabled = activationBusy ||
        !byId('memberActivationConfirm').checked ||
        byId('sendMemberActivation').dataset.ready !== 'yes';
});

byId('sendMemberActivation').addEventListener('click', async () => {
    const m=roster.find(x=>x.id===selectedId);
    const send=byId('sendMemberActivation');
    const action=send.dataset.action;
    if(activationBusy || !canInviteMembers || !activationEligible(m) ||
       !byId('memberActivationConfirm').checked || send.dataset.ready!=='yes' ||
       !['send','recover'].includes(action)) return;
    if(!confirm((action==='recover'?'Send a fresh secure account setup link to ':'Send a secure account setup invitation to ')+m.email+'? Confirm that this is the member’s individual email and applicable guardian authorization has been verified.')) return;
    activationBusy=true;
    if (profileDrawerNotice) profileDrawerNotice.hidden = true;
    send.disabled=true;
    try {
        const latest = await activationRequest({ action: 'status', member_id: m.id });
        const validRecovery = latest.can_recover === true &&
            ['new_window', 'refresh_link'].includes(latest.recovery_mode);
        const activeInvitation = ['prepared', 'sent'].includes(latest.invitation?.status);
        const validInitial = latest.account_status === 'new_account' && !activeInvitation && !validRecovery;
        if ((action === 'recover' && !validRecovery) || (action === 'send' && !validInitial)) {
            throw new Error('Account status changed. Review the refreshed recovery controls before sending.');
        }
        const result = await activationRequest({action,member_id:m.id,expected_email:m.email,email_and_guardian_confirmed:true});
        if (result?.sent !== true) throw new Error('Email request could not be confirmed. Check invitation history before retrying.');
        showActivationOutcome(m, action==='recover'?'Fresh activation link request accepted by the email provider.':'Account setup invitation submitted to the email provider.');
    } catch(e) {
        showActivationOutcome(m, (action === 'recover' ? 'Recovery request: ' : 'Initial invitation: ') + e.message, true);
    } finally {
        activationBusy=false;
        const current=roster.find(x=>x.id===selectedId);
        if(current && canInviteMembers) await refreshMemberActivation(current);
    }
});

// ====================================================
// CANCEL MEMBER ACTIVATION INVITATION
// ====================================================

byId('cancelMemberActivation').addEventListener(

    'click',

    async () => {

        const m = roster.find(
            x => x.id === selectedId
        );

        if (

            !m ||

            activationBusy ||

            !canInviteMembers

        ) return;

        if (!confirm(
            'Cancel this membership invitation?'
        )) return;

        activationBusy = true;

        byId('cancelMemberActivation').disabled = true;

        try {

            await activationRequest({

                action: 'cancel',

                member_id: m.id

            });

            showActivationOutcome(m, 'Invitation cancelled. The membership record remains unchanged.');

        } catch (e) {

            showActivationOutcome(m, 'Cancellation: ' + e.message, true);

        } finally {

            activationBusy = false;

            byId('cancelMemberActivation').disabled = false;

            if (selectedId === m.id) {

                await refreshMemberActivation(m);

            }

        }

    }

);


// ====================================================
// INITIALIZE MEMBER MANAGEMENT
// ====================================================

refreshAdmin();



