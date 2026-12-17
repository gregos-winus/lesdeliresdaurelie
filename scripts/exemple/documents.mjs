/**
 * Documents PDF du projet exemple (HTML imprimé en PDF par le navigateur).
 * Tout est fictif : entreprises, personnes, numéros.
 */
import { APPELS, PEOPLE, PROJECT, SITUATION, appelAmount } from '../../src/exemple/data.ts'
import { ROOMS, roomArea } from './house.mjs'

const eur = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n).replace(/\u202f/g, ' ')
const date = (iso) => iso.split('-').reverse().join('/')

const CSS = `
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: Inter, 'Segoe UI', Arial, sans-serif; color: #1f2328; font-size: 10.5pt; line-height: 1.45; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #c2185b; padding-bottom: 10px; margin-bottom: 18px; }
  .logo { font-weight: 800; font-size: 15pt; color: #c2185b; }
  .logo small { display: block; font-weight: 400; color: #5c6670; font-size: 9pt; }
  .meta { text-align: right; font-size: 9pt; color: #5c6670; }
  h1 { font-size: 17pt; margin: 0 0 4px; }
  h2 { font-size: 12pt; margin: 18px 0 6px; color: #2f4858; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 9.5pt; }
  th, td { border-bottom: 1px solid #dde1e5; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f4f5f9; font-weight: 600; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  tr.total td { font-weight: 700; border-top: 2px solid #1f2328; }
  .box { border: 1px solid #dde1e5; border-radius: 6px; padding: 10px 12px; background: #fafafa; margin: 10px 0; }
  .paid { color: #2e7d32; font-weight: 600; }
  .todo { color: #c2185b; font-weight: 600; }
  .sign { display: flex; gap: 40px; margin-top: 30px; }
  .sign div { flex: 1; border-top: 1px solid #8b949c; padding-top: 6px; font-size: 9pt; color: #5c6670; height: 60px; }
  footer { position: fixed; bottom: -8mm; left: 0; right: 0; font-size: 8pt; color: #8b949c; text-align: center; }
  ul { margin: 4px 0 8px 18px; padding: 0; }
  li { margin: 2px 0; }
`

