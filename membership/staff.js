'use strict';
(() => {
  const roleNames={super_admin:'Super Administrator',admin:'Administrator',secretary:'Membership Secretary',treasurer:'Treasurer',media:'Media Administrator',events:'Events Administrator'};
  // Only show links to existing implemented modules. Other permissions are
  // reserved for future separately protected pages.
  const modules=[
    {permission:'members_edit', label:'Member Management',href:'admin.html',description:'View member records'},
    {permission:'reports_view', label:'Missing Information Report',href:'missing-info-report.html',description:'Identify incomplete profiles'},
    {permission:'invitations_manage',label:'Invite Administrators',href:'invite.html',description:'Assign access and send account invitations'}
  ];
  const msg=(s,bad=false)=>{const el=byId('message');el.textContent=s;el.className=bad?'notice error':'notice';};
  // =========================================
// GIVELIFY PERMISSION ADMINISTRATION
// =========================================

const GIVELIFY_PERMISSION = 'givelify_manage';

const givelifyAdminRoles = [
    'admin',
    'super_admin'
];

async function manageGivelifyAccess(event) {

    event.preventDefault();

    const form = event.currentTarget;

    const status = byId('givelifyAccessStatus');

    const targetId =
        byId('givelifyTargetUser').value.trim();

    const action =
        event.submitter?.value || 'check';

    const buttons =
        form.querySelectorAll('button');

    const uuidPattern =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    function report(message, error = false) {

        status.textContent = message;

        status.className =
            error ? 'notice error' : 'notice';
    }

    if (!uuidPattern.test(targetId)) {

        report(
            'Enter a valid Supabase user UUID.',
            true
        );

        return;
    }

    buttons.forEach(button => {
        button.disabled = true;
    });

    try {

        // Reverify the acting administrator.
        const actor = await currentUser();

        if (!actor) {

            throw new Error(
                'Please sign in again.'
            );
        }

        const actorRole = await client
            .from('blc_staff_roles')
            .select('role')
            .eq('auth_user_id', actor.id)
            .maybeSingle();

        if (
            actorRole.error ||
            !givelifyAdminRoles.includes(
                actorRole.data?.role
            )
        ) {

            throw new Error(
                'Administrator authorization required.'
            );
        }

        // Check current assignment.
        const existing = await client
            .from('blc_staff_permissions')
            .select('permission')
            .eq('auth_user_id', targetId)
            .eq('permission', GIVELIFY_PERMISSION)
            .maybeSingle();

        if (existing.error) {
            throw existing.error;
        }

        if (action === 'check') {

            report(
                existing.data
                    ? 'Givelify access is GRANTED.'
                    : 'Givelify access is NOT GRANTED.'
            );

            return;
        }

        if (action === 'grant') {

            if (existing.data) {

                report(
                    'Givelify access is already granted.'
                );

                return;
            }

            if (!window.confirm(
                'Grant this account Givelify management access?'
            )) return;

            const result = await client
                .from('blc_staff_permissions')
                .insert({
                    auth_user_id: targetId,
                    permission: GIVELIFY_PERMISSION
                })
                .select('auth_user_id')
                .single();

            if (result.error) {
                throw result.error;
            }

            report(
                'Givelify management access granted successfully.'
            );

        } else if (action === 'revoke') {

            if (!existing.data) {

                report(
                    'This account does not currently have access.'
                );

                return;
            }

            if (!window.confirm(
                'Revoke this account’s Givelify management access?'
            )) return;

            const result = await client
                .from('blc_staff_permissions')
                .delete()
                .eq('auth_user_id', targetId)
                .eq('permission', GIVELIFY_PERMISSION)
                .select('auth_user_id');

            if (result.error) {
                throw result.error;
            }

            if (!result.data?.length) {

                throw new Error(
                    'Revocation could not be verified.'
                );
            }

            report(
                'Givelify management access revoked successfully.'
            );
        }

    } catch (error) {

        report(
            error.message ||
            'Unable to update Givelify access.',
            true
        );

    } finally {

        buttons.forEach(button => {
            button.disabled = false;
        });
    }
}
  async function refresh(){

    // Administrative panel remains hidden
    // until the user's role is verified.

    byId('givelifyAccessPanel').hidden = true;

    byId('givelifyTargetUser').value = '';

    byId('givelifyAccessStatus').textContent =
        'Select an authorized account to manage access.';

    const user = await currentUser();
    byId('loginPanel').hidden=!!user;byId('portal').hidden=!user;byId('logout').classList.toggle('hidden',!user);
    if(!user){msg('Please sign in to continue.');return;}
    const [r,p,m]=await Promise.all([
      client.from('blc_staff_roles').select('role').eq('auth_user_id',user.id).maybeSingle(),
      client.from('blc_staff_permissions').select('permission').eq('auth_user_id',user.id),
      client.from('blc_members').select('id,first_name,last_name').eq('auth_user_id',user.id).maybeSingle()
    ]);
    if(r.error||p.error||m.error)return msg((r.error||p.error||m.error).message,true);
    const permissions=new Set((p.data||[]).map(x=>x.permission));
    // Only authorized administrators can manage
// individual Givelify assignments.

byId('givelifyAccessPanel').hidden =
    !givelifyAdminRoles.includes(r.data?.role);
    // Navigate directly to Financial Access
// Management when launched from portal.html.

if (
    !byId('givelifyAccessPanel').hidden &&
    window.location.hash === '#givelifyAccessPanel'
) {

    requestAnimationFrame(() => {

        byId('givelifyAccessPanel').scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

    });

}
    byId('welcome').textContent=`Welcome${m.data?.first_name?', '+m.data.first_name:''}`;
    byId('roleLabel').textContent=r.data?`Assigned role: ${roleNames[r.data.role]||r.data.role}`:'Member account (no staff role)';
    byId('profileHint').textContent=m.data?`View your linked profile: ${m.data.first_name} ${m.data.last_name}`:'Create or request a link to your membership profile';
    const area=byId('tools');area.replaceChildren();
    for(const module of modules){if(!permissions.has(module.permission))continue;
      const a=document.createElement('a');a.className='portal-tile';a.href=module.href;
      const title=document.createElement('strong');title.textContent=module.label;
      const subtitle=document.createElement('span');subtitle.textContent=module.description;a.append(title,subtitle);area.append(a);
    }
    byId('noTools').classList.toggle('hidden',area.children.length>0);
    msg('Signed in successfully.');
  }
  byId('loginForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;
    const {error}=await client.auth.signInWithPassword({email:f.elements.email.value.trim(),password:f.elements.password.value});
    if(error)return msg(error.message,true);await refresh();
  });
  byId('logout').addEventListener('click',async()=>{await client.auth.signOut();await refresh();});
    byId('givelifyAccessForm')
      .addEventListener(
          'submit',
          manageGivelifyAccess
      );

  refresh();

})();

