/* ============================================================
   THE PORTRAIT CAR (La Levain, the last carriage): a 1930s portrait studio on the train.
   Two keepsakes:
     cabinet  one photograph in a card mount (4:5)
     strip    three photographs on a chinoiserie paper strip
   The visitor looks through the ground glass of a plate camera, picks a finish (silver, sepia, hand tinted, colour),
   chooses a mount, and the print is handed out of the studio's delivery cabinet and develops in front of them.
   Nothing is uploaded: every picture is put together on the phone.
   Artwork (the studio, the camera back, the cabinet, mounts and papers) is cut by build_llv_booth.py, which also writes
   booth-art.js with where each window and slot sits. Uses the page's own helpers ($, store, audio, play, snd, burst, thump, shareOut, tc).
   ============================================================ */
const ST = {
  kind:'cabinet', look:'silver', mount:0, paper:0, name:'', facing:'user', timer:3, shots:[], stream:null, busy:false, ticks:[], out:null, raf:0,
  KINDS:{cabinet:{n:1, name:'Cabinet Portrait', line:'One photograph in a card mount.'}, strip:{n:3, name:'Carriage Strip', line:'Three photographs, one after another.'}},
  LOOKS:[['silver','Silver','grayscale(1) contrast(1.18) brightness(1.04)'], ['sepia','Sepia','grayscale(1) sepia(.8) contrast(1.06)'], ['tint','Hand Tinted','saturate(.42) sepia(.32) contrast(1.04)'], ['colour','Colour','saturate(.92) sepia(.1)']],
  STRIP:{W:720, H:2100, cells:[0,1,2].map(i => ({x:56, y:120 + i * 566, w:608, h:540})), plate:{x:56, y:1830, w:608, h:190}}
};
const stQ = s => document.querySelector('#studio ' + s);
const stImg = {}; const stLoad = src => stImg[src] || (stImg[src] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
const stView = id => { ['st-intro','st-cam','st-finish','st-print'].forEach(v => { const e = document.getElementById(v); if(e) e.hidden = v !== id; }); window.scrollTo(0, 0); };
function stSay(msg){ const s = stQ('.st-say'); if(!s) return; s.textContent = msg; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
const stToday = () => { const d = new Date(), m = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][d.getMonth()]; return d.getDate() + ' ' + m + ' ' + d.getFullYear(); };

/* ---------- sounds: a leaf shutter, the flash, paper leaving the slot ---------- */
function stShutter(){ if(typeof snd !== 'function' || !snd()) return; if(play('shutter', .8)) return; const t = ac.currentTime; burst(t, .03, 'highpass', 3200, .7, .22); burst(t + .07, .05, 'bandpass', 1500, 1.2, .2); thump(t + .07, 190, 90, .08, .16); }
function stFlash(){ if(typeof snd !== 'function' || !snd()) return; const t = ac.currentTime; burst(t, .5, 'lowpass', 1400, .4, .2); thump(t, 120, 50, .3, .22); }
function stPaper(dur){ if(typeof snd !== 'function' || !snd()) return; if(play('print', .5, 1 + Math.random() * .08)) return; const t = ac.currentTime; for(let i = 0; i < 5; i++) burst(t + i * dur / 5, dur / 5 * .8, 'bandpass', 2400 + i * 160, .6, .05); }
function stThud(){ if(typeof snd !== 'function' || !snd()) return; if(play('stamp', .5, .9)) return; thump(ac.currentTime, 140, 60, .12, .2); }

/* ---------- the carriage ---------- */
function stBuild(){
  const el = document.getElementById('studio'); if(el.dataset.built) return; el.dataset.built = 1;
  el.innerHTML = `
  <div class="st-intro" id="st-intro" role="img" aria-label="A wooden plate camera on a tripod in the carriage, facing an empty rosewood chair and a painted silk panel of cranes">
    <div class="in">
      <span class="kick">Last carriage</span><h2>The Portrait Car</h2><span class="hair"></span>
      <p>Before a long journey, families sat for a portrait to remember the day. Ours is the last carriage on the train. Take a seat, hold still, and we'll hand you the print.</p>
      <div class="st-kinds" id="st-kinds"></div>
      <button class="btn" id="st-sit"><span>Sit For A Portrait</span><i></i></button>
      <button class="plink st-up" id="st-pick">Use photos from my phone</button>
      <p class="fine">Photographs stay on your phone. Nothing is uploaded.</p>
    </div>
  </div>
  <div class="st-cam" id="st-cam" hidden>
    <div class="st-rig" id="st-rig">
      <div class="st-glass" id="st-glass"><video id="st-video" playsinline muted autoplay></video><i class="st-vig"></i><b class="st-count" id="st-count"></b><i class="st-pop" id="st-pop"></i></div>
      <img class="st-back" src="assets/studio/camera.webp" alt="" draggable="false">
    </div>
    <div class="st-bar">
      <div class="st-thumbs" id="st-thumbs"></div>
      <p class="st-hint" id="st-hint"></p>
      <div class="st-looks" id="st-looks"></div>
      <div class="st-ctl">
        <button class="st-side" id="st-flip" aria-label="Turn the camera round"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.6-2h6.8L17 8h3v11H4z"/><path d="M9.2 14.6a3 3 0 0 0 5.2 1.2M14.8 12.4a3 3 0 0 0-5.2-1.2"/><path d="M14.6 17.4v-1.7h-1.7M9.4 9.6v1.7h1.7"/></svg><span>Turn</span></button>
        <button class="st-shut" id="st-shut" aria-label="Take the photograph"><i></i></button>
        <button class="st-side" id="st-timer" aria-label="Change the countdown"><b id="st-timer-n">3</b><span>Seconds</span></button>
      </div>
      <button class="plink st-leave" id="st-leave">Leave the studio</button>
    </div>
  </div>
  <div class="st-finish" id="st-finish" hidden>
    <div class="st-top"><span class="kick">In the darkroom</span><h2 id="st-f-h">Choose The Mount</h2></div>
    <div class="st-prev"><canvas id="st-canvas"></canvas></div>
    <div class="st-opts">
      <div class="st-row"><span class="printed" id="st-m-l">Mount</span><div class="st-chips" id="st-mounts"></div></div>
      <div class="st-row"><span class="printed">Finish</span><div class="st-chips" id="st-looks2"></div></div>
      <label class="st-row st-name"><span class="printed">Written on it</span><input id="st-name" maxlength="26" placeholder="The Tan Family" autocomplete="off" enterkeyhint="done"></label>
    </div>
    <div class="st-dock"><button class="btn back" id="st-retake">Retake</button><button class="btn" id="st-go"><span>Print It</span><i></i></button></div>
  </div>
  <div class="st-print" id="st-print" hidden>
    <div class="st-rig st-cab" id="st-cab">
      <img class="st-back" src="assets/studio/cabinet.jpg" alt="" draggable="false">
      <div class="st-chute" id="st-chute"><canvas id="st-out"></canvas></div>
    </div>
    <div class="st-bar st-after" id="st-after">
      <span class="kick" id="st-p-k">From the darkroom</span><b class="st-p-h" id="st-p-h">Your portrait is developing</b>
      <div class="st-acts" id="st-acts" hidden>
        <button class="btn" id="st-save"><span>Save The Portrait</span><i></i></button>
        <div class="st-two"><button class="btn line" id="st-send">Send It</button><button class="btn line" id="st-again">Sit Again</button></div>
        <button class="plink" id="st-link">Copy the link to the studio</button>
        <p class="fine">Sending it to someone? Send the link with the picture you saved, so they can sit for theirs.</p>
      </div>
    </div>
  </div>
  <p class="st-say" aria-live="polite"></p>
  <input type="file" id="st-file" accept="image/*" multiple hidden>`;
  stQ('#st-intro').style.backgroundImage = 'url(assets/studio/studio.jpg)';
  stQ('#st-sit').onclick = stOpenCam; stQ('#st-pick').onclick = () => { audio(); stQ('#st-file').click(); };
  stQ('#st-file').onchange = stFromFiles; stQ('#st-leave').onclick = () => { stStop(); stIntro(); };
  stQ('#st-flip').onclick = () => { ST.facing = ST.facing === 'user' ? 'environment' : 'user'; stStartCam(); };
  stQ('#st-timer').onclick = () => { ST.timer = ST.timer === 3 ? 5 : ST.timer === 5 ? 0 : 3; stQ('#st-timer-n').textContent = ST.timer || 'Off'; };
  stQ('#st-shut').onclick = stRun; stQ('#st-retake').onclick = () => { ST.shots = []; stOpenCam(); };
  stQ('#st-go').onclick = stPrint; stQ('#st-name').oninput = e => { ST.name = e.target.value.trim(); store.set('llv27-studio-name', ST.name); stCompose(); };
  stQ('#st-save').onclick = stSave; stQ('#st-send').onclick = stSend; stQ('#st-again').onclick = () => { ST.shots = []; stIntro(); };
  stQ('#st-link').onclick = async () => { try{ await navigator.clipboard.writeText(SITE_URL + '#studio'); stSay('Link copied. Send it with the picture you saved.'); }catch(e){ stSay(SITE_URL + '#studio'); } };
  ST.name = store.get('llv27-studio-name', '');
}
function stIntro(){
  stStop(); stView('st-intro');
  stQ('#st-kinds').innerHTML = Object.keys(ST.KINDS).map(k => '<button type="button" data-k="' + k + '" aria-pressed="' + (ST.kind === k) + '"><i class="' + k + '"></i><b>' + ST.KINDS[k].name + '</b><span>' + ST.KINDS[k].line + '</span></button>').join('');
  stQ('#st-kinds').querySelectorAll('button').forEach(b => b.onclick = () => { ST.kind = b.dataset.k; stIntro(); });
}
function stInit(){ stBuild(); stIntro(); ['assets/studio/camera.webp','assets/studio/cabinet.jpg'].forEach(stLoad); }
function stStop(){ ST.ticks.forEach(clearTimeout); ST.ticks = []; ST.busy = false; if(ST.stream){ try{ ST.stream.getTracks().forEach(t => t.stop()); }catch(e){} ST.stream = null; } const v = document.getElementById('st-video'); if(v) v.srcObject = null; }

/* ---------- the camera: the live picture sits behind the ground glass of the plate camera ---------- */
function stLooks(sel, after){
  const el = stQ(sel); el.innerHTML = ST.LOOKS.map(l => '<button type="button" data-l="' + l[0] + '" aria-pressed="' + (ST.look === l[0]) + '">' + l[1] + '</button>').join('');
  el.querySelectorAll('button').forEach(b => b.onclick = () => { ST.look = b.dataset.l; stLooks(sel, after); after && after(); });
}
const stLookCSS = () => (ST.LOOKS.find(l => l[0] === ST.look) || ST.LOOKS[0])[2];
function stGlass(){
  /* the window in the camera back; a strip photograph is wider than the glass, so it sits across it with the rest masked */
  const g = stQ('#st-glass'), w = ST_ART.camera, rig = stQ('#st-rig').getBoundingClientRect(), need = stNeed(), ar = need.w / need.h;
  const wx = w[0] * rig.width, wy = w[1] * rig.height, ww = (w[2] - w[0]) * rig.width, wh = (w[3] - w[1]) * rig.height;
  let bw = ww + 4, bh = bw / ar; if(bh > wh + 4){ bh = wh + 4; bw = bh * ar; }
  g.style.left = wx + ww / 2 - bw / 2 + 'px'; g.style.top = wy + wh / 2 - bh / 2 + 'px'; g.style.width = bw + 'px'; g.style.height = bh + 'px';
  stQ('#st-video').style.filter = stLookCSS();
}
/* a cabinet portrait is taken at the shape of the glass (close to 4:5) and trimmed to whichever mount is chosen later */
const stNeed = () => { if(ST.kind === 'strip') return ST.STRIP.cells[0]; const w = ST_ART.camera; return {w:(w[2] - w[0]) * 9, h:(w[3] - w[1]) * 16}; };
function stThumbs(){ const n = ST.KINDS[ST.kind].n, t = stQ('#st-thumbs'); t.hidden = n === 1; t.innerHTML = Array.from({length:n}, (_, i) => '<i' + (ST.shots[i] ? ' style="background-image:url(' + ST.shots[i].thumb + ')" class="got"' : '') + '></i>').join('');
  stQ('#st-hint').textContent = ST.busy ? 'Hold still.' : n === 1 ? 'Look into the lens. The brass button is the shutter.' : ST.shots.length ? 'Photograph ' + (ST.shots.length + 1) + ' of ' + n + '.' : 'Three photographs, one after another. The brass button starts them.'; }
async function stOpenCam(){
  audio(); if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ stSay('The camera is not available here. Use photos from your phone.'); return; }
  ST.shots = []; stView('st-cam'); stGlass(); stLooks('#st-looks', () => { stQ('#st-video').style.filter = stLookCSS(); }); stThumbs(); stStartCam();
}
async function stStartCam(){
  stStop(); const v = stQ('#st-video');
  try{ ST.stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:ST.facing, width:{ideal:1920}, height:{ideal:1080}}, audio:false}); }
  catch(e){ ST.stream = null; stIntro(); stSay(e && e.name === 'NotAllowedError' ? 'The camera was not allowed. Use photos from your phone.' : 'The camera is not available here. Use photos from your phone.'); return; }
  if(!document.getElementById('studio').classList.contains('on') || stQ('#st-cam').hidden){ stStop(); return; }
  v.srcObject = ST.stream; v.classList.toggle('mirror', ST.facing === 'user'); try{ await v.play(); }catch(e){}
}
function stGrab(){
  const v = stQ('#st-video'), need = stNeed(), ar = need.w / need.h, vw = v.videoWidth, vh = v.videoHeight; let sw = vw, sh = vw / ar; if(sh > vh){ sh = vh; sw = vh * ar; }
  const c = document.createElement('canvas'); c.width = Math.round(Math.min(sw, 1600)); c.height = Math.round(c.width / ar); const g = c.getContext('2d');
  if(ST.facing === 'user'){ g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  return stKeep(c);
}
function stKeep(c){ const t = document.createElement('canvas'); t.width = 96; t.height = Math.round(96 * c.height / c.width); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); c.thumb = t.toDataURL('image/jpeg', .7); return c; }
function stRun(){
  if(ST.busy || !ST.stream) return; audio(); ST.busy = true; stThumbs();
  const n = ST.KINDS[ST.kind].n, cnt = stQ('#st-count'), at = (f, ms) => ST.ticks.push(setTimeout(f, ms));
  const one = () => { let t = 0;
    for(let s = ST.timer; s >= 1; s--){ at(() => { cnt.textContent = s; cnt.classList.remove('go'); void cnt.offsetWidth; cnt.classList.add('go'); if(typeof snd === 'function' && snd()) thump(ac.currentTime, 520, 500, .05, .06); }, t); t += 1000; }
    at(() => { cnt.textContent = ''; stFlash(); stShutter(); const p = stQ('#st-pop'); p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
      const shot = stGrab(); ST.shots.push(shot); stThumbs();
      if(ST.shots.length < n) at(one, 1100); else at(() => { ST.busy = false; stStop(); stFinish(); }, 750); }, t); };
  one();
}
function stFromFiles(e){
  const files = [...e.target.files].slice(0, ST.KINDS[ST.kind].n); e.target.value = ''; if(!files.length) return;
  Promise.all(files.map(f => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = URL.createObjectURL(f); }))).then(ims => {
    ims = ims.filter(Boolean); if(!ims.length){ stSay('That photo could not be opened. Try another.'); return; }
    const need = stNeed(), ar = need.w / need.h; ST.shots = [];
    for(let k = 0; k < ST.KINDS[ST.kind].n; k++){ const im = ims[k % ims.length], c = document.createElement('canvas'); c.width = 1200; c.height = Math.round(1200 / ar); stCover(c.getContext('2d'), im, 0, 0, c.width, c.height); ST.shots.push(stKeep(c)); }
    stFinish(); });
}

