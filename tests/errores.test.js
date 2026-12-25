// Comprueba en un navegador, a tamaño móvil, los errores corregidos. Uso: node tests/errores.test.js
const {chromium}=require('playwright'),path=require('path'),assert=require('assert');
const url='file://'+path.join(__dirname,'..','index.html');let mal=0;
const caso=async(b,n,f)=>{const c=await b.newContext({viewport:{width:390,height:844}}),p=await c.newPage(),js=[];p.setDefaultTimeout(5000);p.on('pageerror',e=>js.push(e.message));
await p.route(/^https?:/,r=>r.abort());await p.goto(url);
const u={p,cl:s=>p.locator(s).first().click(),ir:h=>p.evaluate(h=>{location.hash=h},h).then(()=>p.waitForTimeout(60)),st:()=>p.evaluate(()=>JSON.parse(localStorage.getItem('creador-v1')).S),
ph:'section:not([hidden]) [data-phone=S]',
nueva:async(n,t,a=0)=>{await u.ir('elegir');await u.cl(`#v-elegir [data-a=modo][data-v="${a}"]`);await p.fill('#f-name',n);if(t)await u.cl(`[data-a=type][data-v="${t}"]`)},
paso:async t=>{for(let i=0;i<9;i++){if((await p.textContent('#form h2')).includes(t))return;await u.cl('[data-a=next]')}throw Error('no llega a '+t)},
crear:async()=>{await u.paso('Revisa');await u.cl('[data-a=next]');await p.waitForSelector('#v-app:not([hidden])',{timeout:9000})},
pide:async q=>{await p.fill('#ask',q);await u.cl('#chg .b.p');return p.textContent('#ans')}};
try{await f(u);assert.deepEqual(js,[]);console.log('ok   ',n)}catch(e){mal++;console.log('FALLO',n,'\n     ',e.message)}await c.close()};
const eq=assert.deepEqual;
const casos={
'precios en formato español':async u=>{await u.nueva('A','Tienda');await u.paso('Datos');for(const[x,y]of[['1.250','1250 €'],['1.250,50','1250,5 €'],['12,5','12,5 €'],['12.50','12,5 €'],['1.250.000','1.250.000 €'],['0','Gratis'],['abc','Consultar']]){await u.p.fill('#p0',x);eq((await u.p.textContent(u.ph+' .it b')).replace('1.250 ','1250 ').replace('1.250,5','1250,5'),y)}
await u.p.fill('#p0','1.250');await u.cl('#form [data-a=ver]');await u.cl(u.ph+' nav [data-v=pedidos]');await u.cl(u.ph+' [data-a=pc]');assert.match(await u.p.textContent(u.ph+' .cta'),/1\.?250 €/)},
'cambios por texto':async u=>{await u.nueva('Bar','Restaurante');await u.crear();const f=async()=>(await u.st()).fn;
await u.pide('No quiero reservas');assert(!(await f()).includes('reservas'));await u.pide('Pon reservas');assert((await f()).includes('reservas'));
await u.pide('Quita las reservas y los pedidos');eq((await f()).filter(x=>/reservas|pedidos/.test(x)),[]);await u.pide('No quiero reservas pero sí pedidos');assert((await f()).includes('pedidos')&&!(await f()).includes('reservas'));
await u.pide('Color azul');for(const q of['Quita el color rojo','No me gusta el verde']){assert.match(await u.pide(q),/Dime qué color/);eq((await u.st()).color,'#1d46e0')}
await u.pide('Quita el azul y pon verde');eq((await u.st()).color,'#1f7a3d');await u.pide('Cambia el verde por rojo');eq((await u.st()).color,'#b3261e');await u.pide('Pon azul en vez de rojo');eq((await u.st()).color,'#1d46e0');
await u.pide('Que se llame Bar Verde y pon fondo oscuro');let s=await u.st();eq([s.name,s.dk,s.color],['Bar Verde',1,'#1d46e0']);await u.pide('Que se llame Pan y Vino');eq((await u.st()).name,'Pan y Vino');
await u.pide('Pon los botones más grandes');eq((await u.st()).big,1);await u.pide('No quiero botones grandes');eq((await u.st()).big,0);await u.cl('#undo');eq((await u.st()).big,1);
assert.match(await u.pide('Pon la galería la primera'),/ya está en tu app/)},
'cambiar de sector conserva lo propio':async u=>{await u.nueva('A','Taller');await u.cl('[data-a=type][data-v="Tienda"]');eq((await u.st()).sv[0][0],'Camiseta');await u.paso('Datos');await u.p.fill('#p0','99');for(let i=0;i<4;i++)await u.cl('[data-a=back]');
await u.cl('[data-a=type][data-v="Peluquería"]');eq((await u.st()).sv[0],['Camiseta','99']);await u.cl('[data-a=svej]');eq((await u.st()).sv[0],['Corte','15'])},
'la app a medias no se pierde':async u=>{await u.nueva('Primera','Taller');await u.paso('Título');await u.nueva('Segunda','Tienda');await u.ir('mis-apps');let t=await u.p.innerText('#mis');assert(/A medias/.test(t)&&/Primera/.test(t)&&/Segunda/.test(t),t);
await u.p.reload();await u.ir('mis-apps');await u.cl('[data-a=seguir][data-v="0"]');eq((await u.st()).name,'Primera');assert.match(await u.p.textContent('#form h2'),/Título/);await u.crear();await u.ir('mis-apps');t=await u.p.innerText('#mis');assert(/Segunda/.test(t.split('Primera')[0]),t);
await u.cl('[data-a=open]');await u.cl('#v-app [data-a=edit]');await u.p.fill('#f-name','Primera editada');await u.ir('mis-apps');await u.cl('[data-a=open]');eq(await u.p.inputValue('#f-name'),'Primera editada');
await u.ir('mis-apps');await u.cl('[data-a=xm][data-v="0"]');await u.cl('[data-a=xm][data-v="0"]');assert(!/Segunda/.test(await u.p.innerText('#mis')))},
'teléfono':async u=>{await u.nueva('A','Tienda');await u.paso('Datos');for(const x of['asdf','123','965 asdf 012']){await u.p.fill('#f-tel',x);await u.cl('[data-a=next]');assert.match(await u.p.textContent('#form .err[role=alert]'),/teléfono/)}
for(const x of['','965 555 012','+34 965-555-012']){await u.p.fill('#f-tel',x);await u.cl('[data-a=next]');assert.match(await u.p.textContent('#form h2'),/Revisa/);await u.cl('[data-a=back]')}},
'el horario manda en las citas':async u=>{await u.nueva('A','Peluquería');await u.paso('Datos');const h=(a,b)=>Array.from({length:b-a},(_,i)=>String(a+i).padStart(2,'0')+':00');
for(const[x,d,r]of[['Martes a sábado, 10:00 a 19:00',[2,3,4,5,6],h(10,19)],['L-V 9 a 14 y 17 a 20',[1,2,3,4,5],[...h(9,14),...h(17,20)]],['Lunes, miércoles y viernes de 9:00 a 13:00',[1,3,5],h(9,13)],['Martes a domingo, lunes cerrado, 13:00 a 16:00 y 20:00 a 00:00',[0,2,3,4,5,6],[...h(13,16),...h(20,24)]],['Todos los días menos lunes, 9 a 2 y 5 a 8',[0,2,3,4,5,6],[...h(9,14),...h(17,20)]]]){await u.p.fill('#f-hor','');await u.p.locator('#f-hor').pressSequentially(x);const s=await u.st();eq([x,[...s.dias].sort(),s.hrs],[x,d,r])}
await u.cl('[data-a=dia][data-v="1"]');assert.match(await u.p.innerText('#hz'),/lunes, pero no está en tu horario/)},
'la demo es coherente':async u=>{await u.cl('.hero [data-a=demo]');for(let i=0;i<6;i++)await u.cl('#tip [data-a=dn]');await u.cl(u.ph+' nav [data-v=reservas]');const t=await u.p.innerText(u.ph);assert(!/\b(lun|dom) \d/.test(t)&&!/09:00/.test(t)&&/10:00/.test(t),t);await u.cl('#tip [data-a=dx]')},
'editar tocando y ver mi app':async u=>{await u.nueva('A','Peluquería');await u.cl('#form [data-a=ver]');assert(await u.p.locator('#prev .phone').isVisible());await u.cl('[data-a=cer]');await u.crear();await u.cl('[data-a=md][data-v="1"]');await u.cl(u.ph+' [data-b=servicios]');assert.match(await u.p.textContent('#form h2'),/Datos/);
await u.p.fill('#f-tel','asdf');await u.cl('[data-a=listo]');assert.match(await u.p.textContent('#form .err[role=alert]'),/teléfono/);await u.p.fill('#f-tel','965 555 012');await u.p.fill('#p0','1.250');await u.cl('[data-a=listo]');assert.match(await u.p.innerText(u.ph),/1\.?250 €/);await u.ir('mis-apps');assert(!/A medias/.test(await u.p.innerText('#mis')))},
'app avanzada completa':async u=>{await u.nueva('T','Taller',1);await u.crear();await u.cl(u.ph+' [data-a=prl][data-v="1"]');await u.cl(u.ph+' nav [data-v=panel]');await u.ir('publicar');assert.match(await u.p.innerText('#pub'),/Falta\s+Teléfono/)}};
(async()=>{const b=await chromium.launch();await Promise.all(Object.entries(casos).map(([n,f])=>caso(b,n,f)));await b.close();process.exit(mal?1:0)})();
