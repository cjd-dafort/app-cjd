// Contenu de la maquette (planches Desktop, Desktop-AR, BO-PC-Bureau, BO-PC-Constat…) chargé par `seed-demo.mjs`.
// Principe V : ce qui n'est pas dans la maquette n'est pas inventé (numéros Bankily et Masrvi, bénéficiaire, e-mail de
// réception des messages) ; les dates des actions sans jour précis dans la maquette sont des dates de démonstration.

export const IMAGES = new URL('../../docs/design/images/', import.meta.url);

export const settings = {
  name_fr: 'Club des Jeunes de Dafort',
  name_ar: 'نادي شباب دافورت',
  registration_receipt: 'FA 0100003',
  creation_date: '2025-05-13',
  headquarters_fr: 'Nouakchott',
  headquarters_ar: 'نواكشوط',
  main_phone: '49 44 58 21',
  secondary_phone: '43 78 08 42',
  email_public: 'clubjd2025@gmail.com',
  facebook: 'https://www.facebook.com/profile.php?id=61580293932699',
  linkedin: 'https://www.linkedin.com/company/club-des-jeunes-de-dafort/',
};
export const logo = 'c54a1623fd00f8937393da0fcde66ed8.png';

export const hero = {
  photo: { file: '385859c9e66cf524d1551fe1c8e9ea93.jpg', altFr: "Les membres du CJD réunis avec des élèves qu'ils accompagnent", altAr: 'أعضاء النادي مجتمعين مع التلاميذ الذين يرافقونهم' },
  title: { fr: 'Aidons chaque élève de Dafort à réussir ses examens.', ar: 'لنساعد كل تلميذ في دافورت على النجاح في امتحاناته.' },
  highlightedWord: { fr: 'réussir', ar: 'النجاح' },
  intro: {
    fr: 'Depuis mai 2025, des étudiants bénévoles du village donnent des cours de soutien, orientent les bacheliers et sensibilisent les familles, du fondamental au baccalauréat.',
    ar: 'منذ مايو 2025، يقدّم طلاب متطوعون من القرية دروس الدعم، ويوجّهون حملة الباكالوريا، ويوعّون الأسر، من التعليم الأساسي حتى الباكالوريا.',
  },
  button1: { fr: 'Faire un don', ar: 'تبرّع الآن' },
  button2: { fr: 'Devenir bénévole', ar: 'انضم متطوعًا' },
};

export const findings = {
  title: { fr: "En 2024-2025, aucun élève de Dafort n'a obtenu le brevet.", ar: 'في 2024-2025، لم ينجح أي تلميذ من دافورت في شهادة الإعدادية.' },
  explanation: {
    fr: "La Commission d'éducation de Dafort a financé un recensement scolaire mené par le CJD. Nous avons répondu par des cours de soutien, avec un test de niveau avant et une évaluation après.",
    ar: 'موّلت لجنة التعليم في دافورت إحصاءً مدرسيًا أنجزه النادي. وكان ردّنا دروس دعم، مع اختبار مستوى قبلها وتقييم بعدها.',
  },
  keyFigures: [
    { value: '0 %', label: { fr: 'de réussite au brevet', ar: 'نسبة النجاح في شهادة الإعدادية' } },
    { value: '14 %', label: { fr: "au concours d'entrée en première année du collège", ar: 'في مسابقة دخول السنة الأولى إعدادي' } },
  ],
  examResults: [
    { admitted: 57, total: 73, toConfirm: true, label: { fr: 'candidats au brevet admis au BEPC 2026, à Dafort', ar: 'مترشحًا لشهادة الإعدادية نجحوا في BEPC 2026، في دافورت' } },
    { admitted: 11, total: 34, toConfirm: false, label: { fr: 'candidats au bac admis en 2026 (6 en session normale, 5 en complémentaire)', ar: 'مترشحًا للباكالوريا نجحوا في 2026 (6 في الدورة العادية و5 في التكميلية)' } },
    { admitted: 11, total: 23, toConfirm: false, label: { fr: 'candidats au bac admis en 2025 (7 en session normale, 4 en complémentaire)', ar: 'مترشحًا للباكالوريا نجحوا في 2025 (7 في الدورة العادية و4 في التكميلية)' } },
  ],
};