/* ---------- the darkroom: finish, mount, caption ---------- */
const stCover = (g, im, x, y, w, h) => { const iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, k = Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(im, x + w / 2 - dw / 2, y + h / 2 - dh / 2, dw, dh); g.restore(); };
/* the finish is worked into the pixels (so it saves the same on every phone): tone, then grain, then a soft dark edge */
function stTone(src, w, h, look){
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const g = c.getContext('2d', {willReadFrequently:true}); stCover(g, src, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, S = x => x < 0 ? 0 : x > 255 ? 255 : x;
  for(let i = 0; i < p.length; i += 4){
    const r = p[i], gg = p[i + 1], b = p[i + 2]; let l = .299 * r + .587 * gg + .114 * b; const n = (Math.random() - .5) * (look === 'colour' ? 10 : 20);
    l = (l - 128) * (look === 'silver' ? 1.22 : 1.1) + 132 + n;
    if(look === 'silver'){ p[i] = S(l * 1.01); p[i + 1] = S(l); p[i + 2] = S(l * .98); }
    else if(look === 'sepia'){ p[i] = S(l * 1.06 + 16); p[i + 1] = S(l * .93 + 9); p[i + 2] = S(l * .74 + 2); }
    else if(look === 'tint'){ p[i] = S((l * 1.05 + 12) * .62 + r * .38 + n * .3); p[i + 1] = S((l * .95 + 8) * .62 + gg * .38 + n * .3); p[i + 2] = S((l * .8 + 4) * .62 + b * .34 + n * .3); }
    else { p[i] = S(r * .94 + 14 + n); p[i + 1] = S(gg * .92 + 11 + n); p[i + 2] = S(b * .84 + 10 + n); }
  }
  g.putImageData(d, 0, 0);
  const v = g.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * .34, c.width / 2, c.height / 2, Math.max(c.width, c.height) * .74); v.addColorStop(0, 'rgba(20,10,4,0)'); v.addColorStop(1, 'rgba(20,10,4,.5)'); g.fillStyle = v; g.fillRect(0, 0, c.width, c.height);
  return c;
}
/* a round postmark in orange ink: the keepsake's date */
function stPostmark(g, cx, cy, r, ink){
  g.save(); g.translate(cx, cy); g.rotate(-.2); g.globalAlpha = .82; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = r * .045;
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.lineWidth = r * .022; g.beginPath(); g.arc(0, 0, r * .9, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, r * .56, 0, 7); g.stroke();
  /* lettering round the ring: the top line reads over the top, the bottom line reads left to right along the bottom */
  const ring = (txt, rad, top) => { g.font = '600 ' + r * .16 + 'px "Josefin Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const step = (r * .16 * .92) / rad; let a = -step * (txt.length - 1) / 2;
    for(const ch of txt){ g.save(); if(top){ g.rotate(a); g.translate(0, -rad); } else { g.rotate(-a); g.translate(0, rad); } g.fillText(ch, 0, 0); g.restore(); a += step; } };
  ring('THE VOYAGE HOME', r * .73, true); ring('LA LEVAIN', r * .73, false);
  g.font = '400 ' + r * .2 + 'px "Special Elite", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; const d = stToday().split(' '); g.fillText(d[0] + ' ' + d[1], 0, -r * .12); g.fillText(d[2], 0, r * .16);
  g.restore();
}
async function stCompose(target){
  const c = target || stQ('#st-canvas'); if(!c || !ST.shots.length) return null; const g = c.getContext('2d');
  try{ await Promise.all([document.fonts.load('italic 500 40px "Cormorant Garamond"'), document.fonts.load('600 20px "Josefin Sans"'), document.fonts.load('20px "Special Elite"')]); }catch(e){}
  const name = ST.name || '', sub = 'LA LEVAIN  ·  CHINESE NEW YEAR 2027';
  if(ST.kind === 'cabinet'){
    const M = ST_ART.mounts[ST.mount], W = 1080, H = 1350, w = M.win; c.width = W; c.height = H;
    const x = w[0] * W, y = w[1] * H, ww = (w[2] - w[0]) * W, hh = (w[3] - w[1]) * H;
    g.fillStyle = '#1b0c05'; g.fillRect(0, 0, W, H); g.drawImage(stTone(ST.shots[0], ww + 8, hh + 8, ST.look), x - 4, y - 4);
    const art = await stLoad(M.src); if(art) g.drawImage(art, 0, 0, W, H);
    const c0 = M.cap[0] * H, below = (M.cap[1] - M.cap[0]) * H; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = M.ink;
    if(name){ let fs = Math.min(56, below * .46); g.font = 'italic 500 ' + fs + 'px "Cormorant Garamond", Georgia, serif'; while(g.measureText(name).width > ww * .72 && fs > 26){ fs -= 2; g.font = 'italic 500 ' + fs + 'px "Cormorant Garamond", Georgia, serif'; } g.fillText(name, W / 2, c0 + below * .36); }
    g.font = '400 16px "Josefin Sans", sans-serif'; try{ g.letterSpacing = '3px'; }catch(e){} g.globalAlpha = .9; g.fillText(sub, W / 2, c0 + below * (name ? .8 : .5)); g.globalAlpha = 1; try{ g.letterSpacing = '0px'; }catch(e){}
    stPostmark(g, x + ww - 74, y + hh - 62, 92, M.stamp);
  }else{
    const L = ST.STRIP, P = ST_ART.papers[ST.paper]; c.width = L.W; c.height = L.H;
    const paper = await stLoad(P.src); if(paper) stCover(g, paper, 0, 0, L.W, L.H); else { g.fillStyle = '#F3E7CC'; g.fillRect(0, 0, L.W, L.H); }
    L.cells.forEach((cell, i) => { g.fillStyle = P.edge; g.fillRect(cell.x - 10, cell.y - 10, cell.w + 20, cell.h + 20); g.strokeStyle = P.line; g.lineWidth = 2; g.strokeRect(cell.x - 6, cell.y - 6, cell.w + 12, cell.h + 12);
      const s = ST.shots[i] || ST.shots[ST.shots.length - 1]; g.drawImage(stTone(s, cell.w, cell.h, ST.look), cell.x, cell.y); });
    const p = L.plate; g.fillStyle = P.edge; g.fillRect(p.x - 10, p.y, p.w + 20, p.h); g.strokeStyle = P.line; g.lineWidth = 2; g.strokeRect(p.x - 4, p.y + 6, p.w + 8, p.h - 12);
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = P.ink; const tx = p.x + 22, tw = p.w - 44 - 150;
    if(name){ let fs = 46; g.font = 'italic 500 ' + fs + 'px "Cormorant Garamond", Georgia, serif'; while(g.measureText(name).width > tw && fs > 24){ fs -= 2; g.font = 'italic 500 ' + fs + 'px "Cormorant Garamond", Georgia, serif'; } g.fillText(name, tx, p.y + p.h * .38); }
    g.font = '400 15px "Josefin Sans", sans-serif'; try{ g.letterSpacing = '2px'; }catch(e){} g.globalAlpha = .9; g.fillText('LA LEVAIN', tx, p.y + p.h * (name ? .64 : .42)); g.fillText('CHINESE NEW YEAR 2027', tx, p.y + p.h * (name ? .8 : .62)); g.globalAlpha = 1; try{ g.letterSpacing = '0px'; }catch(e){}
    stPostmark(g, p.x + p.w - 84, p.y + p.h / 2, 74, P.stamp);
  }
  return c;
}
function stFinish(){
  stView('st-finish'); const cab = ST.kind === 'cabinet';
  stQ('#st-f-h').textContent = cab ? 'Choose The Mount' : 'Choose The Paper'; stQ('#st-m-l').textContent = cab ? 'Mount' : 'Paper'; stQ('#st-name').value = ST.name; stQ('#st-finish').classList.toggle('is-strip', !cab);
  const list = cab ? ST_ART.mounts : ST_ART.papers, cur = () => cab ? ST.mount : ST.paper;
  const paint = () => { stQ('#st-mounts').innerHTML = list.map((m, i) => '<button type="button" data-i="' + i + '" aria-pressed="' + (cur() === i) + '">' + m.name + '</button>').join('');
    stQ('#st-mounts').querySelectorAll('button').forEach(b => b.onclick = () => { if(cab) ST.mount = +b.dataset.i; else ST.paper = +b.dataset.i; paint(); stCompose(); }); };
  paint(); stLooks('#st-looks2', stCompose); stCompose();
}

