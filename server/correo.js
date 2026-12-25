// Envío de correos. Si no hay SMTP configurado, no se envía nada y la app sigue funcionando.
const nodemailer = require('nodemailer');
module.exports = env => {
  const activo = !!(env.SMTP_HOST && env.SMTP_FROM), puerto = +env.SMTP_PORT || 465;
  const t = activo && nodemailer.createTransport({ host: env.SMTP_HOST, port: puerto, secure: puerto === 465, auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined, connectionTimeout: 10000, socketTimeout: 15000 });
  return {
    activo,
    async enviar(to, subject, text) {
      if (!activo) return false;
      try { await t.sendMail({ from: env.SMTP_FROM, to, subject: subject.replace(/[\r\n]+/g, ' '), text }); return true; }
      catch (e) { console.error('Correo no enviado:', e.code || e.name); return false; }
    },
  };
};
