import daysCoreRaw from './days-core.json';
import wordsRaw from './words.json';
import levelTestRaw from './level-test.json';
import type {
  CourseDay,
  CourseExercise,
  LearningGoal,
  PlacementQuestion,
  WordItem,
} from '../types';

export const WORDS_DATA = wordsRaw as WordItem[];
export const LEVEL_TEST_QUESTIONS = levelTestRaw as PlacementQuestion[];
const CORE_DAYS = daysCoreRaw as CourseDay[];

const CORE_DAY_MAP = new Map<number, CourseDay>(CORE_DAYS.map((d) => [d.day, d]));

export function formatDayLabel(day: number): string {
  if (day <= 0) {
    return `Bases ${day + 14} / 14`;
  }
  return `Jour ${day} / 90`;
}

export function getPhaseInfo(day: number): { level: 0 | 1 | 2 | 3; label: string } {
  if (day <= 0) return { level: 0, label: 'Module Bases · Réflexes A1' };
  if (day <= 30) return { level: 1, label: 'Niveau 1 · Consolider' };
  if (day <= 60) return { level: 2, label: 'Niveau 2 · Cap B1' };
  return { level: 3, label: 'Niveau 3 · Fluidité & Technique' };
}

interface GrammarBlueprint {
  theme: string;
  tag: string;
  rule: string;
  modelEn: string;
  modelFr: string;
  choiceQ: string;
  choiceOpts: [string, string, string];
  choiceAns: string;
  fillQ: string;
  fillAns: string;
  orderWords: string[];
  orderAns: string;
  translateFr: string;
  translateEn: string;
  productionFr: string;
  mustUse: string[];
}

const BASICS_BLUEPRINTS: GrammarBlueprint[] = [
  {
    theme: 'Verbe être (am / is / are) & présentations',
    tag: 'present-be',
    rule: "Utilise 'is' avec he/she/it, 'are' avec you/we/they et 'am' avec I.",
    modelEn: 'I am Abdoul. My desk is clean and the tools are ready.',
    modelFr: 'Je suis Abdoul. Mon bureau est propre et les outils sont prêts.',
    choiceQ: 'The new resistor ___ on the table.',
    choiceOpts: ['am', 'is', 'are'],
    choiceAns: 'is',
    fillQ: 'We ___ (be) ready to test the circuit.',
    fillAns: 'are',
    orderWords: ['is', 'This', 'sensor', 'accurate', 'very'],
    orderAns: 'This sensor is very accurate',
    translateFr: 'La batterie est prête pour le test.',
    translateEn: 'The battery is ready for the test.',
    productionFr: "Présente-toi et décris 2 objets autour de toi avec 'am', 'is' ou 'are'.",
    mustUse: ['is'],
  },
  {
    theme: 'Articles (a / an / the) & objets du quotidien',
    tag: 'articles',
    rule: "Utilise 'an' devant un son voyelle (an antenna, an hour), 'a' devant une consonne.",
    modelEn: 'I need a resistor and an antenna for the prototype.',
    modelFr: "J'ai besoin d'une résistance et d'une antenne pour le prototype.",
    choiceQ: 'Place ___ external antenna near the window.',
    choiceOpts: ['a', 'an', 'two'],
    choiceAns: 'an',
    fillQ: 'Yesterday I bought ___ (a/an) multimeter at the market.',
    fillAns: 'a',
    orderWords: ['need', 'I', 'an', 'accurate', 'sensor'],
    orderAns: 'I need an accurate sensor',
    translateFr: "C'est un signal faible dans la pièce.",
    translateEn: 'It is a weak signal in the room.',
    productionFr: 'Écris 2 phrases avec des objets techniques en utilisant a, an et the.',
    mustUse: ['an'],
  },
  {
    theme: 'Prépositions de lieu (on / in / between)',
    tag: 'prepositions',
    rule: "'on' = posé sur, 'in' = à l'intérieur de, 'between' = entre deux éléments.",
    modelEn: 'The wire is between pin 2 and ground, inside a small box.',
    modelFr: 'Le fil est entre la broche 2 et la masse, dans un petit boîtier.',
    choiceQ: 'Connect the switch ___ the battery and the LED.',
    choiceOpts: ['between', 'in', 'into'],
    choiceAns: 'between',
    fillQ: 'The notes are ___ (dans) my backpack.',
    fillAns: 'in',
    orderWords: ['on', 'The', 'board', 'is', 'the', 'desk'],
    orderAns: 'The board is on the desk',
    translateFr: 'Le capteur est sur le toit.',
    translateEn: 'The sensor is on the roof.',
    productionFr: 'Décris où se trouvent deux objets sur ton bureau en anglais.',
    mustUse: ['on'],
  },
  {
    theme: 'Présent simple : habitudes & 3e personne (-s)',
    tag: 'present-simple',
    rule: "À la 3e personne du singulier (he/she/it), le verbe prend -s ou -ies au présent simple.",
    modelEn: 'My sister works in town and checks her messages every evening.',
    modelFr: 'Ma sœur travaille en ville et consulte ses messages chaque soir.',
    choiceQ: 'He ___ English for twenty minutes every morning.',
    choiceOpts: ['practice', 'practices', 'practicing'],
    choiceAns: 'practices',
    fillQ: 'The router ___ (blink) green when it connects.',
    fillAns: 'blinks',
    orderWords: ['starts', 'Class', 'every', 'at', 'eight', 'morning'],
    orderAns: 'Class starts at eight every morning',
    translateFr: 'Mon ami habite près du campus.',
    translateEn: 'My friend lives near the campus.',
    productionFr: 'Décris deux habitudes quotidiennes d’un proche en utilisant -s au verbe.',
    mustUse: ['every'],
  },
  {
    theme: 'Nombres, heures & rendez-vous simples',
    tag: 'numbers-time',
    rule: "'Half past X' = Xh30 ; 'quarter past X' = Xh15 ; 'at' introduit l'heure précise.",
    modelEn: 'I wake up at half past six and leave home at quarter past seven.',
    modelFr: 'Je me réveille à 6 h 30 et je quitte la maison à 7 h 15.',
    choiceQ: 'The meeting starts at half past nine (___).',
    choiceOpts: ['09:30', '09:15', '08:30'],
    choiceAns: '09:30',
    fillQ: 'We meet ___ (à) ten o’clock in the lab.',
    fillAns: 'at',
    orderWords: ['leaves', 'bus', 'The', 'at', 'seven'],
    orderAns: 'The bus leaves at seven',
    translateFr: 'Le cours commence à huit heures et demie.',
    translateEn: 'The class starts at half past eight.',
    productionFr: 'Écris 2 phrases avec tes horaires habituels de réveil et de travail.',
    mustUse: ['at'],
  },
  {
    theme: 'Capacité & besoins essentiels (can / need / want)',
    tag: 'modals',
    rule: "Après 'can', utilise directement le verbe sans 'to' (I can speak). Avec 'need/want', utilise 'to + verbe'.",
    modelEn: 'I can read technical diagrams, and I want to speak fluently with my team.',
    modelFr: 'Je sais lire des schémas techniques et je veux parler couramment avec mon équipe.',
    choiceQ: 'She ___ explain the problem clearly in English.',
    choiceOpts: ['can', 'cans', 'can to'],
    choiceAns: 'can',
    fillQ: 'I need ___ (buy) a new USB cable today.',
    fillAns: 'to buy',
    orderWords: ['can', 'We', 'test', 'the', 'unit', 'now'],
    orderAns: 'We can test the unit now',
    translateFr: 'Je veux améliorer mon anglais oral.',
    translateEn: 'I want to improve my spoken English.',
    productionFr: 'Écris une chose que tu sais faire (can) et une chose dont tu as besoin (need).',
    mustUse: ['can'],
  },
];

