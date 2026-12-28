/* Wrenlow-in-the-Vale — an old English storybook village explorer.
 * Studio v0.13 pinned API only. Fixed tick, no imports, no external resources.
 * Controls: W/S or Up/Down walk, A/D or Left/Right turn, Q/E strafe,
 * drag to look, Space talks, J journal, R restart. Touch gets its own pad.
 */
(function () {
  'use strict';

  var TAU = Math.PI * 2;
  var WALK = 3.1;      // metres per second forward/back
  var STRAFE = 2.5;
  var TURN = 2.1;      // radians per second
  var EYE = 1.6;
  var TALK_R = 2.9;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function sfx(id) {
    try {
      var A = window.Assets;
      if (A && A.sound && typeof A.sound.fx === 'function') A.sound.fx(id);
    } catch (e) { /* audio is optional; silent play stays possible */ }
  }

  /* ---------------- styles and HUD ---------------- */

  var css = [
    '#wl-hud{position:fixed;top:10px;left:10px;z-index:20;pointer-events:none;',
    'font-family:Georgia,"Times New Roman",serif;color:#3b2f1e;}',
    '#wl-title{background:rgba(245,237,214,.85);border:1px solid #8a6d3b;border-radius:6px;',
    'padding:6px 12px;box-shadow:0 2px 8px rgba(30,20,5,.25);}',
    '#wl-title b{font-size:clamp(13px,2.4vw,17px);letter-spacing:.06em;}',
    '#wl-title span{display:block;font-size:clamp(10px,1.9vw,12px);color:#6b5636;margin-top:2px;}',
    '#wl-bar{height:4px;background:rgba(138,109,59,.25);border-radius:2px;margin-top:5px;overflow:hidden;}',
    '#wl-fill{height:100%;width:0;background:#8a6d3b;border-radius:2px;transition:width .5s;}',
    '#wl-hint{position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:20;pointer-events:none;',
    'font-family:Georgia,serif;font-size:clamp(9px,1.7vw,12px);color:#f0e6cc;background:rgba(35,26,12,.55);',
    'border-radius:5px;padding:4px 10px;white-space:nowrap;}',
    '#wl-toast{position:fixed;bottom:52px;left:50%;transform:translateX(-50%);z-index:21;pointer-events:none;',
    'font-family:Georgia,serif;font-size:clamp(12px,2.3vw,15px);color:#3b2f1e;background:rgba(245,237,214,.92);',
    'border:1px solid #8a6d3b;border-radius:6px;padding:7px 14px;box-shadow:0 2px 10px rgba(30,20,5,.3);',
    'opacity:0;transition:opacity .4s;max-width:82vw;text-align:center;}',
    '#wl-toast.show{opacity:1;}',
    '#wl-dlg{position:fixed;bottom:52px;left:50%;transform:translateX(-50%);z-index:22;',
    'font-family:Georgia,serif;color:#f3ead2;background:rgba(43,32,16,.88);border:1px solid #a8874d;',
    'border-radius:8px;padding:10px 16px;max-width:min(520px,86vw);display:none;}',
    '#wl-dlg b{color:#e8c877;font-size:clamp(12px,2.2vw,14px);letter-spacing:.04em;}',
    '#wl-dlg p{margin:5px 0 0;font-size:clamp(12px,2.2vw,14px);line-height:1.45;}',
    '#wl-dlg i{display:block;margin-top:6px;font-size:10px;color:#c9b585;}',
    '#wl-banner{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:21;pointer-events:none;',
    'font-family:Georgia,serif;font-size:clamp(12px,2.4vw,16px);color:#3b2f1e;background:rgba(240,224,170,.94);',
    'border:1px solid #8a6d3b;border-radius:999px;padding:7px 18px;box-shadow:0 2px 12px rgba(30,20,5,.35);',
    'display:none;letter-spacing:.05em;}',
    '#wl-journal{position:fixed;inset:0;z-index:30;display:none;align-items:center;justify-content:center;',
    'background:rgba(20,14,4,.35);font-family:Georgia,serif;}',
    '#wl-journal.open{display:flex;}',
    '#wl-book{background:rgba(246,238,216,.97);border:2px solid #8a6d3b;border-radius:10px;',
    'width:min(560px,92vw);max-height:calc(100vh - 20px);box-sizing:border-box;overflow-y:auto;padding:18px 22px;color:#3b2f1e;',
    'box-shadow:0 8px 30px rgba(20,12,2,.45);}',
    '#wl-book h1{font-size:clamp(16px,3vw,21px);margin:0 0 2px;letter-spacing:.05em;}',
    '#wl-book h2{font-size:clamp(12px,2.3vw,14px);margin:16px 0 5px;color:#6b5636;',
    'border-bottom:1px solid rgba(138,109,59,.4);padding-bottom:3px;letter-spacing:.08em;}',
    '#wl-book .sub{font-size:11px;color:#8a744d;margin:0 0 4px;font-style:italic;}',
    '#wl-book .entry{margin:6px 0;font-size:clamp(12px,2.2vw,13.5px);line-height:1.45;}',
    '#wl-book .entry b{letter-spacing:.03em;}',
    '#wl-book .entry.hidden-entry{color:#9a8a68;font-style:italic;}',
    '#wl-book .close{margin-top:14px;font-size:11px;color:#8a744d;}',
    '#wl-jclose{display:block;margin:0 0 10px auto;min-width:92px;min-height:42px;',
    'font-family:Georgia,serif;font-size:14px;color:#f3ead2;background:#6b5636;border:1px solid #a8874d;',
    'border-radius:8px;padding:9px 18px;cursor:pointer;letter-spacing:.04em;}',
    '#wl-jclose:hover{background:#8a6d3b;}',
    '#wl-pad{position:fixed;inset:0;z-index:19;pointer-events:none;display:none;}',
    '#wl-pad.on{display:block;}',
    '.wl-btn{position:absolute;pointer-events:auto;user-select:none;-webkit-user-select:none;',
    'touch-action:none;font-family:Georgia,serif;font-size:17px;color:#f0e6cc;',
    'background:rgba(43,32,16,.55);border:1px solid rgba(200,170,110,.6);border-radius:10px;',
    'width:52px;height:52px;display:flex;align-items:center;justify-content:center;}',
    '.wl-btn:active{background:rgba(138,109,59,.75);}',
    '.wl-btn.small{width:42px;height:42px;font-size:13px;}',
    '@media (max-width:640px){#wl-hint{display:none;}}',
    /* landscape phones: shrink the pad toward the corners and drop the dialogue low so the two never overlap */
    '@media (max-height:520px){#wl-pad{transform:scale(.78);transform-origin:50% 100%;}',
    '#wl-dlg{bottom:8px;max-width:min(460px,58vw);padding:8px 12px;}}',
    /* portrait phones: lift the dialogue above the pad */
    '@media (max-width:700px){#wl-dlg{bottom:150px;}}',
    /* narrow portrait phones: two distinct rows near the bottom, !important
       beats the inline pad positions; verified clear of overlaps down to 320px */
    '@media (max-width:480px) and (orientation:portrait){',
    '#wl-pad .wl-btn{right:auto !important;}',
    '#kFwd{left:8px !important;bottom:16px !important;}',
    '#kTurnL{left:66px !important;bottom:16px !important;}',
    '#kTurnR{left:124px !important;bottom:16px !important;}',
    '#kBack{left:182px !important;bottom:16px !important;}',
    '#kTalk{left:240px !important;bottom:16px !important;}',
    '#kStrafeL{left:61px !important;bottom:76px !important;}',
    '#kStrafeR{left:113px !important;bottom:76px !important;}',
    '#kJournal{left:165px !important;bottom:76px !important;}',
    '#kRestart{left:217px !important;bottom:76px !important;}}'
  ].join('\n');

  var styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  function el(id, tag, parent) {
    var n = document.createElement(tag || 'div');
    n.id = id;
    (parent || document.body).appendChild(n);
    return n;
  }

  var hud = el('wl-hud');
  var title = el('wl-title', 'div', hud);
  var titleB = document.createElement('b');
  titleB.textContent = 'Wrenlow-in-the-Vale';
  var progSpan = document.createElement('span');
  var bar = el('wl-bar', 'div', title);
  var fill = el('wl-fill', 'div', bar);
  title.appendChild(titleB);
  title.appendChild(progSpan);
  title.appendChild(bar);

  var hint = el('wl-hint');
  hint.textContent = 'W/S walk · A/D turn · Q/E strafe · drag to look · Space talk · J journal · R restart';
  var toast = el('wl-toast');
  var dlg = el('wl-dlg');
  var banner = el('wl-banner');
  banner.textContent = '✦ The journal of Wrenlow is full — wander on as long as you like ✦';
  var journal = el('wl-journal');
  var book = el('wl-book', 'div', journal);
  var pad = el('wl-pad');

  /* touch pad — button ids match the movement checks in tick();
     actions fire on press, movement keys are held states. */
  var isTouch = ('ontouchstart' in window) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var padDefs = [
    ['kFwd', '▲', 'left:18px;bottom:96px;'],
    ['kBack', '▼', 'left:18px;bottom:38px;'],
    ['kTurnL', '◀', 'left:76px;bottom:66px;'],
    ['kTurnR', '▶', 'left:140px;bottom:66px;'],
    ['kStrafeL', '⇠', 'left:204px;bottom:66px;'],
    ['kStrafeR', '⇢', 'left:252px;bottom:66px;'],
    ['kTalk', '✋', 'right:76px;bottom:66px;'],
    ['kJournal', '📖', 'right:18px;bottom:120px;'],
    ['kRestart', '↻', 'right:18px;bottom:66px;']
  ];
  if (isTouch) {
    pad.classList.add('on');
    hint.style.display = 'none';
    padDefs.forEach(function (d) {
      var b = document.createElement('div');
      b.className = 'wl-btn' + (d[0].length > 6 ? ' small' : '');
      b.style.cssText = d[2];
      b.textContent = d[1];
      b.dataset.k = d[0];
      b.id = d[0];
      pad.appendChild(b);
      var down = function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        touchKeys[d[0]] = true;
        if (d[0] === 'kTalk') talk();
        if (d[0] === 'kJournal') toggleJournal();
        if (d[0] === 'kRestart') restart();
      };
      var up = function (ev) { ev.preventDefault(); touchKeys[d[0]] = false; };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    });
  }

  /* tapping anywhere outside the book closes the journal on touch */
  journal.addEventListener('pointerdown', function (ev) {
    if (ev.target !== book && !book.contains(ev.target) && journalOpen) toggleJournal();
  });

  /* ---------------- story data ---------------- */

  var LANDMARKS = [
    { id: 'well', name: 'The Pilgrim’s Well', text: 'Its bucket rope is worn to silk by ten generations of wishes. Drop a coin and the water gives back the sky.', flag: 0x3b6ea5 },
    { id: 'stone', name: 'The Wren Stone', text: 'A grey standing stone at the meadow’s edge. Old choristers once tuned their voices against it at moonrise.', flag: 0x7a7f8a },
    { id: 'elder', name: 'The Elder Tree', text: 'Hollow, old and thick with birds. In the village, an elder branch over the door keeps out the winter gales.', flag: 0x3f7d3a },
    { id: 'milestone', name: 'The Old Milestone', text: 'It still points the way to shires that no longer keep their names. Walk it and remember there are roads beyond the hill.', flag: 0xa8842c },
    { id: 'seat', name: 'The Shepherd’s Seat', text: 'A flat bank where shepherds watched the flocks come home. Sit a while; the whole vale breathes below you.', flag: 0x8a4b2d },
    { id: 'fairy', name: 'The Fairy Ring', text: 'Mushrooms in a perfect circle, and the grass inside greener than anywhere. Step in only if you mean to stay a while.', flag: 0x9a4fa0 }
  ];

  /* each kind gets distinct names and texts so duplicate houses never share a story */
  var HOUSE_STYLES = {
    inn: [
      ['The Wanderer’s Rest', 'The common room still smells of malt and woodsmoke. Travellers’ tallies cover one wall — every mark a debt of kindness.'],
      ['The Crooked Tankard', 'Two doorways, one stair and a century of additions. The tap room keeps the oldest beams and the newest gossip.']
    ],
    smithy: [
      ['The Old Smithy', 'The forge-cold anvil wears a new shine where the last apprentice polished it. Sparks of old work still ring in the quench barrel.'],
      ['The Hedge Forge', 'A small forge for scythes, hinges and horseshoes. The quench barrel ticks softly as the iron cooling inside remembers the fire.']
    ],
    bookshop: [
      ['The Parish Bookshop', 'Parish ledgers lean beside romances of giants and ferrymen. The owner will read you a page for the price of a listen.'],
      ['The Romancer’s Shop', 'Shelves of giants, ferrymen and storm-chasers, and one shelf of maps for people who never meant to leave.']
    ],
    hall: [
      ['The Village Hall', 'The village hall where councils argued and fiddles warmed up. The floor still remembers every morris dance.'],
      ['The Elders’ Hall', 'A quieter hall of harvest suppers and settled disputes. The chairman’s chair faces the door, and someone has carved a wren into its arm.']
    ],
    cottage: [
      ['The Thatched Cottage', 'A low door, a warm hearth, pots singing on the ledge. Whoever lives here has saved you a stool.'],
      ['The Lime-Washed Cottage', 'White walls, a blue door and a chimney that whistles in the west wind. The kettle is always, somehow, on.'],
      ['The Crooked-Chimney Cottage', 'Its chimney leans but has never fallen, and the low beam in the kitchen has ducked for every generation since.']
    ]
  };
  var GENERIC_TEXT = 'Lime-wash, thatch and a crooked chimney — the oldest story in Wrenlow is told in every doorway.';

  var TRADE_LINES = {
    miller: ['The mill grinds day and night; the river does the talking.', 'I dream in flour, friend. It is a dry trade and a good one.', 'Bring grain, take bread. That is the whole of my philosophy.'],
    gardener: ['Dig a little, worry little — that is the rule of the beds.', 'The roses by the church wall owe everything to the comfrey.', 'Mind the seedlings; they are only travellers, like you.'],
    merchant: ['Everything in Wrenlow passes my hands but nothing keeps.', 'I traded a coat for honey once. Best bargain I never made.', 'Coin is fine, but a good story is better currency.'],
    baker: ['The ovens are lit before the stars go out.', 'You have the look of someone who needs a warm bun.', 'Bread is only patience you can eat.'],
    weaver: ['Loom, thread, repeat — the vale spins through me.', 'I am dyeing the wool woad-blue today. Mind the puddles.', 'Every knot in a weave is a day kept honestly.'],
    forester: ['The hills beyond the lane are not wild. They are only unvisited.', 'Count the oaks if you walk east; I never get the same number twice.', 'Keep to the paths and the paths will keep you.']
  };
  var FALLBACK_LINES = ['Good walking today, is it not?', 'Wrenlow is a small place for big stories.', 'The lane will bring you somewhere, given time.'];

  /* ---------------- game state ---------------- */

  var keys = Object.create(null);      // touch pad button states (toolkit held set drives keyboard)
  var touchKeys = Object.create(null);
  var discoveries = [];   // {id,name,text,x,z,trig,kind,found}
  var visited = Object.create(null);   // house ids entered
  var conversations = Object.create(null); // person name -> count
  var found = 0, total = 0, celebrated = false;
  var t = 0, stepDist = 0, toastUntil = -1, dlgUntil = -1;
  var journalOpen = false, journalDirty = true, talking = null;
  var landmarkSpots = [];  // exposed in gameState for host tests only

  /* action edge detection over the toolkit held set, per tick */
  var prevSpace = false, prevJournal = false, prevRestart = false;

  function show(msg, secs) {
    toast.textContent = msg;
    toast.classList.add('show');
    toastUntil = t + (secs || 4.5);
  }

  function discover(d) {
    if (d.found) return;
    d.found = true;
    found++;
    journalDirty = true;
    sfx('pickup');
    show('Noted in the journal — ' + d.name, 4.5);
    if (found >= total && !celebrated) {
      celebrated = true;
      sfx('victory');
      banner.style.display = 'block';
      show('Every wonder of Wrenlow is written down.', 6);
    }
  }

  function talk() {
    if (!v || !v.people) return;
    var best = null, bestD = TALK_R;
    for (var i = 0; i < v.people.length; i++) {
      var per = v.people[i];
      var s = per.state || {};
      var d = Math.hypot((s.x || 0) - p.x, (s.z || 0) - p.z);
      if (d < bestD) { bestD = d; best = per; }
    }
    if (!best) { show('No one close enough to talk with.', 2.2); return; }
    /* a stale discovery toast must not linger under the dialogue */
    toast.classList.remove('show');
    toastUntil = -1;
    var lines = TRADE_LINES[best.trade] || FALLBACK_LINES;
    var n = conversations[best.name] || 0;
    conversations[best.name] = n + 1;
    talking = best;
    dlg.innerHTML = '';
    var b = document.createElement('b');
    b.textContent = best.name + ' the ' + (best.trade || 'neighbour') + ' ';
    var pEl = document.createElement('p');
    pEl.textContent = lines[n % lines.length];
    var iEl = document.createElement('i');
    iEl.textContent = n === 0 ? 'press Space again for more' : 'press Space again to talk on';
    dlg.appendChild(b); dlg.appendChild(pEl); dlg.appendChild(iEl);
    dlg.style.display = 'block';
    dlgUntil = t + 6;
    journalDirty = true;
    sfx('confirm');
  }

  function toggleJournal() {
    journalOpen = !journalOpen;
    journal.classList.toggle('open', journalOpen);
    if (journalOpen) { journalDirty = true; sfx('select'); }
  }

  function renderJournal() {
    journalDirty = false;
    book.innerHTML = '';

    /* tappable close button at the top; J key and backdrop tap still close */
    var jclose = document.createElement('div');
    jclose.id = 'wl-jclose';
    jclose.textContent = '✕ Close';
    jclose.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (journalOpen) toggleJournal();
    });
    book.appendChild(jclose);

    var h1 = document.createElement('h1');
    h1.textContent = 'The Journal of Wrenlow';
    var sub = document.createElement('p');
    sub.className = 'sub';
    sub.textContent = found + ' of ' + total + ' wonders noted · ' +
      Object.keys(conversations).length + ' neighbours spoken with';
    book.appendChild(h1); book.appendChild(sub);

    var tip = document.createElement('p');
    tip.className = 'entry';
    tip.textContent = 'Beyond the last lane, six tall flags stand in the meadow grass, ' +
      'each above a wonder the village has not written down. Walk far enough and one will catch your eye.';
    book.appendChild(tip);

    var h2a = document.createElement('h2');
    h2a.textContent = 'WONDERS';
    book.appendChild(h2a);
    discoveries.forEach(function (d) {
      var e = document.createElement('div');
      e.className = 'entry' + (d.found ? '' : ' hidden-entry');
      if (d.found) {
        var b = document.createElement('b');
        b.textContent = d.name + ' — ';
        e.appendChild(b);
        e.appendChild(document.createTextNode(d.text));
      } else {
        e.textContent = d.hint || 'An unwritten wonder, somewhere in the vale.';
      }
      book.appendChild(e);
    });

    var h2b = document.createElement('h2');
    h2b.textContent = 'NEIGHBOURS';
    book.appendChild(h2b);
    if (v && v.people) {
      v.people.forEach(function (per) {
        var e = document.createElement('div');
        e.className = 'entry';
        var n = conversations[per.name] || 0;
        var b = document.createElement('b');
        b.textContent = per.name + ' the ' + (per.trade || 'neighbour') + ' — ';
        e.appendChild(b);
        e.appendChild(document.createTextNode(n > 0 ? n + ' talk' + (n > 1 ? 's' : '') + ' shared.' : 'Not yet spoken with.'));
        book.appendChild(e);
      });
    }

    var h2c = document.createElement('h2');
    h2c.textContent = 'DOORS OPENED';
    book.appendChild(h2c);
    var nameOf = Object.create(null);
    discoveries.forEach(function (d) {
      if (d.kind === 'house') nameOf[d.houseId] = d.name;
    });
    var vlist = Object.keys(visited);
    var ev = document.createElement('div');
    ev.className = 'entry';
    ev.textContent = vlist.length
      ? 'You have stepped inside: ' + vlist.map(function (id) { return nameOf[id] || id; }).join(', ') + '.'
      : 'No hearth yet warmed your hands.';
    book.appendChild(ev);

    var cl = document.createElement('div');
    cl.className = 'close';
    cl.textContent = 'press J or tap outside to close';
    book.appendChild(cl);
  }

  var v = null, p = null, p0 = null, yaw = 0, pitch = 0;

  /* ---------------- drag to look (own handlers; Studio controls off) ------- */

  function bindLook() {
    var canvas = document.querySelector('canvas');
    if (!canvas) return;
    canvas.style.touchAction = 'none';
    var dragging = false, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; lx = e.clientX; ly = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      yaw += dx * 0.0034;
      pitch -= dy * 0.0034;
      if (pitch > 1.35) pitch = 1.35;
      if (pitch < -1.35) pitch = -1.35;
    });
    var end = function () { dragging = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  /* ---------------- landmark models (Studio.THREE primitives) -------------- */

  function buildLandmarkModel(L, x, y, z, scene) {
    var THREE = window.Studio && window.Studio.THREE;
    if (!THREE) return;
    var g = new THREE.Group();
    g.position.set(x, y, z);

    function mesh(geo, color, px, py, pz) {
      var m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: color, roughness: 0.9 }));
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
      return m;
    }

    /* a tall flag so each landmark is findable from across the meadow */
    function flag(color) {
      mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.4, 6), 0x6b5636, 0, 2.7, 0);
      var f = mesh(new THREE.BoxGeometry(1.1, 0.55, 0.04), color, 0.6, 4.9, 0);
      f.castShadow = false;
    }

    if (L.id === 'well') {
      mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.85, 12), 0x8f8a7d, 0, 0.42, 0);
      mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.1, 12), 0x2e4a63, 0, 0.82, 0);
      mesh(new THREE.BoxGeometry(0.12, 1.7, 0.12), 0x6b5636, -0.85, 1.4, 0);
      mesh(new THREE.BoxGeometry(0.12, 1.7, 0.12), 0x6b5636, 0.85, 1.4, 0);
      var beam = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), 0x6b5636, 0, 2.1, 0);
      beam.rotation.z = Math.PI / 2;
      var roof = mesh(new THREE.ConeGeometry(1.35, 0.8, 4), 0x7a4a2a, 0, 2.6, 0);
      roof.rotation.y = Math.PI / 4;
      mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.2, 8), 0x5a4630, 0, 1.35, 0);
      flag(L.flag);
      g.position.x += 2.2;
    } else if (L.id === 'stone') {
      var s = mesh(new THREE.BoxGeometry(1.15, 3.1, 0.55), 0x77797c, 0, 1.5, 0);
      s.rotation.z = 0.09;
      s.rotation.y = 0.5;
      mesh(new THREE.BoxGeometry(1.5, 0.4, 0.9), 0x6f7174, 0, 0.15, 0);
      flag(L.flag);
      g.position.x += 1.8;
    } else if (L.id === 'elder') {
      mesh(new THREE.CylinderGeometry(0.32, 0.5, 2.6, 8), 0x5a4630, 0, 1.3, 0);
      mesh(new THREE.SphereGeometry(1.5, 10, 8), 0x3f7d3a, 0, 3.2, 0);
      mesh(new THREE.SphereGeometry(1.0, 8, 6), 0x4a8a44, 0.9, 2.6, 0.4);
      mesh(new THREE.SphereGeometry(0.85, 8, 6), 0x356b31, -0.8, 2.8, -0.3);
      mesh(new THREE.SphereGeometry(0.28, 6, 5), 0x241a10, 0.34, 1.5, 0.28); /* the hollow */
      flag(L.flag);
      g.position.x += 2.0;
    } else if (L.id === 'milestone') {
      mesh(new THREE.BoxGeometry(0.5, 1.3, 0.4), 0x8f8a7d, 0, 0.65, 0);
      mesh(new THREE.SphereGeometry(0.25, 8, 6), 0x8f8a7d, 0, 1.3, 0);
      var arrow = mesh(new THREE.BoxGeometry(0.7, 0.16, 0.1), 0xd9cba8, 0.25, 0.95, 0.22);
      arrow.rotation.y = -0.4;
      flag(L.flag);
      g.position.x += 1.4;
    } else if (L.id === 'seat') {
      var bank = mesh(new THREE.CylinderGeometry(2.3, 2.8, 0.6, 12), 0x5f7a3d, 0, 0.3, 0);
      bank.scale.set(1.3, 1, 1);
      var bench = mesh(new THREE.BoxGeometry(1.9, 0.14, 0.5), 0x6b5636, 0, 0.72, 0.4);
      bench.rotation.y = 0.25;
      mesh(new THREE.BoxGeometry(0.12, 0.45, 0.12), 0x6b5636, -0.7, 0.5, 0.25);
      mesh(new THREE.BoxGeometry(0.12, 0.45, 0.12), 0x6b5636, 0.7, 0.5, 0.55);
      flag(L.flag);
      g.position.x += 2.6;
    } else if (L.id === 'fairy') {
      var grass = mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.06, 16), 0x4f9a45, 0, 0.03, 0);
      grass.castShadow = false;
      for (var m = 0; m < 9; m++) {
        var ang = m / 9 * TAU;
        var mx = Math.cos(ang) * 1.6, mz = Math.sin(ang) * 1.6;
        mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 6), 0xe8dcc0, mx, 0.15, mz);
        mesh(new THREE.SphereGeometry(0.14, 7, 5), 0xb3402f, mx, 0.3, mz);
      }
      flag(L.flag);
      g.position.x += 2.4;
    }

    scene.add(g);
  }

  /* ---------------- start ---------------- */

  Studio.start(function (ctx) {
    var scene = ctx.scene, camera = ctx.camera, seed = ctx.seed >>> 0;
    var rng = mulberry32(seed);

    v = Studio.village({ seed });
    scene.add(v.group);
    scene.fog = v.fog;
    if (camera.far < 900) camera.far = 1200;
    camera.updateProjectionMatrix();
    camera.rotation.order = 'YXZ';

    p0 = { x: v.start.x, z: v.start.z };
    p = { x: p0.x, y: v.start.y || 0, z: p0.z };
    yaw = 0; pitch = 0; // yaw 0 looks down -Z, the length of the lane

    /* build discovery anchors: one per house, plus countryside landmarks.
       House anchors centre on the inside of the building and are only
       ever discovered by actually entering (never by walking near outside). */
    discoveries = [];
    var kindCount = Object.create(null);
    v.houses.forEach(function (h, i) {
      var kindName = h.kind || 'cottage';
      var variants = HOUSE_STYLES[kindName];
      var nth = kindCount[kindName] || 0;
      kindCount[kindName] = nth + 1;
      var name, text;
      if (variants && variants.length) {
        var pair = variants[nth % variants.length];
        name = pair[0] + (nth >= variants.length ? ' ' + (Math.floor(nth / variants.length) + 1) : '');
        text = pair[1];
      } else {
        name = 'The ' + kindName.charAt(0).toUpperCase() + kindName.slice(1) + ' of Wrenlow ' + (nth + 1);
        text = GENERIC_TEXT;
      }
      discoveries.push({
        id: 'house:' + String(h.id),
        hint: 'A doorway in Wrenlow, kind: ' + kindName + '. Step inside to learn its story.',
        name: name,
        text: text,
        x: h.inside.x, z: h.inside.z, trig: 3.4,
        kind: 'house', houseId: String(h.id), found: false, idx: i
      });
    });

    var R = v.radius || 60;
    function clearSpot(x, z) {
      if (Math.hypot(x, z) > R * 0.9) return false;
      if (typeof v.blocked === 'function' && v.blocked(x, z)) return false;
      for (var i = 0; i < v.houses.length; i++) {
        var h = v.houses[i];
        if (Math.hypot(x - h.door.x, z - h.door.z) < 9) return false;
        var m = 3;
        var cx = h.inside.x + (h.inside.w || 0) / 2;
        var cz = h.inside.z + (h.inside.d || 0) / 2;
        if (Math.abs(x - cx) < (h.inside.w || 4) / 2 + m && Math.abs(z - cz) < (h.inside.d || 4) / 2 + m) return false;
      }
      return true;
    }
    var angs = [];
    for (var a = 0; a < 360; a += 15) angs.push(a);
    for (var i = angs.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = angs[i]; angs[i] = angs[j]; angs[j] = tmp;
    }
    var fracs = [0.62, 0.5, 0.74, 0.42, 0.68, 0.56, 0.47, 0.8];
    var ai = 0, fi = 0;
    landmarkSpots = [];
    LANDMARKS.forEach(function (L) {
      var spot = null;
      for (var k = 0; k < 60 && !spot; k++) {
        var ang = angs[ai % angs.length] * Math.PI / 180; ai++;
        var rr = R * fracs[fi % fracs.length]; fi++;
        var x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
        if (clearSpot(x, z)) spot = { x: x, z: z };
      }
      if (!spot) {
        var off = 5 + (discoveries.length % 3) * 3;
        spot = { x: p0.x + (discoveries.length % 2 ? off : -off), z: p0.z - 6 - (discoveries.length % 4) * 3 };
      }
      var gy = v.height(spot.x, spot.z);
      buildLandmarkModel(L, spot.x, gy, spot.z, scene);
      landmarkSpots.push({ id: L.id, name: L.name, x: spot.x, y: gy, z: spot.z });
      discoveries.push({
        id: L.id, hint: L.name + ' lies out in the countryside, beyond the last lane.',
        name: L.name, text: L.text, x: spot.x, z: spot.z, trig: 4.6,
        kind: 'land', found: false
      });
    });

    total = discoveries.length;

    /* place camera at the start of the lane, eye level */
    camera.position.set(p.x, p.y + EYE, p.z);
    camera.rotation.set(pitch, -yaw, 0);
    bindLook();

    var currentHouse = null;

    return function tick(dt, held) {
      t += dt;

      /* ---- movement: toolkit held set for keyboard, touch pad merged in ---- */
      var H = held || {};
      var has = (typeof H.has === 'function')
        ? function (c) { return H.has(c); }
        : function (c) { return !!H[c]; };
      function any(code, touchId) { return has(code) || !!touchKeys[touchId]; }
      var fw = (any('KeyW', 'kFwd') || any('ArrowUp', 'kFwd') ? 1 : 0) -
               (any('KeyS', 'kBack') || any('ArrowDown', 'kBack') ? 1 : 0);
      var st = (any('KeyE', 'kStrafeR') ? 1 : 0) - (any('KeyQ', 'kStrafeL') ? 1 : 0);
      var tn = (any('KeyD', 'kTurnR') || any('ArrowRight', 'kTurnR') ? 1 : 0) -
               (any('KeyA', 'kTurnL') || any('ArrowLeft', 'kTurnL') ? 1 : 0);
      yaw += tn * TURN * dt;
      if (yaw > Math.PI) yaw -= TAU;
      if (yaw < -Math.PI) yaw += TAU;
      var fx = Math.sin(yaw), fz = -Math.cos(yaw);
      var rx = Math.cos(yaw), rz = Math.sin(yaw);
      var dx = fx * fw + rx * st;
      var dz = fz * fw + rz * st;
      if (dx !== 0 || dz !== 0) {
        var len = Math.hypot(dx, dz) || 1;
        var speed = (st !== 0 && fw !== 0) ? Math.min(WALK, STRAFE * 1.2) : (st !== 0 ? STRAFE : WALK);
        var np = v.move(p, (dx / len) * speed * dt, (dz / len) * speed * dt, 0.35);
        var moved = Math.hypot(np.x - p.x, np.z - p.z);
        if (moved > 0.0005) {
          p = np;
          stepDist += moved;
          if (stepDist > 2.1) { stepDist = 0; sfx('step'); }
        }
      }

      /* ---- action edges from the held set (no duplicate raw key listeners) ---- */
      var sp = has('Space'), jj = has('KeyJ'), rr = has('KeyR');
      if (sp && !prevSpace) talk();
      if (jj && !prevJournal) toggleJournal();
      if (rr && !prevRestart) restart();
      prevSpace = sp; prevJournal = jj; prevRestart = rr;

      /* ---- village step (residents, lights, current house) ---- */
      var houseNow = v.step(dt, p);
      var hid = null;
      if (houseNow) hid = (typeof houseNow === 'string') ? houseNow : (houseNow.id != null ? String(houseNow.id) : null);
      if (hid && !visited[hid]) {
        visited[hid] = true;
        journalDirty = true;
        for (var q = 0; q < discoveries.length; q++) {
          var d0 = discoveries[q];
          if (d0.kind === 'house' && d0.houseId === hid) discover(d0);
        }
      }
      currentHouse = hid;

      /* ---- camera: YXZ order, negative logical yaw so the view faces movement ---- */
      camera.position.set(p.x, p.y + EYE, p.z);
      camera.rotation.set(pitch, -yaw, 0);

      /* ---- proximity discoveries: countryside only; houses need entry ---- */
      for (var i2 = 0; i2 < discoveries.length; i2++) {
        var d = discoveries[i2];
        if (d.found || d.kind !== 'land') continue;
        if (Math.hypot(d.x - p.x, d.z - p.z) < d.trig) discover(d);
      }

      /* ---- timers ---- */
      if (toastUntil > 0 && t > toastUntil) { toast.classList.remove('show'); toastUntil = -1; }
      if (dlgUntil > 0 && t > dlgUntil) { dlg.style.display = 'none'; dlgUntil = -1; }
      if (journalOpen && journalDirty) renderJournal();

      progSpan.textContent = found + ' of ' + total + ' wonders · ' + Object.keys(conversations).length + ' neighbours';
      fill.style.width = (total ? Math.round(100 * found / total) : 0) + '%';

      /* ---- public state (landmarkSpots is for host tests only) ---- */
      window.gameState = {
        x: p.x,
        z: p.z,
        yaw: yaw,
        house: currentHouse,
        visited: Object.keys(visited),
        conversations: conversations,
        discoveries: discoveries.filter(function (dd) { return dd.found; }).map(function (dd) { return dd.id; }),
        landmarks: landmarkSpots,
        progress: { found: found, total: total, complete: found >= total },
        talking: talking && dlg.style.display === 'block' ? talking.name : null,
        journal: journalOpen
      };
    };
  }, { shadows: true, controls: false });

  function restart() {
    if (!v) return;
    v.reset();
    p = { x: p0.x, y: v.start.y || 0, z: p0.z };
    yaw = 0; pitch = 0;
    for (var i = 0; i < discoveries.length; i++) discoveries[i].found = false;
    visited = Object.create(null);
    conversations = Object.create(null);
    talking = null;
    found = 0; celebrated = false;
    stepDist = 0; toastUntil = -1; dlgUntil = -1;
    toast.classList.remove('show');
    banner.style.display = 'none';
    dlg.style.display = 'none';
    journalOpen = false;
    journal.classList.remove('open');
    journalDirty = true;
    fill.style.width = '0%';
    show('The tale begins again at the lane’s end.', 3.5);
    sfx('select');
  }
})();