function page(title, sender, meta, body) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title><style>${CSS}</style></head><body>
  <header><div class="logo">${sender.name}<small>${sender.line}</small></div><div class="meta">${meta}</div></header>
  ${body}
  <footer>Document fictif créé pour le projet exemple de l’application Les délires d’Aurélie.</footer>
  </body></html>`
}

const PROMOTEUR = { name: PROJECT.promoteur, line: 'Promoteur immobilier · SAS au capital de 500 000 € · RCS fictif 000 000 000' }

export const DOCUMENT_HTML = {
  'presentation.pdf': () =>
    page(
      'Présentation du projet exemple',
      { name: 'Les délires d’Aurélie', line: 'Projet exemple' },
      `Situation au ${date(SITUATION)}`,
      `<h1>Maison Les Tilleuls : le projet exemple</h1>
      <p>Ce projet montre l’application en situation réelle : une maison neuve de <b>${PROJECT.surface.toString().replace('.', ',')} m²</b> sur un terrain de ${PROJECT.plot} m², achetée sur plan à un promoteur (VEFA) pour un budget global de <b>${eur(PROJECT.budget)}</b>. Les travaux durent de janvier 2027 à juin 2028. La situation est figée au <b>${date(SITUATION)}</b> : la maison est hors d’eau et hors d’air, les cloisons et les réseaux sont en cours.</p>
      <div class="box"><b>La maison :</b> plain-pied, 3 chambres dont une suite parentale avec dressing et salle de bain, 1 bureau, 1 salon-séjour de 38 m² ouvert sur la cuisine, 2 salles de bain, 1 buanderie, 2 WC, terrasse bois de 31 m² et jardin arboré avec potager.</div>
      <h2>Ce que montre chaque onglet</h2>
      <table>
        <tr><th>Onglet</th><th>Contenu du projet exemple</th></tr>
        <tr><td>Documents</td><td>Contrat de réservation, notice descriptive, assurance dommages-ouvrage, appels de fonds, devis de la cuisine et du paysagiste, plan du cuisiniste, compte rendu de visite. Le texte des PDF est lu : la recherche les retrouve.</td></tr>
        <tr><td>Échéancier</td><td>14 étapes de travaux de janvier 2027 à juin 2028, les 8 appels de fonds de la VEFA, les acomptes et soldes des entreprises, les rendez-vous clés (acte, visites, livraison) et la fin des garanties.</td></tr>
        <tr><td>Dépenses</td><td>24 dépenses réparties en 6 lots avec leur budget : ce qui est payé, ce qui a reçu un acompte et ce qui reste à payer. Un lot dépasse son budget pour montrer l’alerte.</td></tr>
        <tr><td>Suivi de chantier</td><td>8 observations placées sur le plan RDC, avec leur statut, l’intervenant, la date limite et les commentaires.</td></tr>
        <tr><td>Inspirations</td><td>Planches d’ambiance par pièce, avec des références de produits et leurs prix pour comparer.</td></tr>
        <tr><td>Plans 2D et 3D</td><td>Plan RDC coté, plan de masse et maquette 3D de la maison et du jardin : pièces cliquables avec leur surface, toiture et mobilier à afficher ou masquer.</td></tr>
        <tr><td>Rechercher</td><td>Essayez « îlot », « hors d’eau », « zellige » ou « garantie ».</td></tr>
      </table>
      <h2>Le budget en bref</h2>
      <table>
        <tr><th>Poste</th><th class="num">Montant</th></tr>
        <tr><td>Prix de la maison et du terrain (VEFA)</td><td class="num">${eur(PROJECT.price)}</td></tr>
        <tr><td>Frais d’acquisition et de financement</td><td class="num">≈ ${eur(27_660)}</td></tr>
        <tr><td>Cuisine, options, jardin, mobilier</td><td class="num">≈ ${eur(90_730)}</td></tr>
        <tr class="total"><td>Total prévu</td><td class="num">${eur(898_390)}</td></tr>
      </table>
      <p>Toutes les données peuvent être modifiées ou supprimées. Pour repartir de zéro, supprimez ce projet dans « Gérer les projets » et rechargez l’exemple.</p>`,
    ),

  'contrat-reservation.pdf': () =>
    page(
      'Contrat de réservation VEFA',
      PROMOTEUR,
      `Réf. RES-2026-0907<br>Signé le ${date('2026-09-20')}`,
      `<h1>Contrat de réservation</h1><p>Vente en l’état futur d’achèvement (articles L. 261-15 et R. 261-25 et suivants du Code de la construction et de l’habitation).</p>
      <h2>Les parties</h2>
      <p><b>Le réservant :</b> ${PROJECT.promoteur}.<br><b>Le réservataire :</b> ${PROJECT.clients}.</p>
      <h2>Le bien réservé</h2>
      <p>Maison individuelle de plain-pied « Les Tilleuls », ${PROJECT.address}, d’une surface habitable d’environ ${PROJECT.surface.toString().replace('.', ',')} m² sur une parcelle de ${PROJECT.plot} m² : séjour avec cuisine ouverte, trois chambres dont une suite parentale avec dressing et salle de bain, bureau, salle de bain, buanderie, deux WC, terrasse et jardin, deux places de stationnement extérieures.</p>
      <h2>Prix et paiement</h2>
      <p>Prix de vente : <b>${eur(PROJECT.price)} TTC</b> (TVA 20 % incluse), terrain compris. Dépôt de garantie : 5 % soit ${eur(appelAmount(5))}, versé sur un compte séquestre ouvert au nom du réservataire. Le solde est payable par appels de fonds selon l’avancement des travaux, dans la limite des plafonds légaux (35 % à l’achèvement des fondations, 70 % à la mise hors d’eau, 95 % à l’achèvement).</p>
      <h2>Délais</h2>
      <p>Début des travaux prévu en janvier 2027. Livraison prévue au plus tard le <b>${date(PROJECT.delivery)}</b>, sauf causes légitimes de suspension du délai (intempéries, grève, défaillance d’une entreprise).</p>
      <h2>Conditions suspensives</h2>
      <ul><li>Obtention d’un prêt immobilier de 600 000 € au taux maximum de 3,90 % sur 25 ans.</li><li>Obtention du permis de construire purgé de tout recours.</li></ul>
      <p>Le réservataire dispose d’un délai de rétractation de 10 jours à compter de la première présentation de la lettre recommandée lui notifiant le contrat.</p>
      <div class="sign"><div>Le réservant</div><div>Le réservataire</div></div>`,
    ),

  'notice-descriptive.pdf': () =>
    page(
      'Notice descriptive',
      PROMOTEUR,
      'Annexe au contrat de réservation<br>Indice B',
      `<h1>Notice descriptive sommaire</h1><p>Maison Les Tilleuls, ${PROJECT.address}. Construction conforme à la réglementation environnementale RE2020.</p>
      <h2>Gros œuvre</h2><ul><li>Fondations en semelles filantes béton armé, dallage sur terre-plein isolé.</li><li>Murs en briques de terre cuite de 20 cm, enduit extérieur gratté fin blanc cassé.</li></ul>
      <h2>Charpente et couverture</h2><ul><li>Charpente bois en fermettes, couverture en tuiles terre cuite, pente 30°, isolation des combles 40 cm de laine soufflée.</li></ul>
      <h2>Menuiseries extérieures</h2><ul><li>Menuiseries aluminium gris anthracite à rupture de pont thermique, double vitrage.</li><li>Baies coulissantes dans le séjour et les chambres côté jardin, volets roulants électriques.</li><li>Porte d’entrée aluminium, serrure 3 points.</li></ul>
      <h2>Chauffage, ventilation, eau chaude</h2><ul><li>Pompe à chaleur air-eau et plancher chauffant basse température, thermostat par pièce.</li><li>Ventilation mécanique simple flux hygroréglable, ballon thermodynamique de 200 litres.</li></ul>
      <h2>Électricité</h2><ul><li>Installation conforme à la norme NF C 15-100, tableau dans le local technique.</li><li>Prise de recharge pour véhicule (pré-équipement), fibre optique jusqu’au tableau de communication.</li></ul>
      <h2>Revêtements</h2>
      <table><tr><th>Pièce</th><th class="num">Surface</th><th>Sol prévu au contrat</th></tr>
      ${ROOMS.map((r) => `<tr><td>${r.name}</td><td class="num">${roomArea(r).toFixed(1).replace('.', ',')} m²</td><td>${r.floor.startsWith('Parquet') ? 'Stratifié chêne (option parquet massif)' : r.floor}</td></tr>`).join('')}
      </table>
      <h2>Équipements sanitaires</h2><ul><li>Salle de bain : baignoire 180 × 80, meuble double vasque, sèche-serviettes électrique.</li><li>Salle de bain 2 : receveur de douche 120 × 90 (option : douche à l’italienne XXL), meuble vasque.</li><li>WC suspendus avec lave-mains dans le WC 1.</li></ul>
      <h2>Extérieurs</h2><ul><li>Terrain livré nivelé et engazonné sur les abords immédiats. Clôture, terrasse et plantations à la charge de l’acquéreur.</li></ul>`,
    ),

  'assurance-dommages-ouvrage.pdf': () =>
    page(
      'Attestation dommages-ouvrage',
      { name: 'Mutuelle Bâtisseurs Assurances', line: 'Assureur fictif · Construction' },
      `Contrat n° DO-2027-55417<br>Émis le ${date('2027-01-04')}`,
      `<h1>Attestation d’assurance dommages-ouvrage</h1>
      <p>Nous certifions que <b>${PROJECT.promoteur}</b> a souscrit, pour l’opération « Maison Les Tilleuls », ${PROJECT.address}, un contrat d’assurance dommages-ouvrage conforme aux articles L. 242-1 et A. 243-1 du Code des assurances.</p>
      <div class="box">Date d’ouverture du chantier déclarée : <b>${date(PROJECT.start)}</b><br>Coût prévisionnel de la construction : <b>${eur(520_000)} TTC</b><br>Bénéficiaires : les propriétaires successifs de l’ouvrage.</div>
      <p>La garantie prend effet à l’expiration de la garantie de parfait achèvement (un an après la réception) et dure jusqu’à la fin de la garantie décennale. Elle préfinance la réparation des dommages qui compromettent la solidité de l’ouvrage ou le rendent impropre à sa destination, sans attendre la recherche des responsabilités.</p>
      <p>En cas de sinistre, adressez une déclaration par lettre recommandée avec accusé de réception, en joignant ce numéro de contrat.</p>`,
    ),

  'echeancier-appels-de-fonds.pdf': () => {
    let cumul = 0
    const rows = APPELS.map((a) => {
      cumul += a.pct
      const paid = a.date <= SITUATION
      return `<tr><td>${a.n}</td><td>${a.step}</td><td>${date(a.date)}</td><td class="num">${a.pct} %</td><td class="num">${cumul} %</td><td class="num">${eur(appelAmount(a.pct))}</td><td class="${paid ? 'paid' : 'todo'}">${paid ? 'Réglé' : 'À venir'}</td></tr>`
    }).join('')
    const paid = APPELS.filter((a) => a.date <= SITUATION).reduce((s, a) => s + appelAmount(a.pct), 0)
    return page(
      'Échéancier des appels de fonds',
      PROMOTEUR,
      `Situation au ${date(SITUATION)}`,
      `<h1>Échéancier des appels de fonds</h1><p>Maison Les Tilleuls · ${PROJECT.clients} · Prix ${eur(PROJECT.price)} TTC</p>
      <table><tr><th>N°</th><th>Étape</th><th>Date</th><th class="num">%</th><th class="num">Cumul</th><th class="num">Montant</th><th>État</th></tr>${rows}
      <tr class="total"><td></td><td>Total</td><td></td><td class="num">100 %</td><td></td><td class="num">${eur(PROJECT.price)}</td><td></td></tr></table>
      <div class="box">Réglé : <span class="paid">${eur(paid)}</span> · Reste à appeler : <span class="todo">${eur(PROJECT.price - paid)}</span></div>
      <p>Les dates des appels à venir sont prévisionnelles : chaque appel est envoyé quand l’étape est constatée par le maître d’œuvre.</p>`,
    )
  },

  'appel-de-fonds-5.pdf': () =>
    page(
      'Appel de fonds n° 5',
      PROMOTEUR,
      `Appel n° 5 · Réf. ADF-07-05<br>Émis le ${date('2027-09-10')}`,
      `<h1>Appel de fonds n° 5 : mise hors d’eau</h1>
      <p>${PROJECT.clients}<br>Maison Les Tilleuls, ${PROJECT.address}</p>
      <p>Madame, Monsieur, nous avons le plaisir de vous informer que la mise hors d’eau de votre maison est achevée (charpente, couverture et faîtage posés), comme l’atteste le certificat du maître d’œuvre joint.</p>
      <table><tr><th>Désignation</th><th class="num">Montant</th></tr>
      <tr><td>Prix de vente TTC</td><td class="num">${eur(PROJECT.price)}</td></tr>
      <tr><td>Appels précédents (n° 1 à 4, 50 %)</td><td class="num">${eur(appelAmount(50))}</td></tr>
      <tr><td>Appel n° 5 : mise hors d’eau, 20 % (cumul 70 %)</td><td class="num">${eur(appelAmount(20))}</td></tr>
      <tr class="total"><td>Montant à régler</td><td class="num">${eur(appelAmount(20))}</td></tr></table>
      <div class="box">À régler avant le <b>${date('2027-09-25')}</b> par virement au notaire, ou par déblocage de votre prêt : transmettez cet appel à ${PEOPLE.banque}.</div>
      <p>Réglé le ${date('2027-09-17')}.</p>`,
    ),

  'devis-cuisine.pdf': () => {
    const lines = [
      ['Meubles bas et colonnes, façades placage noyer, 4,10 m linéaires', 9_850],
      ['Îlot central 2,20 × 1,00 m avec rangements et coin repas', 4_960],
      ['Plan de travail et crédence terrazzo clair, découpes évier et plaque', 4_380],
      ['Évier sous plan inox, mitigeur noir mat avec douchette', 890],
      ['Éclairage LED sous meubles hauts et suspensions îlot (fourniture)', 720],
      ['Livraison, pose, raccordements eau et électricité', 3_400],
      ['Plinthes, fileurs, finitions', 2_200],
    ]
    const ttc = lines.reduce((s, l) => s + l[1], 0)
    return page(
      'Devis cuisine',
      { name: PEOPLE.cuisiniste, line: 'Cuisiniste fictif · Conception et pose' },
      `Devis n° D-27-0412<br>Du ${date('2027-09-21')}`,
      `<h1>Devis : cuisine sur mesure</h1><p>Client : ${PROJECT.clients}, Maison Les Tilleuls (livraison juin 2028).</p>
      <table><tr><th>Désignation</th><th class="num">Montant TTC</th></tr>
      ${lines.map(([l, v]) => `<tr><td>${l}</td><td class="num">${eur(v)}</td></tr>`).join('')}
      <tr class="total"><td>Total TTC (TVA 20 %)</td><td class="num">${eur(ttc)}</td></tr></table>
      <div class="box">Acompte de 30 % à la commande : <b>${eur(ttc * 0.3)}</b><br>Solde de 70 % à la fin de la pose : <b>${eur(ttc * 0.7)}</b><br>Pose prévue semaine du 10 avril 2028, après les peintures.</div>
      <p>Électroménager non compris (fourni par le client). Évacuation de l’îlot à prévoir par le plombier du promoteur à 2,00 m du mur ouest et 2,30 m du mur nord (voir plan d’implantation).</p>
      <p>Bon pour accord le 28/09/2027.</p><div class="sign"><div>Le cuisiniste</div><div>Le client</div></div>`,
    )
  },

  'devis-paysagiste.pdf': () => {
    const lines = [
      ['Préparation du sol, apport de terre végétale 15 m³', 2_350],
      ['Engazonnement 420 m² (semis, roulage, premier arrosage)', 2_520],
      ['Haies champêtres sur 3 côtés, 72 mètres, 150 plants', 3_380],
      ['Plantation de 6 arbres : chêne vert, érable, olivier, cerisier, magnolia, lilas', 1_920],
      ['Arrosage automatique goutte-à-goutte des haies et du potager', 1_150],
      ['4 carrés potagers en bois 1,50 × 0,80 m', 480],
    ]
    const ttc = lines.reduce((s, l) => s + l[1], 0)
    return page(
      'Devis paysagiste',
      { name: PEOPLE.paysagiste, line: 'Paysagiste fictif · Création de jardins' },
      `Devis n° JT-2027-118<br>Du ${date('2027-09-29')}`,
      `<h1>Devis : aménagement du jardin</h1><p>Client : ${PROJECT.clients}, parcelle de ${PROJECT.plot} m².</p>
      <table><tr><th>Désignation</th><th class="num">Montant TTC</th></tr>
      ${lines.map(([l, v]) => `<tr><td>${l}</td><td class="num">${eur(v)}</td></tr>`).join('')}
      <tr class="total"><td>Total TTC</td><td class="num">${eur(ttc)}</td></tr></table>
      <div class="box">Acompte de 30 % à la signature (${eur(ttc * 0.3)}), solde à la fin des plantations. Travaux d’avril à juin 2028, après le passage des engins du chantier.</div>
      <p>Terrasse bois en option : devis séparé (31 m², bois exotique, 7 300 € TTC).</p>`,
    )
  },

  'compte-rendu-visite.pdf': () =>
    page(
      'Compte rendu de visite de chantier',
      { name: 'Visite acquéreurs', line: 'Maison Les Tilleuls' },
      `Visite du ${date('2027-09-24')}<br>Avec ${PEOPLE.conducteur}`,
      `<h1>Compte rendu de visite : mise hors d’eau</h1>
      <p>Présents : ${PROJECT.clients}, ${PEOPLE.conducteur}.</p>
      <h2>Avancement constaté</h2><ul><li>Charpente et couverture terminées, faîtage posé.</li><li>Menuiseries extérieures en cours de pose (baies du séjour posées, chambres la semaine prochaine).</li><li>Planning tenu : cloisons à partir du 4 octobre.</li></ul>
      <h2>Points relevés</h2>
      <table><tr><th>Point</th><th>Qui</th><th>Pour quand</th></tr>
      <tr><td>Fissure sur l’enduit du pignon ouest, côté séjour</td><td>Promoteur</td><td>05/11/2027</td></tr>
      <tr><td>Gaine VMC écrasée au-dessus du dégagement</td><td>Promoteur</td><td>08/10/2027</td></tr>
      <tr><td>Hauteur d’allège de la fenêtre de la chambre 3 à vérifier</td><td>Conducteur de travaux</td><td>Prochaine visite</td></tr></table>
      <h2>Actions des acquéreurs</h2><ul><li>Envoyer le plan du cuisiniste au promoteur pour l’évacuation de l’îlot.</li><li>Choisir carrelage, faïence et parquet avant le 15 novembre.</li><li>Prochaine visite : 22 octobre 2027 (cloisons et réseaux).</li></ul>`,
    ),
}

/** Plan d'implantation du cuisiniste (vue de dessus, cotes en cm). */
export function kitchenPlanSvg() {
  const S = 140
  const W = 4.2
  const D = 3.8
  const ox = 90
  const oy = 90
  const X = (x) => ox + x * S
  const Y = (y) => oy + y * S
  const r = (x, y, w, d, fill, label, sub) =>
    `<rect x="${X(x)}" y="${Y(y)}" width="${w * S}" height="${d * S}" fill="${fill}" stroke="#2c3035" stroke-width="1.5"/>` +
    (label ? `<text x="${X(x + w / 2)}" y="${Y(y + d / 2)}" text-anchor="middle" font-size="15" font-weight="600">${label}</text>` : '') +
    (sub ? `<text x="${X(x + w / 2)}" y="${Y(y + d / 2) + 18}" text-anchor="middle" font-size="12" fill="#5c6670">${sub}</text>` : '')
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W * S + 2 * ox}" height="${D * S + 2 * oy + 40}" font-family="Inter, Arial, sans-serif">`]
  out.push(`<rect width="100%" height="100%" fill="#fff"/>`)
  out.push(`<rect x="${X(0)}" y="${Y(0)}" width="${W * S}" height="${D * S}" fill="#f6f1e8" stroke="#2c3035" stroke-width="10"/>`)
  out.push(`<line x1="${X(0.6)}" y1="${Y(D)}" x2="${X(3.8)}" y2="${Y(D)}" stroke="#f6f1e8" stroke-width="12"/>`)
  out.push(`<text x="${X(2.2)}" y="${Y(D) + 30}" text-anchor="middle" font-size="13" fill="#5c6670">ouverture sur le séjour</text>`)
  out.push(r(0.05, 0.05, 4.1, 0.65, '#b58b5c', 'Meubles bas noyer · plan terrazzo', 'évier · plaque induction · lave-vaisselle'))
  out.push(r(0.05, 0.7, 0.65, 1.8, '#b58b5c', '', ''))
  out.push(`<text x="${X(0.38)}" y="${Y(1.6)}" text-anchor="middle" font-size="13" font-weight="600" transform="rotate(-90 ${X(0.38)} ${Y(1.6)})">Colonnes four + frigo</text>`)
  out.push(r(1.4, 1.9, 2.2, 1.0, '#6f5a45', '', ''))
  out.push(`<text x="${X(2.5)}" y="${Y(2.4)}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">ÎLOT 220 × 100</text>`)
  out.push(`<text x="${X(2.5)}" y="${Y(2.4) + 18}" text-anchor="middle" font-size="12" fill="#f1e6d6">évier de préparation + coin repas</text>`)
  // Évacuation
  out.push(`<circle cx="${X(2.0)}" cy="${Y(2.3)}" r="9" fill="#c2185b"/>`)
  out.push(`<text x="${X(2.0) + 14}" y="${Y(2.3) + 30}" font-size="13" fill="#c2185b" font-weight="700">Évacuation Ø 40</text>`)
  // Cotes
  out.push(`<line x1="${X(0)}" y1="${Y(2.3)}" x2="${X(2.0)}" y2="${Y(2.3)}" stroke="#c2185b" stroke-dasharray="6 4" stroke-width="1.5"/>`)
  out.push(`<text x="${X(1.0)}" y="${Y(2.3) - 8}" text-anchor="middle" font-size="14" fill="#c2185b" font-weight="700">200</text>`)
  out.push(`<line x1="${X(2.0)}" y1="${Y(0)}" x2="${X(2.0)}" y2="${Y(2.3)}" stroke="#c2185b" stroke-dasharray="6 4" stroke-width="1.5"/>`)
  out.push(`<text x="${X(2.0) + 8}" y="${Y(1.45)}" font-size="14" fill="#c2185b" font-weight="700">230</text>`)
  out.push(`<line x1="${X(0)}" y1="${Y(0) - 40}" x2="${X(W)}" y2="${Y(0) - 40}" stroke="#2c3035" stroke-width="1.2"/>`)
  out.push(`<text x="${X(W / 2)}" y="${Y(0) - 48}" text-anchor="middle" font-size="15" font-weight="700">420</text>`)
  out.push(`<line x1="${X(0) - 40}" y1="${Y(0)}" x2="${X(0) - 40}" y2="${Y(D)}" stroke="#2c3035" stroke-width="1.2"/>`)
  out.push(`<text x="${X(0) - 50}" y="${Y(D / 2)}" text-anchor="middle" font-size="15" font-weight="700" transform="rotate(-90 ${X(0) - 50} ${Y(D / 2)})">380</text>`)
  out.push(`<text x="${ox}" y="${Y(D) + 70}" font-size="15" font-weight="700">${PEOPLE.cuisiniste} · Plan d’implantation · Cotes en cm · Devis D-27-0412</text>`)
  out.push('</svg>')
  return out.join('\n')
}