const LEVEL1_BLUEPRINTS: GrammarBlueprint[] = [
  {
    theme: 'Passé irrégulier (went / took / saw / made)',
    tag: 'past-irregular',
    rule: 'Les verbes irréguliers ont une forme propre au passé : go→went, take→took, see→saw, make→made.',
    modelEn: 'Yesterday I took the bus to campus and saw a great robotics demo.',
    modelFr: "Hier j'ai pris le bus pour le campus et j'ai vu une super démo de robotique.",
    choiceQ: 'Last Tuesday we ___ three measurements in the rain.',
    choiceOpts: ['take', 'took', 'taked'],
    choiceAns: 'took',
    fillQ: 'She ___ (see) a loose wire inside the enclosure.',
    fillAns: 'saw',
    orderWords: ['made', 'We', 'a', 'backup', 'plan', 'yesterday'],
    orderAns: 'We made a backup plan yesterday',
    translateFr: "J'ai vu le message ce matin.",
    translateEn: 'I saw the message this morning.',
    productionFr: "Raconte en 2-3 phrases ce que tu as fait hier avec 'went', 'took' ou 'saw'.",
    mustUse: ['took'],
  },
  {
    theme: 'Comparatifs (faster, more reliable)',
    tag: 'comparatives',
    rule: 'Adjectif court → -er + than ; adjectif long → more + adjectif + than.',
    modelEn: 'Ethernet is faster and more reliable than public Wi-Fi in the lab.',
    modelFr: 'Ethernet est plus rapide et plus fiable que le Wi-Fi public au labo.',
    choiceQ: 'LoRa has a ___ range than Bluetooth.',
    choiceOpts: ['long', 'longer', 'longest'],
    choiceAns: 'longer',
    fillQ: 'This sensor is ___ (more/most) accurate than the old one.',
    fillAns: 'more',
    orderWords: ['is', 'Fiber', 'faster', 'than', 'copper'],
    orderAns: 'Fiber is faster than copper',
    translateFr: 'Ce câble est plus court que celui-là.',
    translateEn: 'This cable is shorter than that one.',
    productionFr: 'Compare deux outils, appareils ou moyens de transport en 2 phrases.',
    mustUse: ['than'],
  },
  {
    theme: 'Modaux de conseil et capacité (can / should / must)',
    tag: 'modals',
    rule: "Après can/should/must, jamais de 'to' ni de -s : base verbale directe.",
    modelEn: 'You should check the polarity first, and you must turn off the power before soldering.',
    modelFr: "Tu devrais d'abord vérifier la polarité, et tu dois couper l'alimentation avant de souder.",
    choiceQ: 'We ___ calibrate the node before installing it.',
    choiceOpts: ['should', 'should to', 'shoulds'],
    choiceAns: 'should',
    fillQ: 'You ___ (must/must to) wear safety glasses in the workshop.',
    fillAns: 'must',
    orderWords: ['check', 'You', 'should', 'the', 'logs', 'first'],
    orderAns: 'You should check the logs first',
    translateFr: 'Tu devrais sauvegarder ton code.',
    translateEn: 'You should back up your code.',
    productionFr: 'Donne 2 conseils pratiques à un débutant avec should et must.',
    mustUse: ['should'],
  },
  {
    theme: 'Raconter sa famille & sa journée passée (visit / go / stay)',
    tag: 'past-irregular',
    rule: "Pour parler d'un déplacement passé, utilise 'I went to see...' (jamais 'I am going' avec 'yesterday').",
    modelEn: 'Yesterday I went to visit my family and stayed at my father’s house for dinner.',
    modelFr: "Hier je suis allé rendre visite à ma famille et je suis resté dîner chez mon père.",
    choiceQ: 'Last Sunday I ___ to see my two sisters.',
    choiceOpts: ['am going', 'went', 'go'],
    choiceAns: 'went',
    fillQ: 'On my way home, I ___ (meet) an old friend.',
    fillAns: 'met',
    orderWords: ['visited', 'I', 'my', 'family', 'yesterday'],
    orderAns: 'I visited my family yesterday',
    translateFr: 'Hier je suis allé voir mon père chez lui.',
    translateEn: 'Yesterday I went to see my father at his house.',
    productionFr: 'Raconte ta dernière visite chez un proche ou un ami en 2-3 phrases au passé.',
    mustUse: ['went'],
  },
  {
    theme: 'Adverbes de fréquence & place dans la phrase',
    tag: 'frequency-adverbs',
    rule: "L'adverbe (always, often, sometimes, occasionally) se place AVANT le verbe principal, mais APRÈS 'be'.",
    modelEn: 'I always review my notes at night, and I occasionally meet friends on weekends.',
    modelFr: 'Je relis toujours mes notes le soir et je vois parfois des amis le week-end.',
    choiceQ: 'Choose the natural word order:',
    choiceOpts: [
      'I occasionally visit my friend at her house.',
      'I visit occasionally my friend at her house.',
      'Occasionally I am visit my friend.',
    ],
    choiceAns: 'I occasionally visit my friend at her house.',
    fillQ: 'She ___ (always / check) her emails before nine.',
    fillAns: 'always checks',
    orderWords: ['never', 'We', 'skip', 'morning', 'practice'],
    orderAns: 'We never skip morning practice',
    translateFr: 'Je teste toujours ma carte avant la réunion.',
    translateEn: 'I always test my board before the meeting.',
    productionFr: 'Écris 2 phrases sur ta routine avec always et occasionally ou sometimes.',
    mustUse: ['always'],
  },
  {
    theme: 'Futur proche & projets (going to / will)',
    tag: 'future-plans',
    rule: "'going to' exprime une intention ou un plan déjà décidé ; 'will' exprime une décision prise sur le moment ou une prévision.",
    modelEn: 'Next week I am going to build a new weather station and test its battery life.',
    modelFr: 'La semaine prochaine je vais construire une nouvelle station météo et tester son autonomie.',
    choiceQ: 'Tomorrow morning we ___ solder the prototype.',
    choiceOpts: ['are going to', 'going to', 'will to'],
    choiceAns: 'are going to',
    fillQ: 'I think the test ___ (take) about twenty minutes.',
    fillAns: 'will take',
    orderWords: ['going', 'am', 'I', 'to', 'practice', 'tonight'],
    orderAns: 'I am going to practice tonight',
    translateFr: 'Je vais appeler mon collègue demain matin.',
    translateEn: 'I am going to call my colleague tomorrow morning.',
    productionFr: 'Décris 2 actions concrètes que tu vas faire demain ou cette semaine.',
    mustUse: ['going'],
  },
  {
    theme: 'Durées & repères temporels (for / since / ago)',
    tag: 'preposition-time',
    rule: "'for' + durée (for two hours), 'since' + point de départ (since Monday), 'ago' après la durée (two days ago).",
    modelEn: 'I started this project three weeks ago, and the sensor ran continuously for forty hours.',
    modelFr: "J'ai commencé ce projet il y a trois semaines et le capteur a tourné en continu pendant quarante heures.",
    choiceQ: 'The gateway stayed online ___ six hours straight.',
    choiceOpts: ['since', 'for', 'ago'],
    choiceAns: 'for',
    fillQ: 'We deployed the first node two months ___.',
    fillAns: 'ago',
    orderWords: ['tested', 'We', 'it', 'for', 'three', 'days'],
    orderAns: 'We tested it for three days',
    translateFr: 'J’ai acheté ce composant il y a deux jours.',
    translateEn: 'I bought this component two days ago.',
    productionFr: 'Écris 2 phrases avec une durée en utilisant for et ago.',
    mustUse: ['for'],
  },
  {
    theme: 'Demander de l’aide & clarifier au quotidien',
    tag: 'past-questions',
    rule: "Utilise 'Could you repeat that?' ou 'How do you say...?' pour garder une conversation fluide sans bloquer.",
    modelEn: 'Excuse me, could you speak a bit slower? How do you say this component in English?',
    modelFr: 'Excusez-moi, pourriez-vous parler un peu plus lentement ? Comment dit-on ce composant en anglais ?',
    choiceQ: '___ you explain that step again, please?',
    choiceOpts: ['Could', 'Do can', 'Should to'],
    choiceAns: 'Could',
    fillQ: 'Sorry, I did not ___ (understand) the last word.',
    fillAns: 'understand',
    orderWords: ['repeat', 'Could', 'please', 'you', 'that'],
    orderAns: 'Could you repeat that please',
    translateFr: 'Pourrais-tu parler un peu plus lentement ?',
    translateEn: 'Could you speak a bit slower?',
    productionFr: 'Écris 2 phrases polies pour demander une précision ou de l’aide en anglais.',
    mustUse: ['could'],
  },
];

