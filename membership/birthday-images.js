
/* ==========================================
   BRIGHT LIGHT CHURCH
   BIRTHDAY ANNOUNCEMENT IMAGE MANAGEMENT
   ========================================== */

'use strict';

(() => {

    const BUCKET = 'blc-site-images';

    const MAX_SIZE = 5 * 1024 * 1024;

    const allowedTypes = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif'
    };

    let currentMemberId = null;
    let savedImagePath = null;
    let selectedFile = null;
    let previewObjectURL = null;
    let loadToken = 0;
    let busy = false;
    let approved = false;

    const input = byId('birthdayImageInput');
    const preview = byId('birthdayImagePreview');
    const save = byId('saveBirthdayImage');
    const remove = byId('removeBirthdayImage');
    const status = byId('birthdayImageStatus');

    function message(text, error = false) {

        status.textContent = text;

        status.style.color =
            error ? '#ff9b9b' : '#e7bf6b';

    }

    function clearPreview() {

        if (previewObjectURL) {

            URL.revokeObjectURL(previewObjectURL);

            previewObjectURL = null;

        }

        preview.removeAttribute('src');

        preview.hidden = true;

    }

    function updateButtons() {

        input.disabled =
            busy || !currentMemberId || !approved;

        save.disabled =
            busy || !approved || !selectedFile;

        remove.disabled =
            busy || !currentMemberId || !savedImagePath;

    }

    function showSavedImage() {

        clearPreview();

        if (!savedImagePath) return;

        const { data } = client.storage
            .from(BUCKET)
            .getPublicUrl(savedImagePath);

        if (!data?.publicUrl) return;

        preview.src = data.publicUrl;

        preview.hidden = false;

    }

    function churchToday() {

        const parts = new Intl.DateTimeFormat(
            'en-US',
            {
                timeZone: 'America/Chicago',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }
        ).formatToParts(new Date());

        const get = key => Number(
            parts.find(p => p.type === key).value
        );

        return new Date(Date.UTC(
            get('year'),
            get('month') - 1,
            get('day')
        ));

    }

    function birthdayForYear(year, month, day) {

        const lastDay = new Date(Date.UTC(
            year, month, 0
        )).getUTCDate();

        return new Date(Date.UTC(
            year,
            month - 1,
            Math.min(day, lastDay)
        ));

    }

    function displayDates(dob) {

        if (!dob) {

            return 'No birthday recorded.';

        }

        const [, month, day] =
            dob.split('-').map(Number);

        const today = churchToday();

        let birthday = birthdayForYear(
            today.getUTCFullYear(),
            month,
            day
        );

        if (birthday < today) {

            birthday = birthdayForYear(
                today.getUTCFullYear() + 1,
                month,
                day
            );

        }

        const start = new Date(birthday);

        start.setUTCDate(
            start.getUTCDate() - 7
        );

        const format = date =>
            new Intl.DateTimeFormat(
                'en-US',
                {
                    timeZone: 'UTC',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric'
                }
            ).format(date);

        return (
            'Next announcement: ' +
            format(start) +
            ' through ' +
            format(birthday)
        );

    }

    async function loadBirthdayImage(memberId) {

        const token = ++loadToken;

        currentMemberId = memberId;

        savedImagePath = null;
        selectedFile = null;
        approved = false;

        input.value = '';

        clearPreview();

        message('Loading birthday settings...');

        updateButtons();

        const member = roster.find(
            m => m.id === memberId
        );

        if (!member) {

            message('Member not found.', true);

            return;

        }

        const name = [
            member.honorific,
            member.preferred_name || member.first_name,
            member.last_name
        ].filter(Boolean).join(' ');

        byId('birthdayMemberName').textContent =
            name;

        byId('birthdayAnnouncementDates').textContent =
            displayDates(member.date_of_birth);

        byId('birthdayConsentStatus').textContent =
            'Checking publication permission...';

        try {

            const { data, error } = await client
                .from('blc_birthday_publication')
                .select(`
                    member_id,
                    show_publicly,
                    consent_confirmed_at,
                    image_path
                `)
                .eq('member_id', memberId)
                .maybeSingle();

            if (token !== loadToken) return;

            if (error) throw error;

            savedImagePath =
                data?.image_path || null;

            approved = Boolean(
                data?.show_publicly &&
                data?.consent_confirmed_at &&
                member.membership_status === 'active' &&
                member.date_of_birth &&
                !isMinor(
                    member.date_of_birth,
                    new Date(
                        churchToday().getUTCFullYear(),
                        churchToday().getUTCMonth(),
                        churchToday().getUTCDate()
                    )
                )
            );

            byId('birthdayConsentStatus').textContent =
                approved
                    ? 'Public birthday publication approved.'
                    : 'Public birthday publication is not approved or the member is not eligible.';

            showSavedImage();

            message(
                savedImagePath
                    ? 'Birthday announcement image loaded.'
                    : 'No birthday announcement image uploaded.'
            );

        } catch (error) {

            if (token !== loadToken) return;

            message(error.message, true);

        } finally {

            if (token === loadToken) {

                updateButtons();

            }

        }

    }

    input.addEventListener('change', () => {

        selectedFile = input.files?.[0] || null;

        if (!selectedFile) {

            showSavedImage();

            updateButtons();

            return;

        }

        if (!allowedTypes[selectedFile.type]) {

            message('Unsupported image format.', true);

            selectedFile = null;

            input.value = '';

            showSavedImage();

            updateButtons();

            return;

        }

        if (selectedFile.size > MAX_SIZE) {

            message(
                'Image must be 5 MB or smaller.',
                true
            );

            selectedFile = null;

            input.value = '';

            showSavedImage();

            updateButtons();

            return;

        }

        clearPreview();

        previewObjectURL =
            URL.createObjectURL(selectedFile);

        preview.src = previewObjectURL;

        preview.hidden = false;

        message(
            'Image selected. Click Save Birthday Image.'
        );

        updateButtons();

    });

    save.addEventListener('click', async () => {

        if (
            busy ||
            !approved ||
            !currentMemberId ||
            !selectedFile
        ) return;

        const memberId = currentMemberId;

        const file = selectedFile;

        const token = loadToken;

        busy = true;

        updateButtons();

        message('Uploading birthday image...');

        try {

            const extension =
                allowedTypes[file.type];

            const path =
                'birthdays/' +
                crypto.randomUUID() +
                '.' +
                extension;

            const upload = await client.storage
                .from(BUCKET)
                .upload(path, file, {
                    contentType: file.type,
                    cacheControl: '3600',
                    upsert: false
                });

            if (upload.error) {

                throw upload.error;

            }

            const { data, error } = await client
                .from('blc_birthday_publication')
                .update({
                    image_path: path
                })
                .eq('member_id', memberId)
                .eq('show_publicly', true)
                .not('consent_confirmed_at', 'is', null)
                .select('member_id')
                .single();

            if (error) throw error;

            if (!data) {

                throw new Error(
                    'Birthday publication could not be updated.'
                );

            }

            if (token === loadToken) {

                savedImagePath = path;

                selectedFile = null;

                input.value = '';

                showSavedImage();

                message(
                    'Birthday announcement image saved.'
                );

            }

        } catch (error) {

            if (token === loadToken) {

                message(error.message, true);

            }

        } finally {

            busy = false;

            updateButtons();

        }

    });

    remove.addEventListener('click', async () => {

        if (
            busy ||
            !currentMemberId ||
            !savedImagePath
        ) return;

        if (!window.confirm(
            'Remove this birthday announcement image?'
        )) return;

        const memberId = currentMemberId;

        const token = loadToken;

        busy = true;

        updateButtons();

        try {

            const { data, error } = await client
                .from('blc_birthday_publication')
                .update({
                    image_path: null
                })
                .eq('member_id', memberId)
                .select('member_id')
                .single();

            if (error) throw error;

            if (!data) {

                throw new Error(
                    'Birthday image could not be removed.'
                );

            }

            if (token === loadToken) {

                savedImagePath = null;

                selectedFile = null;

                input.value = '';

                clearPreview();

                message(
                    'Birthday announcement image removed.'
                );

            }

        } catch (error) {

            if (token === loadToken) {

                message(error.message, true);

            }

        } finally {

            busy = false;

            updateButtons();

        }

    });

    window.blcLoadBirthdayImage =
        loadBirthdayImage;

})();
