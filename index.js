/** Constants and Variables **/
const numberOfDrumPads = document.querySelectorAll(".drum-pad").length; // Get the number of drum pads
const toOnSrc = (src) => src.replace(/(\.png)$/i, "On$1"); // Function to change the image source (add On)
const toOffSrc = (src) => src.replace(/On(\.png)$/i, "$1"); // Function to change the image source (remove On)
let activePad = new Set(); // Set to store the active drum pad

// Loading statie for preloader
let assetsLoaded = false;
let lastLoadAlertAt = 0;

// Map pad IDs to the key used by playSound
const idToKey = {
    Kick: "a",
    Snare: "s",
    RackTomLeft: "j",
    RackTomRight: "h",
    FloorTom: "g",
    HiHat: "y",         // choose a default (semi-open) for click
    CrashLeft: "i",
    CrashRight: "p",
    China: "k",
    Ride: "o",
    DrumSticks: "q",
    Cowbell: "e",
    Tambourine: "r",
    Shaker: "f",
};

// MIDI note -> keyboard key mapping (General MIDI: C4 = 60)
const midiNoteToKey = {
    59: "a", // B3 -> "A" (Kick)
    60: "a", // C4 -> "A" (Kick)
    61: "w", // C#4 -> "W" (Snare Rim)
    62: "s", // D4 -> "S" (Snare)
    64: "d", // E4 -> "D" (Snare Alt)
    65: "g", // F4 -> "G" (Floor Tom)
    67: "g", // G4 -> "G" (Floor Tom)
    69: "h", // A4 -> "H" (Rack Tom Right)
    71: "h", // B4 -> "H" (Rack Tom Right)
    72: "j", // C5 -> "J" (Rack Tom Left)
    74: "j", // D5 -> "J" (Rack Tom Left)
    66: "t", // F#4 -> "T" (HiHat Closed)
    68: "y", // G#4 -> "Y" (HiHat Half Open)
    70: "u", // A#4 -> "U" (HiHat Open)
    73: "i", // C#5 -> "I" (Crash Left)
    78: "p", // F#5 -> "P" (Crash Right)
    75: "o", // D#5 -> "O" (Ride)
    77: "l", // F5 -> "L" (Ride Bell)
    76: "k", // E5 -> "K" (China)
    58: "q", // A#3 -> "Q" (Drum Sticks)
    63: "e", // D#4 -> "E" (Cowbell)
    80: "r", // G#5 -> "R" (Tambourine)
    82: "f", // A#5-> "F" (Shaker)
};

/** Preloader
 *  Preloads all images and sounds **/
(function setupPreloader() {
    // Preloader logic
    const imageNames = [
        "Kick",
        "Snare",
        "RackTomLeft",
        "RackTomRight",
        "FloorTom",
        "HiHat",
        "CrashLeft",
        "CrashRight",
        "China",
        "Ride",
        "DrumSticks",
        "Cowbell",
        "Tambourine",
        "Shaker",
    ];

    // Load all images
    const imageFiles = imageNames.flatMap((name) => ([
        `./Assets/Images/${name}.png`,
        `./Assets/Images/${name}On.png`,
    ]));

    // Load all sounds
    const soundFiles = [
        "./Assets/Sounds/Kick.wav",
        "./Assets/Sounds/Snare.wav",
        "./Assets/Sounds/SnareAlt.wav",
        "./Assets/Sounds/SnareRim.wav",
        "./Assets/Sounds/HiHatClosed.wav",
        "./Assets/Sounds/HiHatHalfOpen.wav",
        "./Assets/Sounds/HiHatOpen.wav",
        "./Assets/Sounds/FloorTom.wav",
        "./Assets/Sounds/RackTomRight.wav",
        "./Assets/Sounds/RackTomLeft.wav",
        "./Assets/Sounds/CrashLeft.wav",
        "./Assets/Sounds/CrashRight.wav",
        "./Assets/Sounds/Ride.wav",
        "./Assets/Sounds/RideBell.wav",
        "./Assets/Sounds/China.wav",
        "./Assets/Sounds/DrumSticks.wav",
        "./Assets/Sounds/Cowbell.wav",
        "./Assets/Sounds/Tambourine.wav",
        "./Assets/Sounds/Shaker.wav",
    ];

    // Load all assets
    function loadImage(src) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ ok: true, src });
            img.onerror = () => resolve({ ok: false, src });
            img.src = src;
        });
    }

    function preloadAudio(src) {
        return new Promise((resolve) => {
            const audio = new Audio();
            audio.preload = "auto";
            const cleanup = () => {
                audio.oncanplaythrough = null;
                audio.onloadeddata = null;
                audio.onerror = null;
            };
            // canplaythrough is ideal, fallback to loadeddata if not fired
            audio.oncanplaythrough = () => { cleanup(); resolve({ ok: true, src }); };
            audio.onloadeddata = () => { cleanup(); resolve({ ok: true, src }); };
            audio.onerror = () => { cleanup(); resolve({ ok: false, src }); };
            // As a safety timeout (in case events don't fire due to caching quirks)
            setTimeout(() => { cleanup(); resolve({ ok: true, src }); }, 8000);
            audio.src = src;
            // Explicitly trigger loading
            try { audio.load(); } catch (_) {}
        });
    }

    function preloadAssets() {
        const imagePromises = imageFiles.map(loadImage);
        const audioPromises = soundFiles.map(preloadAudio);
        return Promise.allSettled([...imagePromises, ...audioPromises]).then(() => {
            assetsLoaded = true;
        });
    }

    // Start as soon as DOM is ready
    const start = () => preloadAssets().catch(() => { assetsLoaded = true; });
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start().then();
    }




})();

