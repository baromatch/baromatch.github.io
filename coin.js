// « Hear it » : la phrase à dire au bar, dite par la voix française du téléphone (generateur/coin.mjs). Le bouton reste caché tant qu’aucune voix
// française n’est installée sur l’appareil : une voix du réseau enverrait la phrase à un tiers. Rien n’est chargé, rien n’est envoyé.
(() => {
  const boutons = document.querySelectorAll('[data-dire]');
  const synthese = window.speechSynthesis;
  if (!boutons.length || !synthese || !window.SpeechSynthesisUtterance) return;
  const laVoix = () => {
    const siennes = synthese.getVoices().filter((v) => v.localService && /^fr\b/i.test(v.lang.replace('_', '-')));
    return siennes.find((v) => /fr$/i.test(v.lang)) ?? siennes[0];
  };
  const montrer = () => { const muet = !laVoix(); for (const bouton of boutons) bouton.hidden = muet; };
  for (const bouton of boutons) {
    bouton.addEventListener('click', () => {
      const voix = laVoix();
      if (!voix) return;
      const phrase = new window.SpeechSynthesisUtterance(bouton.dataset.dire);
      Object.assign(phrase, { voice: voix, lang: voix.lang, rate: 0.9 });
      synthese.cancel();
      synthese.speak(phrase);
    });
  }
  // Les voix d’Android arrivent après la page.
  synthese.addEventListener?.('voiceschanged', montrer);
  montrer();
})();
