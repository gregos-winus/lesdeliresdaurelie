/**
 * Données du projet exemple : une maison de 140 m² construite par un promoteur (VEFA) entre
 * janvier 2027 et juin 2028, pour un budget global de 900 000 €.
 *
 * Toutes les personnes et entreprises sont fictives. Les montants sont en euros (convertis en
 * centimes à l'import). La situation est figée au SITUATION : ce qui est avant est payé ou terminé,
 * ce qui est après est prévu.
 *
 * Ce fichier ne dépend de rien : il est aussi lu par scripts/exemple/ pour fabriquer les documents
 * PDF du projet, afin que les montants soient les mêmes partout.
 */

export const SITUATION = '2027-10-15'

export const PROJECT = {
  name: 'Exemple · Maison Les Tilleuls',
  icon: '🏡',
  address: 'Lot n° 7, Le Clos des Tilleuls',
  clients: 'Camille et Julien Martin',
  promoteur: 'Tilleuls Promotion',
  budget: 900_000,
  price: 780_000,
  surface: 140.6,
  plot: 800,
  start: '2027-01-11',
  delivery: '2028-06-30',
}

export const PEOPLE = {
  promoteur: 'Tilleuls Promotion (promoteur)',
  conducteur: 'Marc Lefèvre, conducteur de travaux',
  notaire: 'Office notarial du Parc',
  banque: 'Banque du Val',
  cuisiniste: 'Atelier Noyer Cuisines',
  paysagiste: 'Jardins & Terrasses du Clos',
  cloture: 'Clôtures Rivière',
  clientA: 'Camille',
  clientB: 'Julien',
  apport: 'Apport personnel',
  pret: 'Prêt immobilier',
}

// ---------- Lots de dépenses et budgets ----------

export const LOTS = [
  { key: 'vefa', name: 'Achat de la maison (VEFA)', budget: 780_000 },
  { key: 'frais', name: 'Frais d’acquisition et de financement', budget: 24_000 },
  { key: 'cuisine', name: 'Cuisine', budget: 32_000 },
  { key: 'options', name: 'Options et travaux modificatifs', budget: 18_000 },
  { key: 'jardin', name: 'Jardin et extérieurs', budget: 26_000 },
  { key: 'mobilier', name: 'Mobilier, décoration et déménagement', budget: 20_000 },
] as const

export type LotKey = (typeof LOTS)[number]['key']

/** Appels de fonds de la VEFA : pourcentage du prix, date, étape. Avant SITUATION : payé. */
export const APPELS = [
  { n: 1, step: 'Réservation (dépôt de garantie)', pct: 5, date: '2026-09-20', payer: 'Apport personnel' },
  { n: 2, step: 'Signature de l’acte authentique', pct: 20, date: '2026-12-08', payer: 'Apport personnel' },
  { n: 3, step: 'Achèvement des fondations', pct: 10, date: '2027-03-22', payer: 'Prêt immobilier' },
  { n: 4, step: 'Élévation des murs', pct: 15, date: '2027-06-14', payer: 'Prêt immobilier' },
  { n: 5, step: 'Mise hors d’eau', pct: 20, date: '2027-09-17', payer: 'Prêt immobilier' },
  { n: 6, step: 'Mise hors d’air et cloisons', pct: 10, date: '2027-12-10', payer: 'Prêt immobilier' },
  { n: 7, step: 'Achèvement des travaux', pct: 15, date: '2028-05-26', payer: 'Prêt immobilier' },
  { n: 8, step: 'Livraison et remise des clés', pct: 5, date: '2028-06-30', payer: 'Prêt immobilier' },
]

export function appelAmount(pct: number): number {
  return (PROJECT.price * pct) / 100
}

export interface DemoPayment {
  date: string
  amount: number
  payer?: string
}

export interface DemoDepense {
  title: string
  date: string
  amount: number
  category: string
  lot: LotKey
  merchant?: string
  payer?: string
  payments: DemoPayment[]
  notes?: string
  refund?: boolean
}

const pay = (date: string, amount: number, payer?: string): DemoPayment => ({ date, amount, payer })

