const fs = require('fs'), path = require('path'), crypto = require('crypto'), { promisify } = require('util');
const express = require('express'), QR = require('qrcode');
const { conectar } = require('./db'), D = require('./datos'), P = require('./publica'), { Aviso } = D;
const scrypt = promisify(crypto.scrypt), DIA = 86400000;
const huella = t => crypto.createHash('sha256').update(t).digest('hex');

const cifrar = async c => { const sal = crypto.randomBytes(16), h = await scrypt(c, sal, 64); return sal.toString('hex') + ':' + h.toString('hex'); };
const comprobar = async (c, g) => { const [s, h] = g.split(':'); return crypto.timingSafeEqual(await scrypt(c, Buffer.from(s, 'hex'), 64), Buffer.from(h, 'hex')); };

// Límite de intentos por ventana de tiempo, en memoria.
function limite() {
  const m = new Map(); setInterval(() => { const t = Date.now(); for (const [k, v] of m) if (v.fin < t) m.delete(k); }, 60000).unref();
  return (clave, max, minutos) => { const t = Date.now(); let v = m.get(clave); if (!v || v.fin < t) m.set(clave, v = { n: 0, fin: t + minutos * 60000 }); if (++v.n > max) throw new Aviso('Demasiados intentos. Espera unos minutos y vuelve a probar.', 429); };
}

