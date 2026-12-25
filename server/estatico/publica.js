// Lo que se toca en la app pública: pestañas, pedidos y reservas.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const C = JSON.parse($('#cfg').textContent), eur = x => x.toLocaleString('es-ES', { maximumFractionDigits: 2 }) + ' €';
const R = { dia: '', hora: '', servicio: null, personas: 2 }, cesta = {};
let agenda = [];
const boton = (v, t, on, off) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = t; b.disabled = !!off; b.setAttribute('aria-pressed', !!on); return b; };
const falla = (f, t) => { $('.error', f).textContent = t; };

function pintar() {
  const f = $('form[data-tipo=cita]'); if (!f) return;
  $('#dias').replaceChildren(...agenda.map(d => boton(d.dia, new Date(d.dia + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }), d.dia === R.dia, !d.horas.some(h => h.libre))));
  if (!agenda.length) $('#dias').textContent = 'Ahora mismo no hay días disponibles.';
  const d = agenda.find(x => x.dia === R.dia);
  $('#hh').hidden = !d; if (d) $('#horas').replaceChildren(...d.horas.map(h => boton(h.hora, h.hora, h.hora === R.hora, !h.libre)));
  $('.fin', f).hidden = !(R.dia && R.hora);
}
async function cargar() {
  try { const x = await fetch(C.base + '/agenda'); if (!x.ok) throw 0; agenda = await x.json(); const d = agenda.find(x => x.dia === R.dia); if (!d) R.dia = R.hora = ''; else if (!d.horas.some(h => h.hora === R.hora && h.libre)) R.hora = ''; pintar(); }
  catch { $('#dias').textContent = 'No se han podido cargar los días. Vuelve a intentarlo.'; }
}
function ir(k) {
  $$('main').forEach(m => { m.hidden = m.id !== 't-' + k; }); $$('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.ir === k));
  scrollTo(0, 0); if (k === 'reservas') { const h = $('.hecho', $('#t-reservas')); if (h) location.reload(); else cargar(); }
}
function pintarCesta() {
  const f = $('form[data-tipo=pedido]'); let t = 0, n = 0, c = false;
  $$('.cant[data-i]', f).forEach(e => { const i = e.dataset.i, k = cesta[i] || 0, [menos, num, mas] = e.children; menos.hidden = num.hidden = !k; num.textContent = k; mas.textContent = k ? '+' : 'Añadir'; t += k * C.precios[i]; n += k; if (k && C.consultar[i]) c = true; });
  $('.fin', f).hidden = !n; $('.cta', f).textContent = c ? 'Enviar pedido' : 'Pedir por ' + eur(t);
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ir) return ir(b.dataset.ir);
  const c = b.closest('.cant');
  if (c && c.dataset.i) { const i = c.dataset.i; cesta[i] = Math.min(50, Math.max(0, (cesta[i] || 0) + +b.dataset.n)); return pintarCesta(); }
  if (c) { R.personas = Math.min(20, Math.max(1, R.personas + +b.dataset.n)); $('b', c).textContent = R.personas; return; }
  if (b.dataset.s) { R.servicio = +b.dataset.s; $$('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  const g = b.parentElement.id;
  if (g === 'dias') { R.dia = b.dataset.v; R.hora = ''; pintar(); $(`#dias [data-v="${R.dia}"]`).focus(); } else if (g === 'horas') { R.hora = b.dataset.v; pintar(); $(`#horas [data-v="${R.hora}"]`).focus({ preventScroll: true }); }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, tipo = f.dataset.tipo, v = new FormData(f), b = $('.cta', f);
  if (tipo === 'cita' && $('[data-s]', f) && R.servicio === null) return falla(f, 'Elige arriba el servicio que quieres.');
  const x = {}; for (const [k, t] of v) if (/^x\d+$/.test(k)) x[k.slice(1)] = t;
  falla(f, ''); b.disabled = true;
  try {
    const r = await fetch(C.base + '/solicitudes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo, nombre: v.get('nombre'), telefono: v.get('telefono'), web: v.get('web'), extra: x, ...(tipo === 'cita' ? R : { cesta }) }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { if (r.status === 409) { await cargar(); if (!R.hora) { const p = document.createElement('p'); p.className = 'error'; p.setAttribute('role', 'alert'); p.textContent = j.error; $('.lleno', f)?.remove(); p.classList.add('lleno'); $('#dias').before(p); p.scrollIntoView({ block: 'center' }); } } throw Error(j.error || 'No se ha podido enviar. Inténtalo de nuevo.'); }
    const h = document.createElement('div'), t = document.createElement('h2'), p = document.createElement('p'), o = document.createElement('button');
    h.className = 'in hecho'; h.setAttribute('role', 'status'); t.textContent = tipo === 'pedido' ? 'Pedido enviado' : (C.mesa ? 'Mesa' : 'Cita') + ' reservada'; p.className = 'parrafo'; p.textContent = j.resumen; o.className = 'cta'; o.textContent = 'Volver al inicio'; o.onclick = () => location.reload();
    h.append(t, p, o); f.replaceWith(h); scrollTo(0, 0);
  } catch (err) { falla(f, err instanceof TypeError ? 'No hay conexión. Inténtalo de nuevo.' : err.message); b.disabled = false; }
});
}
