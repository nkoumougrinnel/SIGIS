/**
 * Fichiers d'exemple de la simulation : un PDF minimal (relevé, attestation, pièces)
 * et une image de remplacement pour les photos. Le vrai PDF est produit par le serveur
 * (ReportLab) ; celui-ci sert seulement à vérifier le téléchargement.
 */

/** Texte PDF : seuls les caractères Latin-1 sont gardés, parenthèses échappées. */
function echapper(texte: string): string {
  return texte
    .normalize("NFC")
    .replace(/[^\x20-\xFF]/g, "?")
    .replace(/[\\()]/g, (c) => `\\${c}`);
}

export function pdfSimple(titre: string, lignes: string[]): Blob {
  const contenu = [
    "BT /F1 16 Tf 56 780 Td",
    `(${echapper(titre)}) Tj`,
    "/F1 10 Tf 0 -28 Td 14 TL",
    ...lignes.map((l) => `(${echapper(l)}) '`),
    "0 -28 Td",
    `(${echapper("Document genere par SIGIS (simulation), sans valeur officielle.")}) Tj`,
    "ET",
  ].join("\n");

  const objets = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${contenu.length} >>\nstream\n${contenu}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];

  // Encodage Latin-1 octet par octet, pour que les décalages de la table xref soient justes.
  let texte = "%PDF-1.4\n";
  const decalages: number[] = [];
  objets.forEach((objet, i) => {
    decalages.push(texte.length);
    texte += `${i + 1} 0 obj\n${objet}\nendobj\n`;
  });
  const debutXref = texte.length;
  texte += `xref\n0 ${objets.length + 1}\n0000000000 65535 f \n`;
  texte += decalages.map((d) => `${String(d).padStart(10, "0")} 00000 n \n`).join("");
  texte += `trailer\n<< /Size ${objets.length + 1} /Root 1 0 R >>\nstartxref\n${debutXref}\n%%EOF`;

  const octets = new Uint8Array(texte.length);
  for (let i = 0; i < texte.length; i++) octets[i] = texte.charCodeAt(i) & 0xff;
  return new Blob([octets], { type: "application/pdf" });
}

/** Silhouette grise, comme dans la maquette Examen-dossiers (photo d'identité). */
export function photoExemple(): Blob {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="380" viewBox="0 0 300 380">
  <rect width="300" height="380" fill="#CBD5E1"/>
  <circle cx="150" cy="140" r="62" fill="#64748B"/>
  <path d="M40 380c0-80 50-130 110-130s110 50 110 130z" fill="#64748B"/>
</svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}