export const DEPENSES: DemoDepense[] = [
  {
    title: 'Maison Les Tilleuls, prix VEFA (terrain compris)',
    date: '2026-09-20',
    amount: PROJECT.price,
    category: 'Achat de la maison',
    lot: 'vefa',
    merchant: PEOPLE.promoteur,
    payer: PEOPLE.pret,
    payments: APPELS.filter((a) => a.date <= SITUATION).map((a) => pay(a.date, appelAmount(a.pct), a.payer)),
    notes:
      'Paiement par appels de fonds au fil de l’avancement (VEFA). Voir l’onglet Échéancier pour les 8 appels. Les 5 premiers (70 %) sont réglés.',
  },
  // Frais d'acquisition
  {
    title: 'Frais de notaire (acte authentique)',
    date: '2026-12-08',
    amount: 18_600,
    category: 'Frais et taxes',
    lot: 'frais',
    merchant: PEOPLE.notaire,
    payer: PEOPLE.apport,
    payments: [pay('2026-12-08', 18_600, PEOPLE.apport)],
    notes: 'Frais réduits du neuf (environ 2,5 % du prix). Provision : un reliquat sera remboursé.',
  },
  {
    title: 'Remboursement du reliquat de provision sur frais',
    date: '2027-02-15',
    amount: 640,
    category: 'Frais et taxes',
    lot: 'frais',
    merchant: PEOPLE.notaire,
    payer: PEOPLE.apport,
    payments: [],
    refund: true,
  },
  {
    title: 'Frais de dossier du prêt',
    date: '2026-11-25',
    amount: 1_200,
    category: 'Frais et taxes',
    lot: 'frais',
    merchant: PEOPLE.banque,
    payer: PEOPLE.apport,
    payments: [pay('2026-11-25', 1_200, PEOPLE.apport)],
  },
  {
    title: 'Caution Crédit Logement',
    date: '2026-12-08',
    amount: 3_600,
    category: 'Frais et taxes',
    lot: 'frais',
    merchant: PEOPLE.banque,
    payer: PEOPLE.apport,
    payments: [pay('2026-12-08', 3_600, PEOPLE.apport)],
  },
  {
    title: 'Intérêts intercalaires et assurance emprunteur 2027',
    date: '2027-04-05',
    amount: 4_300,
    category: 'Frais et taxes',
    lot: 'frais',
    merchant: PEOPLE.banque,
    payer: PEOPLE.clientB,
    payments: [pay('2027-04-05', 1_000, PEOPLE.clientB), pay('2027-07-05', 1_600, PEOPLE.clientB)],
    notes: 'Dus sur les sommes débloquées pendant la construction. Deux trimestres réglés, deux à venir.',
  },
  {
    title: 'Raccordements et mise en service des compteurs (eau, électricité, fibre)',
    date: '2028-06-30',
    amount: 600,
    category: 'Frais et taxes',
    lot: 'frais',
    payer: PEOPLE.clientA,
    payments: [],
  },
  // Cuisine
  {
    title: 'Cuisine équipée sur mesure, îlot en noyer',
    date: '2027-09-28',
    amount: 26_400,
    category: 'Cuisine',
    lot: 'cuisine',
    merchant: PEOPLE.cuisiniste,
    payer: PEOPLE.clientA,
    payments: [pay('2027-09-28', 7_920, PEOPLE.clientA)],
    notes: 'Acompte de 30 % à la commande, solde de 70 % à la pose (avril 2028). Devis dans Documents.',
  },
  {
    title: 'Électroménager : four, plaque induction, hotte, lave-vaisselle, réfrigérateur',
    date: '2028-03-15',
    amount: 5_200,
    category: 'Électroménager',
    lot: 'cuisine',
    merchant: 'Boulanger',
    payer: PEOPLE.clientB,
    payments: [],
  },
  // Options et TMA
  {
    title: 'TMA : douche à l’italienne XXL dans la suite parentale',
    date: '2027-04-12',
    amount: 4_600,
    category: 'Salle de bain',
    lot: 'options',
    merchant: PEOPLE.promoteur,
    payer: PEOPLE.clientA,
    payments: [pay('2027-04-12', 2_300, PEOPLE.clientA)],
    notes: 'Travaux modificatifs acquéreur : 50 % à la signature, 50 % à la livraison.',
  },
  {
    title: 'Option parquet chêne massif à la place du stratifié',
    date: '2027-05-03',
    amount: 7_800,
    category: 'Sols et murs',
    lot: 'options',
    merchant: PEOPLE.promoteur,
    payer: PEOPLE.clientB,
    payments: [pay('2027-05-03', 2_340, PEOPLE.clientB)],
    notes: 'Séjour, chambres, bureau et dégagement (≈ 95 m²).',
  },
  {
    title: 'Prises supplémentaires et domotique (volets, éclairage)',
    date: '2027-04-12',
    amount: 2_450,
    category: 'Électricité',
    lot: 'options',
    merchant: PEOPLE.promoteur,
    payer: PEOPLE.clientB,
    payments: [pay('2027-04-12', 2_450, PEOPLE.clientB)],
  },
  {
    title: 'Pré-équipement climatisation réversible des chambres',
    date: '2027-06-01',
    amount: 1_400,
    category: 'Électricité',
    lot: 'options',
    merchant: PEOPLE.promoteur,
    payer: PEOPLE.clientA,
    payments: [pay('2027-06-01', 1_400, PEOPLE.clientA)],
  },
  {
    title: 'Borne de recharge pour voiture électrique 7 kW',
    date: '2028-05-15',
    amount: 1_590,
    category: 'Électricité',
    lot: 'options',
    payer: PEOPLE.clientB,
    payments: [],
    notes: 'Éligible au crédit d’impôt borne de recharge.',
  },
  // Jardin et extérieurs
  {
    title: 'Paysagiste : engazonnement, haies, plantation de 6 arbres',
    date: '2027-10-04',
    amount: 11_800,
    category: 'Jardin et extérieur',
    lot: 'jardin',
    merchant: PEOPLE.paysagiste,
    payer: PEOPLE.clientA,
    payments: [pay('2027-10-04', 3_540, PEOPLE.clientA)],
    notes: 'Acompte de 30 % à la signature, solde à la fin des plantations (juin 2028).',
  },
  {
    title: 'Terrasse en bois exotique, 31 m²',
    date: '2028-05-12',
    amount: 7_300,
    category: 'Jardin et extérieur',
    lot: 'jardin',
    merchant: PEOPLE.paysagiste,
    payer: PEOPLE.clientB,
    payments: [],
  },
  {
    title: 'Clôture, portail coulissant motorisé et portillon',
    date: '2027-10-10',
    amount: 5_600,
    category: 'Jardin et extérieur',
    lot: 'jardin',
    merchant: PEOPLE.cloture,
    payer: PEOPLE.clientB,
    payments: [pay('2027-10-10', 1_680, PEOPLE.clientB)],
  },
  {
    title: 'Abri de jardin en bois 7,5 m²',
    date: '2028-06-20',
    amount: 1_300,
    category: 'Jardin et extérieur',
    lot: 'jardin',
    merchant: 'Leroy Merlin',
    payer: PEOPLE.clientA,
    payments: [],
  },
  // Mobilier et déco
  {
    title: 'Canapé d’angle et méridienne en lin',
    date: '2027-10-08',
    amount: 3_290,
    category: 'Mobilier et déco',
    lot: 'mobilier',
    merchant: 'Maisons du Monde',
    payer: PEOPLE.clientA,
    payments: [pay('2027-10-08', 990, PEOPLE.clientA)],
    notes: 'Livraison prévue la semaine du 3 juillet 2028.',
  },
  {
    title: 'Table en chêne 8 personnes et chaises',
    date: '2028-06-05',
    amount: 2_450,
    category: 'Mobilier et déco',
    lot: 'mobilier',
    payer: PEOPLE.clientB,
    payments: [],
  },
  {
    title: 'Literie : 3 lits et matelas',
    date: '2028-06-05',
    amount: 4_200,
    category: 'Mobilier et déco',
    lot: 'mobilier',
    payer: PEOPLE.clientA,
    payments: [],
  },
  {
    title: 'Luminaires (suspensions cuisine, séjour, chambres)',
    date: '2028-05-20',
    amount: 1_850,
    category: 'Mobilier et déco',
    lot: 'mobilier',
    payer: PEOPLE.clientB,
    payments: [],
  },
  {
    title: 'Rideaux et stores',
    date: '2028-06-10',
    amount: 1_600,
    category: 'Mobilier et déco',
    lot: 'mobilier',
    payer: PEOPLE.clientA,
    payments: [],
  },
  {
    title: 'Déménagement',
    date: '2028-07-05',
    amount: 1_900,
    category: 'Autre',
    lot: 'mobilier',
    payer: PEOPLE.clientB,
    payments: [pay('2027-10-12', 380, PEOPLE.clientB)],
    notes: 'Arrhes de 20 % versées pour réserver la date.',
  },
]

