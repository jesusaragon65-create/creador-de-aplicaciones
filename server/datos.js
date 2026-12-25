// Reglas comunes: qué datos de una app se aceptan, precios, teléfonos, días y horas.
// Nada de lo que llega del navegador se guarda sin pasar por limpiar().
class Aviso extends Error { constructor(texto, estado = 400) { super(texto); this.estado = estado; } }

const FUNCIONES = ['reservas', 'catalogo', 'pedidos', 'galeria', 'promo', 'contacto'];
const BLOQUES = ['accion', 'promo', 'servicios', 'galeria', 'sobre', 'contacto'];
const PERMISOS = ['pedir', 'todo', 'estado', 'admin'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const IMAGEN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

const txt = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const ent = (v, min, max, def = min) => (Number.isInteger(+v) && v !== null && v !== '' ? Math.min(max, Math.max(min, +v)) : def);
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const de = (v, validos) => [...new Set(lista(v, 50).filter(x => validos.includes(x)))];

function imagen(v, max) {
  if (!v) return '';
  if (typeof v !== 'string' || !IMAGEN.test(v)) throw new Aviso('Una de las imágenes no es válida. Usa JPG o PNG.');
  if (v.length > max) throw new Aviso('Una de las imágenes pesa demasiado.');
  return v;
}

function limpiar(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Aviso('Faltan los datos de la app.');
  const name = txt(d.name, 80);
  if (!name) throw new Aviso('Escribe el nombre de tu negocio.');
  const bl = de(d.bl, BLOQUES), fotos = lista(d.fotos, 7).map(x => imagen(x, 900000)).filter(Boolean);
  return {
    name, type: txt(d.type, 40), idea: txt(d.idea, 2000), h1: txt(d.h1, 80), h2: txt(d.h2, 120),
    tel: txt(d.tel, 30), dir: txt(d.dir, 160), hor: txt(d.hor, 200), sobre: txt(d.sobre, 600), promo: txt(d.promo, 200),
    color: /^#[0-9a-f]{6}$/i.test(d.color) ? d.color.toLowerCase() : '#1d46e0',
    fn: de(d.fn, FUNCIONES), bl: [...bl, ...BLOQUES.filter(b => !bl.includes(b))], off: de(d.off, BLOQUES),
    dias: de(d.dias, [0, 1, 2, 3, 4, 5, 6]), hrs: [...new Set(lista(d.hrs, 96).filter(h => HORA.test(h)))].sort(), cap: ent(d.cap, 1, 50),
    pt: ent(d.pt, 0, 3), ft: ent(d.ft, 0, 3), rd: ent(d.rd, 0, 2, 1), cov: ent(d.cov, 0, Math.max(0, fotos.length - 1)),
    big: ent(d.big, 0, 1), dk: ent(d.dk, 0, 1), lt: ent(d.lt, 0, 1), adv: ent(d.adv, 0, 1),
    sv: lista(d.sv, 200).filter(Array.isArray).map(s => [txt(s[0], 80), txt(s[1], 15)]),
    ro: lista(d.ro, 12).filter(Boolean).map(r => ({ n: txt(r.n, 40), p: de(r.p, PERMISOS) })),
    dt: lista(d.dt, 20).filter(Array.isArray).map(c => [txt(c[0], 40), ['Texto', 'Número', 'Fecha'].includes(c[1]) ? c[1] : 'Texto', ent(c[2], 0, 1)]),
    ex: de(d.ex, ['cobro', 'avisos']), logo: imagen(d.logo, 900000), fotos,
  };
}

// Igual que en index.html: 1.250 | 1.250,50 | 12,5 | 12.50
function num(n) {
  let t = String(n).replace(/[\s€]/g, '');
  if (t.includes(',')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return parseFloat(t);
}
const euros = x => x.toLocaleString('es-ES', { maximumFractionDigits: 2 }) + ' €';
const precio = n => { const x = num(n); return Number.isNaN(x) ? 'Consultar' : x === 0 ? 'Gratis' : euros(x); };
const telOk = t => /^\+?[\d\s().-]+$/.test(t) && /^\d{9,15}$/.test(t.replace(/\D/g, ''));

// Fecha y hora en España, esté donde esté el servidor.
function ahora(ms = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms).map(x => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}
// Días con cita en las próximas cuatro semanas (como mucho 14), con las horas que aún no han pasado.
function agenda(d, t = ahora()) {
  const r = [];
  for (let i = 0; i < 28 && r.length < 14; i++) {
    const f = new Date(t.dia + 'T12:00:00Z'); f.setUTCDate(f.getUTCDate() + i);
    if (!d.dias.includes(f.getUTCDay())) continue;
    const dia = f.toISOString().slice(0, 10), horas = d.hrs.filter(h => i > 0 || h > t.hora);
    if (horas.length) r.push({ dia, horas });
  }
  return r;
}
const esMesa = d => d.type === 'Restaurante';
const pidePersonas = d => esMesa(d) && !(d.adv && d.dt.some(c => /comensal|persona/i.test(c[0])));
const datosCliente = d => (d.adv ? d.dt.filter(c => c[0] && !c[2]) : []);

module.exports = { Aviso, limpiar, txt, ent, num, euros, precio, telOk, ahora, agenda, esMesa, pidePersonas, datosCliente };
