'use strict';

(() => {

  const el = id => document.getElementById(id);

  const FUNDRAISER_ADMIN_URL = '../fundraiser/admin.html';

  const notice = (text, err = false) => {
    const n = el('message');
    n.textContent = text;
    n.className = 'notice' + (err ? ' error' : '');
    n.hidden = false;
  };

  // ============================================
  // SUPABASE CONNECTION
  // ============================================

  if (
    !window.supabase?.createClient ||
    !window.BLC_SUPABASE_URL ||
    !window.BLC_SUPABASE_ANON_KEY
  ) {
    el('loading').textContent =
      'The portal needs a valid Supabase config.js connection.';
    return;
  }

  const db = window.supabase.createClient(
    window.BLC_SUPABASE_URL,
    window.BLC_SUPABASE_ANON_KEY
  );

  // ============================================
  // STANDARD PORTAL CARD
  // ============================================

  const makeCard = (title, summary, url, symbol) => {

    const a = document.createElement('a');

    a.className = 'portal-card private';
    a.href = url;

    const icon = document.createElement('span');

    icon.className = 'symbol';
    icon.textContent = symbol;
    icon.setAttribute('aria-hidden', 'true');

    const h = document.createElement('h3');
    h.textContent = title;

    const p = document.createElement('p');
    p.textContent = summary;

    const action = document.createElement('span');

    action.className = 'launch';
    action.textContent = 'Open ' + title + ' →';

    a.append(icon, h, p, action);

    return a;

  };

  // ============================================
  // INDIVIDUAL ROLE LOOKUP
  // ============================================

  async function getOwnRecord(table, userId, columns) {

    try {

      const { data, error } = await db
        .from(table)
        .select(columns)
        .eq('auth_user_id', userId)
        .maybeSingle();

      if (error) {

        console.warn(
          'Permission lookup unavailable:',
          table,
          error.message
        );

        return null;

      }

      return data;

    } catch (err) {

      console.warn(
        'Permission lookup failed:',
        table,
        err
      );

      return null;

    }

  }

  // ============================================
  // INDIVIDUAL STAFF PERMISSIONS
  // ============================================

  async function getOwnPermissions(userId) {

    try {

      const { data, error } = await db
        .from('blc_staff_permissions')
        .select('permission')
        .eq('auth_user_id', userId);

      if (error) {

        console.warn(
          'Staff permission lookup failed:',
          error.message
        );

        return [];

      }

      return (data || []).map(
        row => row.permission
      );

    } catch (err) {

      console.warn(
        'Could not load staff permissions:',
        err
      );

      return [];

    }

  }

  // ============================================
  // LOAD PRIMARY CHURCH PORTAL
  // ============================================

  async function load() {

    const { data, error } = await db.auth.getUser();

    if (error || !data?.user) {

      location.replace('login.html');
      return;

    }

    const user = data.user;

    el('account-email').textContent =
      user.email || '';

    // ============================================
    // LOAD MEMBERSHIP AND AUTHORIZATION RECORDS
    // ============================================

    const [
      memberResult,
      claimResult,
      staff,
      finance,
      content,
      fundraiser,
      permissions

    ] = await Promise.all([

      db.from('blc_members')
        .select(
          'first_name,last_name,membership_status,member_number'
        )
        .eq('auth_user_id', user.id)
        .maybeSingle(),

      db.from('blc_profile_claims')
        .select('status')
        .eq('requester_auth_user_id', user.id)
        .maybeSingle(),

      getOwnRecord(
        'blc_staff_roles',
        user.id,
        'role'
      ),

      getOwnRecord(
        'blc_finance_roles',
        user.id,
        'role'
      ),

      getOwnRecord(
        'blc_content_roles',
        user.id,
        'role'
      ),

      getOwnRecord(
        'blc_fundraiser_roles',
        user.id,
        'role'
      ),

      getOwnPermissions(user.id)

    ]);

    const member = memberResult.error
      ? null
      : memberResult.data;

    const hasPermission = permission =>
      permissions.includes(permission);

    // ============================================
    // MEMBERSHIP-FIRST ELIGIBILITY
    // ============================================

    const isActiveMember = Boolean(
      member &&
      member.membership_status === 'active'
    );

    const isSuperAdmin = Boolean(
      isActiveMember &&
      staff &&
      staff.role === 'super_admin'
    );

    const isAdministrator = Boolean(
      isActiveMember &&
      staff &&
      ['super_admin', 'admin'].includes(staff.role)
    );

    // ============================================
    // PERSONAL MEMBERSHIP INFORMATION
    // ============================================

    el('display-name').textContent = member

      ? 'Welcome, ' +
        [
          member.first_name,
          member.last_name
        ]
          .filter(Boolean)
          .join(' ') + '!'

      : 'Welcome, church member!';

    el('member-status').textContent = member

      ? 'Membership: ' +
        member.membership_status

      : claimResult.data?.status === 'pending'

        ? 'Profile linking: Awaiting review'

        : claimResult.data?.status === 'rejected'

          ? 'Profile linking: Needs review'

          : 'Profile not linked';

    el('profile-hint').textContent = member

      ? 'Member ID: BLC-' +
        String(member.member_number)
          .padStart(6, '0')

      : claimResult.data?.status === 'pending'

        ? 'Your profile connection request is under church administrator review.'

        : 'Open My Member Profile to request secure linking to an existing church record.';

    // ============================================
    // AUTHORIZED ADMINISTRATIVE TOOLS
    // ============================================

    const links = el('staff-links');

    links.replaceChildren();

    // Administrative navigation requires an active,
    // linked membership profile.
    //
    // Actual module authorization remains enforced
    // by the backend and each protected page.

    if (isActiveMember) {

      // ==========================================
      // MEMBERSHIP ADMINISTRATION
      // ==========================================

      if (
        staff &&
        ['super_admin', 'admin', 'secretary']
          .includes(staff.role)
      ) {

        links.append(
          makeCard(
            'Membership Admin',
            'Manage member records, account activation invitations, family connections, and pending membership profiles.',
            'admin.html',
            '♧'
          )
        );

        links.append(
          makeCard(
            'Account Linking Requests',
            'Review existing member matches and connect registered logins.',
            'claims-admin.html',
            '♙'
          )
        );

        links.append(
          makeCard(
            'Missing Information Report',
            'Identify membership profiles missing birthdates, contact information, or mailing addresses.',
            'missing-info-report.html',
            '▤'
          )
        );

        links.append(
          makeCard(
            'Events & Birthdays Admin',
            'Manage church events and approved public birthday announcements.',
            'calendar-admin.html',
            '▦'
          )
        );

      }

// ==========================================
// COMMUNICATIONS ADMINISTRATION
// ==========================================

if (
  isSuperAdmin &&
  hasPermission('members_edit')
) {

  links.append(
    makeCard(
      'Communications Center',
      'Compose church messages, select audiences, and verify SMS recipient eligibility.',
      'communications.html',
      '✉'
    )
  );

  links.append(
    makeCard(
      'Ministry & Communication Groups',
      'Create communication groups and manage member assignments by ministry or team.',
      'communication-groups.html',
      '♧'
    )
  );
links.append(
  makeCard(
    'SMS Enrollment Center',
    'Record member SMS authorizations and synchronize eligible contacts with SlickText.',
    'sms-enrollment.html',
    '✓'
  )
);
links.append(
  makeCard(
    'Communication Automations',
    'Manage automated church messages, transmission history, and individual automation settings.',
    'communication-automations.html',
    '⚙'
  )
);
}
      
      // ==========================================
      // SUNDAY SCHOOL
      if (isSuperAdmin || (staff && (hasPermission('sunday_school_edit') || hasPermission('sunday_school_publish')))) {
        links.append(makeCard(
          'Sunday School Manager',
          'Prepare quarterly study guides, weekly lessons and discussion questions.',
          'sunday-school-admin.html',
          '✦'
        ));
      }

      // CONTENT ADMINISTRATION
      // ==========================================

      if (
        content &&
        ['content_admin', 'content_editor']
          .includes(content.role)
      ) {

        links.append(
          makeCard(
            'Content Admin',
            'Update website photographs, headlines, announcements, and captions.',
            'content-admin.html',
            '✦'
          )
        );

      }

      // ==========================================
      // FINANCE CENTER
      // ==========================================

      if (
        finance &&
        [
          'finance_admin',
          'treasurer',
          'finance_entry',
          'hr_admin'
        ].includes(finance.role)
      ) {

        links.append(
          makeCard(
            'Finance Center',
            'Access the financial management workspace authorized by your assigned finance role.',
            'finance.html',
            '＄'
          )
        );

      }

      // ==========================================
      // FUNDRAISER ADMINISTRATION
      // ==========================================

      const canManageFundraiser = Boolean(
        staff &&
        hasPermission('fundraiser_manage')
      );

      if (
        canManageFundraiser &&
        FUNDRAISER_ADMIN_URL
      ) {

        links.append(
          makeCard(
            'Fundraiser Administration',
            'Manage church fundraisers, registrations, contributions, and entries.',
            FUNDRAISER_ADMIN_URL,
            '🎟'
          )
        );

      }

      // ==========================================
      // FUNDRAISER LOG
      // ==========================================

      if (
        fundraiser &&
        [
          'fundraiser_admin',
          'fundraiser_entry'
        ].includes(fundraiser.role)
      ) {

        links.append(
          makeCard(
            'Fundraiser Log',
            'Private in-person collection records and fundraiser activity.',
            'fundraiser-log.html',
            '▣'
          )
        );

      }

      // ==========================================
      // FINANCIAL ACCESS MANAGEMENT
      // ==========================================
      // Admin and Super Admin accounts only.

      if (isAdministrator) {

        links.append(
          makeCard(
            'Financial Access Management',
            'Grant, review and revoke individual Givelify account management permissions.',
            'staff.html#givelifyAccessPanel',
            '⚿'
          )
        );

      }

      // ==========================================
      // STAFF AUTHORIZATION CENTER
      // ==========================================
      // Super Admin with invitation-management
      // permission only.

      if (
        isSuperAdmin &&
        hasPermission('invitations_manage')
      ) {

        links.append(
          makeCard(
            'Staff Authorization Center',
            'Assign approved church staff roles and individual administrative permissions to existing activated members.',
            'invite.html',
            '⚙'
          )
        );

      }

    }


// ============================================
// FUTURE FORWARD — MASTER COMMAND CENTER
// ============================================

if (isActiveMember && staff) {

    try {

        const ffPermissions = [
            'future_forward_view',
            'future_forward_manage',
            'future_forward_outreach',
            'future_forward_letters',
            'future_forward_finance',
            'future_forward_graduates',
            'future_forward_publish',
            'future_forward_reports'
        ];

        const { data: ffAccess, error: ffError } =
            await db
                .from('blc_ff_staff_permissions')
                .select('permission')
                .eq('auth_user_id', user.id);

        const canAccessFutureForward =
            isSuperAdmin ||
            (
                !ffError &&
                (ffAccess || []).some(
                    row => ffPermissions.includes(
                        row.permission
                    )
                )
            );

        if (canAccessFutureForward) {

            const ffCard = makeCard(

                'Future Forward',

                'Manage community partnerships, sponsorship letters, outreach, financial contributions, donated resources, graduate assistance and sponsor recognition.',

                'future-forward-admin.html',

                '🎓'

            );

            ffCard.id = 'future-forward-card';

            const subtitle =
                document.createElement('span');

            subtitle.textContent =
                'The Lester Ray Speights Foundation';

            subtitle.style.display = 'block';
            subtitle.style.fontStyle = 'italic';
            subtitle.style.fontWeight = '400';
            subtitle.style.fontSize = '0.75em';
            subtitle.style.color = '#d5bd8d';
            subtitle.style.marginTop = '6px';

            ffCard.querySelector('h3')
                .append(subtitle);

            links.append(ffCard);

        }

    } catch (error) {

        console.warn(
            'Future Forward authorization unavailable.'
        );

    }

}

    // ============================================
    // BOARD MEMBER RESOURCE CENTER
    // ============================================

    try {

      const {
        data: boardSecurity,
        error: boardError
      } = await db.rpc(
        'blc_board_security_status'
      );

      const boardRoles = [
        'super_admin',
        'board_admin',
        'board_chairman',
        'board_secretary',
        'board_member'
      ];

      if (boardError) {

        console.warn(
          'Board authorization unavailable:',
          boardError.message
        );

      } else if (

        boardSecurity?.authorized === true &&

        boardRoles.includes(
          boardSecurity.board_role
        )

      ) {

        const boardCard = makeCard(

          'Board Member Resource Center',

          'Access official church documents, board meeting minutes, governance policies, and confidential leadership resources. Additional security verification is required.',

          '/board/index.html',

          '⚖'

        );

        boardCard.id = 'board-resource-card';

        boardCard.classList.add(
          'board-resource-card'
        );

        links.append(boardCard);

      }

    } catch (err) {

      console.warn(
        'Board authorization check failed.'
      );

    }

    
    // ============================================
    // CONFIRM AUTHENTICATED SESSION
    // ============================================

    const current = await db.auth.getUser();

    if (
      current.error ||
      current.data?.user?.id !== user.id
    ) {

      links.replaceChildren();

      location.replace('login.html');

      return;

    }

    // ============================================
    // PORTAL DISPLAY CONTROLS
    // ============================================

    el('staff-section').hidden =
      links.children.length === 0;

    el('member-only').hidden =
      links.children.length > 0;

    el('loading').hidden = true;

    el('app').hidden = false;

    // ============================================
    // MEMBERSHIP CONNECTION NOTICES
    // ============================================

    if (memberResult.error) {

      notice(
        'We could not load your member profile. Your sign-in is still active. Administrative tools remain unavailable until your membership can be verified.',
        true
      );

    } else if (
      !isActiveMember &&
      (
        staff ||
        finance ||
        content ||
        fundraiser ||
        permissions.length > 0
      )
    ) {

      notice(
        'Administrative access requires an active, linked Bright Light Church membership profile. Please contact church administration for assistance.',
        true
      );

    }

  }

  // ============================================
  // SECURE SIGN OUT
  // ============================================

  el('sign-out').addEventListener(
    'click',
    async () => {

      const { error } = await db.auth.signOut();

      if (error) {

        notice(
          'Unable to sign out. Please try again.',
          true
        );

        return;

      }

      location.replace('login.html');

    }
  );

  // ============================================
  // INITIALIZE PORTAL
  // ============================================

  load().catch(err => {

    el('loading').textContent =
      'Unable to load the portal. ' +
      (err.message || 'Please try again.');

  });

})();


