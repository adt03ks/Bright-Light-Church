
"use strict";

window.BLCRaffleSounds = (() => {

    let enabled = false;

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

    sounds.drumroll.volume = 0.65;

    sounds.applause.volume = 0.90;

    sounds.celebration.volume = 0.75;

    sounds.finale.volume = 0.95;

    sounds.drumroll.loop = true;

    Object.values(sounds).forEach(audio => {

        audio.preload = "auto";

    });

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

        if (!enabled) return;

        const audio = sounds[name];

        if (!audio) return;

        try {

            audio.currentTime = 0;

            await audio.play();

        } catch (error) {

            console.warn(
                "Raffle sound unavailable:",
                name,
                error.message
            );

        }

    }

    async function enable() {

        enabled = true;

        // Unlock audio playback using a user action.

        await Promise.allSettled(

            Object.values(sounds).map(async audio => {

                const originalVolume = audio.volume;

                audio.volume = 0;

                try {

                    await audio.play();

                    audio.pause();

                    audio.currentTime = 0;

                } finally {

                    audio.volume = originalVolume;

                }

            })

        );

        return enabled;

    }

    function disable() {

        enabled = false;

        stopAll();

    }

    function startDrawing() {

        stopAll();

        playSound("drumroll");

    }

    function celebrateWinner(isFinalWinner = false) {

        stopAll();

        if (!enabled) return;

        if (isFinalWinner) {

            playSound("finale");

        } else {

            playSound("celebration");

            playSound("applause");

        }

    }

    function setVolume(value) {

        const volume = Math.max(
            0,
            Math.min(1, Number(value) || 0)
        );

        Object.values(sounds).forEach(audio => {

            audio.volume = volume;

        });

    }

    function testApplause() {

        stopAll();

        playSound("applause");

    }

    return {

        enable,

        disable,

        startDrawing,

        celebrateWinner,

        stopAll,

        setVolume,

        testApplause,

        isEnabled: () => enabled

    };

})();
