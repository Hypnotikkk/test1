"use strict";

/* ========= CONFIG ========= */
const GRID_SIZE = 5;
let coordX = 2, coordY = 2; // cellule de spawn = (2,2)

/* ========= DOM ========= */
const grid  = document.querySelector('.js-grid');
const cells = [...document.querySelectorAll('.js-cell')];
const player = document.getElementById('player');

/* ========= Utils ========= */
const clamp = (min, max, v) => Math.max(min, Math.min(max, v));

function faceLeft(){  player.style.setProperty('--flip', -1); }
function faceRight(){ player.style.setProperty('--flip',  1); }

/* ========= Caméra / Cellules ========= */
function updateCell(x, y){
  // active unique
  document.querySelector('.js-cell.active')?.classList.remove('active');
  const cell = cells.find(c => +c.dataset.x === x && +c.dataset.y === y);
  if (cell) cell.classList.add('active');

  // translate la grille d'un multiple de 100%
  const tx = -(x * 100);
  const ty = -(y * 100);
  grid.style.transform = `translate(${tx}%, ${ty}%)`;

  onActiveCellChanged(); // -> attache joueur + respawn centre (horizontal)
}

function goToAbs(x, y){
  coordX = clamp(0, GRID_SIZE - 1, x);
  coordY = clamp(0, GRID_SIZE - 1, y);
  updateCell(coordX, coordY);
}

/* Navigation via hotspots (inchangé) */
grid.addEventListener('click', (e) => {
  const btn = e.target.closest('.hotspot');
  if (!btn) return;
  const to = btn.dataset.to;
  if (!to) return;
  const [x, y] = to.split(',').map(n => parseInt(n, 10));
  goToAbs(x, y);
});

/* ========= Joueur (gauche/droite borné à l'image) ========= */
const PLAYER_SPEED = 320;     // px/s

let dir = 0;                  // -1 gauche, 0 stop, 1 droite
let playerX = 0;              // position horizontale en px dans le conteneur ancré (hotspots)
let minX = 0, maxX = 0;       // bornes horizontales autorisées
let playerT = 0.5;            // position horizontale relative dans l'image (0..1)

function getActiveCell(){ return document.querySelector('.js-cell.active'); }
function getActiveBg(){ return getActiveCell()?.querySelector('.cell-bg'); }

/* Rectangle "object-fit: contain" de l'image dans la cellule */
function getContainedRect(cell, img){
  const cellRect = cell.getBoundingClientRect();
  const cw = cellRect.width, ch = cellRect.height;

  const iw = img.naturalWidth  || cw;
  const ih = img.naturalHeight || ch;

  const scale = Math.min(cw / iw, ch / ih);
  const dw = iw * scale;
  const dh = ih * scale;

  const left = (cw - dw) / 2;
  const top  = (ch - dh) / 2;

  return { left, top, right: left + dw, bottom: top + dh, width: dw, height: dh };
}

/* === ancrer le joueur dans le conteneur calé sur l'image (comme les hotspots) === */
function attachPlayerToActiveCell(){
  const cell = getActiveCell();
  if (!cell || !player) return;

  // on utilise .hotspots comme conteneur ancré
  let anchor = cell.querySelector('.hotspots');
  if (!anchor){
    anchor = document.createElement('div');
    anchor.className = 'hotspots';
    cell.appendChild(anchor);
  }

  // s'assure que le conteneur colle au rectangle de l'image
  positionHotspotsInsideBg(cell);

  if (player.parentElement !== anchor) anchor.appendChild(player);
}

function computeBounds(){
  const cell = getActiveCell();
  const img  = getActiveBg();
  if (!cell || !img || !player) return;

  const r = getContainedRect(cell, img);
  const pw = player.getBoundingClientRect().width || 48;
  const half = pw / 2;

  // bornes horizontales dans le conteneur .hotspots (largeur = r.width)
  minX = half;
  maxX = r.width - half;
}

function respawnCenter(){
  const cell = getActiveCell();
  const img  = getActiveBg();
  if (!cell || !img) return;

  const center = () => {
    computeBounds();
    const r = getContainedRect(cell, img);
    playerT = 0.5; // au centre en relatif
    playerX = r.width * playerT;
    applyPlayerStyle(); // ne touche qu'au "left"
  };

  if (!img.complete || img.naturalWidth === 0){
    img.addEventListener('load', center, { once: true });
  } else {
    center();
  }
}

