/* THE TICKET DESK. How a site hands in a giveaway entry and gets its ticket numbers back.
   The entry goes to a Google Form; a script in the company Google account gives out numbers nobody else holds that week
   and writes them against this entry's one-time code in a sheet that holds no personal details; the site reads that sheet.
   The script is giveaway/Code.gs. This file is copied into each site by giveaway/connect.py, which also fills in GW. */
const GW = {"form":"https://docs.google.com/forms/d/e/1FAIpQLScIDJXt0P5QpQMVDqB7zx94530rd-zwHFXXaZZ7RMuLFCO5pw/formResponse","ids":{"brand":"entry.962985188","code":"entry.1329879055","round":"entry.312486430","name":"entry.1722664948","mobile":"entry.866502479","email":"entry.312266954","chances":"entry.455770478","follow":"entry.172609657","news":"entry.1831506443","detail":"entry.1421394057"},"desk":"1hJZNXErb2kGqxUifob0ryXKxwYcbmcnT1dvgg2Yk2JI"};   /* GW-CONFIG */
(function(){
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function ask(code){ return new Promise(res => { const cb = 'gw' + Math.random().toString(36).slice(2), s = document.createElement('script'); let over = false;
    const done = v => { if(over) return; over = true; try{ delete window[cb]; }catch(x){} s.remove(); res(v); };
    window[cb] = r => { try{ const rows = r.table.rows; done(rows.length ? String(rows[rows.length - 1].c[0].v) : null); }catch(x){ done(null); } };
    s.onerror = () => done(null); setTimeout(() => done(null), 6000);
    s.src = 'https://docs.google.com/spreadsheets/d/' + GW.desk + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=desk&headers=1&tq=' + encodeURIComponent("select B where A = '" + code + "'") + '&_=' + Date.now(); document.head.appendChild(s); }); }
  window.deskReady = () => !!GW.form;
  /* f: brand, round, name, mobile, email, chances (this week's, so far), follow, news, detail (+ have: the ticket already held, used only before the desk is connected).
     Answers {ok:true, ticket:'1234', chances:<this week>, total:<all weeks>} or {ok:false, why:'closed' | 'full' | 'bad' | 'offline' | 'slow' | 'error'} */
  window.deskSend = async function(f){
    if(!GW.form && f.round !== 'test') return {ok:false, why:'offline'};     /* a live week never gets a number made on the phone */
    if(!GW.form){ await wait(500); return {ok:true, ticket:f.have || String(1000 + Math.floor(Math.random() * 9000)), chances:+f.chances || 1, total:0, local:true}; }
    const code = Array.from(crypto.getRandomValues(new Uint8Array(14)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
    const body = new URLSearchParams(); Object.keys(GW.ids).forEach(k => body.append(GW.ids[k], k === 'code' ? code : f[k] == null ? '' : String(f[k])));
    try{ await fetch(GW.form, {method:'POST', mode:'no-cors', body}); }catch(x){ return {ok:false, why:'offline'}; }
    for(let i = 0; i < 26; i++){ await wait(i < 3 ? 1400 : 2000); const r = await ask(code); if(r){ const p = r.split(':'); return p[0] === 'ok' && /^\d{4}$/.test(p[1] || '') ? {ok:true, ticket:p[1], chances:+p[2] || 1, total:+p[3] || 0} : {ok:false, why:r}; } }
    return {ok:false, why:'slow'};
  };
})();