// ---------- Échéancier ----------

export type DemoKind = 'travaux' | 'paiement' | 'autre'
export type DemoStatus = 'prevu' | 'en_cours' | 'termine'

export interface DemoEcheance {
  kind: DemoKind
  title: string
  date: string
  endDate?: string
  amount?: number
  status: DemoStatus
  who?: string
  notes?: string
}

const travaux = (title: string, date: string, endDate: string, status: DemoStatus, who: string, notes?: string): DemoEcheance => ({
  kind: 'travaux',
  title,
  date,
  endDate,
  status,
  who,
  notes,
})

const autre = (title: string, date: string, who?: string, notes?: string): DemoEcheance => ({
  kind: 'autre',
  title,
  date,
  status: date <= SITUATION ? 'termine' : 'prevu',
  who,
  notes,
})

export const ECHEANCES: DemoEcheance[] = [
  travaux('Préparation du terrain et terrassement', '2027-01-11', '2027-01-29', 'termine', 'Terrassements Morel', 'Implantation validée par le géomètre le 11/01.'),
  travaux('Fondations et réseaux sous dallage', '2027-02-01', '2027-03-19', 'termine', PEOPLE.promoteur),
  travaux('Dallage et élévation des murs', '2027-03-22', '2027-06-11', 'termine', PEOPLE.promoteur),
  travaux('Charpente et couverture (mise hors d’eau)', '2027-06-14', '2027-09-10', 'termine', 'Charpentes du Val'),
  travaux('Menuiseries extérieures (mise hors d’air)', '2027-09-13', '2027-10-08', 'termine', PEOPLE.promoteur),
  travaux('Cloisons, isolation et plâtrerie', '2027-10-04', '2027-12-03', 'en_cours', 'Plâtrerie Bernard', 'Avancement : partie jour terminée, partie nuit en cours.'),
  travaux('Électricité et plomberie (réseaux encastrés)', '2027-10-11', '2028-01-21', 'en_cours', PEOPLE.promoteur, 'Vérifier la position de l’évacuation de l’îlot (observation n° 003).'),
  travaux('Chape et plancher chauffant (pompe à chaleur)', '2028-01-10', '2028-02-04', 'prevu', PEOPLE.promoteur),
  travaux('Carrelage, faïence et parquet', '2028-02-07', '2028-03-24', 'prevu', PEOPLE.promoteur),
  travaux('Menuiseries intérieures et placards', '2028-03-13', '2028-04-07', 'prevu', PEOPLE.promoteur),
  travaux('Pose de la cuisine', '2028-04-10', '2028-04-21', 'prevu', PEOPLE.cuisiniste),
  travaux('Peintures et finitions', '2028-04-10', '2028-05-19', 'prevu', PEOPLE.promoteur),
  travaux('Aménagements extérieurs : terrasse, clôture, jardin', '2028-04-17', '2028-06-16', 'prevu', PEOPLE.paysagiste),
  travaux('Nettoyage, essais et mise en service', '2028-05-22', '2028-06-02', 'prevu', PEOPLE.promoteur),

  ...APPELS.map(
    (a): DemoEcheance => ({
      kind: 'paiement',
      title: `Appel de fonds n° ${a.n} : ${a.step} (${a.pct} %)`,
      date: a.date,
      amount: appelAmount(a.pct),
      status: a.date <= SITUATION ? 'termine' : 'prevu',
      who: PEOPLE.promoteur,
      notes: a.payer === PEOPLE.pret ? 'Déblocage du prêt demandé à la banque sur présentation de l’appel de fonds.' : 'Réglé sur l’apport personnel.',
    }),
  ),
  { kind: 'paiement', title: 'Frais de notaire', date: '2026-12-08', amount: 18_600, status: 'termine', who: PEOPLE.notaire },
  { kind: 'paiement', title: 'Cuisine : acompte de 30 %', date: '2027-09-28', amount: 7_920, status: 'termine', who: PEOPLE.cuisiniste },
  { kind: 'paiement', title: 'Cuisine : solde à la pose', date: '2028-04-21', amount: 18_480, status: 'prevu', who: PEOPLE.cuisiniste },
  { kind: 'paiement', title: 'Paysagiste : acompte de 30 %', date: '2027-10-04', amount: 3_540, status: 'termine', who: PEOPLE.paysagiste },
  { kind: 'paiement', title: 'Paysagiste : solde', date: '2028-06-16', amount: 8_260, status: 'prevu', who: PEOPLE.paysagiste },
  { kind: 'paiement', title: 'Intérêts intercalaires, 3e trimestre 2027', date: '2027-10-05', amount: 850, status: 'en_cours', who: PEOPLE.banque, notes: 'Prélèvement annoncé, pas encore débité.' },

  autre('Signature du contrat de réservation', '2026-09-20', PEOPLE.promoteur),
  autre('Offre de prêt reçue (délai de réflexion de 10 jours)', '2026-11-11', PEOPLE.banque),
  autre('Signature de l’acte authentique', '2026-12-08', PEOPLE.notaire),
  autre('Ouverture du chantier', '2027-01-11', PEOPLE.promoteur),
  autre('Date limite pour les options et travaux modificatifs', '2027-04-30', PEOPLE.promoteur),
  autre('Visite de chantier : mise hors d’eau', '2027-09-24', PEOPLE.conducteur, 'Compte rendu dans Documents.'),
  autre('Visite de chantier : cloisons et réseaux', '2027-10-22', PEOPLE.conducteur, 'Vérifier les observations ouvertes dans Suivi de chantier.'),
  autre('Choix du carrelage, de la faïence et du parquet (date limite)', '2027-11-15', PEOPLE.promoteur),
  autre('Souscrire l’assurance habitation', '2028-06-23', undefined, 'Obligatoire dès la remise des clés.'),
  autre('Opérations préalables à la réception (pré-livraison)', '2028-06-16', PEOPLE.promoteur),
  autre('Livraison et remise des clés', '2028-06-30', PEOPLE.promoteur, 'Noter les réserves sur le procès-verbal. Possibilité de consigner 5 % en cas de réserves.'),
  autre('Fin du délai pour signaler les défauts apparents', '2028-07-31', PEOPLE.promoteur, 'Un mois après la livraison, par lettre recommandée.'),
  autre('Déclaration H1 pour l’exonération de taxe foncière', '2028-09-28', 'Impôts', 'Dans les 90 jours après l’achèvement.'),
  autre('Fin de la garantie de parfait achèvement (1 an)', '2029-06-30', PEOPLE.promoteur),
  autre('Fin de la garantie biennale (équipements, 2 ans)', '2030-06-30', PEOPLE.promoteur),
  autre('Fin de la garantie décennale (10 ans)', '2038-06-30', PEOPLE.promoteur),
]