async function crear(env = process.env) {
  const db = await conectar(env), correo = require('./correo')(env), tope = limite(), app = express();
  const URL_BASE = (env.APP_URL || 'http://localhost:' + (env.PORT || 3000)).replace(/\/+$/, ''), segura = URL_BASE.startsWith('https:');
  const q = async (sql, v) => (await db.execute(sql, v))[0];
  const FALSA = await cifrar(crypto.randomBytes(16).toString('hex'));
  const publicar = async (a, on) => {
    if (on && !a.slug) {
      const s = a.nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'app';
      for (let i = 0; ; i++) try { await q('UPDATE apps SET slug=? WHERE id=? AND slug IS NULL', [i ? s + '-' + (i < 5 ? i + 1 : crypto.randomBytes(3).toString('hex')) : s, a.id]); break; } catch (e) { if (e.code !== 'ER_DUP_ENTRY' || i > 9) throw e; }
    }
    await q('UPDATE apps SET publicada=? WHERE id=?', [on ? 1 : 0, a.id]);
  };
  const cobro = require('./cobro')(env, q, URL_BASE, publicar), legal = require('./legal')(env, cobro);
  const inicio = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace('<html lang="es">', `<html lang="es" data-api${legal ? ' data-legal' : ''}>`);
  if (!inicio.includes('data-api')) throw Error('index.html ha cambiado: no se puede activar el servidor.');

  app.disable('x-powered-by'); app.set('trust proxy', 1);
  // Con INVITACION puesta, solo se crean cuentas desde el enlace /?i=CODIGO y los buscadores no guardan la web.
  const invita = (env.INVITACION || '').trim(), sinWww = new URL(URL_BASE).host;
  app.use((req, res, sig) => {
    if (req.get('host') === 'www.' + sinWww) return res.redirect(308, URL_BASE + req.originalUrl);
    if (invita) res.set('X-Robots-Tag', 'noindex');
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" });
    if (segura) res.set('Strict-Transport-Security', 'max-age=31536000');
    // Las peticiones que cambian algo solo se aceptan desde nuestra propia web.
    if (!['GET', 'HEAD'].includes(req.method)) {
      const o = req.get('origin'); let ok = true; if (o) try { ok = new URL(o).host === req.get('host'); } catch { ok = false; }
      if (!ok || req.get('sec-fetch-site') === 'cross-site') return res.status(403).json({ error: 'Petición no permitida.' });
      if (req.method !== 'DELETE' && !req.is('application/json')) return res.status(415).json({ error: 'Formato no admitido.' });
    }
    sig();
  });
  app.use('/estatico', express.static(path.join(__dirname, 'estatico'), { maxAge: '1h' }));

  // ---------- Cuentas ----------
  const api = express.Router(), grande = express.json({ limit: '8mb' }), corto = express.json({ limit: '30kb' });
  api.use((req, res, sig) => { res.set('Cache-Control', 'no-store'); sig(); });
  const cookie = req => /(?:^|;\s*)sesion=([a-f0-9]{64})(?:;|$)/.exec(req.get('cookie') || '')?.[1];
  const opc = { httpOnly: true, sameSite: 'lax', secure: segura, path: '/' };
  const abrir = async (res, id) => { const f = crypto.randomBytes(32).toString('hex'); await q('INSERT INTO sesiones VALUES (?,?,?)', [huella(f), id, Date.now() + 30 * DIA]); res.cookie('sesion', f, { ...opc, maxAge: 30 * DIA }); };
  const quien = async req => { const f = cookie(req); return f ? (await q('SELECT c.id,c.email FROM sesiones s JOIN cuentas c ON c.id=s.cuenta_id WHERE s.ficha=? AND s.caduca>?', [huella(f), Date.now()]))[0] : null; };
  const dentro = async (req, res, sig) => { req.u = await quien(req); if (!req.u) throw new Aviso('Entra en tu cuenta para continuar.', 401); sig(); };
  const correoDe = b => { const e = D.txt(b?.email, 190).toLowerCase(); if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(e)) throw new Aviso('Escribe un correo válido.'); return e; };
  const claveDe = b => { const c = b?.password; if (typeof c !== 'string' || c.length < 10) throw new Aviso('La contraseña debe tener al menos 10 caracteres.'); if (c.length > 200) throw new Aviso('La contraseña es demasiado larga.'); return c; };

  api.post('/register', corto, async (req, res) => {
    const email = correoDe(req.body), clave = claveDe(req.body); tope('alta' + req.ip, 10, 60);
    if (invita && huella(D.txt(req.body.invitacion, 100)) !== huella(invita)) throw new Aviso('Todavía estamos en pruebas y solo se entra con invitación. Tu app queda guardada en este navegador.', 403);
    let r; try { r = await q('INSERT INTO cuentas (email,clave) VALUES (?,?)', [email, await cifrar(clave)]); } catch (e) { if (e.code === 'ER_DUP_ENTRY') throw new Aviso('Ya hay una cuenta con ese correo. Prueba a entrar.', 409); throw e; }
    await abrir(res, r.insertId); res.json({ email });
  });
  api.post('/login', corto, async (req, res) => {
    const email = correoDe(req.body), c = typeof req.body.password === 'string' ? req.body.password.slice(0, 200) : '';
    tope('in' + req.ip, 40, 15); tope('in' + req.ip + email, 8, 15);
    const u = (await q('SELECT id,clave FROM cuentas WHERE email=?', [email]))[0], ok = await comprobar(c, u?.clave || FALSA);
    if (!u || !ok) throw new Aviso('El correo o la contraseña no son correctos.', 400);
    await abrir(res, u.id); res.json({ email });
  });
  api.post('/logout', async (req, res) => { const f = cookie(req); if (f) await q('DELETE FROM sesiones WHERE ficha=?', [huella(f)]); res.clearCookie('sesion', opc); res.json({}); });
  api.get('/me', async (req, res) => { const u = await quien(req); res.json(u ? { email: u.email } : {}); });
  api.delete('/me', dentro, async (req, res) => { for (const a of await q('SELECT id FROM apps WHERE cuenta_id=?', [req.u.id])) await cobro.cerrar(a.id); await q('DELETE FROM cuentas WHERE id=?', [req.u.id]); res.clearCookie('sesion', opc); res.json({}); });
  api.post('/olvide', corto, async (req, res) => {
    const email = correoDe(req.body); if (!correo.activo) throw new Aviso('Recuperar la contraseña por correo todavía no está activado.', 503);
    tope('olv' + req.ip, 10, 60); tope('olv' + email, 3, 60);
    const u = (await q('SELECT id FROM cuentas WHERE email=?', [email]))[0];
    if (u) { const f = crypto.randomBytes(32).toString('hex'); await q('DELETE FROM recuperaciones WHERE cuenta_id=?', [u.id]); await q('INSERT INTO recuperaciones VALUES (?,?,?)', [huella(f), u.id, Date.now() + 3600000]); correo.enviar(email, 'Cambia tu contraseña', `Has pedido cambiar tu contraseña. Entra aquí antes de una hora:\n\n${URL_BASE}/clave#${f}\n\nSi no has sido tú, no hagas nada.`); }
    res.json({});
  });
  api.post('/restablecer', corto, async (req, res) => {
    const clave = claveDe(req.body), f = D.txt(req.body.ficha, 64); tope('res' + req.ip, 20, 60);
    const r = (await q('SELECT cuenta_id FROM recuperaciones WHERE ficha=? AND caduca>?', [huella(f), Date.now()]))[0];
    if (!r || !(await q('DELETE FROM recuperaciones WHERE ficha=?', [huella(f)])).affectedRows) throw new Aviso('Este enlace ha caducado. Pide otro.');
    await q('UPDATE cuentas SET clave=? WHERE id=?', [await cifrar(clave), r.cuenta_id]); await q('DELETE FROM sesiones WHERE cuenta_id=?', [r.cuenta_id]); res.json({});
  });

  // ---------- Apps del negocio ----------
  const mia = async req => { const a = /^\d{1,9}$/.test(req.params.id) && (await q('SELECT * FROM apps WHERE id=? AND cuenta_id=?', [req.params.id, req.u.id]))[0]; if (!a) throw new Aviso('No encontramos esa app.', 404); return a; };
  api.get('/apps', dentro, async (req, res) => res.json((await q("SELECT a.id,a.nombre,a.color,a.slug,a.publicada,(SELECT COUNT(*) FROM solicitudes s WHERE s.app_id=a.id AND s.estado='nueva') nuevas,p.estado pago,p.suscripcion,p.fin FROM apps a LEFT JOIN pagos p ON p.app_id=a.id WHERE a.cuenta_id=? ORDER BY a.cambiada DESC,a.id DESC", [req.u.id])).map(a => ({ id: a.id, name: a.nombre, color: a.color, slug: a.slug, published: !!a.publicada, nuevas: Number(a.nuevas), pago: a.pago || '', alta: !!a.suscripcion, fin: !!a.fin }))));
  api.post('/apps', dentro, grande, async (req, res) => {
    const d = D.limpiar(req.body?.data); if ((await q('SELECT COUNT(*) n FROM apps WHERE cuenta_id=?', [req.u.id]))[0].n >= 20) throw new Aviso('Has llegado al máximo de 20 apps. Borra alguna para crear otra.');
    res.json({ id: (await q('INSERT INTO apps (cuenta_id,nombre,color,datos) VALUES (?,?,?,?)', [req.u.id, d.name, d.color, JSON.stringify(d)])).insertId });
  });
  api.get('/apps/:id', dentro, async (req, res) => { const a = await mia(req); res.json({ id: a.id, data: JSON.parse(a.datos) }); });
  api.put('/apps/:id', dentro, grande, async (req, res) => { const a = await mia(req), d = D.limpiar(req.body?.data); await q('UPDATE apps SET nombre=?,color=?,datos=? WHERE id=?', [d.name, d.color, JSON.stringify(d), a.id]); res.json({ id: a.id }); });
  api.delete('/apps/:id', dentro, async (req, res) => { const a = await mia(req); await cobro.cerrar(a.id); await q('DELETE FROM apps WHERE id=?', [a.id]); res.json({}); });
  api.post('/apps/:id/publicar', dentro, corto, async (req, res) => {
    const a = await mia(req), on = req.body?.on ? 1 : 0; if (on && !a.publicada && !await cobro.puede(a.id)) throw new Aviso('Falta el pago para publicar esta app.', 402);
    await publicar(a, on); res.json({ published: !!on });
  });
  api.post('/apps/:id/pagar', dentro, corto, async (req, res) => { const a = await mia(req); tope('pag' + req.u.id, 20, 10); res.json(await cobro.pagar(a, req.u.email)); });
  api.post('/apps/:id/portal', dentro, corto, async (req, res) => { const a = await mia(req); tope('pag' + req.u.id, 20, 10); res.json(await cobro.portal(a)); });
  api.post('/pagos/confirmar', dentro, corto, async (req, res) => { tope('pag' + req.u.id, 20, 10); res.json(await cobro.confirmar(D.txt(req.body?.sesion, 220), async id => !!(await q('SELECT id FROM apps WHERE id=? AND cuenta_id=?', [id, req.u.id]))[0])); });
  api.get('/apps/:id/qr.png', dentro, async (req, res) => { const a = await mia(req); if (!a.slug) throw new Aviso('Publica la app para tener su código QR.', 404); res.type('png').send(await QR.toBuffer(`${URL_BASE}/a/${a.slug}`, { width: 800, margin: 2, errorCorrectionLevel: 'M' })); });
  api.get('/apps/:id/solicitudes', dentro, async (req, res) => { const a = await mia(req); res.json(await q("SELECT id,tipo kind,dia day,hora hour,nombre name,telefono phone,detalle detail,estado status FROM solicitudes WHERE app_id=? ORDER BY estado<>'nueva', IF(estado='nueva',COALESCE(dia,'0000'),''), IF(estado='nueva',hora,''), id DESC LIMIT 300", [a.id])); });
  api.put('/solicitudes/:id', dentro, corto, async (req, res) => {
    const e = req.body?.status; if (!['hecha', 'cancelada'].includes(e) || !/^\d{1,9}$/.test(req.params.id)) throw new Aviso('Ese cambio no es posible.');
    const r = await q("UPDATE solicitudes s JOIN apps a ON a.id=s.app_id SET s.estado=? WHERE s.id=? AND a.cuenta_id=? AND s.estado='nueva'", [e, req.params.id, req.u.id]);
    if (!r.affectedRows) throw new Aviso('Esa solicitud ya estaba atendida o no existe.', 404); res.json({});
  });
  api.use((req, res) => res.status(404).json({ error: 'No existe.' })); app.use('/api', api);

  // ---------- App pública ----------
  const publica = async (req, res, sig) => {
    const a = /^[a-z0-9-]{1,80}$/.test(req.params.slug) && (await q('SELECT a.id,a.slug,a.datos,UNIX_TIMESTAMP(a.cambiada) v,c.email FROM apps a JOIN cuentas c ON c.id=a.cuenta_id WHERE a.slug=? AND a.publicada=1', [req.params.slug]))[0];
    if (!a) return req.method === 'GET' ? res.status(404).send(P.tarjeta('Esta app no está disponible', '<p>Puede que el negocio la haya retirado o que el enlace no sea correcto.</p>')) : res.status(404).json({ error: 'Esta app ya no está disponible.' });
    req.a = a; req.d = JSON.parse(a.datos); sig();
  };
  const verImagen = (res, u) => { const m = /^data:(image\/\w+);base64,(.+)$/.exec(u || ''); if (!m) return res.sendStatus(404); res.set('Cache-Control', 'public, max-age=86400').type(m[1]).send(Buffer.from(m[2], 'base64')); };
  const ocupadas = async (c, id) => { const m = {}; for (const r of (await c.execute("SELECT dia,hora,COUNT(*) n FROM solicitudes WHERE app_id=? AND tipo='cita' AND estado<>'cancelada' AND dia>=? GROUP BY dia,hora", [id, D.ahora().dia]))[0]) m[r.dia + r.hora] = Number(r.n); return m; };
  app.get('/a/:slug', publica, (req, res) => res.set('Cache-Control', 'no-cache').send(P.pagina(req.a, req.d)));
  app.get('/a/:slug/manifest.webmanifest', publica, (req, res) => res.type('application/manifest+json').send(JSON.stringify(P.manifiesto(req.a, req.d))));
  app.get('/a/:slug/icono', publica, (req, res) => res.type('svg').send(P.icono(req.d)));
  app.get('/a/:slug/logo', publica, (req, res) => verImagen(res, req.d.logo));
  app.get('/a/:slug/foto/:n', publica, (req, res) => verImagen(res, req.d.fotos[/^[0-6]$/.test(req.params.n) ? +req.params.n : -1]));
  app.get('/a/:slug/privacidad', publica, (req, res) => res.send(P.privacidad(req.a, req.d)));
  app.get('/a/:slug/agenda', publica, async (req, res) => { const m = req.d.fn.includes('reservas') ? await ocupadas(db, req.a.id) : null; res.set('Cache-Control', 'no-store').json(m ? D.agenda(req.d).map(x => ({ dia: x.dia, horas: x.horas.map(h => ({ hora: h, libre: (m[x.dia + h] || 0) < req.d.cap })) })) : []); });

  app.post('/a/:slug/solicitudes', corto, publica, async (req, res) => {
    const b = req.body || {}, d = req.d, a = req.a, cita = b.tipo === 'cita'; if (b.web) return res.json({ resumen: 'Recibido.' });
    if (!d.fn.includes(cita ? 'reservas' : 'pedidos')) throw new Aviso('Este negocio no admite eso ahora mismo.');
    const nombre = D.txt(b.nombre, 80), tel = D.txt(b.telefono, 30); if (!nombre) throw new Aviso('Escribe tu nombre.'); if (!D.telOk(tel)) throw new Aviso('Ese teléfono no parece correcto. Escribe algo como 600 555 012.');
    const lin = [];
    if (cita) {
      if (!d.fn.includes('pedidos') && d.sv.some(s => s[0])) { const s = Number.isInteger(b.servicio) ? d.sv[b.servicio] : null; if (!s?.[0]) throw new Aviso('Elige el servicio que quieres.'); lin.push(`${s[0]} (${D.precio(s[1])})`); }
      if (D.pidePersonas(d)) { const n = D.ent(b.personas, 1, 20, 0); if (!n) throw new Aviso('Indica cuántas personas sois.'); lin.push(n === 1 ? '1 persona' : n + ' personas'); }
      if (!D.agenda(d).some(x => x.dia === b.dia && x.horas.includes(b.hora))) throw new Aviso('Esa hora ya no está disponible. Elige otra.', 409);
    } else {
      let t = 0, duda = false, n = 0;
      for (const [i, k] of Object.entries(b.cesta && typeof b.cesta === 'object' ? b.cesta : {})) { const s = /^\d{1,3}$/.test(i) && d.sv[i]; if (k === 0) continue; if (!s || !s[0] || !Number.isInteger(k) || k < 1 || k > 50) throw new Aviso('Algún producto ha cambiado. Recarga la página y vuelve a elegir.'); const p = D.num(s[1]); if (Number.isNaN(p)) duda = true; else t += p * k; n++; lin.push(`${k} × ${s[0]} (${D.precio(s[1])})`); }
      if (!n) throw new Aviso('Añade algún producto.'); lin.push('Total: ' + D.euros(t) + (duda ? ' más lo que está por consultar' : ''));
    }
    D.datosCliente(d).forEach((c, i) => { const v = D.txt(b.extra?.[i], 120); if (v) lin.push(`${c[0]}: ${v}`); });
    tope('sol' + req.ip + '/' + a.id, 8, 10); tope('sol/' + a.id, 200, 60);
    const detalle = lin.join('\n'), c = await db.getConnection();
    try { // Se bloquea la app mientras se comprueba el hueco: dos clientes a la vez no pueden quedarse la misma hora.
      await c.beginTransaction();
      if (cita) { await c.execute('SELECT id FROM apps WHERE id=? FOR UPDATE', [a.id]); const [[r]] = await c.execute("SELECT COUNT(*) n FROM solicitudes WHERE app_id=? AND tipo='cita' AND dia=? AND hora=? AND estado<>'cancelada'", [a.id, b.dia, b.hora]); if (Number(r.n) >= d.cap) throw new Aviso('Esa hora se acaba de ocupar. Elige otra.', 409); }
      await c.execute('INSERT INTO solicitudes (app_id,tipo,dia,hora,nombre,telefono,detalle) VALUES (?,?,?,?,?,?,?)', [a.id, cita ? 'cita' : 'pedido', cita ? b.dia : null, cita ? b.hora : null, nombre, tel, detalle]); await c.commit();
    } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
    const cuando = cita ? new Date(b.dia + 'T12:00:00Z').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) + ', ' + b.hora : '';
    correo.enviar(a.email, `${cita ? 'Nueva reserva' : 'Nuevo pedido'} en ${d.name}`, [cuando, detalle, `${nombre}, ${tel}`, `Míralo en ${URL_BASE}/#mis-apps`].filter(Boolean).join('\n\n'));
    res.json({ resumen: [cuando, detalle].filter(Boolean).join('\n') });
  });

  // ---------- Avisos de Stripe ----------
  app.post('/stripe/aviso', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => { if (!Buffer.isBuffer(req.body)) throw new Aviso('Aviso vacío.'); await cobro.aviso(req.body, req.get('stripe-signature')); res.json({}); });

  // ---------- Páginas ----------
  app.get('/', (req, res) => res.set({ 'Cache-Control': 'no-cache', 'Content-Security-Policy': res.get('Content-Security-Policy').replace("script-src 'self'", "script-src 'self' 'unsafe-inline'") }).type('html').send(cobro.activo ? inicio.replace(' data-api', ` data-api data-cobro="${cobro.modo}" data-alta="${cobro.alta()}"`) : inicio));
  if (legal) app.get(['/aviso-legal', '/privacidad', '/condiciones'], (req, res) => res.send(legal[req.path.replace(/\//g, '').toLowerCase()]));
  app.get('/clave', (req, res) => res.set('Referrer-Policy', 'no-referrer').send(P.tarjeta('Cambia tu contraseña', '<form class="fin"><label>Contraseña nueva<input name="password" type="password" minlength="10" maxlength="200" autocomplete="new-password" required></label><p class="nota">Mínimo 10 caracteres.</p><p class="error" role="alert"></p><button class="cta">Guardar</button></form><script src="/estatico/clave.js" defer></script>')));
  app.use((req, res) => res.status(404).send(P.tarjeta('Esta página no existe', '<p><a href="/">Ir al inicio</a></p>')));
  app.use((e, req, res, sig) => {
    if (res.headersSent) return sig(e);
    if (e instanceof Aviso) return res.status(e.estado).json({ error: e.message });
    if (e.type === 'entity.too.large') return res.status(413).json({ error: 'Las imágenes pesan demasiado. Quita alguna.' });
    if (e.status >= 400 && e.status < 500) return res.status(e.status).json({ error: 'No se ha entendido la petición.' });
    console.error(req.method, req.route?.path || '', e.code || '', e.stack); res.status(500).json({ error: 'Algo ha fallado. Inténtalo de nuevo.' });
  });
  const barrer = () => Promise.all(['sesiones', 'recuperaciones'].map(t => q(`DELETE FROM ${t} WHERE caduca<?`, [Date.now()]))).catch(e => console.error('Limpieza:', e.code));
  barrer(); setInterval(barrer, 3600000).unref();
  return { app, db };
}
module.exports = { crear };
