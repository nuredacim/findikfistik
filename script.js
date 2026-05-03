const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Element Refs
const uiStart = document.getElementById('start-menu');
const uiGameOver = document.getElementById('game-over-menu');
const uiHud = document.getElementById('hud');
const timeVal = document.getElementById('time-val');
const scoreVal = document.getElementById('score-val');
const targetVal = document.getElementById('target-val');
const invItemsContainer = document.getElementById('inv-items');
const holdingIndicator = document.getElementById('holding-indicator');
const holdingText = document.getElementById('holding-text');

const gameOverTitle = document.getElementById('game-over-title');
const gameOverDesc = document.getElementById('game-over-desc');

// Assets
const images = {};
const imageUrls = {
    player: 'gorseller/kus.jpeg',
    customer: 'gorseller/musteri.jpeg',
    pasta: 'gorseller/makarna.jpeg',
    salad: 'gorseller/salata.jpeg',
    bread: 'gorseller/ekmek.jpeg'
};

let assetsLoaded = 0;
const totalAssets = Object.keys(imageUrls).length;

function loadAssets(callback) {
    for (let key in imageUrls) {
        const img = new Image();
        img.onload = () => {
            assetsLoaded++;
            if (assetsLoaded === totalAssets) callback();
        };
        img.onerror = () => {
            console.warn("Resim yuklenemedi: " + imageUrls[key]);
            const fb = document.createElement('canvas');
            fb.width = 64; fb.height = 64;
            const fctx = fb.getContext('2d');
            fctx.fillStyle = key === 'player' ? '#3b82f6' : (key==='customer' ? '#eab308' : '#ef4444');
            fctx.fillRect(0,0,64,64);
            images[key] = fb;
            assetsLoaded++;
            if (assetsLoaded === totalAssets) callback();
        };
        img.src = imageUrls[key];
        images[key] = img;
    }
}

// Game State
let gameState = 'MENU';
let diff = 'easy';
let gameTime = 0;
let score = 0;
let targetScore = 0;
let lastTime = 0;

// Input
const keys = { w:false, a:false, s:false, d:false, space:false };
window.addEventListener('keydown', e => {
    if(e.key==='w' || e.key==='ArrowUp') keys.w = true;
    if(e.key==='s' || e.key==='ArrowDown') keys.s = true;
    if(e.key==='a' || e.key==='ArrowLeft') keys.a = true;
    if(e.key==='d' || e.key==='ArrowRight') keys.d = true;
    if(e.key===' ') keys.space = true;
});
window.addEventListener('keyup', e => {
    if(e.key==='w' || e.key==='ArrowUp') keys.w = false;
    if(e.key==='s' || e.key==='ArrowDown') keys.s = false;
    if(e.key==='a' || e.key==='ArrowLeft') keys.a = false;
    if(e.key==='d' || e.key==='ArrowRight') keys.d = false;
    if(e.key===' ') keys.space = false;
});

const bindBtn = (id, key) => {
    const btn = document.getElementById(id);
    if(!btn) return;
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[key] = true; }, {passive: false});
    btn.addEventListener('touchend', (e) => { e.preventDefault(); keys[key] = false; }, {passive: false});
    btn.addEventListener('mousedown', () => { keys[key] = true; });
    btn.addEventListener('mouseup', () => { keys[key] = false; });
    btn.addEventListener('mouseleave', () => { keys[key] = false; });
};
bindBtn('btn-up', 'w'); bindBtn('btn-down', 's');
bindBtn('btn-left', 'a'); bindBtn('btn-right', 'd');
bindBtn('btn-action', 'space');

const config = {
    easy: { time: 180, target: 5, tables: 3 },
    medium: { time: 150, target: 10, tables: 5 },
    hard: { time: 120, target: 15, tables: 8 }
};

const WIDTH = 1280;
const HEIGHT = 720;

let player = { x: 300, y: 300, w: 48, h: 48, speed: 400 }; // Speed increased to 400
let inventory = { tomato: 0, lettuce: 0, wheat: 0, salad: 0, pasta: 0, bread: 0 };
let fields = [];
let stations = [];
let tables = [];
let customers = [];
let fence = { x: 580, y: 0, w: 40, h: HEIGHT, gateY: 300, gateH: 120 };

