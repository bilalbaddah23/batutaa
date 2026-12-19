'use strict';

const $ = selector => document.querySelector(selector);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sound = $('#sound');
let audio;
let enabled = true;
try { enabled = localStorage.getItem('duck-sound') !== 'off'; } catch {}
function showSound() {
  sound.setAttribute('aria-pressed', enabled);
  sound.title = enabled ? 'Mute sounds' : 'Enable sounds';
  $('#sound use').setAttribute('href', enabled ? '#volume' : '#mute');
}
showSound();

// All sounds are synthesized locally, starting only after a gesture.
function tone(hz, delay = 0, duration = .18, type = 'sine', end = hz, level = .085) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!enabled || !Audio) return;
  audio ??= new Audio();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(hz, start);
  oscillator.frequency.exponentialRampToValueAtTime(end, start + duration);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + .014);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}
function chime(...notes) {
  notes.forEach((note, i) => tone(note, i * .105, .45));
}
function quack(delay = 0) {
  tone(385, delay, .07, 'sawtooth', 620, .028);
  tone(590, delay + .043, .21, 'sawtooth', 245, .035);
  tone(1190, delay + .043, .2, 'triangle', 530, .047);
}
function flip() {
  tone(220, 0, .085, 'triangle', 750);
  tone(540, .048, .1, 'triangle', 155, .05);
}
sound.onclick = () => {
  enabled = !enabled;
  try { localStorage.setItem('duck-sound', enabled ? 'on' : 'off'); } catch {}
  showSound();
  if (enabled) quack();
  else audio?.suspend();
};

function icon(name, className) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class',className);
  svg.setAttribute('aria-hidden','true');
  const use = document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#' + name);
  svg.append(use);
  return svg;
}
function burst(target, count = 14) {
  if (reduced.matches) return;
  const parent = target.closest('dialog') || document.body;
  const box = target.getBoundingClientRect();
  for (let i=0; i<count; i++) {
    const spark = icon(i%4 ? 'heart' : 'spark','burst');
    const angle = (i/count) * Math.PI * 2;
    const radius = (count < 8 ? 45 : 140) * (.7 + Math.random());
    spark.style.left = box.left + box.width / 2 - 12 + 'px';
    spark.style.top = box.top + box.height / 2 - 12 + 'px';
    spark.style.setProperty('--dx', Math.sin(angle) * radius + 'px');
    spark.style.setProperty('--dy', Math.cos(angle) * radius - radius * .42 + 'px');
    spark.style.setProperty('--angle', (Math.random()-.5) * 180 + 'deg');
    spark.style.color = i%2 ? '#ff89a3' : '#eb4769';
    parent.append(spark);
    setTimeout(() => spark.remove(), 1050);
  }
}

const jokes = [
  'Quack! That means “hi, gorgeous.”',
  'I was told to act cool. I waddled here.',
  'You’re the only person I’d share my fries with.',
  'That smile? Very distracting. I flew into a bush.',
  'I wrote this website with my feet. Both of them.',
  'I have a bill for you. It’s on my face.',
  'Another tap? We’re best friends now.'
];
let joke = 0;
let hideBubble;
$('#duck').onclick = event => {
  quack();
  if (joke % 2 === 0) quack(.23);
  const bubble = $('#quip');
  bubble.textContent = jokes[joke++ % jokes.length];
  bubble.hidden = false;
  clearTimeout(hideBubble);
  hideBubble = setTimeout(() => bubble.hidden = true, 3400);
  burst(event.currentTarget);
  if (!reduced.matches) event.currentTarget.animate([
    { transform:'rotate(-7deg)' }, { transform:'translateY(-17px) rotate(7deg)' },
    { transform:'rotate(-4deg)' }, { transform:'rotate(0deg)' }
  ], {duration:480});
};

