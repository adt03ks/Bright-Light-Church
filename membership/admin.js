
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

    if (roleError) return notify(roleError.message, true);

    if (user && !authorized) {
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

        byId('profileCard').classList.add('hidden');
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
                linkButton('Set Up Account', () => {

                    openCard(m.id);

                    byId('memberActivationPanel')
                        .scrollIntoView({
                            behavior: 'smooth',
                            block: 'start'
                        });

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
function openCard(id) {

    const m = roster.find(x => x.id === id);

    if (!m) {
        return notify(
            'Member is outside the current directory page.',
            true
        );
    }

    selectedId = id;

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
if (
    typeof canInviteMembers !== 'undefined' &&
    canInviteMembers &&
    m.auth_user_id &&
    m.membership_status === 'active'
) {
    links.append(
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

    if (typeof window.blcLoadBirthdayImage === 'function') {

        window.blcLoadBirthdayImage(id);

    }

    byId('profileCard').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });

}

function showHousehold(id) {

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

    container.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
    });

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

        if (payload.email?.trim()) {
            payload.email_unavailable = false;
        }

        if (payload.phone?.trim()) {
            payload.mobile_unavailable = false;
        }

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

attachMinorForm(byId('addForm'));
attachMinorForm(byId('editForm'));

byId('closeCard').addEventListener('click', () => {

    selectedId = null;

    byId('profileCard').classList.add('hidden');

    returnToMemberSearch();

});

byId('search').addEventListener('input', renderMembers);

byId('filter').addEventListener('change', renderMembers);

byId('refresh').addEventListener('click', loadMembers);

byId('signOut').addEventListener('click', async () => {

    await client.auth.signOut();

    selectedId = null;

    byId('profileCard').classList.add('hidden');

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

        byId('profileCard').classList.add('hidden');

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

    panel.classList.toggle(
        'hidden',
        !canInviteMembers
    );

    checkbox.checked = false;

    send.disabled = true;
    send.hidden = true;
    send.dataset.ready = 'no';

    label.hidden = true;
    cancel.hidden = true;

    byId('memberActivationEmail').textContent =
        'Email on file: ' +
        (m.email || 'Not available');

    status.textContent =
        'Checking member account status...';

    if (!canInviteMembers) return;

    try {

        const {
            invitation,
            account_status
        } = await activationRequest({

            action: 'status',

            member_id: m.id

        });

        if (

            version !== activationVersion ||

            selectedId !== m.id

        ) return;

        const messages = {

            linked:
                'Account linked. Member may sign in using existing credentials.',

            new_account:
                'Ready for individual account setup invitation.',

            existing_verified:
                'Existing verified account detected. Use the secure profile-linking approval process.',

            existing_unverified:
                'An unverified account already exists. Review the previous activation before proceeding.',

            account_conflict:
                'Authentication account conflict. Administrative review required.',

            missing_email:
                'An individual email address must be added before activation.',

            invalid_email:
                'The email address on file is invalid.',

            shared_email:
                'This email is shared with another membership profile. Review required.',

            minor:
                'Minor member. Guardian account workflow required.',

            inactive:
                'Only active members are eligible for account activation.',

            adult_verification_required:
                'Verify adult eligibility and update the member date of birth before sending an invitation.'

        };

        if (account_status === 'linked') {

            status.textContent = messages.linked;

            return;

        }

        const activeInvitation =

            invitation &&

            ['prepared', 'sent'].includes(
                invitation.status
            );

        if (activeInvitation) {

            status.textContent =

                invitation.status === 'sent'

                ? 'Invitation sent. Expires no later than ' +

                  new Date(
                      invitation.expires_at
                  ).toLocaleString() + '.'

                : 'Invitation preparation pending. Review before attempting another invitation.';

            cancel.hidden =
                invitation.status !== 'sent';

            return;

        }

        status.textContent =

            messages[account_status] ||

            'Account status unavailable. Administrative review required.';

        const eligible =

            account_status === 'new_account' &&

            activationEligible(m);

        if (eligible) {

            label.hidden = false;

            send.hidden = false;

            send.dataset.ready = 'yes';

            if (invitation) {

                status.textContent +=

                    ' Previous invitation: ' +

                    invitation.status + '.';

            }

        }

    } catch (e) {

        if (

            version === activationVersion &&

            selectedId === m.id

        ) {

            status.textContent = e.message;

            send.disabled = true;

            send.hidden = true;

            send.dataset.ready = 'no';

        }

    }

}


// ====================================================
// ACTIVATION CONFIRMATION
// ====================================================

byId('memberActivationConfirm').addEventListener(

    'change',

    () => {

        byId('sendMemberActivation').disabled =

            activationBusy ||

            !byId('memberActivationConfirm').checked ||

            byId('sendMemberActivation').dataset.ready !== 'yes';

    }

);


// ====================================================
// SEND MEMBER ACTIVATION EMAIL
// ====================================================

byId('sendMemberActivation').addEventListener(

    'click',

    async () => {

        const m = roster.find(
            x => x.id === selectedId
        );

        if (

            activationBusy ||

            !canInviteMembers ||

            !activationEligible(m) ||

            !byId('memberActivationConfirm').checked ||

            byId('sendMemberActivation').dataset.ready !== 'yes'

        ) return;

        if (!confirm(

            'Send a secure account setup invitation to ' +

            m.email + '?'

        )) return;

        activationBusy = true;

        byId('sendMemberActivation').disabled = true;

        try {

            await activationRequest({

                action: 'send',

                member_id: m.id,

                expected_email: m.email,

                adult_and_email_confirmed: true

            });

            notify(
                'Account setup invitation submitted to the email provider.'
            );

            if (selectedId === m.id) {

                await refreshMemberActivation(m);

            }

        } catch (e) {

            notify(e.message, true);

            if (selectedId === m.id) {

                await refreshMemberActivation(m);

                byId('memberActivationStatus').textContent =
                    e.message;

            }

        } finally {

            activationBusy = false;

        }

    }

);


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

            notify(
                'Invitation cancelled. The membership record remains unchanged.'
            );

        } catch (e) {

            notify(e.message, true);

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
