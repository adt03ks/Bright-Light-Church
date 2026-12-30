
/* Bright Light Church
   Birthday Manager — Authorized Navigation
*/

(() => {
    'use strict';

    async function initializeBirthdayLinks() {

        const links = document.querySelectorAll(
            '[data-birthday-manager-link]'
        );

        if (!links.length) return;

        links.forEach(link => {
            link.hidden = true;
        });

        try {

            if (
                !window.supabase ||
                !window.BLC_SUPABASE_URL ||
                !window.BLC_SUPABASE_ANON_KEY
            ) {
                throw new Error(
                    'Church connection configuration unavailable.'
                );
            }

            const db = window.supabase.createClient(
                window.BLC_SUPABASE_URL,
                window.BLC_SUPABASE_ANON_KEY,
                {
                    auth: {
                        autoRefreshToken: false,
                        detectSessionInUrl: false
                    }
                }
            );

            const { data, error } = await db.rpc(
                'blc_can_manage_birthdays'
            );

            if (error) throw error;

            links.forEach(link => {
                link.hidden = data !== true;
            });

            db.auth.onAuthStateChange(event => {
                if (event === 'SIGNED_OUT') {
                    links.forEach(link => {
                        link.hidden = true;
                    });
                }
            });

        } catch (error) {

            console.warn(
                'Birthday Manager navigation:',
                error.message
            );

        }

    }

    if (document.readyState === 'loading') {

        document.addEventListener(
            'DOMContentLoaded',
            initializeBirthdayLinks,
            { once: true }
        );

    } else {

        initializeBirthdayLinks();

    }

})();
