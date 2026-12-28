// Un réseau qu’on peut couper, ou rendre muet : un relais devant le serveur des essais. Le « hors ligne » du navigateur ne vaut pas pour
// le gardien des pages /t/ (invite-hors-ligne.js) ; ici, la coupure est vraie, pour tout le monde.
//   const reseau = await ouvrirUnReseau(baseURL);   reseau.adresse, puis reseau.couper(), reseau.taire(), reseau.rendre(), reseau.fermer()
import net from 'node:net';

export async function ouvrirUnReseau(vers) {
  const { hostname, port } = new URL(vers);
  let etat = 'bon';
  const prises = new Set();
  const relais = net.createServer((ici) => {
    prises.add(ici);
    ici.on('close', () => prises.delete(ici));
    ici.on('error', () => {});
    if (etat === 'coupe') { ici.destroy(); return; }
    if (etat === 'muet') return;
    const la = net.connect(Number(port), hostname);
    la.on('error', () => ici.destroy());
    ici.on('close', () => la.destroy());
    ici.pipe(la).pipe(ici);
  });
  await new Promise((suite) => { relais.listen(0, '127.0.0.1', suite); });
  const passer = (neuf) => { etat = neuf; for (const prise of prises) prise.destroy(); };
  return {
    adresse: `http://127.0.0.1:${relais.address().port}`,
    rendre: () => passer('bon'), couper: () => passer('coupe'), taire: () => passer('muet'),
    fermer: () => { passer('coupe'); relais.close(); },
  };
}