function initWorld() {
    fields = [];
    for(let i=0; i<5; i++) {
        for(let j=0; j<3; j++) {
            fields.push({
                x: 100 + i * 80, y: 200 + j * 80, w: 60, h: 60,
                state: 'empty', crop: null, timer: 0
            });
        }
    }

    stations = [
        { id: 'prep', type: 'cook', recipe: 'salad', req: ['lettuce', 'tomato'], x: 650, y: 50, w: 100, h: 80, color: '#a7f3d0', name: 'Tezgah (Salata)', timer: 0, state: 'idle', maxTime: 3 },
        { id: 'stove', type: 'cook', recipe: 'pasta', req: ['wheat', 'tomato'], x: 800, y: 50, w: 100, h: 80, color: '#fca5a5', name: 'Ocak (Makarna)', timer: 0, state: 'idle', maxTime: 5 },
        { id: 'oven', type: 'cook', recipe: 'bread', req: ['wheat'], x: 950, y: 50, w: 100, h: 80, color: '#fde047', name: 'Fırın (Ekmek)', timer: 0, state: 'idle', maxTime: 4 },
        { id: 'trash', type: 'trash', x: 1100, y: 50, w: 60, h: 60, color: '#6b7280', name: 'Çöp' }
    ];

    tables = [];
    const tableCount = config[diff].tables;
    for(let i=0; i<tableCount; i++) {
        tables.push({
            id: i, x: 700 + (i%3)*150, y: 250 + Math.floor(i/3)*150, w: 80, h: 80,
            occupied: false, customer: null
        });
    }

    customers = [];
    player = { x: 300, y: 300, w: 48, h: 48, speed: 450 };
    inventory = { tomato: 0, lettuce: 0, wheat: 0, salad: 0, pasta: 0, bread: 0 };
}