/* ne met à jour que la position horizontale (left) — le top reste défini en % via CSS */
function applyPlayerStyle(){
  player.style.left = `${playerX}px`;
}

/* repositionnement sur resize/rotation (conserve la position relative) */
function repositionPlayer(){
  const cell = getActiveCell();
  const img  = getActiveBg();
  if (!cell || !img) return;

  computeBounds(); // met à jour min/max

  const r = getContainedRect(cell, img);
  const targetX = playerT * r.width;
  playerX = clamp(minX, maxX, targetX);

  applyPlayerStyle();
}

function onActiveCellChanged(){
  attachPlayerToActiveCell();
  respawnCenter(); // horizontal uniquement
}

/* === Hotspots calés sur l'image (même principe que le cycle) === */
function positionHotspotsInsideBg(cell){
  const hs = cell.querySelector('.hotspots');
  const bg = cell.querySelector('.cell-bg');
  if (!hs || !bg) return;

  const r = getContainedRect(cell, bg);
  // ancrer le conteneur .hotspots au rectangle réel de l'image
  hs.style.left   = r.left + 'px';
  hs.style.top    = r.top + 'px';
  hs.style.width  = r.width + 'px';
  hs.style.height = r.height + 'px';
  // éviter la contrainte 'inset:0' (right/bottom forcés)
  hs.style.right  = 'auto';
  hs.style.bottom = 'auto';
}

function repositionAllHotspots(){
  document.querySelectorAll('.js-cell').forEach(positionHotspotsInsideBg);
}

/* Input clavier (gauche/droite uniquement) */
window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft'){  dir = -1; faceLeft();  e.preventDefault(); }
  if (e.code === 'ArrowRight'){ dir =  1; faceRight(); e.preventDefault(); }
});

window.addEventListener('keyup', (e) => {
  if ((e.code === 'ArrowLeft'  && dir === -1) ||
      (e.code === 'ArrowRight' && dir ===  1)){
    dir = 0; e.preventDefault();
  }
});

function updatePlayerRatioFromX(){
  const cell = getActiveCell();
  const img  = getActiveBg();
  if (!cell || !img) return;
  const r = getContainedRect(cell, img);
  playerT = clamp(0, 1, playerX / r.width);
}

/* Boucle */
let last = performance.now();
function tick(now){
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (dir !== 0){
    playerX += dir * PLAYER_SPEED * dt;
    playerX = clamp(minX, maxX, playerX);
    applyPlayerStyle();
    updatePlayerRatioFromX(); // conserve la position relative
  }
  requestAnimationFrame(tick);
}

/* ========= Init standard ========= */
function init(){
  // place directement la caméra sur (2,2) et déclenche respawn
  updateCell(coordX, coordY);
  requestAnimationFrame(tick);
}
init();

/* ========= PATCH : spawn garanti en (2,2) même si un autre script écrase le transform ========= */
(function ensureSpawn22(){
  const TARGET = { x: 2, y: 2 };

  function ensureActiveCell(){
    document.querySelectorAll('.js-cell.active').forEach(el => el.classList.remove('active'));
    const target = [...document.querySelectorAll('.js-cell')].find(
      c => +c.dataset.x === TARGET.x && +c.dataset.y === TARGET.y
    );
    if (target) target.classList.add('active');
  }

  function go(){
    if (window.gsap) gsap.killTweensOf('.js-grid');

    ensureActiveCell();
    coordX = TARGET.x; 
    coordY = TARGET.y;
    updateCell(coordX, coordY); // translate(-200%,-200%) + respawn
  }

  window.addEventListener('load', () => {
    requestAnimationFrame(() => {
      go();
      requestAnimationFrame(go);
    });
  });

  document.getElementById('start-overlay-btn')?.addEventListener('click', () => {
    setTimeout(go, 0);
    requestAnimationFrame(go);
  });
})();

/* ====== SYSTÈME DE CLÉ — import f2 → f1 (non intrusif) ====== */
/* 1) État global et assets (mêmes noms et ordre que f2) */
let keyStep = 0;
const imagesCycle = [
  'img cle/cle0.png',
  'img cle/cle1.png',
  'img cle/cle2.png',
  'img cle/cle3.png',
  'img cle/cle4.png',
  'img cle/cle5.png',
  'img cle/cle6.png',
  'img cle/cle7.png'
];
const keyButtonSrc = 'img cle/cle7.png'; // visuel du bouton cliquable (comme f2)

