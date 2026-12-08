/** Copie un texte ; navigator.clipboard n'existe qu'en HTTPS ou sur localhost, d'où le repli pour le réseau local de démo. */
export async function copier(texte: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texte);
    return;
  }
  const zone = document.createElement("textarea");
  zone.value = texte;
  zone.setAttribute("readonly", "");
  zone.style.position = "fixed";
  zone.style.opacity = "0";
  document.body.appendChild(zone);
  zone.select();
  document.execCommand("copy");
  zone.remove();
}
