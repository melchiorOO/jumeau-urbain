// Tous les réglages chiffrés du prototype, en un seul endroit.
// Ce sont des PROPOSITIONS de l'équipe, pas des normes : chaque valeur est modifiable ici.

export const reglagesScore = {
  poids: { danger: 50, signalements: 20, lieu: 20, anciennete: 10 },
  signalementsMax: 10, // au-delà, le nombre ne compte plus
  lieuPleinM: 50, // à moins de 50 m d'un lieu sensible, le facteur lieu vaut 1
  lieuNulM: 200, // à 200 m et plus, il vaut 0
  ancienneteMaxJours: 30,
  plafondParNavigateur: 3, // un même navigateur compte au plus 3 fois sur un incident
};

/** Pénalités de l'indice de santé d'un tronçon, par gravité (section 5.2). */
export const reglagesSante = {
  penaliteParGravite: { 1: 3, 2: 7, 3: 15, 4: 30, 5: 60 } as Record<number, number>,
  penaliteReparation: 5,
  penaliteReparationMax: 25,
  fenetreReparationsJours: 365,
};

export const reglagesSignalement = {
  rayonDoublonM: 30,
  delaiMemeIncidentH: 24,
  seuilConfiance: 0.6,
  rattachementEquipementM: 30,
};

/** L'habitant attend devant son écran : au-delà du total, le signalement est gardé « à vérifier » sans l'avis de l'IA. */
export const reglagesIa = {
  delaiEssaiMs: 12_000,
  delaiTotalMs: 18_000,
  pauseAvantNouvelEssaiMs: 400,
  /** Photos envoyées à la vraie IA par jour, tous habitants confondus. Modifiable sans toucher au code : IA_LIMITE_PAR_JOUR. */
  analysesParJour: 200,
};

export const reglagesFraicheur = {
  aRevérifierApresJours: 14,
};

export const reglagesPassage = {
  rayonQuestionM: 60,
  vitesseMaxKmh: 10,
  delaiEntreQuestionsH: 24,
  /**
   * Mode navigation (demande du 30 déc. 2026, « le même pop-up que dans Waze ») : la question est posée en roulant,
   * une seule touche, et disparaît seule. Mettre `autorisee: false` revient à la règle de la mission
   * (rien au-dessus de 10 km/h : la question attend l'arrêt).
   */
  conduite: { autorisee: true, rayonQuestionM: 250, vitesseMaxKmh: 90 },
};

/** Temps d'intervention par catégorie, en minutes. Hypothèses à remplacer par celles des services. */
export const dureesIntervention: Record<string, number> = {
  voirie: 30,
  dechets: 10,
  tags: 25,
  eclairage: 20,
  mobilier: 20,
  espaces_verts: 30,
  eau_reseaux: 40,
  nuisances: 10,
  reverification: 3,
};

export const reglagesTournee = {
  vitesseMoyenneKmh: 20, // véhicule en ville, arrêts compris
  coefficientVolOiseau: 1.3, // repli quand le réseau de rues ne relie pas deux points
  detourRaisonnableM: 400,
  // Tournées courtes, à la demande de l'utilisateur (30 déc. 2026) : 2 h 30 et 6 arrêts au plus.
  dureeParDefautMin: 150,
  arretsMax: 6,
  candidatsMax: 60, // incidents comparés pour une tournée, les plus prioritaires d'abord
  heureDebutParDefaut: "08:00",
  /** Une minute d'attente d'un danger élevé (gravité 4) « coûte » autant que 0,3 minute de conduite. */
  poidsAttenteDanger: 0.3,
};

/** La liste du matin : une journée de travail. Jusqu'à 10 arrêts, le meilleur ordre est garanti (domaine/optimisation.ts). */
export const reglagesMatin = { arretsMax: 10, dureeMin: 420 };

/**
 * Vitesses utiles en km/h par type de voie (feux et carrefours compris). HYPOTHÈSES de départ, pas des mesures :
 * les trajets GPS des agents les corrigent peu à peu (src/domaine/vitesses.ts).
 * Zone piétonne : au pas, pour n'y entrer que si l'arrêt s'y trouve.
 */
export const vitessesParVoie: Record<string, number> = {
  motorway: 95, motorway_link: 50,
  trunk: 70, trunk_link: 45,
  primary: 36, primary_link: 30,
  secondary: 32, secondary_link: 28,
  tertiary: 28, tertiary_link: 25,
  unclassified: 26,
  residential: 20,
  living_street: 10,
  pedestrian: 5,
};

/**
 * Limitations de vitesse (OpenStreetMap). Une route limitée plus haut que la référence de son type est parcourue plus vite,
 * une rue limitée plus bas, plus lentement. Références et part utile : HYPOTHÈSES.
 */
export const reglagesLimitation = {
  referenceVilleKmh: 50, // limitation supposée dans vitessesParVoie, sauf pour les types ci-dessous
  referenceKmh: { motorway: 110, motorway_link: 70, trunk: 90, trunk_link: 70 } as Record<string, number>,
  partUtile: 0.8, // dans une zone lente, on roule en moyenne à 80 % de la limitation au plus
};

/** Voies privées ou interdites aux véhicules : jamais en raccourci, seulement s'il n'y a pas d'autre moyen d'atteindre un arrêt. */
export const reglagesAcces = {
  vitesseKmh: 10, // HYPOTHÈSE
  poids: 1000, // une seconde y « coûte » autant que 1 000 secondes ailleurs ; la durée annoncée, elle, reste la vraie
};

export const reglagesApprentissage = {
  distanceAprioriM: 5000, // poids de l'hypothèse : après 5 km mesurés sur un type de voie, mesure et hypothèse comptent autant
  ecartMax: 2, // une vitesse apprise reste entre la moitié et le double de l'hypothèse
  arretMaxS: 90, // immobile plus longtemps : c'est une pause, pas un feu rouge
  trouMaxS: 15, // au-delà entre deux positions, le signal a été perdu
  rayonVoieM: 20,
};

export const reglagesRecalcul = {
  positionsHorsTrace: 3, // positions GPS de suite loin du tracé avant de recalculer
  delaiEntreRecalculsS: 15,
  vitesseMinCapKmh: 8, // plus lent, le GPS ne sait pas dans quel sens on va
  demiTourS: 30, // temps compté pour un demi-tour
  ecartCapM: 20, // une rue perpendiculaire à la marche « compte » comme si elle était 20 m plus loin
};

export const reglagesCapteur = {
  vitesseMinKmh: 10,
  vitesseMaxKmh: 60,
  precisionGpsMaxM: 20,
  rayonRegroupementM: 15,
  rayonRalentisseurM: 15,
  passagesMin: 3,
  delaiRecreationJours: 30,
  fenetreSeuilS: 3, // seuil adaptatif calculé sur les 3 dernières secondes
  multiplicateurSeuil: 4, // un choc dépasse 4 fois l'écart type récent
  seuilMinimumMs2: 4, // en dessous, ce n'est jamais un choc
};

/** Coûts : volontairement vides. La mairie remplit ; l'interface affiche « hypothèse ». */
export const coutsHypotheses = {
  rebouchageEuros: null as number | null,
  refectionTronconEuros: null as number | null,
};