/** Image Swap
 *  Swaps the image of a pad when clicked or key pressed
 *  Reverts to the base image when the key is released or the mouse leaves the pad area **/
// Helper to revert a single pad's image
function revertPadImage(drumPadTemp) {
    const img = drumPadTemp.querySelector("img");
    if (img) img.src = toOffSrc(img.src);
}

// Swap image during a click or keypress
function setImage(src) {
    const matchingPad = src.match(/([^/\\]+)\.png$/i);
    if (!matchingPad) return;
    const padId = matchingPad[1]; // filename without extension
    const imgEl = document.querySelector(`#${padId}.drum-pad img`);
    if (!imgEl) return;
    imgEl.src = toOnSrc(src);
}

/** Mouse and Touch Event Listeners
 *  Listen for mouse and touch events on drum pads **/
// Button press/release (mouse and touch) listeners per pad
for (let i = 0; i < numberOfDrumPads; i++) {
    const padEl = document.querySelectorAll(".drum-pad")[i];
    padEl.addEventListener("mousedown", function () {
        const key = idToKey[this.id];
        if (key) playSound(key);
    });
    padEl.addEventListener("mouseup", function () {
        revertPadImage(this);
    });
    padEl.addEventListener("mouseleave", function () {
        // If the user drags out while holding the button, revert
        revertPadImage(this);
    });
    // Touch support
    padEl.addEventListener("touchstart", function (e) {
        e.preventDefault(); // prevent 300 ms delay/ghost click
        const key = idToKey[this.id];
        if (key) playSound(key);
    }, { passive: false });
    padEl.addEventListener("touchend", function () {
        revertPadImage(this);
    });
    padEl.addEventListener("touchcancel", function () {
        revertPadImage(this);
    });
}

// Fallback: if the mouse is released anywhere, revert all pad images
document.addEventListener("mouseup", function () {
    document.querySelectorAll(".drum-pad img").forEach((img) => {
        img.src = toOffSrc(img.src);
    });
});

/** Keyboard Event Listener
 *  Listen for keyboard events and play sounds when keys are pressed or released **/
// Keyboard press event listener ON
document.addEventListener("keydown", function (event) {
    if (event.repeat) return; // ignoree auto-repeat
    const key = (event.key || "").toLowerCase();
    activePad.add(key);
    playSound(key);
});

// Keyboard press event listener OFF
document.addEventListener("keyup", function (event) {
    activePad.delete(event.key);
    if (activePad.size === 0) {
        // Revert all pad images to their base version when no key is held
        document.querySelectorAll(".drum-pad img").forEach((img) => {
            img.src = toOffSrc(img.src);
        });
    }
})

/** Midi Event Listener
 *  Listen for MIDI events and play sounds when keys are pressed or released
 *  Requires Web MIDI API support **/
// Initialize Web MIDI
function initMIDI() {
    if (!navigator.requestMIDIAccess) {
        console.warn("Web MIDI API not supported in this browser.");
        return;
    }
    navigator.requestMIDIAccess().then(onMIDISuccess, onMIDIFailure);
}

function onMIDISuccess(midiAccess) {
    // Listen to all MIDI inputs
    for (const input of midiAccess.inputs.values()) {
        input.onmidimessage = handleMIDIMessage;
    }
    // React to devices being connected/disconnected
    midiAccess.onstatechange = (e) => {
        const port = e.port;
        if (port.type === "input") {
            if (port.state === "connected") {
                port.onmidimessage = handleMIDIMessage;
            } else if (port.state === "disconnected") {
                port.onmidimessage = null;
            }
        }
    };
}

function onMIDIFailure(err) {
    console.error("Failed to get MIDI access:", err);
}

function handleMIDIMessage(event) {
    const [status, note, velocity] = event.data;
    const command = status & 0xf0;

    const isNoteOn = command === 0x90 && velocity > 0;
    const isNoteOff = command === 0x80 || (command === 0x90 && velocity === 0);

    const key = (midiNoteToKey[note] || "").toLowerCase();
    if (!key) return; // unmapped note, ignore

    if (isNoteOn) {
        activePad.add(key);
        playSound(key);
    } else if (isNoteOff) {
        activePad.delete(key);
        if (activePad.size === 0) {
            // Revert all pad images when no note is held
            document.querySelectorAll(".drum-pad img").forEach((img) => {
                img.src = toOffSrc(img.src);
            });
        }
    }
}

