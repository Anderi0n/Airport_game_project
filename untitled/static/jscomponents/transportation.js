
export async function handleFlight(destCountryCode) {
    const skyContainer = document.getElementById('main-animation');
    const player = document.getElementById('player');
    const npc = document.getElementById('npc');
    const banner = document.getElementById('message-banner');

    // 1. START FLIGHT
    skyContainer.classList.add('flight-mode');
    player.style.backgroundImage = "url('/static/image/plane.png')";
    player.style.bottom = "50%";
    player.style.transition = "none";

    // Ensure NPC is hidden while in the sky
    if (npc) npc.style.display = 'none';

    let skyX = 0;
    let planeX = 20;
    let isLeaving = false;

    return new Promise((resolve) => {
        function animate() {
            // Move Sky
            skyX -= 8;
            skyContainer.style.setProperty('background-position', `${skyX}px 0`, 'important');

            // Bob Plane
            let bob = Math.sin(Date.now() / 200) * 15;
            player.style.transform = `translateY(${bob}px)`;

            // Exit Logic
            if (isLeaving) {
                planeX += 2;
                player.style.left = planeX + '%';
            }

            if (planeX < 120) {
                requestAnimationFrame(animate);
            }
        }

        requestAnimationFrame(animate);

        // Sequence Timing
        setTimeout(() => {
            isLeaving = true;

            setTimeout(async () => {
                skyContainer.classList.add('fade-out');

                // Backend Update
                try {
                    const response = await fetch(`/api/fly/${destCountryCode}`);
                    const data = await response.json();

                    setTimeout(() => {
                        resetToVillage(skyContainer, player, npc, data.location);
                        resolve(data);
                    }, 1000);
                } catch (e) {
                    resetToVillage(skyContainer, player, npc, "Unknown");
                    resolve({location: "Unknown"});
                }
            }, 2000);
        }, 3000);
    });
}

function resetToVillage(sky, player, npc, location) {

    sky.classList.remove('flight-mode', 'fade-out');
    sky.style.backgroundPosition = "center";

    player.style.backgroundImage = "url('/static/image/player.png')";
    player.style.transform = "none";
    player.style.bottom = "20%";
    player.style.left = "50px";
    player.style.transition = "left 0.5s linear";

    if (npc) {
        npc.style.display = 'block';
    }

    console.log("Arrived at " + location);
    // HUD location text is updated by updateHUD() in script.js after this resolves
}