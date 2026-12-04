// Vía · prueba de la sincronización con OneDrive (y del paso GitHub → OneDrive), con el inicio de sesión
// de Microsoft, OneDrive y GitHub simulados: no hacen falta cuentas reales ni conexión.
//   Uso:  node onedrive/pruebas/prueba-onedrive.js onedrive
//   Necesita Node y Playwright (npm i playwright) con Chrome instalado (o CHROME=/ruta/al/navegador).
let pw; try{ pw = require('playwright'); }catch(e){ pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw;
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');

const RAIZ = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const CAPTURAS = fs.mkdtempSync(path.join(os.tmpdir(), 'via-prueba-'));
const PUERTO = 8765;
const ok = (c, m) => { if(!c){ console.log('  ✗ ' + m); process.exitCode = 1; } else console.log('  ✓ ' + m); };

/* ---------- servidor de la carpeta de la app ---------- */
const tipos = {'.html':'text/html', '.js':'text/javascript', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png'};
const srv = http.createServer((q, r) => {
  let f = decodeURIComponent(q.url.split('?')[0]); if(f.endsWith('/')) f += 'index.html';
  const p = path.join(RAIZ, f);
  if(!p.startsWith(RAIZ) || !fs.existsSync(p)){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, {'Content-Type':tipos[path.extname(p)] || 'application/octet-stream'}); r.end(fs.readFileSync(p));
}).listen(PUERTO);

/* ---------- MSAL simulado ---------- */
const MSAL_FALSO = `window.msal = (function(){
  class InteractionRequiredAuthError extends Error { constructor(c){ super(c); this.errorCode = c; } }
  class PublicClientApplication {
    constructor(cfg){ window.__msalCfg = cfg; this.active = null; }
    async initialize(){}
    async handleRedirectPromise(){ return null; }
    getAllAccounts(){ const u = localStorage.getItem('fake-msal-user'); return u ? [{username:u, name:u}] : []; }
    getActiveAccount(){ return this.active; }
    setActiveAccount(a){ this.active = a; }
    async loginRedirect(o){ window.__loginReq = o; localStorage.setItem('fake-msal-user', localStorage.getItem('fake-next-user') || 'pepe@empresa.es'); location.reload(); }
    async acquireTokenSilent(){ if(localStorage.getItem('fake-msal-expired')) throw new InteractionRequiredAuthError('interaction_required'); return {accessToken:'tok:' + localStorage.getItem('fake-msal-user')}; }
    async clearCache(){ localStorage.removeItem('fake-msal-user'); }
  }
  return {PublicClientApplication, InteractionRequiredAuthError};
})();`;

/* ---------- OneDrive simulado: un disco por usuario (según el token) ---------- */
const discos = {};   // usuario -> Map(ruta -> {tipo:'carpeta'} | {tipo:'archivo', datos:Buffer, etag})
const disco = u => discos[u] || (discos[u] = new Map([['', {tipo:'carpeta'}]]));
let etagN = 0, sesiones = {}, llamadasGraph = 0;
const cors = {'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'*', 'Access-Control-Allow-Methods':'GET,PUT,POST,DELETE,OPTIONS', 'Access-Control-Expose-Headers':'*'};
const json = (route, st, obj) => route.fulfill({status:st, headers:Object.assign({'Content-Type':'application/json'}, cors), body:JSON.stringify(obj)});
const padre = r => r.split('/').slice(0, -1).join('/');
function item(d, ruta, u){ const x = d.get(ruta); return {id:ruta, name:ruta.split('/').pop(), size:x.datos ? x.datos.length : 0, eTag:x.etag, ...(x.tipo === 'archivo' ? {file:{}, '@microsoft.graph.downloadUrl':'https://dl.fake/' + encodeURIComponent(u) + '/' + encodeURIComponent(ruta)} : {folder:{}})}; }
function guardar(d, ruta, datos, conflicto, ifMatch){
  const x = d.get(ruta);
  if(!d.has(padre(ruta))) return [404, {error:{code:'itemNotFound'}}];
  if(ifMatch && !x) return [404, {error:{code:'itemNotFound'}}];
  if(ifMatch && x.etag !== ifMatch) return [412, {error:{code:'resourceModified'}}];
  if(x && conflicto === 'fail') return [409, {error:{code:'nameAlreadyExists'}}];
  d.set(ruta, {tipo:'archivo', datos, etag:'"{E' + (++etagN) + '},1"'});
  return [x ? 200 : 201, null];
}
async function graph(route){
  const q = route.request(), m = q.method();
  if(m === 'OPTIONS') return route.fulfill({status:204, headers:cors});
  llamadasGraph++;
  const auth = q.headers()['authorization'] || '';
  if(!auth.startsWith('Bearer tok:')) return json(route, 401, {error:{code:'InvalidAuthenticationToken'}});
  const u = auth.slice('Bearer tok:'.length), d = disco(u);
  const url = new URL(q.url());
  let p = url.pathname.replace('/v1.0/me/drive/root', '');
  // /me/drive/root/children  o  /me/drive/root:/a/b:/children
  let accion = '', ruta = '';
  if(p === '/children') accion = 'children';
  else {
    const mm = /^:\/(.*?):(\/(content|createUploadSession|children))?$/.exec(p);
    if(!mm) return json(route, 400, {error:{code:'badRequest', p}});
    ruta = mm[1].split('/').map(decodeURIComponent).join('/'); accion = mm[3] || '';
  }
  if(accion === '' && m === 'GET'){ if(!d.has(ruta)) return json(route, 404, {error:{code:'itemNotFound'}}); return json(route, 200, item(d, ruta, u)); }
  if(accion === 'children' && m === 'POST'){
    const b = JSON.parse(q.postData()); const r2 = (ruta ? ruta + '/' : '') + b.name;
    if(!d.has(ruta)) return json(route, 404, {error:{code:'itemNotFound'}});
    if(d.has(r2)) return json(route, 409, {error:{code:'nameAlreadyExists'}});
    d.set(r2, {tipo:'carpeta', etag:'"{C' + (++etagN) + '},1"'}); return json(route, 201, item(d, r2, u));
  }
  if(accion === 'content' && m === 'PUT'){
    const [st, err] = guardar(d, ruta, q.postDataBuffer() || Buffer.alloc(0), url.searchParams.get('@microsoft.graph.conflictBehavior') || 'replace', q.headers()['if-match']);
    return json(route, st, err || item(d, ruta, u));
  }
  if(accion === 'createUploadSession' && m === 'POST'){
    const b = JSON.parse(q.postData()); const id = 's' + (++etagN);
    sesiones[id] = {u, ruta, partes:[], conflicto:b.item['@microsoft.graph.conflictBehavior'], ifMatch:q.headers()['if-match']};
    return json(route, 200, {uploadUrl:'https://upload.fake/' + id});
  }
  return json(route, 400, {error:{code:'noImplementado', m, p}});
}
async function subidaPorTrozos(route){
  const q = route.request();
  if(q.method() === 'OPTIONS') return route.fulfill({status:204, headers:cors});
  if(q.headers()['authorization']) return json(route, 400, {error:'no debe llevar token'});
  const s = sesiones[new URL(q.url()).pathname.slice(1)];
  if(q.method() === 'DELETE') return route.fulfill({status:204, headers:cors});
  const [, ini, fin, total] = /bytes (\d+)-(\d+)\/(\d+)/.exec(q.headers()['content-range']).map(Number);
  s.partes.push(q.postDataBuffer()); s.trozos = (s.trozos || 0) + 1;
  if(fin + 1 < total) return json(route, 202, {nextExpectedRanges:[(fin + 1) + '-']});
  const d = disco(s.u), datos = Buffer.concat(s.partes);
  const [st, err] = guardar(d, s.ruta, datos, s.conflicto, s.ifMatch);
  global.ultimaSesion = s;
  return json(route, st, err || item(d, s.ruta, s.u));
}
async function descarga(route){
  const q = route.request();
  if(q.method() === 'OPTIONS') return route.fulfill({status:204, headers:cors});
  const [, u, r] = new URL(q.url()).pathname.split('/').map(decodeURIComponent);
  const x = disco(u).get(r);
  return x ? route.fulfill({status:200, headers:Object.assign({'Content-Type':'application/octet-stream'}, cors), body:x.datos}) : route.fulfill({status:404, headers:cors});
}

/* ---------- GitHub simulado (repositorio de datos de antes) ---------- */
const repo = new Map(); let shaN = 0;
const ghPut = (r, buf) => repo.set(r, {datos:buf, sha:'sha' + (++shaN)});
async function github(route){
  const q = route.request(), m = q.method();
  if(m === 'OPTIONS') return route.fulfill({status:204, headers:cors});
  const url = new URL(q.url());
  const p = url.pathname.replace(/^\/repos\/yo\/datos/, '');
  if(p === '') return json(route, 200, {private:true});
  const r = decodeURIComponent(p.replace(/^\/contents\//, ''));
  if(m === 'GET'){ const x = repo.get(r); if(!x) return json(route, 404, {}); return json(route, 200, {sha:x.sha, size:x.datos.length, encoding:'base64', content:x.datos.toString('base64')}); }
  if(m === 'PUT'){ const b = JSON.parse(q.postData()); const x = repo.get(r);
    if(x && b.sha !== x.sha) return json(route, x && !b.sha ? 422 : 409, {}); ghPut(r, Buffer.from(b.content, 'base64')); return json(route, 201, {content:{sha:repo.get(r).sha}}); }
  return json(route, 400, {});
}

async function abrir(browser, {usuario, clientId = 'cid-prueba', movil = false, antes} = {}){
  const ctx = await browser.newContext(movil ? {viewport:{width:390, height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2} : {viewport:{width:1280, height:860}});
  await ctx.route('https://cdn.jsdelivr.net/**', r => r.fulfill({status:200, contentType:'text/javascript', body:MSAL_FALSO}));
  await ctx.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({status:200, contentType:'text/javascript', body:'window.pdfjsLib={GlobalWorkerOptions:{}};'}));
  await ctx.route('https://graph.microsoft.com/**', graph);
  await ctx.route('https://upload.fake/**', subidaPorTrozos);
  await ctx.route('https://dl.fake/**', descarga);
  await ctx.route('https://api.github.com/**', github);
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({status:200, body:''}));
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', e => errores.push(e.message));
  page.on('dialog', d => { page.__dialogos = (page.__dialogos || []).concat(d.message()); d.accept(); });
  await page.addInitScript(([cid, u, antes]) => {
    if(!sessionStorage.getItem('iniciado')){
      sessionStorage.setItem('iniciado', '1');
      if(cid) localStorage.setItem('od:vs-od-client', cid);
      if(u) localStorage.setItem('fake-msal-user', u);
      if(antes) for(const k in antes) localStorage.setItem(k, antes[k]);
    }
  }, [clientId, usuario, antes]);
  await page.goto('http://localhost:' + PUERTO + '/');
  await page.waitForTimeout(600);
  page.errores = errores;
  return page;
}
const evalua = (page, fn, arg) => page.evaluate(fn, arg);
const esperaEstado = async (page, est, ms = 8000) => { const t0 = Date.now(); while(Date.now() - t0 < ms){ const s = await page.evaluate(() => ghStatus); if(est.includes(s)) return s; await page.waitForTimeout(150); } return page.evaluate(() => ghStatus); };
const archivo = (u, r) => { const x = disco(u).get('Seguimiento_obra/' + r); return x && x.datos; };

(async () => {
  const browser = await chromium.launch(process.env.CHROME ? {executablePath:process.env.CHROME} : {channel:'chrome'});
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  console.log('1. Primer uso: sin sesión, la app funciona en local y ofrece conectar');
  const A = await abrir(browser, {antes:{'via-seguimiento-v3':'{"no":"tocar"}', 'vs-gh-token':'token-de-la-version-anterior'}});
  ok((await A.textContent('#topright')).includes('Sin nube'), 'barra superior: «Sin nube»');
  ok(await evalua(A, () => NUBE.tipo === 'onedrive' && !GH.on), 'por defecto OneDrive, sin conectar');
  await A.click('#topright .ghpill');
  ok(await A.isVisible('text=Entrar con Microsoft'), 'Ajustes → Sincronización ofrece «Entrar con Microsoft»');
  await A.screenshot({path:CAPTURAS + '/01-ajustes-sin-sesion.png'});

  console.log('2. Entrar con Microsoft (redirección simulada) y primera subida');
  await A.click('text=Entrar con Microsoft');
  await A.waitForLoadState('load'); await A.waitForTimeout(900);
  ok(await evalua(A, () => OD.usuario()) === 'pepe@empresa.es', 'vuelve con la sesión iniciada');
  ok(await A.isVisible('text=pepe@empresa.es'), 'al volver se reabre Ajustes con la cuenta');
  const cfg = await evalua(A, () => window.__msalCfg);
  ok(cfg.auth.redirectUri === 'http://localhost:' + PUERTO + '/' && cfg.auth.clientId === 'cid-prueba', 'MSAL con el ID de cliente y la dirección de redirección correctos');
  await A.screenshot({path:CAPTURAS + '/02-ajustes-con-sesion.png'});
  await A.click('.modal-f .btn.red');   // Guardar y sincronizar
  await evalua(A, () => { state.proyectos[0].nombre = 'Obra de prueba'; save(); });
  ok(await esperaEstado(A, ['ok']) === 'ok', 'sincronizado');
  ok(!!archivo('pepe@empresa.es', 'proyecto.json'), 'proyecto.json creado en Seguimiento_obra/ (con la carpeta creada)');
  ok(JSON.parse(archivo('pepe@empresa.es', 'proyecto.json')).proyectos[0].nombre === 'Obra de prueba', 'con el contenido');

  console.log('3. Fotos y documentos (uno de 9 MB, por trozos)');
  await evalua(A, async (png) => {
    state.proyectos[0].fotoPrueba = png;
    const pdf = new Blob([new Uint8Array(9 * 1024 * 1024).fill(37)], {type:'application/pdf'});
    const peq = new Blob(['hola'], {type:'text/plain'});
    await docGuardarLocal('hashgrande', pdf); await docGuardarLocal('hashpeq', peq);
    state.proyectos[0].documentos = (state.proyectos[0].documentos || []).concat([
      {id:'d1', nombre:'Plano grande', archivo:{hash:'hashgrande', mime:'application/pdf', nombre:'plano.pdf', ext:'pdf', dispositivo:ghDevice()}},
      {id:'d2', nombre:'Nota', archivo:{hash:'hashpeq', mime:'text/plain', nombre:'nota.txt', ext:'txt', dispositivo:ghDevice()}}]);
    save();
  }, PNG);
  ok(await esperaEstado(A, ['ok'], 15000) === 'ok', 'sincronizado');
  const pj = JSON.parse(archivo('pepe@empresa.es', 'proyecto.json'));
  ok(/^##foto:/.test(pj.proyectos[0].fotoPrueba), 'la foto va aparte (referencia ##foto)');
  ok(!!archivo('pepe@empresa.es', 'fotos/' + pj.proyectos[0].fotoPrueba.slice(7) + '.jpg'), 'fotos/<id>.jpg subida');
  ok((archivo('pepe@empresa.es', 'documentos/hashgrande.pdf') || []).length === 9 * 1024 * 1024, 'PDF de 9 MB subido entero');
  ok(global.ultimaSesion && global.ultimaSesion.trozos === 3, 'subido en 3 trozos (sesión de subida)');
  ok(String(archivo('pepe@empresa.es', 'documentos/hashpeq.txt')) === 'hola', 'documento pequeño subido');

  console.log('4. Otro dispositivo (móvil) con la misma cuenta ve lo mismo');
  const M = await abrir(browser, {usuario:'pepe@empresa.es', movil:true});
  ok(await esperaEstado(M, ['ok']) === 'ok', 'el móvil sincroniza al abrir');
  ok(await evalua(M, () => state.proyectos[0].nombre) === 'Obra de prueba', 'tiene el proyecto');
  ok(await evalua(M, () => /^data:image\/jpeg;base64,/.test(state.proyectos[0].fotoPrueba)), 'la foto ha bajado');
  ok(await evalua(M, async () => (await docObtener(state.proyectos[0].documentos.find(d => d.id === 'd2'))).text()) === 'hola', 'el documento se abre en el móvil');
  ok(await evalua(M, async () => (await docObtener(state.proyectos[0].documentos.find(d => d.id === 'd1'))).size) === 9 * 1024 * 1024, 'el PDF grande también');
  await M.screenshot({path:CAPTURAS + '/03-movil.png'});
  await M.click('#topright .ghpill'); await M.waitForTimeout(200);
  await M.screenshot({path:CAPTURAS + '/04-movil-ajustes.png'});
  await M.click('.modal-f .btn:not(.red)');

  console.log('5. Cambios en los dos a la vez → conflicto, no se pisa nada');
  await evalua(M, () => { state.proyectos[0].nombre = 'Cambio en el móvil'; save(); });
  ok(await esperaEstado(M, ['ok']) === 'ok', 'el móvil sube su cambio');
  await evalua(A, () => { state.proyectos[0].nombre = 'Cambio en el PC'; save(); });
  ok(await esperaEstado(A, ['conflict']) === 'conflict', 'el PC detecta el conflicto (eTag)');
  ok(JSON.parse(archivo('pepe@empresa.es', 'proyecto.json')).proyectos[0].nombre === 'Cambio en el móvil', 'la nube conserva lo del móvil hasta que se elija');
  await A.click('text=Subir la de este dispositivo');
  ok(await esperaEstado(A, ['ok']) === 'ok', 'al elegir, se sube');
  ok(JSON.parse(archivo('pepe@empresa.es', 'proyecto.json')).proyectos[0].nombre === 'Cambio en el PC', 'queda lo elegido');

  console.log('6. Otra persona: su propio OneDrive, sin ver lo de la primera');
  const B = await abrir(browser, {usuario:'ana@empresa.es'});
  ok(await esperaEstado(B, ['never', 'dirty', 'ok']) !== 'error', 'entra sin errores');
  ok(await evalua(B, () => state.proyectos[0].nombre !== 'Cambio en el PC'), 'no ve los datos de pepe');
  await evalua(B, () => { state.proyectos[0].nombre = 'Obra de Ana'; save(); });
  ok(await esperaEstado(B, ['ok']) === 'ok', 'sincroniza');
  ok(JSON.parse(archivo('ana@empresa.es', 'proyecto.json')).proyectos[0].nombre === 'Obra de Ana' && JSON.parse(archivo('pepe@empresa.es', 'proyecto.json')).proyectos[0].nombre === 'Cambio en el PC', 'cada uno en su disco');

  console.log('7. Sesión caducada: avisa y no pierde cambios');
  await evalua(A, () => { localStorage.setItem('fake-msal-expired', '1'); state.proyectos[0].nombre = 'Sin sesión'; save(); });
  ok(await esperaEstado(A, ['login']) === 'login', 'estado «Entrar de nuevo»');
  ok((await A.textContent('#topright')).includes('Entrar de nuevo'), 'se ve en la barra superior');
  await evalua(A, () => { localStorage.removeItem('fake-msal-expired'); });
  await A.click('#topright .iconbtn');
  ok(await esperaEstado(A, ['ok']) === 'ok', 'al volver a tener sesión, sube lo pendiente');
  ok(JSON.parse(archivo('pepe@empresa.es', 'proyecto.json')).proyectos[0].nombre === 'Sin sesión', 'el cambio hecho sin sesión ha llegado');

  console.log('8. Archivar y recuperar un proyecto en OneDrive');
  const arch = await evalua(A, async () => {
    const pr = state.proyectos[0]; pr.finalizado = true;
    await archivarEjecutar(pr, false, () => {});
    return {id:pr.id, lista:(state.archivados || []).map(a => a.enRepo)};
  });
  ok(!!archivo('pepe@empresa.es', 'archivo/' + arch.id + '.json'), 'archivo/<id>.json guardado en OneDrive');
  const pq = await evalua(A, async id => { const p = await ghBajarArchivo(id); return {n:p.proyecto.nombre, foto:/^data:image/.test(p.proyecto.fotoPrueba || '')}; }, arch.id);
  ok(pq.n === 'Sin sesión' && pq.foto, 'se baja de nuevo con su foto');

  console.log('9. La versión anterior no se toca (mismo navegador)');
  ok(await evalua(A, () => localStorage.getItem('via-seguimiento-v3')) === '{"no":"tocar"}', 'sus datos siguen igual');
  ok(await evalua(A, () => localStorage.getItem('vs-gh-token')) === 'token-de-la-version-anterior', 'su token sigue igual');
  ok(await evalua(A, () => Object.keys(localStorage).filter(k => /^(vs-|via-)/.test(k)).sort().join(',')) === 'via-seguimiento-v3,vs-gh-token', 'esta versión solo escribe claves «od:…»');

  console.log('10. Paso de GitHub a OneDrive');
  const dataGH = {proyectos:[{id:'p1', nombre:'Obra en GitHub', foto:'##foto:f1', documentos:[{id:'dg', nombre:'Acta', archivo:{hash:'hgh', mime:'text/plain', ext:'txt', nombre:'acta.txt'}}]}], proyectoActivo:'p1', elementos:[], campos:[], elementTypes:[], archivados:[{id:'pa', nombre:'Obra vieja', enRepo:true}], __rev:111, __device:'xx'};
  ghPut('proyecto.json', Buffer.from(JSON.stringify(dataGH)));
  ghPut('fotos/f1.jpg', Buffer.from(PNG.split(',')[1], 'base64'));
  ghPut('documentos/hgh.txt', Buffer.from('acta de replanteo'));
  ghPut('documentos/hviejo.txt', Buffer.from('doc archivado'));
  ghPut('archivo/pa.json', Buffer.from(JSON.stringify({formato:'x', proyecto:{id:'pa', nombre:'Obra vieja', foto:'##foto:f1', documentos:[{id:'dv', nombre:'Viejo', archivo:{hash:'hviejo', mime:'text/plain', ext:'txt'}}]}, elementos:[]})));
  const G = await abrir(browser, {usuario:'luis@empresa.es', antes:{'od:vs-nube':'github', 'od:vs-gh-token':'t', 'od:vs-gh-repo':'yo/datos'}});
  ok(await esperaEstado(G, ['ok']) === 'ok', 'con GitHub (alternativa) baja los datos');
  ok(await evalua(G, () => state.proyectos[0].nombre) === 'Obra en GitHub', 'tiene el proyecto de GitHub');
  await G.click('#topright .ghpill'); await G.click('text=GitHub (alternativa)');
  await G.screenshot({path:CAPTURAS + '/05-pasar-a-onedrive.png'});
  await G.click('text=Pasar mis datos de GitHub a OneDrive');
  await G.waitForTimeout(400);
  for(let i = 0; i < 40 && !(G.__dialogos || []).some(m => /^Hecho|^No se pudo/.test(m)); i++) await G.waitForTimeout(250);
  const dlg = (G.__dialogos || []).join(' | ');
  ok(/Hecho/.test(dlg), 'termina sin errores (' + dlg.slice(0, 140) + ')');
  ok(await evalua(G, () => NUBE.tipo) === 'onedrive', 'el dispositivo pasa a OneDrive');
  const pl = JSON.parse(archivo('luis@empresa.es', 'proyecto.json') || '{}');
  ok(pl.proyectos && pl.proyectos[0].nombre === 'Obra en GitHub', 'proyecto.json en OneDrive');
  ok(/^##foto:/.test(pl.proyectos[0].foto) && !!archivo('luis@empresa.es', 'fotos/' + pl.proyectos[0].foto.slice(7) + '.jpg'), 'foto copiada');
  ok(String(archivo('luis@empresa.es', 'documentos/hgh.txt')) === 'acta de replanteo', 'documento copiado');
  ok(!!archivo('luis@empresa.es', 'archivo/pa.json') && String(archivo('luis@empresa.es', 'documentos/hviejo.txt')) === 'doc archivado', 'proyecto archivado y su documento copiados');
  ok(repo.get('proyecto.json').sha === 'sha1', 'el repositorio de GitHub no se ha modificado');

  const errs = [A, M, B, G].flatMap(p => p.errores);
  ok(errs.length === 0, 'sin errores de JavaScript' + (errs.length ? ': ' + errs.join(' / ') : ''));
  console.log('Llamadas a Graph: ' + llamadasGraph + ' · capturas en ' + CAPTURAS);
  await browser.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
