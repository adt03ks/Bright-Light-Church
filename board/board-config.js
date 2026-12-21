
// ============================================
// BRIGHT LIGHT CHURCH
// SHARED BOARD CONNECTION CONFIGURATION
// ============================================

const SDK_URL =
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';

function loadScript(url) {

    return new Promise((resolve, reject) => {

        const script = document.createElement('script');

        script.src = url;
        script.onload = resolve;

        script.onerror = () => {
            reject(new Error(
                'Unable to load script: ' + url
            ));
        };

        document.head.appendChild(script);

    });

}

// Load the Supabase client if needed.

try {

    if (!window.supabase?.createClient) {

        await loadScript(SDK_URL);

    }

    // Reuse the existing church membership configuration.

    if (
        !window.BLC_SUPABASE_URL ||
        !window.BLC_SUPABASE_ANON_KEY
    ) {

        await loadScript('/membership/config.js');

    }

} catch (error) {

    console.error(
        'Board connection initialization failed:',
        error.message
    );

}

// Shared Board Resource Center configuration.

export const config = {

    supabaseUrl:
        window.BLC_SUPABASE_URL || '',

    publishableKey:
        window.BLC_SUPABASE_ANON_KEY || '',

    sdkUrl:
        SDK_URL,

    storageKey:
        '',

    loginUrl:
        '/membership/login.html'

};

