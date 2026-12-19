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