const LEVEL2_BLUEPRINTS: GrammarBlueprint[] = [
  {
    theme: 'Conditionnel 1 & scénarios techniques',
    tag: 'conditional-1',
    rule: "Après 'If', utilise le présent simple ; utilise 'will' uniquement dans la conséquence.",
    modelEn: 'If we reduce the sampling rate, the battery will last twice as long.',
    modelFr: "Si nous réduisons la fréquence d'échantillonnage, la batterie durera deux fois plus longtemps.",
    choiceQ: 'If the server ___ down, the node will buffer data locally.',
    choiceOpts: ['goes', 'will go', 'went'],
    choiceAns: 'goes',
    fillQ: 'If you test it now, you ___ (find) the bug quickly.',
    fillAns: 'will find',
    orderWords: ['If', 'rain', 'starts', 'we', 'will', 'stay', 'inside'],
    orderAns: 'If rain starts we will stay inside',
    translateFr: 'Si la tension baisse, une alerte apparaîtra.',
    translateEn: 'If the voltage drops, an alert will appear.',
    productionFr: 'Rédige 2 hypothèses réalistes avec If + présent, will + verbe.',
    mustUse: ['if', 'will'],
  },
  {
    theme: 'Pronoms relatifs (which / who / where)',
    tag: 'relative-pronoun',
    rule: "'who' pour une personne, 'which/that' pour une chose, 'where' pour un lieu.",
    modelEn: 'That is the engineer who designed the gateway which connects our campus.',
    modelFr: "C'est l'ingénieur qui a conçu la passerelle qui relie notre campus.",
    choiceQ: 'This is the lab ___ we test our antennas.',
    choiceOpts: ['which', 'where', 'who'],
    choiceAns: 'where',
    fillQ: 'The resistor ___ (which/who) burned was rated for half a watt.',
    fillAns: 'which',
    orderWords: ['the', 'sensor', 'Here', 'is', 'which', 'works', 'best'],
    orderAns: 'Here is the sensor which works best',
    translateFr: 'Voici le câble qui relie les deux cartes.',
    translateEn: 'Here is the cable which connects the two boards.',
    productionFr: 'Décris une personne et un objet technique en utilisant who et which.',
    mustUse: ['which'],
  },
  {
    theme: 'I wish & Past Perfect (regrets et antériorité)',
    tag: 'i-wish',
    rule: "'I wish + prétérit' exprime un souhait présent ; 'had + participe' exprime une action antérieure au passé.",
    modelEn: 'I wish I had a logic analyzer here. When I checked the board, the fuse had already blown.',
    modelFr: "J'aimerais avoir un analyseur logique ici. Quand j'ai vérifié la carte, le fusible avait déjà sauté.",
    choiceQ: 'I wish I ___ more time to finish the firmware tonight.',
    choiceOpts: ['have', 'had', 'will have'],
    choiceAns: 'had',
    fillQ: 'When we arrived, the gateway ___ (already restart).',
    fillAns: 'had already restarted',
    orderWords: ['I', 'wish', 'knew', 'I', 'the', 'exact', 'frequency'],
    orderAns: 'I wish I knew the exact frequency',
    translateFr: "J'aimerais connaître la réponse.",
    translateEn: 'I wish I knew the answer.',
    productionFr: 'Écris une phrase avec I wish et une phrase avec had + participe.',
    mustUse: ['wish'],
  },
  {
    theme: 'Suggest + -ing & propositions d’équipe',
    tag: 'suggest-ing',
    rule: "Après 'suggest', utilise directement le verbe en -ing (jamais 'suggest to + verbe').",
    modelEn: 'I suggest measuring the current before changing the voltage regulator.',
    modelFr: 'Je suggère de mesurer le courant avant de changer le régulateur de tension.',
    choiceQ: 'She suggested ___ a shielded cable for the outdoor run.',
    choiceOpts: ['to use', 'using', 'use'],
    choiceAns: 'using',
    fillQ: 'I suggest ___ (restart) the router to clear the cache.',
    fillAns: 'restarting',
    orderWords: ['suggest', 'I', 'comparing', 'the', 'two', 'antennas'],
    orderAns: 'I suggest comparing the two antennas',
    translateFr: 'Je suggère de vérifier les paquets.',
    translateEn: 'I suggest checking the packets.',
    productionFr: 'Propose 2 améliorations techniques en commençant par I suggest...',
    mustUse: ['suggest'],
  },
  {
    theme: 'Present Perfect (since / for / already / yet)',
    tag: 'present-perfect',
    rule: "Utilise 'have/has + participe passé' pour relier le passé au présent (since, for, already, not yet).",
    modelEn: 'We have worked on this IoT prototype since January, and we have already tested three antennas.',
    modelFr: 'Nous travaillons sur ce prototype IoT depuis janvier et nous avons déjà testé trois antennes.',
    choiceQ: 'Our team ___ this sensor network for six months.',
    choiceOpts: ['has run', 'ran since', 'is running since'],
    choiceAns: 'has run',
    fillQ: 'Have you ___ (finish) writing the report yet?',
    fillAns: 'finished',
    orderWords: ['have', 'We', 'worked', 'here', 'since', 'March'],
    orderAns: 'We have worked here since March',
    translateFr: 'Je n’ai pas encore envoyé le fichier.',
    translateEn: 'I have not sent the file yet.',
    productionFr: 'Décris un projet en cours avec since ou for et une chose déjà faite (already).',
    mustUse: ['have'],
  },
  {
    theme: 'Conditionnel 2 : scénarios hypothétiques (If + past, would)',
    tag: 'conditional-2',
    rule: "Conditionnel 2 (situation imaginaire/peu probable) : If + prétérit, sujet + would + base verbale.",
    modelEn: 'If I had a larger budget, I would deploy five solar gateways across the district.',
    modelFr: "Si j'avais un plus gros budget, je déploierais cinq passerelles solaires dans le quartier.",
    choiceQ: 'If we ___ an oscilloscope, we could inspect the noise easily.',
    choiceOpts: ['had', 'would have', 'have'],
    choiceAns: 'had',
    fillQ: 'If the latency dropped, users ___ (notice) the speed right away.',
    fillAns: 'would notice',
    orderWords: ['If', 'had', 'time', 'I', 'would', 'redesign', 'it'],
    orderAns: 'If I had time I would redesign it',
    translateFr: 'Si j’avais plus de temps, je reconstruirais le boîtier.',
    translateEn: 'If I had more time, I would rebuild the enclosure.',
    productionFr: 'Écris 2 scénarios hypothétiques avec If + prétérit, would...',
    mustUse: ['would'],
  },
  {
    theme: 'Exprimer son opinion & nuancer en discussion',
    tag: 'b1-linking',
    rule: "Structure ton avis clairement : 'In my view...', 'However...', 'On the other hand...'.",
    modelEn: 'In my view, LoRa is ideal for sensors; however, Wi-Fi remains better for video streams.',
    modelFr: "À mon avis, LoRa est idéal pour les capteurs ; cependant, le Wi-Fi reste meilleur pour la vidéo.",
    choiceQ: 'The battery is small; ___, it lasts almost a full week.',
    choiceOpts: ['however', 'because', 'so that'],
    choiceAns: 'however',
    fillQ: 'In my ___, we should test the firmware outdoors first.',
    fillAns: 'opinion',
    orderWords: ['view', 'In', 'my', 'this', 'approach', 'scales', 'better'],
    orderAns: 'In my view this approach scales better',
    translateFr: 'À mon avis, cette solution est plus fiable.',
    translateEn: 'In my opinion, this solution is more reliable.',
    productionFr: 'Donne ton avis sur deux choix techniques en utilisant In my opinion et however.',
    mustUse: ['however'],
  },
  {
    theme: 'Habitudes passées (used to) & évolution',
    tag: 'used-to',
    rule: "'used to + base verbale' décrit une habitude passée qui n'est plus vraie aujourd'hui.",
    modelEn: 'I used to hesitate before speaking English, but now I practice every morning.',
    modelFr: "J'avais l'habitude d'hésiter avant de parler anglais, mais maintenant je pratique chaque matin.",
    choiceQ: 'Before this setup, we ___ log every measurement by hand.',
    choiceOpts: ['used to', 'use to', 'were used'],
    choiceAns: 'used to',
    fillQ: 'Did you ___ (use) to live near the university?',
    fillAns: 'use',
    orderWords: ['used', 'We', 'to', 'meet', 'every', 'Friday'],
    orderAns: 'We used to meet every Friday',
    translateFr: 'Avant, je traduisais chaque mot dans ma tête.',
    translateEn: 'I used to translate every word in my head.',
    productionFr: 'Compare une ancienne habitude (used to) avec ce que tu fais maintenant.',
    mustUse: ['used'],
  },
];