/* ---------- the print: out of the cabinet's slot, then it develops ---------- */
async function stPrint(){
  audio(); const tmp = document.createElement('canvas'); await stCompose(tmp); ST.out = tmp;
  stView('st-print'); const out = stQ('#st-out'), ch = stQ('#st-chute'), s = ST_ART.slot, cab = ST.kind === 'cabinet';
  /* the chute starts at the slot and runs down the velvet; the print is a little narrower than the slot */
  const rig = stQ('#st-cab').getBoundingClientRect(), sw = (s[2] - s[0]) * rig.width, room = innerHeight - (rig.top + s[1] * rig.height) - (innerHeight < 720 ? 232 : 286);
  let pw = sw * (cab ? .9 : .6), ph = pw * tmp.height / tmp.width; if(ph > room){ ph = room; pw = ph * tmp.width / tmp.height; }
  ch.style.left = ((s[0] + s[2]) / 2) * 100 + '%'; ch.style.top = s[1] * rig.height + 'px'; ch.style.width = pw + 'px'; ch.style.height = ph + 14 + 'px'; ch.style.marginLeft = -pw / 2 + 'px';
  out.width = Math.round(pw * 2); out.height = Math.round(ph * 2); out.style.width = pw + 'px'; out.style.height = ph + 'px'; out.getContext('2d').drawImage(tmp, 0, 0, out.width, out.height);
  stQ('#st-acts').hidden = true; stQ('#st-p-k').textContent = 'From the darkroom'; stQ('#st-p-h').textContent = 'Your portrait is developing';
  out.className = 'wet'; out.style.transition = 'none'; out.style.transform = 'translateY(-102%)'; void out.offsetWidth;
  const quick = typeof reduce === 'function' && reduce(), steps = quick ? 1 : 5, at = (f, ms) => ST.ticks.push(setTimeout(f, ms));
  for(let i = 1; i <= steps; i++) at(() => { out.style.transition = 'transform .5s cubic-bezier(.3,.1,.3,1)'; out.style.transform = 'translateY(' + (-102 + 102 * i / steps) + '%)'; stPaper(.45); }, 500 + (i - 1) * 720);
  const done = 500 + steps * 720;
  at(() => { stThud(); out.classList.add('dev'); }, done);
  at(() => { stQ('#st-p-k').textContent = cab ? 'A cabinet portrait' : 'A carriage strip'; stQ('#st-p-h').textContent = ST.name ? ST.name : 'Ready to keep'; stQ('#st-acts').hidden = false; if(typeof play === 'function') play('bell', .35); }, done + (quick ? 200 : 2600));
}
const stFile = () => new Promise(res => ST.out.toBlob(b => res(b ? new File([b], ST.kind === 'cabinet' ? 'la-levain-portrait.jpg' : 'la-levain-carriage-strip.jpg', {type:'image/jpeg'}) : null), 'image/jpeg', .94));
async function stSave(){
  const f = await stFile(); if(!f) return;
  if(navigator.canShare && navigator.canShare({files:[f]}) && typeof coarse === 'function' && coarse()){ try{ await navigator.share({files:[f]}); return; }catch(e){ if(e && e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); stSay('Saved. Look in your downloads or photos.');
}
async function stSend(){
  const f = await stFile(), text = 'A portrait from the La Levain train. Sit for yours here:', url = SITE_URL + '#studio';
  if(f && navigator.canShare && navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f], text:text + ' ' + url}); return; }catch(e){ if(e && e.name === 'AbortError') return; } }
  if(typeof shareOut === 'function') shareOut({kick:'From the Portrait Car', title:'Send It', text, url}); else stSay(url);
}