// ---------- Suivi de chantier ----------

export interface DemoObservation {
  title: string
  description: string
  status: 'ouvert' | 'en_cours' | 'termine' | 'ferme'
  lot: string
  intervenant: string
  dueDate?: string
  created: string
  /** Position sur le plan RDC, en mètres dans le repère de la maison. */
  at: { x: number; y: number }
  comments: { at: string; text: string }[]
  history: { at: string; text: string }[]
}

export const OBSERVATIONS: DemoObservation[] = [
  {
    title: 'Fissure sur l’enduit du pignon ouest',
    description: 'Fissure horizontale d’environ 60 cm à 1,20 m du sol, côté séjour.',
    status: 'en_cours',
    lot: 'Gros œuvre',
    intervenant: PEOPLE.promoteur,
    dueDate: '2027-11-05',
    created: '2027-09-24',
    at: { x: -0.15, y: 4.6 },
    comments: [
      { at: '2027-09-24T10:12:00', text: 'Photo envoyée au conducteur de travaux.' },
      { at: '2027-10-01T17:40:00', text: 'Retrait du béton selon le promoteur : reprise de l’enduit prévue avant la peinture.' },
    ],
    history: [
      { at: '2027-09-24T10:05:00', text: 'Observation créée' },
      { at: '2027-10-01T17:41:00', text: 'Statut : Ouvert → En cours' },
    ],
  },
  {
    title: 'Baie vitrée du séjour : joint d’étanchéité incomplet en partie basse',
    description: 'Le joint extérieur s’arrête à 20 cm de l’angle droit de la baie est.',
    status: 'ouvert',
    lot: 'Menuiseries extérieures',
    intervenant: PEOPLE.promoteur,
    dueDate: '2027-10-29',
    created: '2027-10-12',
    at: { x: 6.2, y: 8.75 },
    comments: [],
    history: [{ at: '2027-10-12T18:20:00', text: 'Observation créée' }],
  },
  {
    title: 'Évacuation de l’îlot de cuisine décalée de 40 cm',
    description: 'La réservation au sol ne correspond pas au plan du cuisiniste (cote 1,60 m depuis le mur ouest au lieu de 2,00 m).',
    status: 'ouvert',
    lot: 'Plomberie et sanitaires',
    intervenant: `${PEOPLE.promoteur} et ${PEOPLE.cuisiniste}`,
    dueDate: '2027-10-27',
    created: '2027-10-12',
    at: { x: 2.5, y: 2.4 },
    comments: [{ at: '2027-10-13T09:15:00', text: 'Plan de cuisine transmis au plombier. À corriger avant la chape.' }],
    history: [{ at: '2027-10-12T18:25:00', text: 'Observation créée' }],
  },
  {
    title: 'Gaine de ventilation écrasée dans les combles',
    description: 'Gaine VMC au-dessus du dégagement, aplatie par un rouleau d’isolant.',
    status: 'termine',
    lot: 'Chauffage et ventilation',
    intervenant: PEOPLE.promoteur,
    dueDate: '2027-10-08',
    created: '2027-09-24',
    at: { x: 12.4, y: 4.3 },
    comments: [{ at: '2027-10-06T16:00:00', text: 'Gaine remplacée, vérifiée lors du passage du 6 octobre.' }],
    history: [
      { at: '2027-09-24T10:30:00', text: 'Observation créée' },
      { at: '2027-10-06T16:01:00', text: 'Statut : Ouvert → Terminé' },
    ],
  },
  {
    title: 'Hauteur d’allège de la fenêtre de la chambre 3',
    description: 'Mesurée à 1,05 m au lieu de 0,95 m prévus au plan.',
    status: 'ferme',
    lot: 'Menuiseries extérieures',
    intervenant: PEOPLE.conducteur,
    created: '2027-09-24',
    at: { x: 16.0, y: -0.15 },
    comments: [{ at: '2027-09-30T11:00:00', text: 'Mesure reprise depuis le sol fini : 0,96 m. Conforme.' }],
    history: [
      { at: '2027-09-24T10:40:00', text: 'Observation créée' },
      { at: '2027-09-30T11:02:00', text: 'Statut : Ouvert → Fermé' },
    ],
  },
  {
    title: 'Prise de courant manquante côté lit, chambre 1',
    description: 'Prise commandée en option (TMA) non posée à droite du lit.',
    status: 'ouvert',
    lot: 'Électricité',
    intervenant: PEOPLE.promoteur,
    dueDate: '2027-11-12',
    created: '2027-10-12',
    at: { x: 14.5, y: 5.2 },
    comments: [],
    history: [{ at: '2027-10-12T18:30:00', text: 'Observation créée' }],
  },
  {
    title: 'Traces d’humidité sur la dalle de la buanderie',
    description: 'Auréole d’environ 1 m² le long du mur nord, après les pluies du week-end.',
    status: 'en_cours',
    lot: 'Gros œuvre',
    intervenant: PEOPLE.promoteur,
    dueDate: '2027-10-22',
    created: '2027-10-05',
    at: { x: 7.9, y: 0.45 },
    comments: [{ at: '2027-10-08T08:45:00', text: 'Le promoteur fait passer l’étancheur pour vérifier le relevé.' }],
    history: [
      { at: '2027-10-05T19:00:00', text: 'Observation créée' },
      { at: '2027-10-08T08:46:00', text: 'Statut : Ouvert → En cours' },
    ],
  },
  {
    title: 'Seuil de la porte d’entrée à vérifier (accessibilité)',
    description: 'Le ressaut doit rester inférieur à 2 cm. À mesurer après la pose du carrelage.',
    status: 'ouvert',
    lot: 'Menuiseries extérieures',
    intervenant: PEOPLE.conducteur,
    dueDate: '2028-03-31',
    created: '2027-10-12',
    at: { x: 5.4, y: -0.15 },
    comments: [],
    history: [{ at: '2027-10-12T18:35:00', text: 'Observation créée' }],
  },
]

