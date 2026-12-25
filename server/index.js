// Arranque. Sin «require.main»: Hostinger carga este archivo desde el suyo y así no arrancaría.
const fs = require('fs'), path = require('path'), { crear } = require('./app');
const f = path.join(__dirname, '..', '.env'); if (fs.existsSync(f)) process.loadEnvFile(f);
crear().then(({ app }) => app.listen(process.env.PORT || 3000, () => console.log('Creador de apps en marcha'))).catch(e => { console.error('No arranca:', e.code || '', e.message); process.exit(1); });
