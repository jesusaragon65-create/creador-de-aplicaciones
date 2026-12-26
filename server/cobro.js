// Cobro con Stripe: un pago al publicar y una cuota mensual con el primer mes incluido. Sin las dos claves, publicar es gratis.
// Los datos de la tarjeta nunca pasan por aquí: el cliente paga en la página de Stripe.
const crypto = require('crypto'), D = require('./datos'), { Aviso } = D;
const VIGENTE = ['trialing', 'active', 'past_due']; // past_due: ha fallado un cobro y Stripe lo está reintentando
const ALTA = 499, ALTA_NORMAL = 999, CUOTA = 2499;

module.exports = (env, q, URL_BASE, publicar) => {
  const clave = (env.STRIPE_CLAVE || '').trim(), secreto = (env.STRIPE_AVISOS || '').trim(), activo = /^(sk|rk)_/.test(clave) && secreto.startsWith('whsec_');
  if (!activo && (clave || secreto)) console.error('Cobro apagado: hacen falta STRIPE_CLAVE (sk_ o rk_) y STRIPE_AVISOS (whsec_).');
  const hasta = /^\d{4}-\d\d-\d\d$/.test(env.LANZAMIENTO_HASTA || '') ? env.LANZAMIENTO_HASTA : '';
  const alta = () => (hasta && D.ahora().dia > hasta ? ALTA_NORMAL : ALTA);
  const plano = (o, p = '', r = new URLSearchParams()) => { for (const [k, v] of Object.entries(o)) { const n = p ? `${p}[${k}]` : k; if (v && typeof v === 'object') plano(v, n, r); else if (v !== undefined && v !== null) r.append(n, v); } return r; };
  async function stripe(metodo, ruta, datos, repetir) {
    let r, j; try {
      r = await fetch((env.STRIPE_URL || 'https://api.stripe.com') + '/v1' + ruta, { method: metodo, signal: AbortSignal.timeout(15000), headers: { authorization: 'Bearer ' + clave, ...(datos ? { 'content-type': 'application/x-www-form-urlencoded' } : {}), ...(repetir ? { 'idempotency-key': repetir } : {}) }, body: datos ? plano(datos) : undefined });
      j = await r.json();
    } catch (e) { console.error('Stripe:', metodo, e.name); throw new Aviso('No hemos podido conectar con el sistema de pago. Inténtalo de nuevo.', 502); }
    if (!r.ok) { console.error('Stripe:', metodo, r.status, j.error?.code || j.error?.type || '', j.error?.param || ''); throw Object.assign(new Aviso('El sistema de pago no ha respondido bien. Inténtalo de nuevo.', 502), { stripe: r.status }); }
    return j;
  }
  const fila = async id => (await q('SELECT * FROM pagos WHERE app_id=?', [id]))[0];
  const vigente = p => !!p && VIGENTE.includes(p.estado);
  const nuestra = o => (o?.metadata?.sitio === URL_BASE && /^\d{1,9}$/.test(o.metadata.app || '') ? +o.metadata.app : 0);

  // Copia el estado real de la suscripción. Siempre se pregunta a Stripe, así da igual en qué orden lleguen los avisos.
  async function copiar(sus) {
    const s = await stripe('GET', '/subscriptions/' + encodeURIComponent(sus)), id = nuestra(s); if (!id) return 0;
    const viva = VIGENTE.includes(s.status), a = (await q('SELECT * FROM apps WHERE id=?', [id]))[0];
    if (!a) { if (viva) await stripe('DELETE', '/subscriptions/' + s.id); return 0; }
    const p = await fila(id), nueva = p?.suscripcion !== s.id;
    if (nueva && p?.suscripcion && !viva) return id;
    if (nueva && vigente(p)) { await stripe('DELETE', '/subscriptions/' + s.id); console.error('Suscripción repetida cancelada. Revisar devolución:', s.id); return id; }
    const fin = s.cancel_at_period_end || s.cancel_at ? 1 : 0, cli = typeof s.customer === 'string' ? s.customer : s.customer?.id;
    await q('INSERT INTO pagos (app_id,cliente,suscripcion,estado,fin) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE cliente=VALUES(cliente),suscripcion=VALUES(suscripcion),estado=VALUES(estado),fin=VALUES(fin)', [id, cli, s.id, s.status, fin]);
    if (viva && nueva) await publicar(a, 1); else if (!viva) await publicar(a, 0);
    return id;
  }
  return {
    activo, alta, modo: activo ? (clave.includes('_test_') ? 'prueba' : 'real') : '', hasta,
    puede: async id => !activo || vigente(await fila(id)),
    async pagar(a, email) {
      if (!activo) throw new Aviso('El pago todavía no está activado.', 503);
      const p = await fila(a.id); if (vigente(p)) throw new Aviso('Esta app ya está pagada.', 409);
      const primera = !p?.suscripcion, precio = String(primera ? alta() : 0);
      if (p?.sesion) {
        const s = await stripe('GET', '/checkout/sessions/' + p.sesion);
        if (s.status === 'complete' && s.subscription && s.subscription !== p.suscripcion) { await copiar(s.subscription); if (vigente(await fila(a.id))) return { pagada: true }; }
        if (s.status === 'open') { if (s.metadata?.precio === precio) return { url: s.url }; await stripe('POST', `/checkout/sessions/${s.id}/expire`); }
      }
      const linea = (nombre, importe, mes) => ({ quantity: 1, price_data: { currency: 'eur', unit_amount: importe, tax_behavior: 'inclusive', product_data: { name: nombre }, ...(mes ? { recurring: { interval: 'month' } } : {}) } });
      const meta = { app: a.id, sitio: URL_BASE, precio }, datos = {
        mode: 'subscription', locale: 'es', client_reference_id: a.id, ...(p?.cliente ? { customer: p.cliente } : { customer_email: email }), billing_address_collection: 'required',
        line_items: [linea('Alojamiento profesional', CUOTA, 1), ...(primera ? [linea('Publicar tu app', alta())] : [])],
        subscription_data: { metadata: meta, ...(primera ? { trial_period_days: 30 } : {}) }, metadata: meta,
        custom_text: { submit: { message: primera ? 'El primer mes de alojamiento está incluido. Después se cobran 24,99 € al mes hasta que te des de baja.' : 'Se cobran 24,99 € al mes hasta que te des de baja.' } },
        success_url: URL_BASE + '/?pago={CHECKOUT_SESSION_ID}#publicar', cancel_url: URL_BASE + '/?pago=no#publicar' };
      // Dos toques seguidos dan la misma página de pago.
      const s = await stripe('POST', '/checkout/sessions', datos, crypto.createHash('sha256').update(JSON.stringify([datos, p?.sesion])).digest('hex'));
      await q('INSERT INTO pagos (app_id,sesion) VALUES (?,?) ON DUPLICATE KEY UPDATE sesion=VALUES(sesion)', [a.id, s.id]); return { url: s.url };
    },
    async confirmar(sesion, esMia) {
      if (!activo || !/^cs_[A-Za-z0-9_]{1,200}$/.test(sesion)) throw new Aviso('No encontramos ese pago.', 404);
      const s = await stripe('GET', '/checkout/sessions/' + sesion), id = nuestra(s); if (!id || !await esMia(id)) throw new Aviso('No encontramos ese pago.', 404);
      if (s.status !== 'complete' || !s.subscription) throw new Aviso('El pago no se ha terminado.', 409);
      await copiar(s.subscription); return { id, pagada: vigente(await fila(id)) };
    },
    async portal(a) {
      const p = await fila(a.id); if (!activo || !p?.cliente) throw new Aviso('Esta app todavía no tiene pagos.', 404);
      const l = await stripe('GET', '/billing_portal/configurations?active=true&limit=100'); let c = l.data.find(x => x.metadata?.sitio === URL_BASE);
      if (!c) c = await stripe('POST', '/billing_portal/configurations', { metadata: { sitio: URL_BASE }, business_profile: { headline: 'Tu alojamiento de Creador de apps' }, features: { invoice_history: { enabled: true }, payment_method_update: { enabled: true }, subscription_cancel: { enabled: true, mode: 'at_period_end' } } }, 'portal-' + crypto.createHash('sha256').update(URL_BASE).digest('hex'));
      return { url: (await stripe('POST', '/billing_portal/sessions', { customer: p.cliente, configuration: c.id, locale: 'es', return_url: URL_BASE + '/#publicar' })).url };
    },
    // Antes de borrar una app: que nadie siga pagando por algo que ya no existe. Si Stripe falla, no se borra.
    async cerrar(id) {
      let p = await fila(id); if (!p) return; if (!activo) { if (vigente(p)) throw new Aviso('No podemos cancelar tu cuota ahora mismo, así que no hemos borrado nada. Inténtalo más tarde.', 503); return; }
      if (p.sesion) { const s = await stripe('GET', '/checkout/sessions/' + p.sesion); if (s.status === 'open') await stripe('POST', `/checkout/sessions/${s.id}/expire`); else if (s.status === 'complete' && s.subscription && s.subscription !== p.suscripcion) { await copiar(s.subscription); p = await fila(id); } }
      if (vigente(p)) { try { await stripe('DELETE', '/subscriptions/' + p.suscripcion); } catch (e) { if (e.stripe !== 404) throw e; } await q("UPDATE pagos SET estado='canceled' WHERE app_id=?", [id]); }
    },
    async aviso(cuerpo, firma) {
      const f = String(firma || '').split(',').map(x => x.split('=')), t = f.find(x => x[0] === 't')?.[1], bien = crypto.createHmac('sha256', secreto || 'x').update(t + '.').update(cuerpo).digest();
      const vale = f.some(([k, v]) => k === 'v1' && /^[a-f0-9]{64}$/.test(v || '') && crypto.timingSafeEqual(Buffer.from(v, 'hex'), bien));
      if (!activo || !vale || !(Math.abs(Date.now() / 1000 - t) < 300)) throw new Aviso('Firma no válida.', 400);
      const e = JSON.parse(cuerpo), o = e.data?.object || {};
      if (/^customer\.subscription\./.test(e.type) && nuestra(o)) await copiar(o.id);
      if (e.type === 'checkout.session.completed' && nuestra(o) && o.subscription) await copiar(o.subscription);
    },
  };
};
