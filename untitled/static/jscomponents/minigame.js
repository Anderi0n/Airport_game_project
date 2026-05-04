const banner = document.getElementById('message-banner');
const answers = document.getElementById('answers');

let currentCorrectKey = "";
let currentIngredient = "";

const INGREDIENT_IMAGES = {
    'Chicken':       'Chicken/sprite_Chicken0.png',
    'Cocoa':         'Cocoa/sprite_cocoa 0.png',
    'Eggs':          'Eggs/sprite_eggs0.png',
    'Garlic Sauce':  'Garlic sauce/sprite_Garlic sauce0.png',
    'Garlic':        'Garlic/sprite_Garlic0.png',
    'Mozzarella':    'Mozarella/sprite_Mozzarella0.png',
    'Pita Bread':    'Pita/sprite_Pita_bread0.png',
    'Rice':          'Rice/sprite_rice0.png',
    'Salmon':        'Salmon/sprite_Salmon0.png',
    'Seaweed':       'Seaweed/sprite_Seaweed0.png',
    'Soy Sauce':     'Soy sauce/sprite_soy_sauce0.png',
    'Sugar':         'Sugar/sprite_Sugar0.png',
    'Tomatoes':      'Tomato/sprite_Tomato0.png',
    'Vanilla':       'Vanilla/sprite_vanilla0.png',
    'Vegetable oil': 'Vegetable oil/sprite_vegetable_oil0.png',
    'Wheat':         'Wheat/sprite_Wheat0.png',
    'Pickles':       'pickle/sprite_pickle0.png',
};

function showIngredientSprite(name, label) {
    const path = INGREDIENT_IMAGES[name];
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

export async function loadNextQuestion() {
    try {
        const response = await fetch('/api/get_question');

        if (!response.ok) {
            const err = await response.json();
            banner.style.display = 'flex';
            banner.innerText = `SYSTEM: ${err.error}`;
            return;
        }

        const data = await response.json();
        currentCorrectKey = data.correct.toLowerCase();
        currentIngredient = data.ingredient;

        // Set the permanent question display (stays visible while answering)
        document.getElementById('question-label').innerText =
            `[${data.ingredient}]  Q${data.progress} of ${data.total}\n\n${data.question}`;

        document.getElementById('btn-a-text').innerText = data.choices.a;
        document.getElementById('btn-b-text').innerText = data.choices.b;
        document.getElementById('btn-c-text').innerText = data.choices.c;

        // Show brief banner hint, then reveal the answers panel (with question inside)
        banner.style.display = 'flex';
        banner.innerText = `Arriving at destination... prepare to answer!`;

        setTimeout(() => {
            banner.style.display = 'none';
            answers.style.display = 'grid';
        }, 1800);

    } catch (err) {
        console.error("Fetch Error:", err);
    }
}

export async function handleUserChoice(choice) {
    answers.style.display = 'none';
    banner.style.display = 'flex';
    banner.innerText = '...';

    try {
        const response = await fetch('/api/check_answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                answer: choice,
                correct: currentCorrectKey,
                ingredient: currentIngredient
            })
        });

        const result = await response.json();

        if (result.result === "correct") {
            banner.innerText = "CORRECT!";
        } else if (result.result === "wrong") {
            banner.innerText = "WRONG! Keep going...";
        } else if (result.result === "ingredient_complete") {
            banner.innerText = `SUCCESS! ${currentIngredient} secured!`;
        } else if (result.result === "ingredient_failed") {
            banner.innerText = `You failed to collect ${currentIngredient}. This dish cannot be completed...`;
        } else if (result.result === "game_over") {
            banner.innerText = "GAME OVER! Your plane has crashed.";
        }

        setTimeout(async () => {
            if (result.result === "game_over") {
                window.showGameOver();

            } else if (result.result === "ingredient_complete") {
                banner.style.display = 'none';
                await showIngredientSprite(currentIngredient, `${currentIngredient} collected!`);
                window.continueToNextIngredient();

            } else if (result.result === "ingredient_failed") {
                // Skip the entire dish — player couldn't collect this ingredient
                window.skipDish();

            } else {
                // Still mid-quiz (Q1 or Q2): load the next question
                loadNextQuestion();
            }
        }, 2500);

    } catch (err) {
        console.error("Choice Error:", err);
    }
}