// Kick off MIDI after DOM is ready

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initMIDI);
} else {
    initMIDI();
}

/** Playback Function
 *  Plays the sound associated with a key pressed or released
 *  Reverts the pad image when the sound is finished **/
// Play sound based on the key pressed
function playSound(key) {
    switch (key) {
        case "a":
            const kick = new Audio("./Assets/Sounds/Kick.wav");
            kick.play().then();
            setImage("./Assets/Images/Kick.png");
            break;
        case "s":
            const snare = new Audio("./Assets/Sounds/Snare.wav");
            snare.play().then();
            setImage("./Assets/Images/Snare.png");
            break;
        case "d":
            const snareAlt = new Audio("./Assets/Sounds/SnareAlt.wav");
            snareAlt.play().then();
            setImage("./Assets/Images/Snare.png");
            break;
        case "w":
            const snareRim = new Audio("./Assets/Sounds/SnareRim.wav");
            snareRim.play().then();
            setImage("./Assets/Images/Snare.png");
            break;
        case "t":
            chokeHiHats();
            const hiHatClosed = new Audio("./Assets/Sounds/HiHatClosed.wav");
            hiHatClosed.play().then();
            setImage("./Assets/Images/HiHat.png");
            break;
        case "y":
            const hiHatHalfOpen = new Audio("./Assets/Sounds/HiHatHalfOpen.wav");
            activeHiHat.add(hiHatHalfOpen);
            hiHatHalfOpen.addEventListener("ended", () => activeHiHat.delete(hiHatHalfOpen));
            hiHatHalfOpen.play().then();
            setImage("./Assets/Images/HiHat.png");
            break;
        case "u":
            const hiHatOpen = new Audio("./Assets/Sounds/HiHatOpen.wav");
            activeHiHat.add(hiHatOpen);
            hiHatOpen.addEventListener("ended", () => activeHiHat.delete(hiHatOpen));
            hiHatOpen.play().then();
            setImage("./Assets/Images/HiHat.png");
            break;
        case "g":
            const floorTom = new Audio("./Assets/Sounds/FloorTom.wav");
            floorTom.play().then();
            setImage("./Assets/Images/FloorTom.png");
            break;
        case "h":
            const rackTomRight = new Audio("./Assets/Sounds/RackTomRight.wav");
            rackTomRight.play().then();
            setImage("./Assets/Images/RackTomRight.png");
            break;
        case "j":
            const rackTomLeft = new Audio("./Assets/Sounds/RackTomLeft.wav");
            rackTomLeft.play().then();
            setImage("./Assets/Images/RackTomLeft.png");
            break;
        case "i":
            const crashLeft = new Audio("./Assets/Sounds/CrashLeft.wav");
            crashLeft.play().then();
            setImage("./Assets/Images/CrashLeft.png");
            break;
        case "p":
            const crashRight = new Audio("./Assets/Sounds/CrashRight.wav");
            crashRight.play().then();
            setImage("./Assets/Images/CrashRight.png");
            break;
        case "o":
            const ride = new Audio("./Assets/Sounds/Ride.wav");
            ride.play().then();
            setImage("./Assets/Images/Ride.png");
            break;
        case "l":
            const rideBell = new Audio("./Assets/Sounds/RideBell.wav");
            rideBell.play().then();
            setImage("./Assets/Images/Ride.png");
            break;
        case "k":
            const china = new Audio("./Assets/Sounds/China.wav");
            china.play().then();
            setImage("./Assets/Images/China.png");
            break;
        case "q":
            const drumSticks = new Audio("./Assets/Sounds/DrumSticks.wav");
            drumSticks.play().then();
            setImage("./Assets/Images/DrumSticks.png");
            break;
        case "e":
            const cowbell = new Audio("./Assets/Sounds/Cowbell.wav");
            cowbell.play().then();
            setImage("./Assets/Images/Cowbell.png");
            break;
        case "r":
            const tambourine = new Audio("./Assets/Sounds/Tambourine.wav");
            tambourine.play().then();
            setImage("./Assets/Images/Tambourine.png");
            break;
        case "f":
            const shaker = new Audio("./Assets/Sounds/Shaker.wav");
            shaker.play().then();
            setImage("./Assets/Images/Shaker.png");
            break;
        default:
            console.log("Invalid key: " + key + " pressed. No sound played.");
    }
}

// Function to pause all active HiHats
const activeHiHat = new Set();
function chokeHiHats() {
    activeHiHat.forEach(key => {
        try {
            key.pause();
            key.currentTime = 0;
        } catch (error) {
            console.error("Error pausing or resetting HiHat:", error);
        }
    });
    activeHiHat.clear();
}