// ---------- Inspirations ----------

export interface DemoReference {
  merchant: string
  title: string
  price: number
}

export interface DemoInspiration {
  /** Fichier dans public/exemple/inspirations/ (sans extension), ou absent pour un simple lien. */
  file?: string
  name: string
  room: string
  notes: string
  url?: string
  palette?: string[]
  materials?: string[]
  references: DemoReference[]
}

export const INSPIRATIONS: DemoInspiration[] = [
  {
    file: 'salon',
    name: 'Salon chaleureux, bois clair et lin',
    room: 'Salon',
    notes: 'canapé d’angle en lin vert sauge\nAmbiance douce, parquet chêne clair, tapis en jute, beaucoup de lumière naturelle.',
    palette: ['#efe6d8', '#d8b98c', '#8a9a8c', '#3f4a3c', '#c7704b'],
    materials: ['Parquet chêne massif', 'Lin lavé', 'Jute', 'Rotin'],
    references: [
      { merchant: 'Maisons du Monde', title: 'Canapé d’angle 5 places en lin', price: 3_290 },
      { merchant: 'La Redoute', title: 'Canapé d’angle lin lavé', price: 2_690 },
      { merchant: 'IKEA', title: 'Canapé d’angle 5 places, housse lin', price: 1_499 },
    ],
  },
  {
    file: 'cuisine',
    name: 'Cuisine noyer et terrazzo, îlot central',
    room: 'Cuisine',
    notes: 'suspension en verre fumé pour îlot\nFaçades noyer, plan de travail terrazzo clair, robinetterie noire mate.',
    palette: ['#f3efe8', '#6f5a45', '#d9d4cb', '#1f2328', '#b58b5c'],
    materials: ['Placage noyer', 'Terrazzo', 'Laiton brossé', 'Verre fumé'],
    references: [
      { merchant: 'Made in Design', title: 'Suspension verre fumé Ø 30 cm', price: 289 },
      { merchant: 'Leroy Merlin', title: 'Suspension verre fumé', price: 119 },
      { merchant: 'ManoMano', title: 'Lot de 3 suspensions verre fumé', price: 159 },
    ],
  },
  {
    file: 'chambre',
    name: 'Suite parentale terracotta et blanc',
    room: 'Chambre',
    notes: 'tête de lit en cannage 180 cm\nMur d’accent terracotta derrière le lit, linge de lit en lin blanc.',
    palette: ['#faf7f2', '#c7704b', '#e7c9a9', '#7a4b35', '#a3a58d'],
    materials: ['Cannage', 'Lin', 'Peinture terracotta mate', 'Chêne'],
    references: [
      { merchant: 'Maisons du Monde', title: 'Tête de lit en cannage 180 cm', price: 349 },
      { merchant: 'Sklum', title: 'Tête de lit rotin et cannage 180', price: 229 },
    ],
  },
  {
    file: 'salle-de-bain',
    name: 'Douche à l’italienne et zellige vert sauge',
    room: 'Salle de bain',
    notes: 'colonne de douche thermostatique noire\nZellige vert sauge en fond de douche, meuble vasque en chêne, paroi fixe.',
    palette: ['#f4f3ee', '#9db5a0', '#5f7a64', '#1f2328', '#c9a67a'],
    materials: ['Zellige', 'Chêne huilé', 'Robinetterie noir mat', 'Terrazzo au sol'],
    references: [
      { merchant: 'Leroy Merlin', title: 'Colonne de douche thermostatique noir mat', price: 349 },
      { merchant: 'Castorama', title: 'Colonne de douche thermostatique noire', price: 279 },
      { merchant: 'Amazon', title: 'Ensemble de douche thermostatique noir', price: 219 },
    ],
  },
  {
    file: 'bureau',
    name: 'Bureau avec bibliothèque sur mesure',
    room: 'Bureau',
    notes: 'bibliothèque murale chêne et vert profond\nRangements toute hauteur, bureau face à la fenêtre, lampe articulée.',
    palette: ['#f2efe9', '#2f4f46', '#cfa877', '#e3dccf', '#1f2328'],
    materials: ['Chêne', 'Peinture vert profond', 'Acier noir', 'Feutre'],
    references: [
      { merchant: 'IKEA', title: 'Bibliothèque modulable 4 colonnes', price: 396 },
      { merchant: 'Tikamoon', title: 'Bibliothèque en chêne massif', price: 1_190 },
    ],
  },
  {
    file: 'jardin',
    name: 'Jardin méditerranéen, terrasse bois et olivier',
    room: 'Extérieur et jardin',
    notes: 'salon de jardin en teck 6 places\nOlivier en pot, graminées, guirlande lumineuse au-dessus de la table.',
    palette: ['#f1ece2', '#a3a58d', '#5f7a4a', '#b98d62', '#e2b763'],
    materials: ['Bois exotique', 'Teck', 'Graviers clairs', 'Terre cuite'],
    references: [
      { merchant: 'Maisons du Monde', title: 'Salon de jardin teck 6 places', price: 1_299 },
      { merchant: 'Leroy Merlin', title: 'Salon de jardin teck 6 places', price: 899 },
      { merchant: 'Castorama', title: 'Ensemble table et chaises en teck', price: 749 },
    ],
  },
  {
    file: 'facade',
    name: 'Façade enduit blanc cassé et menuiseries anthracite',
    room: 'Façade',
    notes: 'portail coulissant aluminium anthracite\nToiture tuiles terre cuite, volets roulants intégrés, éclairage de façade.',
    palette: ['#f1ede4', '#3d4349', '#9c5a3c', '#c8c2b5', '#5c9a45'],
    materials: ['Enduit gratté fin', 'Aluminium anthracite', 'Tuiles terre cuite', 'Pierre'],
    references: [
      { merchant: 'Leroy Merlin', title: 'Portail coulissant aluminium 3,50 m', price: 1_890 },
      { merchant: 'Castorama', title: 'Portail coulissant alu anthracite', price: 1_690 },
    ],
  },
  {
    file: 'buanderie',
    name: 'Buanderie pratique et lumineuse',
    room: 'Buanderie',
    notes: 'meuble colonne pour lave-linge et sèche-linge\nPlan de travail au-dessus des machines, évier profond, paniers.',
    palette: ['#f6f4ef', '#cfd8dc', '#7c8b93', '#cfa877', '#ffffff'],
    materials: ['Mélaminé blanc', 'Chêne', 'Céramique', 'Osier'],
    references: [
      { merchant: 'IKEA', title: 'Meuble pour lave-linge et sèche-linge en colonne', price: 249 },
      { merchant: 'Lapeyre', title: 'Meuble buanderie colonne', price: 459 },
    ],
  },
  {
    name: 'Idées de dressing en U',
    room: 'Chambre',
    url: 'https://www.pinterest.fr/search/pins/?q=dressing%20en%20U',
    notes: 'dressing en U avec penderies et tiroirs\nPour le dressing de la suite parentale (2,20 × 1,80 m).',
    references: [],
  },
  {
    name: 'Entrées avec banc et placard',
    room: 'Entrée',
    url: 'https://www.houzz.fr/photos/entree-avec-banc-et-placard',
    notes: 'banc d’entrée avec rangement à chaussures',
    references: [],
  },
]