const photos = [
  ['hooray.png','Little you cheering with both arms up','This excited about being you. Understandable.','#c3e5ff'],
  ['carrot.jpg','Smiling outdoors in a handmade carrot hat','The carrot hat era. Iconic.','#dfedc8'],
  ['chef.png','Little chef serving fruit salad','Chef of the year. I’ll take two.','#ffe1ba'],
  ['breeze.jpg','A big childhood smile with wind in your hair','The wind tried. The smile won.','#d9eddf'],
  ['hello.jpg','Laughing while using a payphone','Hello? Yes, she’s still adorable.','#ffe6b8'],
  ['sunshine.png','A sunny, smiling selfie','Same smile. Still gets me.','#ffd3df']
];
let current = 0;
const album = $('#album');
const figure = $('figure');
photos.forEach((photo, i) => {
  const dot = document.createElement('button');
  dot.setAttribute('aria-label','Photo ' + (i+1));
  dot.onclick = () => display(i);
  $('#dots').append(dot);
});
function display(index) {
  current = (index + photos.length) % photos.length;
  const [file, alt, caption, color] = photos[current];
  $('#photo').src = 'assets/' + file;
  $('#photo').alt = alt;
  $('#frame').style.backgroundColor = color;
  $('figcaption').textContent = caption;
  [...$('#dots').children].forEach((dot,i) => dot.setAttribute('aria-current',i === current));
  if (album.open && !reduced.matches) figure.animate([
    {opacity:.5,transform:'rotate(-3deg) scale(.94)'},{opacity:1,transform:'none'}
  ],{duration:220});
  flip();
}
$('.forward').onclick = () => display(current+1);
$('.back').onclick = () => display(current-1);
album.onkeydown = e => {
  if (e.key === 'ArrowLeft') display(current-1);
  if (e.key === 'ArrowRight') display(current+1);
};
let touchX;
figure.onpointerdown = e => {
  touchX = e.clientX;
  figure.setPointerCapture(e.pointerId);
};
figure.ondragstart = () => false;
figure.onpointerup = e => {
  const delta = e.clientX - touchX;
  if (Math.abs(delta) > 36) display(current + (delta < 0 ? 1 : -1));
};

const game = $('#game');
const pond = $('#pond');
const player = $('#player');
const challenge = $('#challenge');
const start = $('#start');
let running = false;
let x = .5;
let score, remaining, lastTick, untilNext, frame;
const keys = new Set();
const drops = [];

function move(value) {
  x = Math.max(.1, Math.min(.9, value));
  player.style.left = (x * 100) + '%';
}
function steer(e) {
  if (!running) return;
  const rect = pond.getBoundingClientRect();
  move((e.clientX - rect.left)/rect.width);
}
pond.onpointermove = steer;
pond.onpointerdown = steer;
game.onkeydown = e => {
  if (running && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    keys.add(e.key);
  }
};
window.addEventListener('keyup',e => keys.delete(e.key));
window.addEventListener('blur',() => keys.clear());
document.addEventListener('visibilitychange',() => { lastTick = performance.now(); });
function stop() {
  running = false;
  cancelAnimationFrame(frame);
  keys.clear();
  drops.splice(0).forEach(drop => drop.node.remove());
}
function finish(won) {
  stop();
  challenge.hidden = false;
  $('#challenge h3').textContent = won ? 'You caught my heart!' : 'So close, duckling!';
  $('#challenge p').textContent = won
    ? 'All ten in ' + Math.ceil(30-remaining) + ' seconds. I’m telling everyone I helped.'
    : 'You caught ' + score + ' out of 10. The duck blames his very short legs.';
  start.textContent = 'Play again';
  start.focus({preventScroll:true});
  if (won) {
    burst(challenge, 30);
    chime(523,659,784,1047,1319);
  } else quack();
}
function tick(now) {
  if (!running) return;
  const dt = Math.min(.1, Math.max(0,(now-lastTick)/1000));
  lastTick = now;
  remaining = Math.max(0,remaining-dt);
  $('#time').textContent = Math.ceil(remaining)+'s';
  if (remaining === 0) return finish(false);
  move(x + (keys.has('ArrowRight') - keys.has('ArrowLeft')) * dt * 1.15);
  untilNext -= dt;
  if (untilNext <= 0) {
    const node = icon('heart','falling');
    const pos = .1 + Math.random()*.8;
    node.style.left = (pos-.04)*100+'%';
    pond.append(node);
    drops.push({x:pos,y:-.12,speed:.39+Math.random()*.11,node});
    untilNext = .98;
  }
  const height = pond.clientHeight;
  const top = .97 - player.clientHeight/height;
  for (let i=drops.length-1; i>=0; i--) {
    const drop = drops[i];
    drop.y += dt * drop.speed;
    drop.node.style.transform = 'translateY(' + drop.y * height + 'px)';
    const caught = drop.y > top - .06 && drop.y < .91 && Math.abs(drop.x - x) < .12;
    if (caught) {
      $('#score').textContent = ++score + ' / 10';
      burst(drop.node, 6);
      tone(440+score*45,0,.24,'sine',850+score*55);
      if (score === 10) return finish(true);
    }
    if (caught || drop.y > 1) {
      drop.node.remove();
      drops.splice(i,1);
    }
  }
  frame = requestAnimationFrame(tick);
}
start.onclick = () => {
  score = untilNext = 0;
  remaining = 30;
  running = true;
  challenge.hidden = true;
  pond.focus({preventScroll:true});
  move(.5);
  chime(440,660,880);
  lastTick = performance.now();
  tick(lastTick);
};
function prepareGame() {
  stop();
  move(.5);
  $('#score').textContent = '0 / 10';
  $('#time').textContent = '30s';
  $('#challenge h3').textContent = 'One duck. Ten hearts.';
  $('#challenge p').textContent = 'Catch 10 hearts in 30 seconds. The duck claims it’s easy. He has never tried.';
  start.textContent = 'Start game';
  challenge.hidden = false;
  quack();
}