const T = (fr, ar) => ({ fr, ar });

// `schoolYear` : année de début de l'année scolaire (2024 = 2024-2025). `date` : jour de l'action quand la maquette
// le donne, sinon date de démonstration dans l'année scolaire.
export const actions = [
  {
    photo: { file: 'aa082945df50d07a5869e4de668bd151.jpg', altFr: 'Élèves de Terminale pendant un cours de soutien', altAr: 'تلاميذ الباكالوريا خلال درس دعم' },
    schoolYear: 2024, date: '2025-06-15', featured: false,
    place: T('Nouakchott · 2024-2025', 'نواكشوط · 2024-2025'),
    title: T('Cours de soutien en Terminale', 'دروس دعم لتلاميذ الباكالوريا'),
    description: T('Des sessions de renforcement académique pour préparer les candidats au baccalauréat.', 'دورات تقوية أكاديمية لتحضير المترشحين للباكالوريا.'),
    results: [{ admitted: 11, total: 23, label: T('admis au bac 2025 (7 en session normale, 4 en complémentaire)', 'ناجحون في باكالوريا 2025 (7 في الدورة العادية و4 في التكميلية)') }],
  },
  {
    photo: { file: 'd0f8fce5c458ab8d4b5c6b7a43a49cfd.jpg', altFr: 'Une bénévole au tableau devant une classe de 6AF', altAr: 'متطوعة عند السبورة أمام قسم السادسة أساسي' },
    schoolYear: 2024, date: '2025-08-10', featured: false,
    place: T('Dafort · été 2025', 'دافورت · صيف 2025'),
    title: T('Soutien d’été en 6AF et 4AS', 'دعم صيفي للسادسة أساسي والرابعة إعدادي'),
    description: T('Un test de niveau à l’entrée, des cours pendant les vacances, puis une évaluation pour vérifier ce que les élèves ont retenu.', 'اختبار مستوى في البداية، ثم دروس خلال العطلة، ثم تقييم للتحقق مما استوعبه التلاميذ.'),
    shortNote: T('100 élèves de 6AF et 25 de 4AS', '100 تلميذ في السادسة و25 في الرابعة إعدادي'),
    results: [],
  },
  {
    photo: { file: '918e854d725deba098f821a84248e4f9.jpg', altFr: 'Enquêteurs du CJD avec des familles pendant le recensement', altAr: 'أعضاء النادي مع الأسر خلال الإحصاء المدرسي' },
    schoolYear: 2024, date: '2025-05-25', featured: true,
    place: T('Dafort · 2025', 'دافورت · 2025'),
    title: T('Recensement scolaire', 'الإحصاء المدرسي'),
    description: T('Une enquête d’une semaine, financée par la Commission d’éducation de Dafort, pour comprendre les résultats et proposer des solutions adaptées.', 'تحقيق لمدة أسبوع، بتمويل من لجنة التعليم في دافورت، لفهم النتائج واقتراح حلول مناسبة.'),
    shortNote: T('Point de départ de toutes nos actions', 'نقطة انطلاق كل أنشطتنا'),
    results: [],
  },
  {
    photo: { file: '1b9989b1e4fb9e18c3f56be18c0264ff.jpg', altFr: 'Banderole de la Journée de sensibilisation « Éducation pour tous à Dafort »', altAr: 'لافتة اليوم التحسيسي «التعليم للجميع في دافورت»' },
    schoolYear: 2025, date: '2025-09-08', featured: false,
    place: T('Dafort · 8 septembre 2025', 'دافورت · 8 سبتمبر 2025'),
    title: T('Journée de sensibilisation « Éducation pour tous »', 'يوم تحسيسي «التعليم للجميع»'),
    description: T('Présentation des résultats du recensement, théâtres éducatifs et prix pour les trois meilleurs élèves de chaque classe.', 'عرض نتائج الإحصاء المدرسي، ومسرحيات تربوية، وجوائز لأفضل ثلاثة تلاميذ في كل قسم.'),
    shortNote: T('54 élèves récompensés', '54 تلميذًا مكرّمًا'),
    results: [],
  },
  {
    photo: { file: '274eb9f9251da99e7cd17c3f84663058.jpg', altFr: 'Candidats au baccalauréat en salle de classe', altAr: 'مترشحو الباكالوريا في القسم' },
    schoolYear: 2025, date: '2026-03-15', featured: true,
    place: T('Nouakchott · 2025-2026', 'نواكشوط · 2025-2026'),
    title: T('Soutien aux candidats au baccalauréat', 'دعم مترشحي الباكالوريا'),
    description: T('Maths, physique et sciences. Des cours lancés par la Commission d’éducation de Dafort et financés par une collecte avec l’AJDD et l’UDDS.', 'الرياضيات والفيزياء والعلوم. دروس أطلقتها لجنة التعليم في دافورت ومُوّلت بحملة تبرعات مع AJDD وUDDS.'),
    results: [{ admitted: 11, total: 34, label: T('admis au bac 2026 (6 en session normale, 5 en complémentaire)', 'ناجحون في باكالوريا 2026 (6 في الدورة العادية و5 في التكميلية)') }],
  },
  {
    photo: { file: '098e63902d2720c87ef40d834df94c0f.jpg', altFr: 'Classe pleine d’élèves préparant le brevet', altAr: 'قسم ممتلئ بتلاميذ يحضّرون شهادة الإعدادية' },
    schoolYear: 2025, date: '2026-04-20', featured: false,
    place: T('Dafort · 2025-2026', 'دافورت · 2025-2026'),
    title: T('Soutien au brevet et aux élèves de 6AF', 'دعم مترشحي شهادة الإعدادية وتلاميذ السادسة'),
    description: T('Maths, arabe et français pour les candidats au brevet et les élèves qui entrent au collège.', 'الرياضيات والعربية والفرنسية لمترشحي شهادة الإعدادية وللتلاميذ المقبلين على الإعدادية.'),
    shortNote: T('73 candidats au brevet', '73 مترشحًا لشهادة الإعدادية'),
    results: [],
  },
  {
    photo: { file: '229eaf60a7c5eaa6b6e6f826e26139b0.jpg', altFr: 'Bacheliers et doyens du village réunis pour la journée d’orientation', altAr: 'حملة الباكالوريا وأعيان القرية خلال اليوم التوجيهي' },
    schoolYear: 2025, date: '2026-07-04', featured: false,
    place: T('Dafort · 4 juillet 2026', 'دافورت · 4 يوليو 2026'),
    title: T('Journée d’orientation « Après mon bac »', 'يوم توجيهي «ما بعد الباكالوريا»'),
    description: T('Organisée avec l’AJDD, en présence des bacheliers accompagnés pendant l’année et de plusieurs doyens du village.', 'بالشراكة مع AJDD، وبحضور حملة الباكالوريا الذين رافقناهم خلال السنة وعدد من أعيان القرية.'),
    shortNote: T('Co-organisée avec l’AJDD', 'بالشراكة مع AJDD'),
    results: [],
  },
  {
    photo: { file: '2c2a3fabcaced5bec8a1e3979c77174b.jpg', altFr: 'Élèves pendant les cours de vacances à Dafort', altAr: 'تلاميذ خلال دروس العطلة في دافورت' },
    schoolYear: 2025, date: '2026-08-24', featured: false,
    place: T('Dafort · depuis le 24 août 2026', 'دافورت · منذ 24 أغسطس 2026'),
    title: T('Cours de vacances 6AF et 4AS', 'دروس العطلة للسادسة أساسي والرابعة إعدادي'),
    description: T('Renforcer le niveau des élèves, préparer la rentrée et combler les difficultés rencontrées pendant l’année.', 'تقوية مستوى التلاميذ، والتحضير للدخول المدرسي، وتدارك صعوبات السنة.'),
    shortNote: T('En cours', 'جارية'),
    results: [],
  },
];

