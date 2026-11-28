
"use strict";

window.BLCRaffleSounds = (() => {

    let enabled = false;
    let masterVolume = 0.75;

    const sounds = {

        drumroll: new Audio(
            "./sounds/drumroll.mp3"
        ),

        applause: new Audio(
            "./sounds/applause.mp3"
        ),

        celebration: new Audio(
            "./sounds/celebration.mp3"
        ),

        finale: new Audio(
            "./sounds/grand-finale.mp3"
        )

    };

    const levels = {

        drumroll: 0.75,
        applause: 1.00,
        celebration: 0.65,
        finale: 1.00

    };

    sounds.drumroll.loop = false;

    Object.values(sounds).forEach(audio => {

        audio.preload = "auto";

    });

    function applyVolume() {

        Object.entries(sounds).forEach(
            ([name, audio]) => {

                audio.volume =
                    masterVolume * levels[name];

            }
        );

    }

    function setVolume(value) {

        masterVolume = Math.max(
            0,
            Math.min(1, Number(value) || 0)
        );

        applyVolume();

    }

    function stopSound(name) {

        const audio = sounds[name];

        if (!audio) return;

        audio.pause();
        audio.currentTime = 0;

    }

    function stopAll() {

        Object.keys(sounds).forEach(stopSound);

    }

    async function playSound(name) {

        if (!enabled) return false;

        const audio = sounds[name];

        if (!audio) return false;

        try {

            audio.currentTime = 0;

            await audio.play();

            return true;

        } catch (error) {

            console.warn(
                "Unable to play raffle sound:",
                name,
                error.message
            );

            return false;

        }

    }

    async function enable() {

        enabled = true;

        await Promise.allSettled(

            Object.values(sounds).map(
                async audio => {

                    audio.muted = true;

                    try {

                        await audio.play();

                    } finally {

                        audio.pause();
                        audio.currentTime = 0;
                        audio.muted = false;

                    }

                }
            )

        );

        applyVolume();

        return enabled;

    }

    function disable() {

        enabled = false;

        stopAll();

    }

    function startDrawing() {

        stopAll();

        return playSound("drumroll");

    }

    function celebrateWinner(
        isFinalWinner = false
    ) {

        stopAll();

        if (!enabled) return;

        if (isFinalWinner) {

            playSound("finale").then(played => {

                if (!played && enabled) {

                    playSound("applause");

                }

            });

        } else {

            playSound("celebration");
            playSound("applause");

        }

    }

    async function testApplause() {

        stopAll();

        if (!enabled) await enable();

        return playSound("applause");

    }

    async function testDrumroll() {

        stopAll();

        if (!enabled) await enable();

        const played =
            await playSound("drumroll");

        return played;

    }

    async function testFinale() {

        stopAll();

        if (!enabled) await enable();

        return playSound("finale");

    }

    window.addEventListener(
        "pagehide",
        stopAll
    );

    applyVolume();

function getDrumrollDuration() {

    const duration = sounds.drumroll.duration;

    if (Number.isFinite(duration) && duration > 0) {

        return duration * 1000;

    }

    return 8000;

}
    
    return {

        enable,
        disable,
        startDrawing,
        celebrateWinner,
        stopAll,
        stopSound,
        setVolume,
        testApplause,
        testDrumroll,
        testFinale,
        getDrumrollDuration,
        
        isEnabled: () => enabled

    };

})();