const LEVEL3_BLUEPRINTS: GrammarBlueprint[] = [
  {
    theme: 'Télécoms & diagnostic réseau (connecteurs logiques)',
    tag: 'b1-linking',
    rule: "'Although' (bien que) oppose deux idées ; 'Therefore' (donc) annonce une conséquence.",
    modelEn: 'Although the signal strength was high, packet latency spiked due to local interference. Therefore, we switched channels.',
    modelFr: "Bien que la force du signal soit élevée, la latence des paquets a bondi à cause d'interférences locales. Nous avons donc changé de canal.",
    choiceQ: '___ the battery was half full, the node stopped transmitting.',
    choiceOpts: ['Although', 'Because', 'Therefore'],
    choiceAns: 'Although',
    fillQ: 'The cable was damaged; ___ (donc), we replaced the link.',
    fillAns: 'therefore',
    orderWords: ['Although', 'was', 'rain', 'heavy', 'the', 'link', 'held'],
    orderAns: 'Although rain was heavy the link held',
    translateFr: 'Bien que le circuit soit petit, il est très fiable.',
    translateEn: 'Although the circuit is small, it is very reliable.',
    productionFr: 'Explique un petit incident technique en 2-3 phrases avec Although ou Therefore.',
    mustUse: ['although'],
  },
  {
    theme: 'Documentation & compte-rendu de projet (passif & précision)',
    tag: 'passive-modal',
    rule: 'Le passif met l’accent sur le système : be / must be + participe passé.',
    modelEn: 'Every packet is encrypted before transmission, and all firmware logs must be reviewed weekly.',
    modelFr: 'Chaque paquet est chiffré avant transmission, et tous les journaux firmware doivent être relus chaque semaine.',
    choiceQ: 'Each sensor ___ calibrated before outdoor deployment.',
    choiceOpts: ['must be', 'must', 'is must'],
    choiceAns: 'must be',
    fillQ: 'The test results were ___ (upload) to the repository.',
    fillAns: 'uploaded',
    orderWords: ['is', 'Data', 'stored', 'in', 'local', 'memory'],
    orderAns: 'Data is stored in local memory',
    translateFr: 'La passerelle doit être redémarrée ce soir.',
    translateEn: 'The gateway must be restarted tonight.',
    productionFr: 'Rédige 2 phrases de rapport de projet à la voix passive.',
    mustUse: ['be'],
  },
  {
    theme: 'Discours rapporté en réunion (reported speech)',
    tag: 'reported-speech',
    rule: "Au discours rapporté au passé (He said that...), 'will' devient 'would' et le présent recule d'un temps.",
    modelEn: 'The lead engineer said that the firmware would ship on Friday and asked whether we had tested the antenna.',
    modelFr: "L'ingénieur principal a dit que le firmware sortirait vendredi et a demandé si nous avions testé l'antenne.",
    choiceQ: 'My supervisor told me the shipment ___ arrive on Monday.',
    choiceOpts: ['would', 'will', 'has'],
    choiceAns: 'would',
    fillQ: 'She said she ___ (be) ready for the client demo.',
    fillAns: 'was',
    orderWords: ['said', 'He', 'the', 'fix', 'would', 'work'],
    orderAns: 'He said the fix would work',
    translateFr: 'Il a dit qu’il vérifierait les logs ce soir.',
    translateEn: 'He said he would check the logs tonight.',
    productionFr: 'Rapporte en 2 phrases ce qu’un professeur, collègue ou client t’a dit récemment.',
    mustUse: ['said'],
  },
  {
    theme: 'Conditionnel 3 & analyse post-incident',
    tag: 'conditional-3',
    rule: 'Conditionnel 3 (regret ou analyse du passé) : If + had + participe, would have + participe.',
    modelEn: 'If we had verified the voltage earlier, we would have avoided burning the regulator.',
    modelFr: 'Si nous avions vérifié la tension plus tôt, nous aurions évité de griller le régulateur.',
    choiceQ: 'If they ___ backed up the config, they would have restored it in seconds.',
    choiceOpts: ['had', 'have', 'would have'],
    choiceAns: 'had',
    fillQ: 'We ___ (catch) the bug sooner if we had logged every packet.',
    fillAns: 'would have caught',
    orderWords: ['If', 'had', 'we', 'tested', 'we', 'would', 'have', 'known'],
    orderAns: 'If we had tested we would have known',
    translateFr: 'Si j’avais lu la doc, j’aurais gagné du temps.',
    translateEn: 'If I had read the docs, I would have saved time.',
    productionFr: 'Analyse une petite erreur passée en 2 phrases avec If + had..., would have....',
    mustUse: ['would'],
  },
  {
    theme: 'Présenter un compromis technique (whereas / unless / despite)',
    tag: 'b2-collocations',
    rule: "'despite' est suivi d'un nom/-ing (jamais 'despite of') ; 'unless' signifie 'à moins que'.",
    modelEn: 'Despite the rainy weather, the outdoor link stayed stable; however, it will drop unless we seal the box.',
    modelFr: "Malgré la pluie, la liaison extérieure est restée stable ; cependant, elle tombera à moins d'étanchéifier le boîtier.",
    choiceQ: '___ the tight deadline, the team delivered a clean prototype.',
    choiceOpts: ['Despite', 'Although', 'Despite of'],
    choiceAns: 'Despite',
    fillQ: 'We will not ship the unit ___ (à moins que) all tests pass.',
    fillAns: 'unless',
    orderWords: ['Despite', 'noise', 'the', 'signal', 'remained', 'clear'],
    orderAns: 'Despite the noise signal remained clear',
    translateFr: 'Malgré le bruit, le capteur fonctionne bien.',
    translateEn: 'Despite the noise, the sensor works well.',
    productionFr: 'Présente un choix d’architecture ou du quotidien avec despite ou unless.',
    mustUse: ['despite'],
  },
  {
    theme: 'Conduire une démo & convaincre à l’oral',
    tag: 'b2-collocations',
    rule: "Utilise des verbes précis : 'address an issue', 'deliver a result', 'ensure reliability'.",
    modelEn: 'To address the power issue, we redesigned the sleep cycle, which ensures reliable operation for six months.',
    modelFr: "Pour résoudre le problème d'alimentation, nous avons repensé le cycle de veille, ce qui garantit six mois de fonctionnement fiable.",
    choiceQ: 'We need to ___ the packet-loss issue before tomorrow’s demo.',
    choiceOpts: ['address', 'speak', 'arrive'],
    choiceAns: 'address',
    fillQ: 'This calibration step ___ (ensure) accurate readings indoors.',
    fillAns: 'ensures',
    orderWords: ['address', 'We', 'must', 'this', 'bottleneck', 'today'],
    orderAns: 'We must address this bottleneck today',
    translateFr: 'Cette mise à jour résout le problème de latence.',
    translateEn: 'This update addresses the latency issue.',
    productionFr: 'Présente en 3 phrases un problème rencontré et comment tu l’as résolu (address / ensure).',
    mustUse: ['address'],
  },
];