export const about = {
  title: T('Une association d’étudiants, née à Dafort en mai 2025.', 'جمعية طلابية، وُلدت في دافورت في مايو 2025.'),
  presentation: T('Le Club des Jeunes de Dafort est une organisation communautaire composée exclusivement d’étudiants engagés pour le développement éducatif et social de notre communauté.', 'نادي شباب دافورت منظمة مجتمعية تتكوّن حصريًا من طلاب ملتزمين بالتنمية التربوية والاجتماعية لمجتمعنا.'),
  vision: T('Une jeunesse instruite, disciplinée et performante, où chaque élève bénéficie d’un accompagnement adéquat pour réussir.', 'شباب متعلّم ومنضبط ومتميّز، يحظى فيه كل تلميذ بالمرافقة المناسبة لينجح.'),
  actionArea: T('Dafort et Nouakchott', 'دافورت ونواكشوط'),
  missions: [
    T('Lutter contre l’échec scolaire', 'مكافحة الفشل المدرسي'),
    T('Promouvoir l’excellence académique', 'تعزيز التميّز الأكاديمي'),
    T('Sensibiliser les parents et les jeunes', 'توعية الآباء والشباب'),
    T('Collaborer avec les autorités et partenaires', 'التعاون مع السلطات والشركاء'),
  ],
};