function openCard(name, index = 0) {
  $('dialog[open]')?.close();
  $('#quip').hidden = true;
  const dialog = document.getElementById(name);
  if (dialog === album) display(index);
  if (dialog === game) prepareGame();
  dialog.showModal();
  dialog.scrollTop = 0;
  if (name === 'boop') prepareBoop();
  if (name === 'clinic') nextPatient(0);
  if (name === 'games') chime(523,659,784);
}
document.querySelectorAll('[data-action]').forEach(button => {
  button.onclick = () => openCard(button.dataset.action);
});
document.querySelectorAll('[data-photo]').forEach(button => {
  button.onclick = () => openCard('album', Number(button.dataset.photo));
});
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclose = () => { if (dialog === game && !game.open) stop(); if (dialog.id === "boop") stopBoop(); };
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  };
});

const surprise = $('#surprise');
let dancing = false;
surprise.onclick = () => {
  if (dancing) return;
  dancing = true;
  const bubble = $('#quip');
  clearTimeout(hideBubble);
  bubble.hidden = false;
  bubble.textContent = 'Study break! Doctor’s orders.';
  const duck = $('#duck');
  if (!reduced.matches) {
    duck.animate([
      {transform:'rotate(-14deg)'},{transform:'translateY(-25px) rotate(12deg)'},
      {transform:'rotate(14deg)'},{transform:'translateY(-25px) rotate(-12deg)'},{transform:'rotate(-14deg)'}
    ], {duration:760,iterations:4});
  }
  [523,659,784,659,880,784,659,523,587,698,880,698,784,659,587,523].forEach((hz,i) => {
    setTimeout(() => {
      if (!$('dialog[open]')) {
        if (i%4===3) quack();
        else tone(hz,0,.27,'triangle',hz,.13);
        if (i%4 === 0) burst(duck,20);
      }
    }, i*190);
  });
  hideBubble = setTimeout(() => bubble.hidden = true,3200);
  setTimeout(() => dancing = false,3050);
};

