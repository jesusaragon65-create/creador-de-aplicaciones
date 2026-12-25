document.querySelector('form').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, p = document.querySelector('.error'); p.textContent = '';
  try {
    const r = await fetch('/api/restablecer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ficha: location.hash.slice(1), password: f.password.value }) });
    const j = await r.json(); if (!r.ok) throw Error(j.error); history.replaceState(null, '', '/clave'); f.innerHTML = '<p role="status"><b>Contraseña cambiada.</b></p><p><a href="/#cuenta">Entrar en mi cuenta</a></p>';
  } catch (x) { p.textContent = x.message; }
});