export const members = [
  { name: 'Cissé Yamodou', role: T('Président', 'الرئيس'), photo: 'f8d44f1db73558e543a455f723b853c2.jpg' },
  { name: 'Fatoumata N’Diaye', role: T('Vice-présidente', 'نائبة الرئيس'), photo: 'cf6d4d9867f5a50197732f32605c3d3d.jpg' },
  { name: 'Salou Camara', role: T('Secrétaire général', 'الأمين العام'), photo: 'a72217f085ede9917f312415113b0061.jpg' },
  { name: 'Dado Camara', role: T('Secrétaire générale adjointe', 'الأمينة العامة المساعدة'), photo: '0f92b72d409f0a274135386640d1b8aa.jpg' },
  { name: 'Dialla Camara', role: T('Trésorière', 'أمينة الخزينة'), photo: 'b55622123e36965ee706424a8c9b02c1.jpg' },
  { name: 'Boubou Camara', role: T('Trésorier adjoint', 'أمين الخزينة المساعد'), photo: '1c8c647d71ae3c687dedcb041187504d.jpg' },
];

export const partners = [
  { name: 'AJDD', logo: 'c9b11789dc852735b1c882bb8963ac3d.png' },
  { name: 'UDDS', logo: '9a448363430fe25f788828394fb8ff07.png' },
  { name: 'UJDG', logo: '4421a458514ffaa740793f8b2b78c5a6.png' },
];

export const audiences = {
  PUBLIC: { title: T('Grand public et diaspora', 'عامة الناس والجالية'), text: T('Un don Bankily ou Masrvi, même modeste, finance les cours et le matériel.', 'تبرّع عبر بنكيلي أو مصرفي، ولو كان بسيطًا، يموّل الدروس والأدوات.') },
  NGO: { title: T('ONG et bailleurs de fonds', 'المنظمات غير الحكومية والجهات المانحة'), text: T('Recensement scolaire, tests de niveau et taux d’admission : chaque action est mesurée.', 'إحصاء مدرسي واختبارات مستوى ونسب نجاح: كل نشاط يُقاس.') },
  COMPANY: { title: T('Entreprises privées', 'الشركات الخاصة'), text: T('Parrainez une session de révision ou offrez des fournitures scolaires.', 'ارعَوا دورة مراجعة أو قدّموا أدوات مدرسية.') },
  INSTITUTION: { title: T('Institutions publiques', 'المؤسسات العمومية'), text: T('Nous travaillons déjà avec la Commission d’éducation de Dafort.', 'نعمل بالفعل مع لجنة التعليم في دافورت.') },
};

