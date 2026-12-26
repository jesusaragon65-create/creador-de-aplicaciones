// Textos legales del creador. Los datos del titular vienen del entorno, no del código: el repositorio es público.
// Sin los cuatro datos no se muestra nada. Conviene que los revise un profesional antes de cobrar.
const { tarjeta, E } = require('./publica');
module.exports = (env, cobro) => {
  const t = Object.fromEntries(['NOMBRE', 'NIF', 'DIRECCION', 'CORREO'].map(k => [k, E((env['TITULAR_' + k] || '').trim())]));
  if (Object.values(t).some(v => !v)) return null;
  const correo = `<a href="mailto:${t.CORREO}">${t.CORREO}</a>`, fin = '<p><a href="/">Volver al inicio</a></p>';
  const pagina = (titulo, partes) => tarjeta(titulo, partes.map(([h, ...ps]) => (h ? `<h2>${h}</h2>` : '') + ps.map(p => `<p>${p}</p>`).join('')).join('') + fin);
  return {
    'aviso-legal': pagina('Aviso legal', [
      ['', 'Creador de apps es un servicio para que los negocios creen y publiquen su propia aplicación web.'],
      ['Quién está detrás', `Titular: ${t.NOMBRE}<br>NIF: ${t.NIF}<br>Dirección: ${t.DIRECCION}<br>Correo: ${correo}`],
      ['Contenido de las apps', `Cada negocio es responsable de los textos, precios, fotos y servicios que publica en su app. Si ves algo ilegal o que usa tu trabajo sin permiso, escribe a ${correo} y lo revisaremos.`],
      ['Propiedad', 'El diseño y el programa de Creador de apps son de su titular. Los textos, logos y fotos que sube cada negocio siguen siendo suyos.'],
      ['Ley aplicable', 'Se aplica la ley española. Si eres consumidor, puedes acudir a los tribunales de tu domicilio.'],
    ]),
    'privacidad': pagina('Privacidad', [
      ['Responsable', `${t.NOMBRE}, NIF ${t.NIF}, ${t.DIRECCION}. Correo: ${correo}`],
      ['Qué datos usamos y para qué', '<b>Tu cuenta:</b> correo y contraseña cifrada, para que puedas entrar, recuperar el acceso y recibir avisos. Es necesario para prestarte el servicio.', '<b>Tu app:</b> los textos, fotos, teléfono, dirección y horario que escribes. Al publicarla, los ve cualquiera.', '<b>Seguridad:</b> la dirección de internet desde la que te conectas, para frenar abusos. Es nuestro interés legítimo en proteger el servicio.', 'No vendemos tus datos ni los usamos para publicidad.'],
      ['Clientes de los negocios', 'Cuando alguien reserva o pide en una app, el responsable de sus datos es ese negocio. Nosotros solo los guardamos por encargo suyo. Para ejercer tus derechos, contacta primero con el negocio.'],
      ['Quién más los trata', 'Hostinger aloja la web, la base de datos y el correo. Google Fonts envía la letra, y para ello recibe tu dirección de internet; puede tratarla fuera de la Unión Europea.', ...(cobro.activo ? ['Stripe gestiona los pagos: recibe tu correo, tu dirección de facturación y tu tarjeta. Nosotros no vemos ni guardamos la tarjeta. Conservamos los datos de facturación el tiempo que exige la ley.'] : [])],
      ['Cuánto tiempo', 'Mientras tengas cuenta. Si la borras, se borran también tus apps y sus solicitudes. Las copias de seguridad del alojamiento pueden conservarlos un tiempo más, hasta que se renuevan.'],
      ['Tus derechos', `Puedes ver, corregir, borrar, limitar o llevarte tus datos, y oponerte a su uso, escribiendo a ${correo}. También puedes reclamar ante la <a href="https://www.aepd.es" rel="noopener">Agencia Española de Protección de Datos</a>.`],
      ['Cookies', 'Solo usamos una, imprescindible para mantener tu sesión abierta. Tu navegador guarda además la app que tienes a medias. No hay cookies de publicidad ni de análisis.'],
    ]),
    'condiciones': pagina('Condiciones de uso', [
      ['El servicio', `${t.NOMBRE} te ofrece una herramienta para crear una app web, publicarla y recibir reservas y pedidos. Es para negocios y profesionales mayores de edad.`],
      cobro.modo === 'real' ? ['Precio, pago y baja', `Crear y probar una app es gratis. Publicarla cuesta 4,99 € en el lanzamiento${cobro.hasta ? ` (hasta el ${cobro.hasta.split('-').reverse().join('/')})` : ''} y 9,99 € después, en un solo pago. El alojamiento profesional cuesta 24,99 € al mes por app. Los primeros 30 días están incluidos. Todos los precios llevan el IVA incluido.`, 'La cuota se renueva y se cobra sola cada mes hasta que te des de baja. No hay permanencia: puedes darte de baja cuando quieras en «Publicar», «Pago, facturas y baja». Tu app seguirá publicada hasta el final del mes pagado y no se cobrará ninguno más. Retirar la app sin darte de baja no detiene la cuota.', 'Si borras la app o la cuenta, la cuota se cancela en ese momento. Si falla un cobro, lo reintentaremos; si no se paga, la app dejará de verse, pero no la borraremos.', 'Las apps publicadas gratis durante las pruebas no pagan nada mientras no lo aceptes.'] : ['Precio', 'Crear y probar una app es gratis. <b>Durante las pruebas, publicarla y alojarla también.</b>', 'Cuando terminen las pruebas, publicar costará 4,99 € en el lanzamiento y 9,99 € después, en un solo pago. El alojamiento profesional costará 24,99 € al mes, con el primer mes incluido. El asesoramiento de 30 minutos es opcional y costará 9,99 €. Todos los precios llevan el IVA incluido.', 'Te avisaremos antes de empezar a cobrar. No se te cobrará nada sin que lo aceptes, tampoco si publicaste tu app durante las pruebas.'],
      ['Tu cuenta', 'Usa un correo tuyo y guarda bien la contraseña. Eres responsable de lo que se haga desde tu cuenta.'],
      ['Tu app', 'Lo que publiques debe ser verdad, legal y tuyo, o debes tener permiso para usarlo. Las ventas y reservas son entre tú y tus clientes: tú atiendes, cobras y cumples las normas de tu actividad.', 'Podemos retirar una app que sea ilegal, engañosa o ponga en riesgo el servicio. Te explicaremos el motivo.'],
      ['Datos de tus clientes', 'Tú eres el responsable de los datos de quienes reservan o piden, y nosotros el encargado de guardarlos. Son su nombre, su teléfono y lo que piden, y los tratamos mientras tengas la app.', 'Nos comprometemos a usarlos solo para darte el servicio y según tus instrucciones, mantenerlos confidenciales y protegidos, ayudarte a atender los derechos de tus clientes y a demostrar que cumples, avisarte sin demora si hay un problema de seguridad y borrarlos cuando borres la app o la cuenta.', 'Autorizas que Hostinger los aloje con las mismas garantías. Si cambiamos de proveedor te avisaremos para que puedas oponerte. No pidas en tu app datos de salud ni otros especialmente delicados.'],
      ['Disponibilidad', 'Trabajamos para que funcione siempre, pero puede haber cortes o fallos. Guarda por tu cuenta la información importante. Nada de esto limita los derechos que te da la ley.'],
      ['Irte o cambios', 'Puedes borrar tu cuenta cuando quieras desde «Cuenta». Si cambiamos estas condiciones de forma importante, te avisaremos antes por correo.'],
      ['Dudas y ley aplicable', `Escribe a ${correo}. Se aplica la ley española.`],
    ]),
  };
};