// ====================================================
// FINANCIAL ACCESS — MEMBER NAME SELECTOR
// ====================================================

(() => {
    'use strict';

    let financialMembers = [];
    let requestVersion = 0;
    let activeUser = null;

    const el = id => document.getElementById(id);

    function memberLabel(m) {

        const name = [
            m.first_name,
            m.last_name
        ].filter(Boolean).join(' ');

        const number = String(
            m.member_number ?? ''
        ).padStart(6, '0');

        const status =
            m.membership_status === 'active'
                ? ''
                : ` — ${m.membership_status}`;

        return `${name} — BLC-${number}${status}`;
    }

    function renderFinancialMembers() {

        const select = el('givelifyTargetUser');

        const search = el('financialMemberSearch')
            .value.trim().toLowerCase();

        select.replaceChildren(
            new Option('Select a church member', '')
        );

        const filtered = financialMembers.filter(m =>
            memberLabel(m)
                .toLowerCase()
                .includes(search)
        );

        for (const member of filtered) {

            select.add(
                new Option(
                    memberLabel(member),
                    member.auth_user_id
                )
            );

        }

        select.disabled = filtered.length === 0;

        el('financialMemberNote').textContent =
            filtered.length
                ? `${filtered.length} linked member accounts available.`
                : 'No matching linked member accounts.';

    }

    async function loadFinancialMembers() {

        const version = ++requestVersion;

        const select = el('givelifyTargetUser');
        const note = el('financialMemberNote');

        if (!select || !note) return;

        financialMembers = [];

        select.replaceChildren(
            new Option('Loading members...', '')
        );

        select.disabled = true;

        note.textContent = 'Checking authorization...';

        try {

            const {
                data: { user },
                error: authError
            } = await client.auth.getUser();

            if (authError || !user) {
                throw new Error('Please sign in.');
            }

            activeUser = user.id;

            const { data: staff, error: roleError } =
                await client
                    .from('blc_staff_roles')
                    .select('role')
                    .eq('auth_user_id', user.id)
                    .maybeSingle();

            if (
                roleError ||
                !staff ||
                !['admin', 'super_admin']
                    .includes(staff.role)
            ) {
                throw new Error(
                    'Administrator authorization required.'
                );
            }

            const { data: permission, error: permError } =
                await client
                    .from('blc_staff_permissions')
                    .select('permission')
                    .eq('auth_user_id', user.id)
                    .eq('permission', 'members_view')
                    .maybeSingle();

            if (permError || !permission) {
                throw new Error(
                    'Member directory viewing permission is required.'
                );
            }

            const members = [];
            const pageSize = 100;

            for (let offset = 0; ; offset += pageSize) {

                const { data, error } = await client
                    .from('blc_members')
                    .select(`
                        id,
                        member_number,
                        first_name,
                        last_name,
                        membership_status,
                        auth_user_id
                    `)
                    .not('auth_user_id', 'is', null)
                    .order('id')
                    .range(offset, offset + pageSize - 1);

                if (error) throw error;

                if (version !== requestVersion) return;

                members.push(...(data || []));

                if (!data || data.length < pageSize) break;

            }

            const current = await client.auth.getUser();

            if (version !== requestVersion) return;

            if (
                current.error ||
                current.data?.user?.id !== user.id
            ) {
                throw new Error('Session changed. Sign in again.');
            }

            const collator = new Intl.Collator(
                'en-US',
                { sensitivity: 'base', numeric: true }
            );

            financialMembers = members.sort((a, b) =>
                collator.compare(
                    a.last_name || '',
                    b.last_name || ''
                ) ||
                collator.compare(
                    a.first_name || '',
                    b.first_name || ''
                )
            );

            renderFinancialMembers();

        } catch (error) {

            if (version !== requestVersion) return;

            financialMembers = [];

            select.replaceChildren(
                new Option('Members unavailable', '')
            );

            select.disabled = true;

            note.textContent = error.message;

        }

    }

    function initializeFinancialMembers() {

        const search = el('financialMemberSearch');
        const refresh = el('refreshFinancialMembers');

        if (!search || !el('givelifyTargetUser')) return;

        search.addEventListener(
            'input',
            renderFinancialMembers
        );

        refresh?.addEventListener(
            'click',
            loadFinancialMembers
        );

        client.auth.onAuthStateChange((event, session) => {

            if (event === 'SIGNED_OUT') {

                ++requestVersion;
                activeUser = null;
                financialMembers = [];

                renderFinancialMembers();

            } else if (
                event === 'SIGNED_IN' &&
                session?.user?.id !== activeUser
            ) {

                setTimeout(loadFinancialMembers, 0);

            }

        });

        loadFinancialMembers();

    }

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            initializeFinancialMembers,
            { once: true }
        );

    } else {

        initializeFinancialMembers();

    }

})();