const holes = $('#holes');
const begin = $('#begin');
let boopTimer, swapTimer, points, target = -1;
const slots = Array.from({length:9},(_,i) => {
  const slot = document.createElement('button');
  holes.append(slot);
  slot.onclick = () => {
    if (!begin.hidden || !slot.firstChild) return;
    if (i === target) {
      points++;
      burst(slot,5);
      quack();
      swap();
    } else {
      points = Math.max(0,points-1);
      tone(270,0,.36,'triangle',95);
      slot.textContent = '';
      slot.setAttribute('aria-label','Empty');
    }
    $('#points').textContent = points;
  };
  return slot;
});
function emptySlots() {
  slots.forEach(slot => {
    slot.textContent = '';
    slot.setAttribute('aria-label','Empty');
  });
}
function swap() {
  clearTimeout(swapTimer);
  emptySlots();
  target = target < 0 ? Math.floor(Math.random()*9) : (target+1+Math.floor(Math.random()*8))%9;
  const duck = new Image();
  duck.src = 'assets/icon.svg';
  duck.alt = 'Duck';
  slots[target].append(duck);
  slots[target].setAttribute('aria-label','Duck');
  const carrot = slots[(target+1+Math.floor(Math.random()*8))%9];
  carrot.textContent = '🥕';
  carrot.setAttribute('aria-label','Carrot');
  swapTimer = setTimeout(swap, Math.max(720,1350 - points * 55));
}
function stopBoop() {
  clearInterval(boopTimer);
  clearTimeout(swapTimer);
}
function prepareBoop() {
  stopBoop();
  emptySlots();
  $('#points').textContent = '0';
  $('#clock').textContent = '15s';
  begin.hidden = false;
  begin.textContent = 'Start game';
  $('#report').textContent = 'Get 10 boops in 15 seconds. Each carrot costs a point!';
}
begin.onclick = () => {
  points = 0;
  begin.hidden = true;
  $('#report').textContent = 'Boop the duck! No carrots!';
  $('#points').textContent = '0';
  $('#clock').textContent = '15s';
  const ends = performance.now()+15000;
  quack();
  swap();
  boopTimer = setInterval(() => {
    const left = Math.max(0,Math.ceil((ends-performance.now())/1000));
    $('#clock').textContent = left+'s';
    if (!left) {
      stopBoop();
      emptySlots();
      begin.hidden = false;
      begin.textContent = 'Play again';
      if (points >= 10) {
        $('#report').textContent = points+' boops! His beak is now a doorbell.';
        burst(holes,25);
        chime(523,659,784,1047);
      } else {
        $('#report').textContent = points+' boops! He escaped on foot. Very slowly.';
        quack();
      }
    }
  },100);
};

const patients = [
  {
    image:'icon.svg', name:'Dr. Quack', problem:'“Doctor, every time I try to say hello, I quack. What do I do?”',
    choices:[
      ['Prescribe a tiny dictionary','He ate the page for bread.'],
      ['Quack back','He finally feels understood. You are now his emergency contact.']
    ]
  },
  {
    image:'chef.png', name:'Chef Batutaa', problem:'“I made fruit salad and the duck keeps asking for fries.”',
    choices:[
      ['Hand him a potato','He named it George. Now you have two patients.'],
      ['Call the banana a yellow fry','He wants ketchup. This has gone too far.']
    ]
  },
  {
    image:'hello.jpg', name:'A very urgent call', problem:'“Doctor, I opened my notes and woke up two hours later.”',
    choices:[
      ['Diagnose a textbook allergy','The symptoms magically disappear when you open Instagram.'],
      ['Order a five-minute break','The duck has set an alarm for next Thursday.']
    ]
  }
];
function answer(text, action) {
  const button = document.createElement('button');
  button.textContent = text;
  button.onclick = action;
  $('#answers').append(button);
}
function nextPatient(i) {
  const patient = patients[i];
  $('#answers').replaceChildren();
  $('#patient').src = 'assets/'+(patient?.image || 'duck.svg');
  if (!patient) {
    $('#case').textContent = 'Shift complete!';
    $('#problem').textContent = 'Three patients seen. Nobody cured. Five stars from the duck. drese mih ya doctor';
    burst($('#patient'),20);
    chime(523,659,784,1047);
    answer('Another shift', () => nextPatient(0));
    return;
  }
  $('#case').textContent = (i+1) + '. ' + patient.name;
  $('#problem').textContent = patient.problem;
  for (const [label, reply] of patient.choices) {
    answer(label,() => {
      $('#problem').textContent = reply;
      $('#answers').replaceChildren();
      quack();
      answer(i === patients.length-1 ? 'Finish shift' : 'Next patient', () => nextPatient(i+1));
      $('#answers button').focus({preventScroll:true});
    });
  }
}
