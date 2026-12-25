// La app que ven los clientes en /a/<nombre>. Todo lo que ha escrito el negocio se escapa con E().
const { precio, agenda, esMesa, pidePersonas, datosCliente, num, telOk } = require('./datos');
const E = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const LETRA = ['Rubik,system-ui,sans-serif', 'Lora,Georgia,serif', "Nunito,'Trebuchet MS',sans-serif", "'Barlow Condensed','Arial Narrow',sans-serif"];
const FUENTE = ['Rubik:wght@400;500;700', 'Lora:wght@400;700', 'Nunito:wght@400;800', 'Barlow+Condensed:wght@500;700'];
const texto = c => { const [r, g, b] = [1, 3, 5].map(i => { const x = parseInt(c.slice(i, i + 2), 16) / 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b > .2 ? '#171a2b' : '#fff'; };
const tarjeta = (titulo, cuerpo) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${E(titulo)}</title><link rel="stylesheet" href="/estatico/publica.css"></head><body><main class="hoja"><h1>${E(titulo)}</h1>${cuerpo}</main></body></html>`;

function pagina(a, d) {
  const base = '/a/' + a.slug, f = x => d.fn.includes(x), v = '?v=' + a.v;
  const foto = i => `${base}/foto/${i}${v}`, sv = d.sv.map((s, i) => [...s, i]).filter(s => s[0]);
  const nombre = f('pedidos') ? 'Productos' : 'Servicios', mesa = esMesa(d);
  const puedePedir = f('pedidos') && sv.length, puedeReservar = f('reservas') && d.dias.length && d.hrs.length;
  const lista = `<ul class="lista">${sv.map(s => `<li><span>${E(s[0])}</span><b>${E(precio(s[1]))}</b></li>`).join('')}</ul>`;
  const tabs = [['inicio', 'Inicio'], puedePedir ? ['pedidos', 'Pedir'] : f('catalogo') && sv.length && ['catalogo', 'Servicios'], puedeReservar && ['reservas', 'Reservar'], f('contacto') && ['contacto', 'Contacto']].filter(Boolean);
  const hay = d.pt !== 3 && d.fotos.length > 0, t = d.h1 || d.name, u = d.h2 || (d.h1 ? '' : d.hor);
  const cab = `${d.logo ? `<img class="logo" src="${base}/logo${v}" alt="Logo de ${E(d.name)}">` : ''}${d.h1 && !d.h1.includes(d.name) ? `<small>${E(d.name)}</small>` : ''}<h1>${E(t)}</h1>${u ? `<p>${E(u)}</p>` : ''}`;
  const portada = hay ? `<img class="portada" src="${foto(d.cov)}" alt="">` : '';
  const cabecera = d.pt === 1 && hay ? `<header class="top sobre"><img src="${foto(d.cov)}" alt=""><div>${cab}</div></header>`
    : d.pt === 2 ? `<header class="top centro">${cab}</header>${portada ? `<div class="redonda">${portada}</div>` : ''}`
    : `${d.pt === 0 ? portada : ''}<header class="top ${d.pt === 3 ? 'grande' : ''}">${cab}</header>`;
  const galeria = d.fotos.map((_, i) => i).filter(i => !hay || d.fotos.length < 2 || i !== d.cov);
  const tel = telOk(d.tel) ? d.tel.replace(/[^\d+]/g, '') : '', wa = tel.replace(/^(\+|00)/, ''), movil = /^[67]\d{8}$/.test(tel) ? '34' + tel : /^(\+|00)/.test(tel) && !/^34[89]/.test(wa) ? wa : '';
  const contacto = `${tel ? `<div class="botones"><a class="b" href="tel:${tel}">Llamar</a>${movil ? `<a class="b" href="https://wa.me/${movil}" rel="noopener">WhatsApp</a>` : ''}</div>` : ''}<dl>${[['Teléfono', d.tel], ['Dirección', d.dir], ['Horario', d.hor]].filter(x => x[1]).map(x => `<div><dt>${x[0]}</dt><dd>${x[0] === 'Dirección' ? `<a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(d.dir)}" rel="noopener">${E(d.dir)}</a>` : E(x[1])}</dd></div>`).join('')}</dl>`;
  const B = {
    accion: () => (puedeReservar ? `<button class="cta" data-ir="reservas">Reservar ${mesa ? 'mesa' : 'cita'}</button>` : '') + (puedePedir ? '<button class="cta" data-ir="pedidos">Hacer un pedido</button>' : '') || (f('contacto') ? '<button class="cta" data-ir="contacto">Contactar</button>' : ''),
    promo: () => (f('promo') && d.promo ? `<div class="promo"><b>Promoción</b><br>${E(d.promo)}</div>` : ''),
    servicios: () => ((f('catalogo') || f('pedidos')) && sv.length ? `<h2>${nombre}</h2>${lista}` : ''),
    galeria: () => (f('galeria') && galeria.length ? `<h2>Galería</h2><div class="fotos">${galeria.map(i => `<img src="${foto(i)}" loading="lazy" alt="Foto de ${E(d.name)}">`).join('')}</div>` : ''),
    sobre: () => (d.sobre ? `<h2>Sobre nosotros</h2><p class="parrafo">${E(d.sobre)}</p>` : ''),
    contacto: () => (f('contacto') && (d.tel || d.dir) ? `<h2>Contacto</h2>${contacto}` : ''),
  };
  const quien = tipo => `${datosCliente(d).map((c, i) => `<label>${E(c[0])}<input name="x${i}" maxlength="120" ${c[1] === 'Fecha' ? 'type="date"' : c[1] === 'Número' ? 'inputmode="numeric"' : ''}></label>`).join('')}<label>Tu nombre<input name="nombre" autocomplete="name" maxlength="80" required></label><label>Tu teléfono<input name="telefono" type="tel" autocomplete="tel" maxlength="30" required></label><label class="trampa" aria-hidden="true">Web<input name="web" tabindex="-1" autocomplete="off"></label><p class="nota">${E(d.name)} usará estos datos solo para gestionar tu ${tipo}. <a href="${base}/privacidad">Privacidad</a></p>`;
  const S = {
    inicio: `${cabecera}<div class="in">${d.bl.filter(b => !d.off.includes(b)).map(b => B[b]()).join('')}</div>`,
    catalogo: `<div class="in"><h2>Servicios y precios</h2>${lista}</div>`,
    contacto: `<div class="in"><h2>Contacto</h2>${contacto}</div>`,
    pedidos: `<form class="in" data-tipo="pedido"><h2>Elige lo que quieres</h2><ul class="lista">${sv.map(s => `<li><span>${E(s[0])}<br>${E(precio(s[1]))}</span><span class="cant" data-i="${s[2]}"><button type="button" data-n="-1" aria-label="Quitar uno de ${E(s[0])}" hidden>−</button><b hidden>0</b><button type="button" data-n="1" aria-label="Añadir ${E(s[0])}">Añadir</button></span></li>`).join('')}</ul><div class="fin" hidden>${quien('pedido')}<p class="error" role="alert"></p><button class="cta">Pedir</button><p class="nota">Se paga directamente al negocio.</p></div></form>`,
    reservas: `<form class="in" data-tipo="cita">${!f('pedidos') && sv.length ? `<h2>Servicio</h2><div class="opc una" role="group" aria-label="Servicio">${sv.map(s => `<button type="button" data-s="${s[2]}" aria-pressed="false"><span>${E(s[0])}</span><b>${E(precio(s[1]))}</b></button>`).join('')}</div>` : ''}${pidePersonas(d) ? '<h2>¿Cuántas personas?</h2><span class="cant" data-personas><button type="button" data-n="-1" aria-label="Una persona menos">−</button><b>2</b><button type="button" data-n="1" aria-label="Una persona más">+</button></span>' : ''}<h2>Día</h2><div class="opc" id="dias" role="group" aria-label="Día"></div><div id="hh" hidden><h2>Hora</h2><div class="opc" id="horas" role="group" aria-label="Hora"></div></div><div class="fin" hidden>${quien('reserva')}<p class="error" role="alert"></p><button class="cta">Confirmar ${mesa ? 'mesa' : 'cita'}</button></div></form>`,
  };
  const cfg = { base, mesa, precios: d.sv.map(s => num(s[1]) || 0), consultar: d.sv.map(s => Number.isNaN(num(s[1]))) };
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${E(d.name)}</title><meta name="description" content="${E(u || d.name)}"><meta name="theme-color" content="${d.color}"><link rel="manifest" href="${base}/manifest.webmanifest"><link rel="icon" href="${base}/icono${v}">${d.logo ? `<link rel="apple-touch-icon" href="${base}/logo${v}">` : ''}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${FUENTE[d.ft]}&amp;display=swap"><link rel="stylesheet" href="/estatico/publica.css"></head>
<body class="${d.dk ? 'oscura' : ''} ${d.big ? 'botones-grandes' : ''} ${d.lt ? 'letra-grande' : ''}" style="--c:${d.color};--on:${texto(d.color)};--r:${[2, 10, 26][d.rd]}px;font-family:${LETRA[d.ft]}">
${tabs.map(([k], i) => `<main id="t-${k}" ${i ? 'hidden' : ''}>${S[k]}</main>`).join('')}
<nav aria-label="Menú">${tabs.map(([k, n], i) => `<button data-ir="${k}" aria-current="${!i}">${n}</button>`).join('')}</nav>
<script type="application/json" id="cfg">${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script><script src="/estatico/publica.js" defer></script></body></html>`;
}
const manifiesto = (a, d) => ({ name: d.name, short_name: d.name.slice(0, 24), lang: 'es', start_url: '/a/' + a.slug, scope: '/a/' + a.slug, display: 'standalone', background_color: d.dk ? '#1b1d26' : '#ffffff', theme_color: d.color, icons: [{ src: `/a/${a.slug}/icono?v=${a.v}`, sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] });
const icono = d => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${d.color}"/><text x="256" y="256" dy=".36em" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="280" fill="${texto(d.color)}">${E([...d.name][0].toUpperCase())}</text></svg>`;
const privacidad = (a, d) => tarjeta('Privacidad', `<p>Cuando reservas o haces un pedido, <b>${E(d.name)}</b> recibe tu nombre, tu teléfono y lo que has pedido, y los usa solo para atenderte. No se usan para publicidad.</p><p>${E(d.name)} es quien decide sobre esos datos. Para verlos, corregirlos o borrarlos, contacta con el negocio${d.tel ? ` en el ${E(d.tel)}` : ''}${d.dir ? ` o en ${E(d.dir)}` : ''}. También puedes reclamar ante la Agencia Española de Protección de Datos.</p><p>Esta app no usa cookies. La letra se carga desde Google Fonts.</p><p><a href="/a/${a.slug}">Volver</a></p>`);
module.exports = { pagina, manifiesto, icono, privacidad, tarjeta, agenda, E };
