'use strict';

let memberId = null;
let claimStatus = null;

const profileFields = [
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
  'spouse_name_text',
  'household_name_text'
];

const profileForm = byId('profileForm');

const submitButton =
  profileForm.querySelector('button[type="submit"]');

async function refreshMemberPage() {

  const user = await currentUser();

  byId('authPanel').classList.toggle(
    'hidden', !!user
  );

  byId('profilePanel').classList.toggle(
    'hidden', !user
  );

  memberId = null;
  claimStatus = null;

  if (!user) return;

  submitButton.disabled = true;

  const [memberResult, claimResult] =
    await Promise.all([

      client
        .from('blc_members')
        .select('*')
        .eq('auth_user_id', user.id)
        .maybeSingle(),

      client
        .from('blc_profile_claims')
        .select('*')
        .eq('requester_auth_user_id', user.id)
        .maybeSingle()

    ]);

  if (memberResult.error) {
    return notify(
      memberResult.error.message, true
    );
  }

  if (claimResult.error) {
    return notify(
      claimResult.error.message, true
    );
  }

  const member = memberResult.data;
  const claim = claimResult.data;

  memberId = member?.id || null;
  claimStatus = claim?.status || null;

  for (const name of profileFields) {

    const field = profileForm.elements[name];

    if (!field) continue;

    let value = member?.[name] || '';

    if (!member && claim) {

      if (name === 'email') {
        value =
          claim.contact_email ||
          user.email ||
          '';
      } else {
        value = claim[name] || '';
      }

    } else if (!member && name === 'email') {

      value = user.email || '';

    }

    field.value = value;
  }

  syncMinorCheckbox(profileForm);

  if (memberId) {

    byId('profileStatus').textContent =
      'Membership status: ' +
      member.membership_status +
      '. Member number: BLC-' +
      String(member.member_number)
        .padStart(6, '0');

    submitButton.textContent =
      'Save Member Profile';

    submitButton.disabled = false;

  } else if (claimStatus === 'pending') {

    byId('profileStatus').textContent =
      'Your profile linking request has been ' +
      'submitted and is awaiting administrator ' +
      'approval. Please do not create another account.';

    submitButton.textContent =
      'Awaiting Administrator Approval';

    submitButton.disabled = true;

  } else if (claimStatus === 'rejected') {

    byId('profileStatus').textContent =
      'Your previous request was not approved. ' +
      'Verify your information and submit a new request.';

    submitButton.textContent =
      'Resubmit Profile Link Request';

    submitButton.disabled = false;

  } else {

    byId('profileStatus').textContent =
      'Your website account is not linked to a ' +
      'church membership record. Complete the ' +
      'information below and request a secure ' +
      'profile connection. The administrator will ' +
      'check for matching records before creating ' +
      'a new membership profile.';

    submitButton.textContent =
      'Request Profile Link';

    submitButton.disabled = false;

  }

  const pending =
    !memberId && claimStatus === 'pending';

  for (const field of profileForm.elements) {

    if (
      field.tagName === 'INPUT' ||
      field.tagName === 'SELECT' ||
      field.tagName === 'TEXTAREA'
    ) {
      field.disabled = pending;
    }
  }
}


byId('authForm').addEventListener(
  'submit',
  async event => {

    event.preventDefault();

    const form = event.currentTarget;

    const { error } =
      await client.auth.signInWithPassword({

        email:
          form.elements.email.value.trim(),

        password:
          form.elements.password.value

      });

    if (error) {
      return notify(error.message, true);
    }

    notify('Signed in.');

    await refreshMemberPage();

  }
);


byId('signUp').addEventListener(
  'click',
  async () => {

    const form = byId('authForm');

    const { error } =
      await client.auth.signUp({

        email:
          form.elements.email.value.trim(),

        password:
          form.elements.password.value

      });

    if (error) {
      return notify(error.message, true);
    }

    notify(
      'Account request received. Check your email ' +
      'for a confirmation link if required.'
    );

    await refreshMemberPage();

  }
);


byId('signOut').addEventListener(
  'click',
  async () => {

    await client.auth.signOut();

    notify('Signed out.');

    await refreshMemberPage();

  }
);


profileForm.addEventListener(
  'submit',
  async event => {

    event.preventDefault();

    if (
      !memberId &&
      claimStatus === 'pending'
    ) {
      return notify(
        'Your request is already awaiting review.'
      );
    }

    submitButton.disabled = true;

    try {

      const user = await currentUser();

      if (!user) {
        throw new Error('Sign in first.');
      }

     validateMinor(profileForm);

const payload =
  memberPayload(profileForm);

      // Existing linked member:
      // Save personal information.

      if (memberId) {

        const { error } = await client
          .from('blc_members')
         .update({
  first_name: payload.first_name,
  last_name: payload.last_name,
  preferred_name: payload.preferred_name,
  email: payload.email,
  phone: payload.phone,
  date_of_birth: payload.date_of_birth,
  anniversary_date: payload.anniversary_date,
  street_address: payload.street_address,
  city: payload.city,
  state: payload.state,
  postal_code: payload.postal_code,
  spouse_name_text: payload.spouse_name_text,
  household_name_text: payload.household_name_text
})
          .eq('id', memberId)
          .eq('auth_user_id', user.id);

        if (error) throw error;

        notify(
          'Your membership profile was saved.'
        );

        await refreshMemberPage();

        return;

      }

      // Unlinked member:
      // Request a secure profile connection.
      // Never directly insert a new member record.

      const { data, error } = await client.rpc(

        'blc_request_profile_link',

        {

          p_first_name:
            payload.first_name,

          p_last_name:
            payload.last_name,

          p_contact_email:
            payload.email || user.email || null,

          p_phone:
            payload.phone || null,

          p_date_of_birth:
            payload.date_of_birth || null

        }

      );

      if (error) throw error;

      if (data === 'already_linked') {

        notify(
          'Your account is already linked. ' +
          'Refreshing your profile.'
        );

      } else if (data === 'pending') {

        notify(
          'Your profile linking request has been ' +
          'submitted successfully. The administrator ' +
          'will review possible existing membership records.'
        );

      } else {

        throw new Error(
          'Unexpected request status. ' +
          'Please contact the administrator.'
        );

      }

      await refreshMemberPage();

    } catch (error) {

      notify(
        error.message ||
        'Unable to complete your request.',
        true
      );

      submitButton.disabled =
        !memberId &&
        claimStatus === 'pending';

    }

  }
);


attachMinorForm(profileForm);

refreshMemberPage().catch(error => {

  notify(error.message, true);

});
