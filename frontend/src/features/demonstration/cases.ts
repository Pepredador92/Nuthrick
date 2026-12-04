export const demonstrationPath = '/demostracion';

export const consultationStages = [
  'Evaluación', 'Diagnóstico', 'Objetivo', 'Estrategias', 'Indicaciones', 'Seguimiento',
] as const;

type ExampleStage = {
  text: string;
  detail?: { label: string; text: string };
};

export type ExampleId = 'control-de-peso' | 'nutricion-deportiva' | 'prenatal' | 'enfermedad-cronica';

export type ConsultationExample = {
  id: ExampleId;
  title: string;
  summary: string;
  firstName: string;
  lastInitial: string;
  stages: readonly [
    evaluation: ExampleStage, diagnosis: ExampleStage, goal: ExampleStage,
    strategy: ExampleStage, indications: ExampleStage, followUp: ExampleStage,
  ];
};

export const consultationExamples: readonly ConsultationExample[] = [
  {
    id: 'control-de-peso',
    title: 'Control de peso',
    summary: 'Comer durante los turnos largos.',
    firstName: 'Ana',
    lastInitial: 'M.',
    stages: [
      {
        text: 'Ana ha subido de peso. Tres días a la semana sale tarde del trabajo y suele hacerlo sin haber comido. Cuando llega a casa con mucha hambre, come rápido y siente que le cuesta parar.',
      },
      {
        text: 'Su alimentación se desordena en los turnos largos. Pasa muchas horas sin comer y algunas noches siente que pierde el control al comer.',
        detail: {
          label: '¿Hacia dónde enfocar la atención?',
          text: 'Entender qué le impide comer durante el turno y buscar una pausa que sí pueda aprovechar.',
        },
      },
      {
        text: 'Durante dos semanas, Ana hará una pausa para comer en al menos dos de sus tres turnos largos de cada semana.',
        detail: {
          label: '¿Cómo lo mediremos?',
          text: 'Anotará en qué turnos pudo comer y cuánta hambre tenía al llegar a casa.',
        },
      },
      {
        text: 'Revisar sus horarios con Ana, elegir una pausa en la que pueda comer y acordar una comida fácil de llevar.',
        detail: {
          label: 'Adaptación',
          text: 'Si cambia su turno, podrá intercambiar los días que había elegido.',
        },
      },
      {
        text: 'En los dos turnos que elegimos, lleva la comida que acordamos. Come en tu pausa y anota con cuánta hambre llegas a casa.',
      },
      {
        text: 'En la próxima consulta revisarán qué días Ana pudo comer en el trabajo, con cuánta hambre llegó a casa y si le siguió costando parar de comer. Juntos podrán ajustar la pausa o la comida que llevó.',
      },
    ],
  },
  {
    id: 'nutricion-deportiva',
    title: 'Nutrición deportiva',
    summary: 'Llegar al entrenamiento con menos hambre.',
    firstName: 'Diego',
    lastInitial: 'R.',
    stages: [
      {
        text: 'Diego entrena después del trabajo. Esta semana llegó con hambre a dos sesiones y le costó concentrarse. En esos días habían pasado varias horas desde que comió.',
      },
      {
        text: 'En los días de entrenamiento, el horario de trabajo le dificulta comer antes de empezar.',
        detail: {
          label: '¿Hacia dónde enfocar la atención?',
          text: 'Buscar una opción que pueda llevar consigo y comer con tiempo antes de entrenar.',
        },
      },
      {
        text: 'La próxima semana, Diego probará una colación que ya conoce antes de dos entrenamientos.',
        detail: {
          label: '¿Cómo lo mediremos?',
          text: 'Anotará si pudo comerla, con cuánta hambre empezó y cómo se sintió al entrenar.',
        },
      },
      {
        text: 'Acordar con Diego cuándo puede comer la colación y dejarla lista al preparar su mochila del entrenamiento.',
        detail: {
          label: 'Adaptación',
          text: 'Si cambia el horario, puede llevar una opción que le resulte fácil guardar en el trabajo.',
        },
      },
      {
        text: 'Lleva la colación que elegimos en tus próximos dos entrenamientos. Cómela en el horario que acordamos y anota cómo te sentiste al empezar y durante la sesión.',
      },
      {
        text: 'En la siguiente consulta revisarán si la colación le ayudó a llegar con menos hambre y si el horario fue práctico. Con eso ajustarán la hora o la opción que lleva.',
      },
    ],
  },
  {
    id: 'prenatal',
    title: 'Prenatal',
    summary: 'Encontrar qué comer cuando hay náuseas.',
    firstName: 'Lucía',
    lastInitial: 'T.',
    stages: [
      {
        text: 'Lucía está en la semana 14 de embarazo. Siente náuseas al despertar y suele poder comer con más comodidad un poco más tarde.',
      },
      {
        text: 'Las náuseas hacen que a Lucía le resulte difícil comer al despertar. Su primera comida cambia según cómo se siente cada mañana.',
        detail: {
          label: '¿Hacia dónde enfocar la atención?',
          text: 'Identificar a qué hora y con cuáles alimentos habituales le resulta más cómodo comer.',
        },
      },
      {
        text: 'Durante una semana, Lucía probará las dos opciones que eligió para su primera comida cuando se sienta lista para comer.',
        detail: {
          label: '¿Cómo lo mediremos?',
          text: 'Anotará qué pudo comer, a qué hora y cómo se sintió después.',
        },
      },
      {
        text: 'Elegir con Lucía dos comidas que ya haya tolerado y acordar un horario flexible.',
        detail: {
          label: 'Adaptación',
          text: 'Si una mañana tiene más náuseas, puede probar la otra opción o esperar al horario que acordó en consulta.',
        },
      },
      {
        text: 'Cuando te sientas lista para comer, elige una de las dos opciones que revisamos juntas. Anota qué comiste, la hora y cómo te sentiste después.',
      },
      {
        text: 'En la siguiente consulta revisarán qué opción y qué horario le funcionaron mejor, junto con las observaciones de su equipo obstétrico. Después ajustarán el plan a cómo se siente ahora.',
      },
    ],
  },
  {
    id: 'enfermedad-cronica',
    title: 'Enfermedad crónica',
    summary: 'Organizar las comidas fuera con diabetes tipo 2.',
    firstName: 'Rafael',
    lastInitial: 'C.',
    stages: [
      {
        text: 'Rafael vive con diabetes tipo 2. Come fuera de casa cuatro días a la semana y, cuando su pausa cambia, suele pedir lo primero que encuentra.',
      },
      {
        text: 'Sus comidas del trabajo son difíciles de planear porque la hora de la pausa cambia y tiene poco tiempo para elegir.',
        detail: {
          label: '¿Hacia dónde enfocar la atención?',
          text: 'Acordar comidas que pueda pedir cerca del trabajo y que encajen con su plan de atención.',
        },
      },
      {
        text: 'En las próximas dos semanas, Rafael probará las dos comidas que eligió en consulta en los lugares donde suele comer.',
        detail: {
          label: '¿Cómo lo mediremos?',
          text: 'Anotará qué días pudo pedirlas y qué se le complicó el resto de los días.',
        },
      },
      {
        text: 'Mirar los menús con Rafael y elegir una opción habitual y otra que pueda pedir cuando tenga poco tiempo.',
        detail: {
          label: 'Adaptación',
          text: 'Elegir opciones que le gusten, que pueda pagar y que estén disponibles durante su pausa.',
        },
      },
      {
        text: 'Guarda en tu teléfono las dos comidas que elegimos. Cuando comas fuera, revisa cuál puedes pedir ese día y anota si encontraste alguna dificultad.',
      },
      {
        text: 'En la próxima consulta revisarán qué comidas se ajustaron a su horario y qué opciones conviene cambiar. También conversarán sobre las observaciones que le haya compartido su equipo médico.',
      },
    ],
  },
];
