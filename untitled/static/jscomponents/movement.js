const frames = [
    '/static/player-image/player1.png',
    '/static/player-image/player2.png',
    '/static/player-image/player3.png',
    '/static/player-image/player4.png',
    '/static/player-image/player5.png',
    '/static/player-image/player6.png'
];

export function walkTo(playerId, targetX) {
    return new Promise((resolve) => {
        const player = document.getElementById(playerId);
        if (!player) return console.error("Player div not found!");

        let currentX = 0;

        function frame() {
            if (currentX < targetX) {
                // Move forward by 2 pixels
                currentX += 2;
                player.style.left = currentX + 'px';

                // Change animation frame based on time
                const i = Math.floor(Date.now() / 100) % frames.length;
                player.style.backgroundImage = `url('${frames[i]}')`;

                requestAnimationFrame(frame);
            } else {
                player.style.backgroundImage = `url('${frames[0]}')`;
                resolve();
            }
        }
        console.log("Movement: Animation loop started!");
        frame();
    });
}