// pré-chargement (optionnel)
imagesCycle.forEach(src => { const i = new Image(); i.src = src; });

/* 2) Sélection des cellules et placement des éléments */
const ALL_CELLS = [...document.querySelectorAll('.js-cell')];

/* Heuristique "bâtiment" */
function isBuildingCell(cell){
  const src = cell.querySelector('.cell-bg')?.getAttribute('src') || '';
  return /(Gare|Beffroi|Cath[eé]drale|Th[eé]atre|Citadelle|Pavillon|Delta|Bourse|Group 41)/i.test(src);
}

/* Positionnement précis à l'intérieur de l'image de fond (object-fit: contain) */
function positionInsideBg(cell, el, { corner = 'top-right', pctWidth = 10, margin = 12 } = {}){
  const bg = cell.querySelector('.cell-bg');
  if(!bg) return;

  const r = getContainedRect(cell, bg);

  const w = r.width * (pctWidth / 100);
  el.style.width = w + 'px';

  const h = el.getBoundingClientRect().height || w;
  let left = r.right - w - margin;
  let top  = r.top + margin;

  if (corner === 'top-left')    { left = r.left + margin;  top = r.top + margin; }
  if (corner === 'bottom-left') { left = r.left + margin;  top = r.bottom - h - margin; }
  if (corner === 'bottom-right'){ left = r.right - w - margin; top = r.bottom - h - margin; }

  el.style.left = left + 'px';
  el.style.top  = top  + 'px';
}

/* Création des overlays (clé + bouton) dans TOUTES les cellules */
ALL_CELLS.forEach(cell => {
  // Image "clé"
  const overlay = document.createElement('img');
  overlay.className = 'cycle-img';
  overlay.src = imagesCycle[keyStep];
  overlay.decoding = 'async';
  overlay.draggable = false;
  cell.appendChild(overlay);

  // Petit bouton dans les "bâtiments"
  if (isBuildingCell(cell)){
    const btn = document.createElement('img');
    btn.className = 'batiment-btn';
    btn.src = keyButtonSrc;
    btn.alt = '';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();

      // 1) Disparition immédiate dans cette cellule
      btn.remove();

      // 2) Progression globale
      if (keyStep < imagesCycle.length - 1){
        keyStep++;

        document.querySelectorAll('.cycle-img').forEach(img => {
          img.src = imagesCycle[keyStep];
          img.dataset.step = keyStep;
        });

        if (keyStep === imagesCycle.length - 1){
          document.querySelectorAll('.batiment-btn').forEach(b => b.remove());
        }
      }
    });

    cell.appendChild(btn);
  }
});

/* 3) Repositionnement auto (resize, rotation, chargement images) */
function repositionAllKeys(){
  document.querySelectorAll('.js-cell').forEach(cell => {
    const keyImg = cell.querySelector('.cycle-img');
    if (keyImg) positionInsideBg(cell, keyImg, { corner: 'top-right', pctWidth: 10, margin: 12 });
    const keyBtn = cell.querySelector('.batiment-btn');
    if (keyBtn) positionInsideBg(cell, keyBtn, { corner: 'bottom-left', pctWidth: 5, margin: 12 });
  });
}

// au chargement d’une image de fond → recalcule
document.querySelectorAll('.cell-bg').forEach(bg => {
  if (!bg.complete || bg.naturalWidth === 0){
    bg.addEventListener('load', repositionAllKeys,       { once: true });
    bg.addEventListener('load', repositionPlayer,        { once: true });
    bg.addEventListener('load', repositionAllHotspots,   { once: true });
  }
});

window.addEventListener('resize', () => { 
  repositionAllKeys(); 
  repositionPlayer(); 
  repositionAllHotspots();
});
window.addEventListener('orientationchange', () => { 
  repositionAllKeys(); 
  repositionPlayer(); 
  repositionAllHotspots();
});

// premier placement
repositionAllKeys();
repositionPlayer();
repositionAllHotspots();
/* ====== Fin système de clé ====== */
