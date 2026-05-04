import { walkTo } from './movement.js';
import { handleFlight } from './transportation.js';
import { loadNextQuestion, handleUserChoice } from './minigame.js';

const banner = document.getElementById('message-banner');
const answersContainer = document.getElementById('answers');

window.submitChoice = (choice) => handleUserChoice(choice);
window.continueToNextIngredient = () => beginMission();

const DISH_IMAGES = {
    'Sushi':            'Sushi/sprite_Sushi0.png',
    'Margherita Pizza': 'Pizza/sprite_Pizza0.png',
    'Shawarma':         'Shawarma/sprite_Shawarma0.png',
    'Fried Rice':       'Fried rice/sprite_fried rice0.png',
    'Chocolate Cake':   'chocolate cake/sprite_chocolate cake0.png',
};

function showDishSprite(dishName, label) {
    const path = DISH_IMAGES[dishName];
    if (!path) return Promise.resolve();
    const popup = document.getElementById('sprite-popup');
    document.getElementById('sprite-img').src = encodeURI('/img/' + path);
    document.getElementById('sprite-label').innerText = label;
    popup.style.display = 'flex';
    return new Promise(resolve => setTimeout(() => {
        popup.style.display = 'none';
        resolve();
    }, 2500));
}

// LOGIN
document.getElementById('new-game-btn').addEventListener('click', async () => {
    const username = document.getElementById('username-input').value.trim();
    if (!username) {
        document.getElementById('login-error').innerText = 'Enter a pilot name first!';
        return;
    }
    const res = await fetch('/api/new_game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
    });
    const data = await res.json();
    if (data.error) {
        document.getElementById('login-error').innerText = data.error;
        return;
    }
    document.getElementById('login-screen').style.display = 'none';
    await updateHUD();
    showStory();
});

document.getElementById('continue-btn').addEventListener('click', async () => {
    const username = document.getElementById('username-input').value.trim();
    if (!username) {
        document.getElementById('login-error').innerText = 'Enter your pilot name to continue!';
        return;
    }
    const res = await fetch('/api/continue_game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
    });
    const data = await res.json();
    if (data.error) {
        document.getElementById('login-error').innerText = data.error;
        return;
    }
    document.getElementById('login-screen').style.display = 'none';
    await updateHUD();
    beginMission();
});

//  STORY
const storyLines = [
    "The world has forgotten the taste of real food...",
    "Recipes are scattered across the globe, hidden in the clouds.",
    "As the Master Chef Pilot, you must recover them all.",
    "Your mission is starting now. Check your radar!"
];
let currentLine = 0;

function showStory() {
    currentLine = 0;
    document.getElementById('story-screen').style.display = 'flex';
    document.getElementById('story-text').innerText = storyLines[0];
}

document.getElementById('next-story-btn').addEventListener('click', async () => {
    currentLine++;
    if (currentLine < storyLines.length) {
        document.getElementById('story-text').innerText = storyLines[currentLine];
    } else {
        document.getElementById('story-screen').style.display = 'none';

        const hud = await fetch('/api/get_hud').then(r => r.json());
        if (hud.dish) {
            await showDishSprite(hud.dish, `Your mission: Cook a ${hud.dish}!`);
        }
        beginMission();
    }
});

//  HUD
async function updateHUD() {
    try {
        const res = await fetch('/api/get_hud');
        const data = await res.json();
        if (data.error) return;
        document.getElementById('location-text').innerText = `Location: ${data.location_name || data.location}`;
        document.getElementById('dish-text').innerText = `Dish: ${data.dish}`;
        const hearts = '♥'.repeat(data.lives) + '♡'.repeat(Math.max(0, 3 - data.lives));
        document.getElementById('lives-text').innerText = hearts;
    } catch (e) { }
}

//  MISSION FLOW
async function beginMission() {
    banner.style.display = 'none';
    answersContainer.style.display = 'none';
    await updateHUD();

    try {
        const response = await fetch('/api/get_mission_status');
        const mission = await response.json();

        if (mission.status === 'VICTORY') {
            const completedDish = mission.dish;
            // Show dish complete sprite briefly
            const dishPath = DISH_IMAGES[completedDish];
            if (dishPath) {
                const popup = document.getElementById('sprite-popup');
                document.getElementById('sprite-img').src = encodeURI('/img/' + dishPath);
                document.getElementById('sprite-label').innerText = `${completedDish} complete!`;
                popup.style.display = 'flex';
                await new Promise(r => setTimeout(r, 2500));
                popup.style.display = 'none';
            }

            // Advance to next dish
            const nextRes = await fetch('/api/next_dish');
            const nextData = await nextRes.json();

            if (nextData.status === 'ALL_DONE') {
                showTrueVictory(nextData.dishes_done);
            } else {
                await updateHUD();
                // Show new dish intro
                await showDishSprite(nextData.dish,
                    `Dish ${nextData.dishes_done}/${nextData.total} done! Next: ${nextData.dish}`);
                beginMission();
            }
            return;
        }

        const destName = mission.location_name || mission.location;
        document.getElementById('location-text').innerText = `Flying to: ${destName}`;
        document.getElementById('country-text').innerText = `→ ${destName}`;

        await handleFlight(mission.location);
        await updateHUD(); // refresh location in topbar after landing

        setTimeout(async () => {
            await walkTo('player', 420);
            window.currentLocationCode = mission.location;
            await loadNextQuestion();
        }, 800);

    } catch (err) {
        console.error("Mission failed to start:", err);
    }
}

//  END SCREENS
function showTrueVictory(count) {
    document.getElementById('end-dish-img').style.display = 'none';
    document.getElementById('end-title').innerText = 'ALL DISHES DONE!';
    document.getElementById('end-msg').innerText = `You cooked all ${count} dishes. The world is fed!`;
    document.getElementById('end-screen').style.display = 'flex';
}

window.showGameOver = function () {
    document.getElementById('end-dish-img').style.display = 'none';
    document.getElementById('end-title').innerText = 'GAME OVER';
    document.getElementById('end-msg').innerText = 'Your plane crashed. All lives lost.';
    document.getElementById('end-screen').style.display = 'flex';
};

window.skipDish = async function () {
    const nextRes = await fetch('/api/next_dish');
    const nextData = await nextRes.json();
    if (nextData.status === 'ALL_DONE') {
        showTrueVictory(nextData.dishes_done);
    } else {
        await updateHUD();
        await showDishSprite(
            nextData.dish,
            `Dish failed! Next mission: ${nextData.dish}`
        );
        beginMission();
    }
};

document.getElementById('play-again-btn').addEventListener('click', () => {
    location.reload();
});