// ---------- Documents ----------

export interface DemoDocument {
  /** Fichier dans public/exemple/documents/. */
  file: string
  name: string
  category: 'contrats' | 'echeancier' | 'devis' | 'cuisine' | 'photos' | 'autres' | 'terrain'
  notes?: string
}

export const DOCUMENTS: DemoDocument[] = [
  { file: 'presentation.pdf', name: 'À lire : présentation du projet exemple.pdf', category: 'autres', notes: 'Ce que montre chaque onglet avec ce projet exemple.' },
  { file: 'contrat-reservation.pdf', name: 'Contrat de réservation VEFA.pdf', category: 'contrats', notes: 'Signé le 20/09/2026. Dépôt de garantie de 5 %.' },
  { file: 'notice-descriptive.pdf', name: 'Notice descriptive.pdf', category: 'contrats', notes: 'Prestations prévues au contrat, lot par lot.' },
  { file: 'assurance-dommages-ouvrage.pdf', name: 'Attestation assurance dommages-ouvrage.pdf', category: 'contrats' },
  { file: 'echeancier-appels-de-fonds.pdf', name: 'Échéancier des appels de fonds VEFA.pdf', category: 'echeancier' },
  { file: 'appel-de-fonds-5.pdf', name: 'Appel de fonds n° 5, mise hors d’eau.pdf', category: 'echeancier', notes: 'Réglé le 17/09/2027 par déblocage du prêt.' },
  { file: 'devis-cuisine.pdf', name: 'Devis cuisine Atelier Noyer.pdf', category: 'devis', notes: 'Signé le 28/09/2027, acompte de 30 % versé.' },
  { file: 'devis-paysagiste.pdf', name: 'Devis paysagiste.pdf', category: 'devis', notes: 'Signé le 04/10/2027.' },
  { file: 'plan-cuisine.png', name: 'Plan de cuisine (cuisiniste).png', category: 'cuisine', notes: 'Implantation de l’îlot : évacuation à 2,00 m du mur ouest.' },
  { file: 'compte-rendu-visite.pdf', name: 'Compte rendu de visite de chantier du 24-09-2027.pdf', category: 'autres' },
]

export interface DemoPlan {
  file: string
  name: string
  category: 'plans' | 'plans3d'
  notes?: string
  /** Largeur réelle de l'image, en mètres (pour la pose au sol dans la vue 3D). */
  widthM?: number
}

export const PLANS: DemoPlan[] = [
  { file: 'maquette.glb', name: 'Maquette 3D maison et jardin.glb', category: 'plans3d', notes: 'Cliquez sur une pièce pour voir sa surface et son revêtement.' },
  { file: 'plan-rdc.png', name: 'Plan RDC coté.png', category: 'plans', notes: 'Plan de vente, indice B. Les observations de chantier y sont placées.', widthM: 22 },
  { file: 'plan-de-masse.png', name: 'Plan de masse.png', category: 'plans', notes: 'Parcelle de 800 m², implantation et jardin.', widthM: 36.4 },
]

/** Position d'un point du plan RDC (mètres) dans l'image plan-rdc.png (de 0 à 1). Voir scripts/exemple/svg.mjs. */
export function planPin(x: number, y: number): { x: number; y: number } {
  return { x: (x + 2.2) / 22, y: (y + 2.6) / 14.6 }
}