const DIAGNOSTIC_DRILLS: Record<
  string,
  { q: string; options: string[]; answer: string; rule: string }
> = {
  'present-be': {
    q: 'The router ___ connected to the backup battery.',
    options: ['am', 'is', 'are'],
    answer: 'is',
    rule: "Avec un sujet singulier (the router), utilise 'is'.",
  },
  'basic-vocab': {
    q: 'We read the voltage on the ___ before unplugging.',
    options: ['screen', 'chair', 'window'],
    answer: 'screen',
    rule: "'Screen' désigne l'écran de mesure ou d'ordinateur.",
  },
  'numbers-time': {
    q: 'The morning stand-up starts at quarter past eight (___).',
    options: ['08:15', '08:45', '07:45'],
    answer: '08:15',
    rule: "'Quarter past X' = X h 15 ; 'half past X' = X h 30.",
  },
  'preposition-place': {
    q: 'Put the multimeter ___ the wooden bench.',
    options: ['on', 'between', 'into'],
    answer: 'on',
    rule: "'on' = posé sur une surface.",
  },
  'present-simple': {
    q: 'Each node ___ status packets every five minutes.',
    options: ['send', 'sends', 'sending'],
    answer: 'sends',
    rule: 'À la 3e personne du singulier, le verbe prend -s.',
  },
  'basic-adjectives': {
    q: 'The sensor costs almost nothing: it is ___ and reliable.',
    options: ['cheap', 'heavy', 'hungry'],
    answer: 'cheap',
    rule: "'Cheap' = peu coûteux.",
  },
  'past-irregular': {
    q: 'Yesterday evening I ___ a cleaner schematic for the board.',
    options: ['make', 'maked', 'made'],
    answer: 'made',
    rule: "Au passé, 'make' devient 'made' (go→went, see→saw, take→took).",
  },
  'tech-vocab': {
    q: 'Use this probe to ___ current draw in sleep mode.',
    options: ['measure', 'borrow', 'forget'],
    answer: 'measure',
    rule: "'Measure' = mesurer une grandeur technique.",
  },
  'past-questions': {
    q: 'How long ___ the field test run yesterday?',
    options: ['did', 'was', 'does'],
    answer: 'did',
    rule: "Question au passé : did + sujet + base verbale.",
  },
  comparatives: {
    q: 'Shielded cable is much ___ than unshielded wire outdoors.',
    options: ['safe', 'safer', 'more safe'],
    answer: 'safer',
    rule: 'Adjectif court → -er + than.',
  },
  'frequency-adverbs': {
    q: 'Pick the natural sentence:',
    options: [
      'We always back up our firmware before flashing.',
      'We back up always our firmware before flashing.',
      'Always we back up before flashing our firmware.',
    ],
    answer: 'We always back up our firmware before flashing.',
    rule: "L'adverbe de fréquence se place avant le verbe principal.",
  },
  'preposition-time': {
    q: 'The gateway has stayed online ___ twelve hours.',
    options: ['since', 'for', 'during'],
    answer: 'for',
    rule: "'for' s'emploie devant une durée chiffrée.",
  },
  'conditional-1': {
    q: 'If the link ___ tomorrow, the buffer will keep the data.',
    options: ['fails', 'will fail', 'failed'],
    answer: 'fails',
    rule: "Jamais de 'will' juste après 'If' au conditionnel 1.",
  },
  'indirect-question': {
    q: 'Could you tell me ___?',
    options: [
      'where the backup battery is',
      'where is the backup battery',
      'where does the backup battery',
    ],
    answer: 'where the backup battery is',
    rule: 'Question indirecte : garde toujours l’ordre sujet + verbe.',
  },
  'relative-pronoun': {
    q: 'That is the microcontroller ___ handles radio packets.',
    options: ['who', 'which', 'whom'],
    answer: 'which',
    rule: "Utilise 'which' ou 'that' pour un objet/composant.",
  },
  'suggest-ing': {
    q: 'I suggest ___ the logs before changing the antenna.',
    options: ['to inspect', 'inspecting', 'inspect'],
    answer: 'inspecting',
    rule: "Après 'suggest', utilise toujours le verbe en -ing.",
  },
  'conditional-2': {
    q: 'If we ___ a bigger solar panel, the node would run all winter.',
    options: ['had', 'have', 'would have'],
    answer: 'had',
    rule: 'Conditionnel 2 : If + prétérit, would + base verbale.',
  },
  'present-perfect': {
    q: 'We ___ this protocol in the lab since October.',
    options: ['tested', 'have tested', 'are testing'],
    answer: 'have tested',
    rule: "'since' + point de départ appelle le present perfect (have/has + participe).",
  },
  'b1-linking': {
    q: '___ the enclosure was small, every wire fit cleanly inside.',
    options: ['Although', 'Therefore', 'Because'],
    answer: 'Although',
    rule: "'Although' (bien que) introduit une concession.",
  },
  'i-wish': {
    q: 'I wish I ___ more spare capacitors in my kit right now.',
    options: ['have', 'had', 'will have'],
    answer: 'had',
    rule: "'I wish + prétérit' exprime un souhait présent.",
  },
  'past-perfect': {
    q: 'When the technician checked the node, it ___ already rebooted.',
    options: ['has', 'had', 'was'],
    answer: 'had',
    rule: 'Past perfect (had + participe) pour une action antérieure au passé.',
  },
  'b2-collocations': {
    q: 'We must ___ the latency issue before the demo.',
    options: ['address', 'speak', 'arrive'],
    answer: 'address',
    rule: "'Address an issue' = traiter un problème.",
  },
  'passive-modal': {
    q: 'All field logs must ___ reviewed every Friday.',
    options: ['be', 'been', 'being'],
    answer: 'be',
    rule: 'Passif avec modal : modal + be + participe passé.',
  },
  'conditional-3': {
    q: 'If we had tested the fuse earlier, we ___ saved the board.',
    options: ['would have', 'will have', 'had'],
    answer: 'would have',
    rule: 'Conditionnel 3 : If + had + pp, would have + pp.',
  },
  'reported-speech': {
    q: 'My supervisor said the shipment ___ arrive on Monday.',
    options: ['will', 'would', 'is'],
    answer: 'would',
    rule: "Au discours rapporté au passé, 'will' devient 'would'.",
  },
};

