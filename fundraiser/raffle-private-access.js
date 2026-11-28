
import { createClient } from
    "https://esm.sh/@supabase/supabase-js@2";

const url = window.BLC_SUPABASE_URL;
const key = window.BLC_SUPABASE_ANON_KEY;

const button = document.getElementById(
    "privateRaffleAccess"
);

if (button && url && key) {

    const db = createClient(url, key);

    let requestNumber = 0;

    async function checkDrawingAccess() {

        const currentRequest = ++requestNumber;

        button.hidden = true;

        try {

            const {data, error} =
                await db.auth.getUser();

            if (error || !data?.user) {

                return;

            }

            const {

                data: allowed,

                error: permissionError

            } = await db.rpc(

                "blc_can_run_official_raffle"

            );

            if (
                currentRequest !== requestNumber
            ) {

                return;

            }

            if (
                permissionError ||
                allowed !== true
            ) {

                return;

            }

            button.hidden = false;

        } catch (error) {

            console.warn(
                "Private raffle access unavailable.",
                error.message
            );

            button.hidden = true;

        }

    }

    db.auth.onAuthStateChange(event => {

        if (event === "SIGNED_OUT") {

            requestNumber++;

            button.hidden = true;

        } else {

            setTimeout(checkDrawingAccess, 0);

        }

    });

    window.addEventListener(
        "pageshow",
        checkDrawingAccess
    );

    checkDrawingAccess();

}