// Messages de test de la messagerie (SPEC 009) : repérés « [TEST] » pour ne jamais être pris pour de vrais.
export const messages = [
  { name: '[TEST] Parent d’élève', contact: 'parent.test@example.test', profile: 'PARENT_OR_STUDENT', language: 'FR', text: 'Bonjour, à partir de quand commencent les cours de soutien pour la 6AF ? Merci.' },
  { name: '[TEST] متبرع', contact: 'donateur.test@example.test', profile: 'DONOR', language: 'AR', text: 'السلام عليكم، كيف يمكنني دعم النادي من الخارج عبر بنكيلي؟ شكرًا لكم.' },
  { name: '[TEST] ONG partenaire', contact: '+222 22 33 44 55', profile: 'NGO_OR_FUNDER', language: 'FR', text: 'Nous souhaitons échanger sur un partenariat autour du soutien scolaire à Dafort.' },
];

// SPEC 010 : actualités des planches Site-Actualites, Site-Article et BO-PC-Actualites. Seule la première a un texte
// arabe dans la maquette ; les autres restent sans arabe (absentes du site arabe, signalées au backoffice).
export const news = [
  {
    displayDate: '2025-09-08',
    cover: { file: '1b9989b1e4fb9e18c3f56be18c0264ff.jpg', altFr: 'Banderole de la Journée de sensibilisation « Éducation pour tous à Dafort »', altAr: 'لافتة اليوم التحسيسي «التعليم للجميع في دافورت»' },
    title: { fr: 'Journée « Éducation pour tous » à Dafort', ar: null },
    summary: { fr: 'Présentation des résultats du recensement, théâtres éducatifs et prix pour les trois meilleurs élèves de chaque classe.', ar: null },
    body: { fr: 'Présentation des résultats du recensement, théâtres éducatifs et prix pour les trois meilleurs élèves de chaque classe.', ar: null },
  },
  {
    displayDate: '2026-07-05',
    cover: { file: '229eaf60a7c5eaa6b6e6f826e26139b0.jpg', altFr: 'Bacheliers et doyens du village réunis pour la journée d’orientation', altAr: 'حملة الباكالوريا وأعيان القرية خلال اليوم التوجيهي' },
    title: { fr: 'Retour sur la journée « Après mon bac »', ar: null },
    summary: { fr: 'Organisée avec l’AJDD, en présence des bacheliers accompagnés pendant l’année et de plusieurs doyens du village.', ar: null },
    body: { fr: 'Organisée avec l’AJDD, en présence des bacheliers accompagnés pendant l’année et de plusieurs doyens du village.', ar: null },
  },
  {
    displayDate: '2026-08-24',
    cover: { file: '2c2a3fabcaced5bec8a1e3979c77174b.jpg', altFr: 'Élèves pendant les cours de vacances à Dafort', altAr: 'تلاميذ خلال دروس العطلة في دافورت' },
    title: { fr: 'Les cours de vacances ont démarré à Dafort', ar: 'انطلاق دروس العطلة في دافورت' },
    summary: { fr: 'Élèves de 6AF et 4AS : renforcer le niveau et préparer la rentrée.', ar: 'تلاميذ السادسة أساسي والرابعة إعدادي: تقوية المستوى والتحضير للدخول المدرسي.' },
    body: {
      fr: 'Le 24 août 2026, le Club des Jeunes de Dafort a lancé les cours de vacances destinés aux élèves de 6AF et de 4AS.\n\n**Objectifs :**\n\n- renforcer le niveau des élèves ;\n- préparer la prochaine rentrée scolaire ;\n- combler les difficultés rencontrées pendant l’année.',
      ar: 'في 24 أغسطس 2026، أطلق نادي شباب دافورت دروس العطلة لتلاميذ السادسة أساسي والرابعة إعدادي.\n\n**الأهداف:**\n\n- تقوية مستوى التلاميذ؛\n- التحضير للدخول المدرسي القادم؛\n- تدارك الصعوبات التي واجهوها خلال السنة.',
    },
  },
];