export interface CourseDiagnosticOptions {
  weakTags?: string[];
  skills?: Partial<Record<'grammar' | 'vocab' | 'reading' | 'listening' | 'writing' | 'speaking', number>>;
}

export function getCourseDay(
  day: number,
  goal: LearningGoal = 'both',
  diagnostics?: CourseDiagnosticOptions
): CourseDay {
  const weakTags = (diagnostics?.weakTags || []).filter(Boolean);
  const skills = diagnostics?.skills || {};
  const coreDay = CORE_DAY_MAP.get(day);

  // Pick 3 contextual words for this day
  const filteredWords = WORDS_DATA.filter((w) => {
    if (goal === 'general') return w.category !== 'electronics' && w.category !== 'telecoms';
    return true;
  });
  const sourceWords = filteredWords.length >= 3 ? filteredWords : WORDS_DATA;
  const startW = (Math.abs(day) * 3) % sourceWords.length;
  const dayWords = [
    sourceWords[startW % sourceWords.length],
    sourceWords[(startW + 1) % sourceWords.length],
    sourceWords[(startW + 2) % sourceWords.length],
  ];

  let baseDay: CourseDay;
  if (coreDay) {
    baseDay = {
      ...coreDay,
      objectives: Array.isArray(coreDay.objectives) ? [...coreDay.objectives] : [],
      exercises: Array.isArray(coreDay.exercises) ? coreDay.exercises.map((e) => ({ ...e })) : [],
      production: {
        ...coreDay.production,
        mustUseWords: Array.isArray(coreDay.production?.mustUseWords) ? coreDay.production.mustUseWords : [],
      },
      vocabIds: Array.isArray(coreDay.vocabIds) ? [...coreDay.vocabIds] : [],
    };
  } else {
    const phase = getPhaseInfo(day);
    const pool =
      phase.level === 0
        ? BASICS_BLUEPRINTS
        : phase.level === 1
          ? LEVEL1_BLUEPRINTS
          : phase.level === 2
            ? LEVEL2_BLUEPRINTS
            : LEVEL3_BLUEPRINTS;

    // Prioritize blueprints matching the learner's diagnosed weakTags
    const orderedPool =
      weakTags.length > 0
        ? [
            ...pool.filter((b) => weakTags.includes(b.tag)),
            ...pool.filter((b) => !weakTags.includes(b.tag)),
          ]
        : pool;

    const idx = Math.abs(day) % orderedPool.length;
    const bp = orderedPool[idx];
    const w0 = dayWords[0];
    const w1 = dayWords[1];

    const exercises: CourseExercise[] = [
      {
        id: `d${day}-1`,
        type: 'choice',
        promptFr: 'Choisis la bonne structure grammaticale :',
        q: bp.choiceQ,
        options: bp.choiceOpts,
        answer: bp.choiceAns,
        rule: bp.rule,
        tag: bp.tag,
      },
      {
        id: `d${day}-2`,
        type: 'fill',
        promptFr: 'Complète la phrase :',
        q: bp.fillQ,
        answer: bp.fillAns,
        rule: bp.rule,
        tag: bp.tag,
      },
      {
        id: `d${day}-3`,
        type: 'order',
        promptFr: 'Remets les mots dans l’ordre :',
        q: 'Construis la phrase correcte.',
        words: bp.orderWords,
        answer: bp.orderAns,
        rule: bp.rule,
        tag: bp.tag,
      },
      {
        id: `d${day}-4`,
        type: 'listen',
        promptFr: 'Écoute l’exemple puis choisis la traduction correcte du mot clé :',
        q: `Que signifie "${w0.word}" dans : "${w0.examples[0]}" ?`,
        audioText: w0.examples[0],
        options: [w0.translationFr, w1.translationFr, 'une erreur de compilation'],
        answer: w0.translationFr,
        rule: `${w0.word} (${w0.phonetic}) = ${w0.translationFr}.`,
        tag: 'vocab',
      },
      {
        id: `d${day}-5`,
        type: 'translate',
        promptFr: 'Traduis cette phrase en anglais :',
        q: bp.translateFr,
        answer: bp.translateEn,
        rule: bp.rule,
        tag: bp.tag,
      },
      {
        id: `d${day}-6`,
        type: 'speak',
        promptFr: 'Lis cette phrase à voix haute :',
        q: w1.examples[0],
        answer: w1.examples[0],
        rule: `Mot clé du jour : ${w1.word} = ${w1.translationFr}.`,
        tag: 'pronunciation',
      },
    ];

    baseDay = {
      day,
      phaseLabel: phase.label,
      level: phase.level,
      theme: bp.theme,
      objectives: [`Maîtriser : ${bp.theme}`, `Mémoriser : ${dayWords.map((w) => w.word).join(', ')}`],
      model: {
        text: bp.modelEn,
        translationFr: bp.modelFr,
      },
      exercises,
      production: {
        promptFr: bp.productionFr,
        promptEn: `Use at least one target word (${bp.mustUse.join(', ')}) in your own English sentence.`,
        mustUseWords: bp.mustUse,
      },
      vocabIds: dayWords.map((w) => w.id),
    };
  }

  // Inject targeted remediation drill from placement weakTags (if not already present)
  const focusTags: string[] = [];
  if (weakTags.length > 0) {
    const candidateTag = weakTags[Math.abs(day) % weakTags.length];
    const drill = DIAGNOSTIC_DRILLS[candidateTag];
    if (drill && !baseDay.exercises.some((e) => e.id.endsWith('-diag'))) {
      baseDay.exercises.splice(Math.min(3, baseDay.exercises.length), 0, {
        id: `d${day}-diag`,
        type: 'choice',
        promptFr: `Rappel ciblé de ton test de niveau (${candidateTag}) :`,
        q: drill.q,
        options: drill.options,
        answer: drill.answer,
        rule: drill.rule,
        tag: candidateTag,
      });
      focusTags.push(candidateTag);
    }
  }

  // Adaptive listening reinforcement if listening diagnostic score < 60%
  if (typeof skills.listening === 'number' && skills.listening < 60) {
    const listenWord = dayWords[2] || dayWords[0];
    baseDay.exercises.push({
      id: `d${day}-listen-boost`,
      type: 'listen',
      promptFr: 'Renforcement écoute (recommandé après ton test) :',
      q: `Écoute puis sélectionne le mot entendu dans la phrase :`,
      audioText: listenWord.examples[1] || listenWord.examples[0],
      options: [listenWord.word, dayWords[0].word === listenWord.word ? 'gateway' : dayWords[0].word, 'schedule'],
      answer: listenWord.word,
      rule: `Écoute attentive : "${listenWord.word}" = ${listenWord.translationFr}.`,
      tag: 'listening',
    });
    focusTags.push('écoute');
  }

  // Adaptive writing scaffold if writing diagnostic score < 60%
  if (typeof skills.writing === 'number' && skills.writing < 60) {
    baseDay.production = {
      ...baseDay.production,
      promptFr: `${baseDay.production.promptFr} (Appuie-toi sur le modèle : "${baseDay.model.text.split('.')[0]}.")`,
    };
    focusTags.push('écriture guidée');
  }

  if (focusTags.length > 0) {
    baseDay.diagnosticFocusTags = focusTags;
    baseDay.objectives.push(`Priorité issue de ton bilan : ${focusTags.join(' · ')}`);
  }

  return baseDay;
}

