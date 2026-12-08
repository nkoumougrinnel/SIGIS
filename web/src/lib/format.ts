/**
 * Mise en forme des valeurs affichées (design system, « Ton et rédaction ») :
 * dates « 7 déc. 2026 », avec heure « 7 déc. 2026, 14 h 30 », notes « 13,20 ».
 * Aucune valeur n'est calculée ici : on met seulement en forme ce que renvoie le serveur.
 */

const FUSEAU = "Africa/Douala";

const formatDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: FUSEAU });
const formatJourMois = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: FUSEAU });
const formatMoisAnnee = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: FUSEAU });
const formatHeure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU });
const formatJourLong = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU });

/** Une date ISO sans heure (« 2026-12-07 ») est lue comme une date locale, sans décalage. */
function lire(date: string | Date): Date {
  if (date instanceof Date) return date;
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00+01:00`) : new Date(date);
}

/** « 7 déc. 2026 » */
export function formaterDate(date: string | Date | null | undefined): string {
  return date ? formatDate.format(lire(date)) : "—";
}

/** « 12 mars 2007 » (date de naissance, en toutes lettres). */
export function formaterDateLongue(date: string | null | undefined): string {
  return date ? formatJourLong.format(lire(date)) : "—";
}

/** « 7 déc. » */
export function formaterJourMois(date: string | Date): string {
  return formatJourMois.format(lire(date));
}

/** « sept. 2027 » */
export function formaterMoisAnnee(date: string | Date): string {
  return formatMoisAnnee.format(lire(date));
}

/** « 7 déc. 2026, 14 h 30 » */
export function formaterDateHeure(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = lire(date);
  const [h, m] = formatHeure.format(d).split(":");
  return `${formatDate.format(d)}, ${Number(h)} h ${m}`;
}

/** « 14 sept. 2026 – 16 juil. 2027 » */
export function formaterIntervalle(debut: string | null | undefined, fin: string | null | undefined): string {
  if (debut && fin) return `${formaterDate(debut)} – ${formaterDate(fin)}`;
  if (fin) return `jusqu'au ${formaterDate(fin)}`;
  if (debut) return `à partir du ${formaterDate(debut)}`;
  return "—";
}

/** Note « 13,20 » (virgule, deux décimales) ; « — » si non saisie. */
export function formaterNote(valeur: number | string | null | undefined): string {
  if (valeur === null || valeur === undefined || valeur === "") return "—";
  return Number(valeur).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Note d'une ligne : « ABS » pour un absent (RG-NOT-01), sinon la note mise en forme. */
export function formaterNoteOuAbsent(valeur: number | null, absent: boolean): string {
  return absent ? "ABS" : formaterNote(valeur);
}

/** Seuil entier ou décimal : « 10 », « 12,5 ». */
export function formaterSeuil(valeur: number): string {
  return Number(valeur).toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

/** « 1 crédit », « 6 crédits ». */
export function formaterCredits(nombre: number): string {
  return `${nombre} ${nombre > 1 ? "crédits" : "crédit"}`;
}

/** « 214 Ko », « 1,2 Mo ». */
export function formaterTaille(octets: number): string {
  if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} Ko`;
  return `${(octets / (1024 * 1024)).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

/** « 2 dossiers », « 1 dossier ». */
export function pluriel(nombre: number, singulier: string, plurielForme = `${singulier}s`): string {
  return `${nombre} ${nombre > 1 ? plurielForme : singulier}`;
}

/** Niveau « ITT1 ». */
export function formaterNiveau(niveau: number | null | undefined): string {
  return niveau ? `ITT${niveau}` : "—";
}

/** Pondération « CC 20 · TP 20 · SN 60 » ou « Note unique ». */
export function formaterPonderation(composantes: { type: string; poids: number }[], avecPourcent = false): string {
  if (composantes.length === 1 && composantes[0].type === "NOTE") return "Note unique";
  return composantes.map((c) => `${c.type} ${c.poids}${avecPourcent ? " %" : ""}`).join(" · ");
}
