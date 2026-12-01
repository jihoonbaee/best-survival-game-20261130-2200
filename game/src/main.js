import { STEP } from './config.js';
import { createInput } from './input.js';
import { createRenderer, panelRecipeAt, screenToWorld } from './render.js';
import { createWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const query = new URLSearchParams(window.location.search);
const shot = query.get('shot');

function announce(message) { status.textContent = message; }

function paintShot(name) {
  const staged = stageShot(name, world);
  world.state.started = true;
  window.__ashlight = { world };
  let passes = 0;
  const paint = () => {
    renderer.draw(world.state);
    passes += 1;
    if (passes < 2) requestAnimationFrame(paint);
    else { window.__shotReady = true; announce(`Staged ${name} scene.`); }
  };
  requestAnimationFrame(paint);
  return staged;
}

function play() {
  const input = createInput(canvas);
  let accumulator = 0;
  let previous = performance.now();
  let lastAnnounced = '';
  window.__ashlight = { world, input };
  const action = (message) => { if (message !== lastAnnounced) { announce(message); lastAnnounced = message; } };
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!world.state.started) {
      const began = input.consumeAny() || Boolean(input.consumeClick());
      if (began) {
        world.state.started = true;
        announce('Click or press Enter to begin. Move with WASD or arrows. E gathers.');
      }
      renderer.draw(world.state);
      return;
    }
    accumulator += Math.min(.25, (now - previous) / 1000);
    previous = now;
    if ((world.state.over || world.state.victory) && (input.consume('KeyR') || input.consumeClick())) world.reset();
    if (!world.state.over && !world.state.victory) {
      if (input.consume('KeyE')) world.tryGather();
      if (input.consume('KeyC')) world.tryCraft();
      if (input.consume('KeyB')) world.tryBuild();
      if (input.consume('KeyF')) world.tryEat();
      if (input.consume('KeyT')) world.tryUseTorch();
      if (input.consume('KeyI')) world.state.panel = world.state.panel === 'craft' ? 'field' : 'craft';
      const click = input.consumeClick();
      if (click) {
        const width = canvas.clientWidth;
        const recipe = panelRecipeAt(click.x, click.y, width, canvas.clientHeight);
        if (recipe) world.tryCraft(recipe);
        else if (click.y >= canvas.clientHeight - 72 && click.y <= canvas.clientHeight - 14 && click.x >= 22 && click.x <= 22 + 7 * 72) {
          const slot = Math.floor((click.x - 22) / 72);
          if (slot === 2 || slot === 4) world.tryEat();
          if (slot === 5) world.tryUseTorch();
        } else if (click.y > 110 && click.y < canvas.clientHeight - 104 && click.x < width - 390) {
          const target = screenToWorld(click.x, click.y, world.state, width, canvas.clientHeight);
          const node = world.state.nodes.filter((item) => !item.depleted).sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y))[0];
          if (node && Math.hypot(node.x - target.x, node.y - target.y) < 78) world.moveTo(node);
          else world.moveTo(target);
        }
      }
      while (accumulator >= STEP) { world.update(STEP, input.direction()); accumulator -= STEP; }
    }
    renderer.draw(world.state);
    action(world.state.message);
  };
   announce('Move with WASD or arrows. Gather with E. I opens the craft kit.');
  requestAnimationFrame(frame);
}

if (shot) paintShot(shot);
else play();