export interface RoadmapStage {
  id: 'basics' | 'level1' | 'level2' | 'level3';
  title: string;
  rangeLabel: string;
  outcome: string;
  themes: string[];
  status: 'done' | 'current' | 'upcoming' | 'skipped';
}

export function getRoadmapStages(currentDay: number, entryPoint: number): RoadmapStage[] {
  const stageStatus = (
    minDay: number,
    maxDay: number,
    isBasics = false
  ): RoadmapStage['status'] => {
    if (isBasics && entryPoint >= 1) return 'skipped';
    if (currentDay > maxDay) return 'done';
    if (currentDay >= minDay && currentDay <= maxDay) return 'current';
    return 'upcoming';
  };

  const stages: RoadmapStage[] = [
    {
      id: 'basics',
      title: 'Palier 0 · Bases essentielles',
      rangeLabel: '14 jours préparatoires',
      outcome: 'Construire des phrases simples au présent sans bloquer.',
      themes: ['Être & présentations', 'Articles & prépositions', 'Heures & besoins', 'Présent simple'],
      status: stageStatus(-13, 0, true),
    },
    {
      id: 'level1',
      title: 'Palier 1 · Réflexes & Survie',
      rangeLabel: 'Jours 1 – 30',
      outcome: 'Raconter sa journée au passé, poser des questions et comparer.',
      themes: ['Passé irrégulier (went, saw, made)', 'Questions do/did', 'Modaux & comparatifs', 'Futur & durées'],
      status: stageStatus(1, 30),
    },
    {
      id: 'level2',
      title: 'Palier 2 · Cap B1 & Conversation',
      rangeLabel: 'Jours 31 – 60',
      outcome: 'Argumenter, nuancer et soutenir une vraie conversation.',
      themes: ['Conditionnels 1 & 2', 'Questions indirectes', 'Present perfect', 'Opinions & nuances'],
      status: stageStatus(31, 60),
    },
    {
      id: 'level3',
      title: 'Palier 3 · Fluidité & Pro / Tech',
      rangeLabel: 'Jours 61 – 90',
      outcome: 'Présenter un projet, diagnostiquer un problème et convaincre.',
      themes: ['Connecteurs B1/B2', 'Voix passive & rapports', 'Discours rapporté', 'Démos & négociations'],
      status: stageStatus(61, 90),
    },
  ];

  // Only include Basics stage if learner entered at Basics (A1) or is currently in it
  return stages.filter((s) => s.status !== 'skipped');
}

export function getDailyChatMission(
  day: number,
  theme: string,
  goal: LearningGoal
): {
  title: string;
  starterAssistant: string;
  quickPrompts: string[];
} {
  const domainHint =
    goal === 'general'
      ? 'daily life and routine'
      : 'your engineering projects, lab tests, or daily routine';
  return {
    title: `Défi oral du ${formatDayLabel(day)} : ${theme}`,
    starterAssistant: `Let's practice today's theme ("${theme}")! Tell me 1 or 2 sentences about ${domainHint}, and try using today's grammar naturally.`,
    quickPrompts: [
      'Ask me a question to test today’s rule',
      'Let’s do a 2-minute lab / daily life roleplay',
      'Check if this sentence sounds natural:',
    ],
  };
}

