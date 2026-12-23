function join(names: readonly string[]): string {
  return new Intl.ListFormat("es", { type: "conjunction" }).format(names);
}

function points(n: number): string {
  return n === 1 ? "1 punto" : `${n} puntos`;
}

export const es = {
  brand: "WHEEL OF LIFE",
  meta: {
    title: "WHEEL OF LIFE · Rueda de la Vida",
    description:
      "Observa el equilibrio entre las áreas de tu vida, elige dónde actuar y sigue tu evolución.",
  },
  nav: {
    skip: "Ir al contenido",
    main: "Principal",
    evaluate: "Mi rueda",
  },
  footer: {
    note: "Es una autoevaluación para reflexionar. No es un diagnóstico ni una medición clínica.",
  },
  notFound: {
    title: "No encontramos esta página",
    body: "Puede que el enlace haya cambiado o esté incompleto.",
    back: "Volver al inicio",
  },
  home: {
    title: "Mira tu vida completa en una sola rueda",
    lead: "Puntúa diez áreas de 0 a 10, descubre los desniveles y elige por dónde empezar.",
    cta: "Evaluar mi rueda",
    ctaNote: "Sin cuenta. Tus respuestas se quedan en este dispositivo.",
    exampleLabel: "Ejemplo de una rueda completada",
    exampleCaption: "Rueda de ejemplo",
    stepsTitle: "Cómo funciona",
    steps: [
      {
        title: "Puntúa",
        body: "Arrastra cada sector de la rueda o elige un número. No hay respuestas buenas ni malas.",
      },
      {
        title: "Observa",
        body: "La forma de la rueda muestra qué áreas están más altas y cuáles más bajas.",
      },
      {
        title: "Elige",
        body: "Marca lo que deseas y una meta para decidir dónde poner tu energía.",
      },
    ],
  },
  areas: {
    crecimiento: {
      name: "Crecimiento personal",
      shortName: "Crecimiento",
      description: "Lo que aprendes, tus hábitos y la forma en que te desarrollas.",
      question: "¿Cuánto sientes que estás creciendo como persona?",
    },
    "negocios-estudios": {
      name: "Negocios/Estudios",
      shortName: "Negocios/Estudios",
      description: "Tu trabajo, tu emprendimiento o tu formación.",
      question: "¿Qué tan conforme estás con tu trabajo, negocio o estudios?",
    },
    familia: {
      name: "Familia",
      shortName: "Familia",
      description: "La relación y el tiempo que compartes con tu familia.",
      question: "¿Cómo está hoy la relación con tu familia?",
    },
    salud: {
      name: "Salud",
      shortName: "Salud",
      description: "Tu descanso, alimentación, movimiento y bienestar físico y emocional.",
      question: "¿Qué tan bien cuidas de tu cuerpo y de tu mente?",
    },
    amigos: {
      name: "Amigos",
      shortName: "Amigos",
      description: "Tus amistades y el apoyo que das y recibes.",
      question: "¿Qué tan conforme estás con tus amistades?",
    },
    recreacion: {
      name: "Recreación/Diversión",
      shortName: "Recreación",
      description: "El tiempo para descansar, jugar y hacer lo que disfrutas.",
      question: "¿Cuánto espacio tienes para divertirte y desconectarte?",
    },
    amor: {
      name: "Amor",
      shortName: "Amor",
      description: "Tu vida afectiva, con o sin pareja.",
      question: "¿Qué tan plena sientes tu vida afectiva?",
    },
    contribucion: {
      name: "Contribución",
      shortName: "Contribución",
      description: "Lo que aportas a otras personas y a tu comunidad.",
      question: "¿Qué tan conforme estás con lo que aportas a los demás?",
    },
    finanzas: {
      name: "Finanzas",
      shortName: "Finanzas",
      description: "Tus ingresos, gastos, ahorros y deudas.",
      question: "¿Qué tanta tranquilidad te da tu situación económica?",
    },
    espiritual: {
      name: "Espiritual",
      shortName: "Espiritual",
      description: "Tus creencias, tus valores y aquello que da sentido a tu vida.",
      question: "¿Qué tan en paz y con propósito te sientes?",
    },
  },
  layers: {
    current: { name: "Actual", hint: "Cómo estoy hoy" },
    desired: { name: "Deseado", hint: "Mi ideal" },
    goal: { name: "Meta", hint: "A cuánto quiero llegar ahora" },
  },
  wheel: {
    metaTitle: "Mi rueda",
    title: "¿Cómo está tu rueda hoy?",
    lead: "Puntúa cada área de 0 a 10 según cómo la vives hoy. Puedes dejar áreas vacías y volver después.",
    label: "Rueda de la vida",
    instructions:
      "Cada área es un control deslizante. Usa las flechas o los números para puntuar, Suprimir para dejarla vacía y Tabulador para pasar a la siguiente.",
    dragHint: "Arrastra un sector desde el centro hacia afuera, o toca un anillo.",
    sectorLabel: (area: string, layer: string) => `${area}, ${layer.toLowerCase()}`,
    scoreText: (score: number) => `${score} de 10`,
    unscored: "Sin puntuar",
    scaleLegend: (area: string, layer: string) => `Puntaje ${layer.toLowerCase()} de ${area}`,
    listTitle: "Áreas",
    clear: "Quitar puntaje",
    clearLabel: (area: string, layer: string) => `Quitar puntaje ${layer.toLowerCase()} de ${area}`,
  },
  layerControls: {
    legend: "Estás puntuando",
    show: (layer: string) => `Mostrar ${layer.toLowerCase()}`,
    visibility: "Capas visibles",
  },
  modes: {
    legend: "Modo",
    free: "Libre",
    guided: "Paso a paso",
  },
  guided: {
    step: (current: number, total: number) => `Área ${current} de ${total}`,
    optional: "Añadir deseado y meta (opcional)",
    previous: "Anterior",
    next: "Siguiente",
    finish: "Ver mi lectura",
  },
  progress: {
    label: "Áreas puntuadas",
    value: (scored: number, total: number) => `${scored} de ${total} áreas puntuadas`,
  },
  draft: {
    loading: "Recuperando tu rueda…",
    local: "Se guarda solo en este dispositivo",
    saving: "Guardando…",
    saved: "Guardado en este dispositivo",
    errorTitle: "No podemos guardar en este dispositivo",
    errorBody:
      "Puedes seguir, pero perderás la rueda al cerrar la página. Descarga la imagen para conservarla.",
  },
  reading: {
    title: "Tu lectura",
    empty: "Puntúa al menos dos áreas para ver tu lectura.",
    partial: (scored: number, total: number) =>
      `Por ahora se basa en ${scored} de ${total} áreas.`,
    highest: "Más alta",
    lowest: "Más baja",
    gap: "Mayor brecha",
    balance: "Equilibrio",
    names: (names: readonly string[]) => (names.length > 3 ? `${names.length} áreas` : join(names)),
    level: (score: number) => `${score} de 10`,
    noGap: "Sin brecha por ahora",
    noGapHint: "Marca lo deseado o una meta para ver la distancia.",
    gapReached: "Ya estás donde quieres en las áreas que marcaste.",
    gapToGoal: (n: number) => `${points(n)} hasta tu meta`,
    gapToDesired: (n: number) => `${points(n)} hasta lo deseado`,
    even: "Pareja",
    someUneven: "Con algunos desniveles",
    uneven: "Con desniveles marcados",
    spread: (n: number, low: number, high: number) =>
      n === 0
        ? `Todas tus áreas puntuadas están en ${low}.`
        : `${points(n)} entre tu área más baja (${low}) y la más alta (${high}).`,
    balanceNote:
      "Una rueda pareja no siempre es una rueda satisfactoria: mira también el nivel de cada área.",
  },
  actions: {
    download: "Descargar imagen",
    downloading: "Preparando…",
    downloadError: "No pudimos crear la imagen. Inténtalo de nuevo.",
    reset: "Empezar de nuevo",
  },
  resetDialog: {
    title: "¿Empezar de nuevo?",
    body: "Se borrarán todos los puntajes de esta rueda. No se puede deshacer.",
    cancel: "Conservar mi rueda",
    confirm: "Borrar y empezar",
  },
  exportImage: {
    title: "Mi rueda de la vida",
    fileName: "rueda-de-la-vida",
  },
};
