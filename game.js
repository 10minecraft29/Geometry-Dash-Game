// Mini Geometry Dash clone - single file game logic
(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const msgEl = document.getElementById('message');
  const restartBtn = document.getElementById('restartBtn');

  // Logical size independent of CSS scale
  const W = canvas.width;
  const H = canvas.height;

  // Game state
  let running = false;
  let lastTime = 0;
  let elapsed = 0;
  let distance = 0;

  // Player
  const player = {
    x: W * 0.18,
    size: 28,
    y: H - 70 - 28, // ground offset
    vy: 0,
    gravity: 1400,
    jumpVelocity: -560,
    grounded: true,
    color: '#00ffc2'
  };

  // Obstacles
  let obstacles = [];
  let spawnTimer = 0;
  let spawnInterval = 1.2; // seconds
  let speed = 320; // px/sec

  // Ground
  const groundY = H - 70;

  // Utility
  function rand(min, max){ return Math.random() * (max - min) + min; }

  function reset(){
    running = true;
    lastTime = performance.now();
    elapsed = 0;
    distance = 0;
    player.y = groundY - player.size;
    player.vy = 0;
    player.grounded = true;
    obstacles = [];
    spawnTimer = 0;
    spawnInterval = 1.2;
    speed = 320;
    msgEl.textContent = 'Click / Tap / Space to jump — Survive as long as you can';
    loop();
  }

  function gameOver(){
    running = false;
    msgEl.textContent = 'You crashed! Final score: ' + Math.floor(distance) + ' — Click Restart or press Space';
  }

  // Controls
  function doJump(){
    if (!running) { reset(); return; }
    if (player.grounded){
      player.vy = player.jumpVelocity;
      player.grounded = false;
    } else {
      // small variable jump if tapped while rising - optional
      if (player.vy < -180) player.vy = player.vy * 0.9;
    }
  }

  canvas.addEventListener('click', () => doJump());
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); doJump(); }, {passive:false});
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      if (!running) reset();
      doJump();
    }
  });
  restartBtn.addEventListener('click', () => reset());

  // Collision rectangle helper
  function rectsOverlap(a, b){
    return !(a.x + a.w < b.x || a.x > b.x + b.w || a.y + a.h < b.y || a.y > b.y + b.h);
  }

  function spawnObstacle(){
    // Basic obstacle: block or spike
    const type = Math.random() < 0.6 ? 'block' : 'spike';
    const width = Math.floor(rand(28, 48));
    // spikes are short obstacles with triangular shape
    const height = type === 'block' ? Math.floor(rand(36, 84)) : Math.floor(rand(34, 56));
    const y = groundY - height;
    const obstacle = {
      x: W + 20,
      y,
      w: width,
      h: height,
      type,
      color: '#ff6b6b'
    };
    obstacles.push(obstacle);
  }

  function update(dt){
    if (!running) return;
    elapsed += dt;
    distance += (speed * dt) / 100; // scoring scaled down
    scoreEl.textContent = 'Score: ' + Math.floor(distance);

    // increase difficulty slowly
    speed += dt * 3; // accelerate slightly
    spawnTimer += dt / 1000;
    if (spawnTimer > spawnInterval){
      spawnTimer = 0;
      spawnInterval = Math.max(0.6, spawnInterval - 0.02); // min gap
      spawnObstacle();
      // sometimes spawn a second obstacle close after
      if (Math.random() < 0.18){
        setTimeout(spawnObstacle, 120 + Math.random() * 300);
      }
    }

    // Player physics
    player.vy += player.gravity * (dt / 1000);
    player.y += player.vy * (dt / 1000);
    if (player.y + player.size >= groundY){
      player.y = groundY - player.size;
      player.vy = 0;
      player.grounded = true;
    }

    // Move obstacles
    for (let i = obstacles.length - 1; i >= 0; i--){
      const o = obstacles[i];
      o.x -= speed * (dt / 1000);
      // off screen
      if (o.x + o.w < -40){
        obstacles.splice(i, 1);
        continue;
      }
      // collision check (approximate)
      const playerRect = { x: player.x, y: player.y, w: player.size, h: player.size };
      const obsRect = { x: o.x, y: o.y, w: o.w, h: o.h };
      if (rectsOverlap(playerRect, obsRect)){
        // for spikes, check triangle area for a better feel
        if (o.type === 'spike'){
          // simple extra check using center point
          const cx = player.x + player.size/2;
          const cy = player.y + player.size/2;
          const spikeTipX = o.x + o.w/2;
          const spikeTipY = o.y;
          // if player's center above the spike base line, treat as collision
          if (cy > o.y - 6){
            gameOver();
            return;
          }
        } else {
          gameOver();
          return;
        }
      }
    }
  }

  function draw(){
    // background
    ctx.clearRect(0,0,W,H);
    // sky gradient
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0, '#0b2130');
    g.addColorStop(1, '#0a1622');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,W,H);

    // Parallax shapes
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 6; i++){
      const s = 40 + i*30;
      const x = ((elapsed*0.02*(i+1) % (W+s)) - s);
      ctx.fillRect(x, 40 + i*28, s, 6);
    }

    // ground
    ctx.fillStyle = '#09121a';
    ctx.fillRect(0, groundY, W, H - groundY);

    // draw obstacles
    for (const o of obstacles){
      if (o.type === 'block'){
        ctx.fillStyle = o.color;
        roundRect(ctx, o.x, o.y, o.w, o.h, 4, true, false);
        // highlight
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(o.x + 4, o.y + 6, o.w - 8, 6);
      } else {
        // spike: draw triangle
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.moveTo(o.x, o.y + o.h);
        ctx.lineTo(o.x + o.w/2, o.y);
        ctx.lineTo(o.x + o.w, o.y + o.h);
        ctx.closePath();
        ctx.fill();
      }
    }

    // player
    // small bob effect when grounded and moving
    ctx.fillStyle = player.color;
    roundRect(ctx, player.x, player.y, player.size, player.size, 4, true, false);
    // eye
    ctx.fillStyle = '#081219';
    ctx.fillRect(player.x + player.size - 12, player.y + 8, 6, 6);
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke){
    if (typeof stroke === 'undefined'){ stroke = true; }
    if (typeof r === 'undefined'){ r = 5; }
    r = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill){ ctx.fill(); }
    if (stroke){ ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.stroke(); }
  }

  function loop(now){
    if (!lastTime) lastTime = now;
    const dt = now - lastTime;
    lastTime = now;

    update(dt);
    draw();

    if (running) requestAnimationFrame(loop);
  }

  // Initial draw and instructions
  draw();
  msgEl.textContent = 'Press Space or click to start';

  // Start when user presses space or clicks — handled in events
})();