function startGame(selectedDiff) {
    diff = selectedDiff;
    gameTime = config[diff].time;
    targetScore = config[diff].target;
    score = 0;
    
    initWorld();
    updateInventoryUI();
    
    uiStart.classList.add('hidden');
    uiGameOver.classList.add('hidden');
    uiHud.classList.remove('hidden');
    holdingIndicator.classList.remove('hidden');
    
    gameState = 'PLAYING';
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

document.querySelectorAll('.buttons .btn').forEach(btn => {
    if(btn.id !== 'restart-btn') {
        btn.addEventListener('click', (e) => startGame(e.target.getAttribute('data-diff')));
    }
});
document.getElementById('restart-btn').addEventListener('click', () => {
    uiStart.classList.remove('hidden');
    uiGameOver.classList.add('hidden');
    uiHud.classList.add('hidden');
    holdingIndicator.classList.add('hidden');
    gameState = 'MENU';
});

// AABB separated axis
function rectIntersect(r1, r2) {
    return !(r2.x > r1.x + r1.w || r2.x + r2.w < r1.x || r2.y > r1.y + r1.h || r2.y + r2.h < r1.y);
}

function checkCollisionObjects(nx, ny) {
    let pRect = {x: nx, y: ny, w: player.w, h: player.h};
    
    // Fence parts
    if(rectIntersect(pRect, {x: fence.x, y: fence.y, w: fence.w, h: fence.gateY})) return true;
    if(rectIntersect(pRect, {x: fence.x, y: fence.gateY + fence.gateH, w: fence.w, h: HEIGHT - (fence.gateY + fence.gateH)})) return true;

    for(let st of stations) if(rectIntersect(pRect, st)) return true;
    for(let tb of tables) if(rectIntersect(pRect, tb)) return true;

    return false;
}

function getDistance(x1, y1, x2, y2) {
    return Math.sqrt((x2-x1)**2 + (y2-y1)**2);
}

let spacePressed = false;
let customerSpawnTimer = 0;

function update(dt) {
    gameTime -= dt;
    if(gameTime <= 0) {
        gameTime = 0;
        endGame();
    }

    // Movement (Axis separated for smooth sliding)
    let dx = 0, dy = 0;
    if(keys.w) dy -= 1;
    if(keys.s) dy += 1;
    if(keys.a) dx -= 1;
    if(keys.d) dx += 1;

    if(dx !== 0 && dy !== 0) {
        const len = Math.sqrt(dx*dx + dy*dy);
        dx /= len; dy /= len;
    }

    if(dx !== 0) {
        let nx = player.x + dx * player.speed * dt;
        if(nx < 0) nx = 0;
        if(nx + player.w > WIDTH) nx = WIDTH - player.w;
        if(!checkCollisionObjects(nx, player.y)) player.x = nx;
    }
    
    if(dy !== 0) {
        let ny = player.y + dy * player.speed * dt;
        if(ny < 0) ny = 0;
        if(ny + player.h > HEIGHT) ny = HEIGHT - player.h;
        if(!checkCollisionObjects(player.x, ny)) player.y = ny;
    }

    if(keys.space && !spacePressed) {
        spacePressed = true;
        handleInteraction();
    } else if(!keys.space) {
        spacePressed = false;
    }

    // Update Fields
    fields.forEach(f => {
        if(f.state === 'watered') {
            f.timer -= dt;
            if(f.timer <= 0) f.state = 'grown';
        }
    });

    // Update Stations
    stations.forEach(st => {
        if(st.type === 'cook' && st.state === 'cooking') {
            st.timer -= dt;
            if(st.timer <= 0) st.state = 'ready';
        }
    });

    // Customers AI
    customerSpawnTimer -= dt;
    if(customerSpawnTimer <= 0) {
        customerSpawnTimer = 4 + Math.random() * 4;
        let freeTable = tables.find(t => !t.occupied);
        if(freeTable) {
            freeTable.occupied = true;
            let recipes = ['salad', 'pasta', 'bread'];
            let req = recipes[Math.floor(Math.random()*recipes.length)];
            customers.push({
                x: WIDTH + 50, y: freeTable.y, w: 48, h: 48,
                targetX: freeTable.x + 16, targetY: freeTable.y - 48,
                state: 'walking', req: req, waitTimer: 45, table: freeTable
            });
            freeTable.customer = customers[customers.length-1];
        }
    }

    for(let i=customers.length-1; i>=0; i--) {
        let c = customers[i];
        if(c.state === 'walking') {
            let cx = c.targetX - c.x;
            let cy = c.targetY - c.y;
            let dist = Math.sqrt(cx*cx + cy*cy);
            if(dist < 5) {
                c.x = c.targetX; c.y = c.targetY;
                c.state = 'waiting';
            } else {
                c.x += (cx/dist) * 120 * dt;
                c.y += (cy/dist) * 120 * dt;
            }
        } else if(c.state === 'waiting') {
            c.waitTimer -= dt;
            if(c.waitTimer <= 0) {
                c.state = 'leaving';
                c.targetX = WIDTH + 50;
                c.table.occupied = false;
                c.table.customer = null;
            }
        } else if(c.state === 'leaving') {
            let cx = c.targetX - c.x;
            let cy = c.y - c.y;
            let dist = Math.sqrt(cx*cx + cy*cy);
            c.x += 120 * dt;
            if(c.x > WIDTH) customers.splice(i, 1);
        }
    }

    timeVal.innerText = Math.ceil(gameTime);
    scoreVal.innerText = score;
    targetVal.innerText = targetScore;
}

function handleInteraction() {
    let px = player.x + player.w/2;
    let py = player.y + player.h/2;
    
    // Nearest logic
    let nearestDist = Infinity;
    let target = null;
    let targetType = '';

    stations.forEach(st => {
        let d = getDistance(px, py, st.x+st.w/2, st.y+st.h/2);
        if(d < 90 && d < nearestDist) { nearestDist = d; target = st; targetType = 'station'; }
    });
    fields.forEach(f => {
        let d = getDistance(px, py, f.x+f.w/2, f.y+f.h/2);
        if(d < 70 && d < nearestDist) { nearestDist = d; target = f; targetType = 'field'; }
    });
    customers.forEach(c => {
        if(c.state === 'waiting') {
            let d = getDistance(px, py, c.x+c.w/2, c.y+c.h/2);
            if(d < 90 && d < nearestDist) { nearestDist = d; target = c; targetType = 'customer'; }
        }
    });

    if(!target) return;

    if(targetType === 'customer') {
        if(inventory[target.req] > 0) {
            inventory[target.req]--;
            target.state = 'leaving';
            target.targetX = WIDTH + 50;
            target.table.occupied = false;
            target.table.customer = null;
            score++;
            updateInventoryUI();
            showFloatingText("Teslim Edildi!", target.x, target.y, '#4ade80');
        } else {
            showFloatingText(formatName(target.req) + " Eksik!", target.x, target.y, '#f87171');
        }
        return;
    }

    if(targetType === 'station') {
        let st = target;
        if(st.type === 'trash') {
            let cleared = false;
            for(let key in inventory) { if(inventory[key] > 0) { inventory[key] = 0; cleared = true; } }
            if(cleared) {
                updateInventoryUI();
                showFloatingText("Çöpe Atıldı", px, py, '#6b7280');
            }
        } else if(st.type === 'cook') {
            if(st.state === 'idle') {
                let hasAll = true;
                for(let r of st.req) {
                    if(inventory[r] <= 0) hasAll = false;
                }
                if(hasAll) {
                    for(let r of st.req) inventory[r]--;
                    st.state = 'cooking';
                    st.timer = st.maxTime;
                    updateInventoryUI();
                    showFloatingText("Pişiriliyor...", st.x+st.w/2, st.y, '#facc15');
                } else {
                    showFloatingText("Malzeme Eksik!", st.x+st.w/2, st.y, '#f87171');
                }
            } else if(st.state === 'ready') {
                inventory[st.recipe]++;
                st.state = 'idle';
                updateInventoryUI();
                showFloatingText("+ " + formatName(st.recipe), st.x+st.w/2, st.y, '#4ade80');
            }
        }
        return;
    }

    if(targetType === 'field') {
        let f = target;
        if(f.state === 'empty') {
            let crops = ['tomato', 'lettuce', 'wheat'];
            f.crop = crops[Math.floor(Math.random() * crops.length)];
            f.state = 'watered'; // Automatically watered as requested
            f.timer = f.crop === 'wheat' ? 8 : 5;
            showFloatingText("Ekildi & Sulandı", f.x+f.w/2, f.y, '#3b82f6');
        } else if(f.state === 'grown') {
            inventory[f.crop]++;
            f.state = 'empty';
            f.crop = null;
            updateInventoryUI();
            showFloatingText("+1 Eklendi", f.x+f.w/2, f.y, '#4ade80');
        }
    }
}

// Visual Effects
let floatingTexts = [];
function showFloatingText(text, x, y, color) {
    floatingTexts.push({ text, x, y, color, life: 1.0 });
}

function updateInventoryUI() {
    invItemsContainer.innerHTML = '';
    let empty = true;
    for(let key in inventory) {
        if(inventory[key] > 0) {
            empty = false;
            let div = document.createElement('div');
            div.className = 'inv-row';
            div.innerHTML = `<span class="inv-name">${formatName(key)}</span> <span class="inv-count">x${inventory[key]}</span>`;
            invItemsContainer.appendChild(div);
        }
    }
    if(empty) invItemsContainer.innerHTML = '<div style="color:#6b7280; font-size:0.8rem">Envanter Boş</div>';
    
    // Update holding text to indicate total items
    let total = Object.values(inventory).reduce((a,b)=>a+b, 0);
    holdingText.innerText = total > 0 ? `Çantada: ${total} Eşya` : `Çanta Boş`;
}

function endGame() {
    gameState = 'GAMEOVER';
    uiHud.classList.add('hidden');
    holdingIndicator.classList.add('hidden');
    uiGameOver.classList.remove('hidden');
    if(score >= targetScore) {
        gameOverTitle.innerText = "Tebrikler, Kazandınız!";
        gameOverTitle.style.color = "#4ade80";
        gameOverDesc.innerText = `Hedef: ${targetScore} | Sizin Skorunuz: ${score}`;
    } else {
        gameOverTitle.innerText = "Oyun Bitti, Kaybettiniz!";
        gameOverTitle.style.color = "#f87171";
        gameOverDesc.innerText = `Hedef: ${targetScore} | Sizin Skorunuz: ${score}\nYeterli sipariş teslim edemediniz.`;
    }
}

function formatName(id) {
    const names = {
        'tomato': '🍅 Domates', 'lettuce': '🥬 Marul', 'wheat': '🌾 Buğday',
        'salad': '🥗 Salata', 'pasta': '🍝 Makarna', 'bread': '🍞 Ekmek'
    };
    return names[id] || id;
}

// Canvas Helpers for Cartoon Style
function drawRoundRect(ctx, x, y, w, h, radius, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    if(fill) { ctx.fillStyle = fill; ctx.fill(); }
    if(stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.stroke(); }
}

function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // Background (Split)
    ctx.fillStyle = '#84cc16'; // Cartoonish bright grass
    ctx.fillRect(0, 0, 580, HEIGHT);
    
    // Grass patterns
    ctx.fillStyle = '#65a30d';
    for(let i=0; i<30; i++) {
        let rx = (i*83)%580; let ry = (i*137)%HEIGHT;
        ctx.fillRect(rx, ry, 10, 4); ctx.fillRect(rx+4, ry-4, 4, 10);
    }

    ctx.fillStyle = '#eab308'; // Cartoonish bright wood floor
    ctx.fillRect(620, 0, WIDTH-620, HEIGHT);
    // Floor boards
    ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 2;
    for(let i=620; i<WIDTH; i+=40) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, HEIGHT); ctx.stroke();
    }

    // Fence (Cartoon style logs)
    for(let y=0; y<HEIGHT; y+=20) {
        if(y >= fence.gateY && y <= fence.gateY + fence.gateH) continue;
        drawRoundRect(ctx, fence.x, y, fence.w, 18, 5, '#92400e', '#78350f');
    }
    // Path through gate
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath(); ctx.ellipse(fence.x+20, fence.gateY + fence.gateH/2, 40, fence.gateH/2, 0, 0, Math.PI*2); ctx.fill();

    // Fields
    fields.forEach(f => {
        drawRoundRect(ctx, f.x, f.y, f.w, f.h, 12, '#a16207', '#713f12'); // Rich dirt
        
        if(f.state === 'watered') {
            drawRoundRect(ctx, f.x+4, f.y+4, f.w-8, f.h-8, 8, '#3b82f6', null); // Water pool
            // Growing bar
            drawRoundRect(ctx, f.x, f.y-12, f.w, 8, 4, '#1f2937', null);
            drawRoundRect(ctx, f.x, f.y-12, f.w * (1 - f.timer/(f.crop==='wheat'?8:5)), 8, 4, '#4ade80', null);
        } else if(f.state === 'grown') {
            let cx = f.x+f.w/2, cy = f.y+f.h/2;
            if(f.crop === 'tomato') {
                ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(cx-5, cy+5, 12, 0, Math.PI*2); ctx.fill();
                ctx.beginPath(); ctx.arc(cx+8, cy, 10, 0, Math.PI*2); ctx.fill();
                ctx.fillStyle = '#22c55e'; ctx.fillRect(cx-2, cy-12, 4, 8);
            } else if(f.crop === 'lettuce') {
                ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI*2); ctx.fill();
                ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(cx, cy-4, 12, 0, Math.PI*2); ctx.fill();
            } else if(f.crop === 'wheat') {
                ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.moveTo(cx-10, cy+15); ctx.lineTo(cx-5, cy-15); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(cx, cy+15); ctx.lineTo(cx, cy-18); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(cx+10, cy+15); ctx.lineTo(cx+5, cy-12); ctx.stroke();
            }
        }
    });

    // Stations
    stations.forEach(st => {
        drawRoundRect(ctx, st.x, st.y, st.w, st.h, 15, st.color, '#374151');
        
        // Cartoonish Station details
        if(st.id === 'stove') { // Burners
            ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(st.x+30, st.y+40, 15, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(st.x+70, st.y+40, 15, 0, Math.PI*2); ctx.fill();
        } else if(st.id === 'oven') { // Oven window
            drawRoundRect(ctx, st.x+20, st.y+20, 60, 40, 10, '#fef08a', '#ca8a04');
        } else if(st.id === 'prep') { // Cutting board
            drawRoundRect(ctx, st.x+20, st.y+20, 60, 40, 5, '#d97706', null);
            ctx.fillStyle = '#fff'; ctx.fillRect(st.x+30, st.y+30, 20, 5); // Knife blade
        } else if(st.id === 'trash') { // Trash lid
            drawRoundRect(ctx, st.x+10, st.y+10, 40, 10, 5, '#4b5563', null);
        }

        ctx.fillStyle = '#111827'; ctx.font = 'bold 14px Outfit'; ctx.textAlign = 'center';
        ctx.fillText(st.name, st.x + st.w/2, st.y - 10);

        if(st.type === 'cook') {
            if(st.state === 'cooking') {
                drawRoundRect(ctx, st.x, st.y+st.h+5, st.w, 10, 5, '#1f2937', null);
                drawRoundRect(ctx, st.x, st.y+st.h+5, st.w * (1 - st.timer/st.maxTime), 10, 5, '#3b82f6', null);
            } else if(st.state === 'ready') {
                ctx.fillStyle = '#facc15'; ctx.font = 'bold 18px Outfit';
                ctx.strokeStyle = 'black'; ctx.lineWidth = 3;
                ctx.strokeText("HAZIR!", st.x + st.w/2, st.y + st.h/2 + 6);
                ctx.fillText("HAZIR!", st.x + st.w/2, st.y + st.h/2 + 6);
            }
        }
    });

    // Tables
    tables.forEach(tb => {
        drawRoundRect(ctx, tb.x, tb.y, tb.w, tb.h, 20, '#d97706', '#92400e');
        drawRoundRect(ctx, tb.x+10, tb.y+10, tb.w-20, tb.h-20, 10, '#f59e0b', null); // Inner lighter wood
    });

    // Customers
    customers.forEach(c => {
        if(images.customer) {
            ctx.drawImage(images.customer, c.x, c.y, c.w, c.h);
        } else {
            drawRoundRect(ctx, c.x, c.y, c.w, c.h, 24, '#eab308', '#ca8a04'); // Fallback
        }
        
        if(c.state === 'waiting') {
            // Speech Bubble
            ctx.fillStyle = 'white'; ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(c.x + c.w/2, c.y - 30, 25, 20, 0, 0, Math.PI*2);
            ctx.fill(); ctx.stroke();
            
            // Tail
            ctx.beginPath(); ctx.moveTo(c.x+c.w/2, c.y-10); ctx.lineTo(c.x+c.w/2 - 10, c.y-20); ctx.lineTo(c.x+c.w/2 + 10, c.y-20); ctx.fill();

            if(images[c.req]) ctx.drawImage(images[c.req], c.x + c.w/2 - 15, c.y - 45, 30, 30);
            
            drawRoundRect(ctx, c.x, c.y + c.h + 5, c.w, 8, 4, '#1f2937', null);
            drawRoundRect(ctx, c.x, c.y + c.h + 5, c.w * (c.waitTimer / 45), 8, 4, c.waitTimer > 15 ? '#4ade80' : '#ef4444', null);
        }
    });

    // Player
    if(images.player) {
        ctx.drawImage(images.player, player.x, player.y, player.w, player.h);
    } else {
        drawRoundRect(ctx, player.x, player.y, player.w, player.h, 24, '#3b82f6', '#1d4ed8');
    }

    // Floating Texts
    ctx.font = 'bold 16px Outfit';
    ctx.textAlign = 'center';
    for(let i=floatingTexts.length-1; i>=0; i--) {
        let ft = floatingTexts[i];
        ctx.globalAlpha = ft.life;
        ctx.strokeStyle = 'black'; ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.globalAlpha = 1.0;
        
        ft.y -= 1;
        ft.life -= 0.02;
        if(ft.life <= 0) floatingTexts.splice(i, 1);
    }
}

function gameLoop(timestamp) {
    if(gameState !== 'PLAYING') return;
    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
}

loadAssets(() => {});
