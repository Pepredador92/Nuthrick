begin;
set local lock_timeout = '5s';

do $catalog$
declare
  entry jsonb;
  block jsonb;
  question jsonb;
  template_id uuid;
  section_id uuid;
begin
  for entry in select value from jsonb_array_elements($designs$
[
 {
  "type": "follow_up",
  "name": "Seguimiento prenatal · 8 min",
  "estimated_duration_minutes": 8,
  "prenatal_optional_measurements": [
   "arm",
   "blood_pressure",
   "edema",
   "previous_weight"
  ],
  "sections": [
   {
    "title": "Seguridad y etapa gestacional",
    "questions": [
     {
      "label": "¿Presentas actualmente alguna de estas señales?",
      "help_text": "Si refiere alguna señal de alarma, prioriza la valoración médica urgente conforme al protocolo obstétrico.",
      "is_required": true,
      "question_key": "prenatal_alerts",
      "configuration": {
       "options": [
        "Sangrado vaginal",
        "Dolor abdominal intenso",
        "Desmayo",
        "Dolor de cabeza intenso que no cede",
        "Cambios en la visión",
        "Vómitos que impiden retener líquidos",
        "Salida de líquido por la vagina",
        "Fiebre",
        "Desde las 24 semanas, disminución de los movimientos del bebé",
        "Ninguna de estas señales"
       ],
       "exclusive_options": [
        "Ninguna de estas señales"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Semanas cumplidas de gestación",
      "help_text": "Registra el dato del control prenatal si está disponible.",
      "is_required": false,
      "question_key": "prenatal_weeks",
      "configuration": {
       "max": 43,
       "min": 1,
       "step": 1
      },
      "display_order": 1,
      "question_type": "number",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Días adicionales de gestación",
      "help_text": "Si solo sabe las semanas, deja los días pendientes.",
      "is_required": false,
      "question_key": "prenatal_days",
      "configuration": {
       "max": 6,
       "min": 0,
       "step": 1
      },
      "display_order": 2,
      "question_type": "number",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Cuál es tu nivel de actividad física habitual ahora?",
      "help_text": "Considera el movimiento de todo el día, incluido el trabajo, los traslados y el ejercicio.",
      "is_required": false,
      "question_key": "prenatal_activity",
      "configuration": {
       "options": [
        "Inactiva",
        "Poco activa",
        "Activa",
        "Muy activa"
       ]
      },
      "display_order": 3,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     }
    ],
    "description": "Revisa las señales de alarma y confirma la edad gestacional con el dato del control prenatal.",
    "section_key": "prenatal_safety",
    "display_order": 0
   },
   {
    "title": "Cambios y progreso",
    "questions": [
     {
      "label": "¿Cómo te ha ido con tu alimentación y qué cambios has logrado implementar?",
      "help_text": null,
      "is_required": false,
      "question_key": "changes_since_last",
      "configuration": {
       "options": [
        "Mejor tolerancia a alimentos",
        "Mejor hidratación",
        "Comidas más regulares",
        "Cambios en la preparación de alimentos",
        "Cambios en la actividad física",
        "Otro cambio",
        "Ningún cambio todavía"
       ],
       "exclusive_options": [
        "Ningún cambio todavía"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué tanto lograste los objetivos que acordamos?",
      "help_text": null,
      "is_required": false,
      "question_key": "adherence",
      "configuration": {
       "options": [
        "Los logré",
        "Logré una parte",
        "Todavía no los logré",
        "No había objetivos previos",
        "Por confirmar"
       ]
      },
      "display_order": 1,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     }
    ],
    "description": "Consulta los acuerdos previos en Revisar progreso.",
    "section_key": "progress",
    "display_order": 1
   },
   {
    "title": "Salud y evolución del embarazo",
    "questions": [
     {
      "label": "¿Cómo han evolucionado tus molestias? ¿Ha aparecido algún síntoma nuevo?",
      "help_text": null,
      "is_required": false,
      "question_key": "symptoms_changes",
      "configuration": {
       "options": [
        "Mejoraron",
        "Se resolvieron",
        "Siguen igual",
        "Empeoraron",
        "Hay un síntoma nuevo",
        "Sin molestias",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Sin molestias",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué molestias cambiaron o aparecieron?",
      "help_text": null,
      "is_required": false,
      "question_key": "symptom_detail",
      "configuration": {
       "options": [
        "Náuseas",
        "Vómitos",
        "Acidez o reflujo",
        "Estreñimiento",
        "Poco apetito",
        "Aversión a algunos alimentos",
        "Otra molestia",
        "Me lleno muy pronto",
        "Distensión abdominal",
        "Diarrea"
       ],
       "exclusive_options": []
      },
      "display_order": 1,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": {
       "any_except": [
        "Sin molestias",
        "Por confirmar"
       ],
       "question_key": "symptoms_changes"
      }
     },
     {
      "label": "¿Desde cuándo y cómo ha afectado lo que puedes comer o beber?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_followup_symptom_impact",
      "configuration": {
       "max_length": 400
      },
      "display_order": 2,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "any": [
        {
         "contains": "Empeoraron",
         "question_key": "symptoms_changes"
        },
        {
         "contains": "Hay un síntoma nuevo",
         "question_key": "symptoms_changes"
        },
        {
         "contains": "Siguen igual",
         "question_key": "symptoms_changes"
        }
       ]
      }
     },
     {
      "label": "¿Desde la última consulta cambió algo en tu salud, tus estudios o tu control prenatal?",
      "help_text": null,
      "is_required": false,
      "question_key": "medical_changes",
      "configuration": {
       "options": [
        "Nuevo diagnóstico o hallazgo",
        "Nuevos estudios o resultados",
        "Cambio en el control prenatal",
        "Visita a urgencias u hospitalización",
        "Otra novedad",
        "Sin cambios",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Sin cambios",
        "Por confirmar"
       ]
      },
      "display_order": 3,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué cambió o qué te indicó el equipo que lleva tu control prenatal?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_followup_health_detail",
      "configuration": {
       "max_length": 400
      },
      "display_order": 4,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "any_except": [
        "Sin cambios",
        "Por confirmar"
       ],
       "question_key": "medical_changes"
      }
     }
    ],
    "description": "Registra las novedades. Los valores de laboratorio se capturan en su propio paso.",
    "section_key": "health_changes",
    "display_order": 2
   },
   {
    "title": "Medicamentos y suplementación",
    "questions": [
     {
      "label": "¿Cambió algún medicamento o suplemento? ¿Has tenido dificultades para tomarlos?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_treatment_changes",
      "configuration": {
       "options": [
        "Cambió un medicamento",
        "Cambió un suplemento",
        "Dificultad para tomar medicamentos",
        "Dificultad para tomar suplementos",
        "Sin cambios ni dificultades",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Sin cambios ni dificultades",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Medicamentos con cambios",
      "help_text": null,
      "is_required": false,
      "question_key": "medication_list_v2",
      "configuration": {
       "fields": [
        {
         "key": "name",
         "type": "text",
         "label": "Nombre del producto",
         "required": true
        },
        {
         "key": "dose",
         "type": "text",
         "label": "Dosis y unidad, si las conoce"
        },
        {
         "key": "frequency",
         "type": "select",
         "label": "Frecuencia",
         "options": [
          "Diario",
          "2 veces al día",
          "3 veces al día",
          "Semanal",
          "Según necesidad",
          "Por confirmar",
          "Otra"
         ]
        },
        {
         "key": "details",
         "type": "text",
         "label": "Molestias, tolerancia u observaciones",
         "detail": true
        },
        {
         "key": "adherence",
         "type": "select",
         "label": "Cómo ha podido tomarlo",
         "detail": true,
         "options": [
          "Según lo indicado",
          "Algunas tomas omitidas",
          "Lo dejó de tomar",
          "Por confirmar"
         ]
        }
       ],
       "add_label": "Agregar medicamento"
      },
      "display_order": 1,
      "question_type": "repeatable_group",
      "response_area": "patient_reported",
      "visibility_condition": {
       "contains": "Cambió un medicamento",
       "question_key": "prenatal_treatment_changes"
      }
     },
     {
      "label": "Suplementos con cambios",
      "help_text": null,
      "is_required": false,
      "question_key": "supplement_list_v2",
      "configuration": {
       "fields": [
        {
         "key": "name",
         "type": "text",
         "label": "Nombre del producto",
         "required": true
        },
        {
         "key": "dose",
         "type": "text",
         "label": "Dosis y unidad, si las conoce"
        },
        {
         "key": "frequency",
         "type": "select",
         "label": "Frecuencia",
         "options": [
          "Diario",
          "2 veces al día",
          "3 veces al día",
          "Semanal",
          "Según necesidad",
          "Por confirmar",
          "Otra"
         ]
        },
        {
         "key": "details",
         "type": "text",
         "label": "Molestias, tolerancia u observaciones",
         "detail": true
        },
        {
         "key": "adherence",
         "type": "select",
         "label": "Cómo ha podido tomarlo",
         "detail": true,
         "options": [
          "Según lo indicado",
          "Algunas tomas omitidas",
          "Lo dejó de tomar",
          "Por confirmar"
         ]
        }
       ],
       "add_label": "Agregar suplemento"
      },
      "display_order": 2,
      "question_type": "repeatable_group",
      "response_area": "patient_reported",
      "visibility_condition": {
       "contains": "Cambió un suplemento",
       "question_key": "prenatal_treatment_changes"
      }
     },
     {
      "label": "¿Con qué medicamento tuviste dificultades y qué pasó?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_followup_medication_difficulties",
      "configuration": {
       "max_length": 400
      },
      "display_order": 3,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "contains": "Dificultad para tomar medicamentos",
       "question_key": "prenatal_treatment_changes"
      }
     },
     {
      "label": "¿Has tenido dificultades para tomar tus suplementos o te han provocado alguna molestia?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_supplement_barriers",
      "configuration": {
       "options": [
        "Olvidos",
        "Horarios difíciles",
        "Náuseas",
        "Estreñimiento",
        "Otra molestia",
        "Costo o dificultad para conseguirlos",
        "Dudas sobre cómo tomarlos",
        "Ninguna dificultad",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Ninguna dificultad",
        "Por confirmar"
       ]
      },
      "display_order": 4,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": {
       "contains": "Dificultad para tomar suplementos",
       "question_key": "prenatal_treatment_changes"
      }
     }
    ],
    "description": "Registra lo que cambió desde la consulta anterior.",
    "section_key": "treatments",
    "display_order": 3
   },
   {
    "title": "Mediciones e indicadores",
    "questions": [
     {
      "label": "Indicadores revisados hoy",
      "help_text": null,
      "is_required": false,
      "question_key": "indicators_reviewed",
      "configuration": {
       "options": [
        "Trayectoria de peso gestacional",
        "Presión arterial o edema",
        "Síntomas y tolerancia",
        "Laboratorios disponibles",
        "Alimentación e hidratación",
        "Actividad física",
        "Adherencia a la suplementación",
        "Avance de objetivos"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Estado del problema nutricional",
      "help_text": null,
      "is_required": false,
      "question_key": "diagnosis_status",
      "configuration": {
       "options": [
        "Activo",
        "Mejorando",
        "Resuelto",
        "Nuevo problema",
        "Por valorar"
       ]
      },
      "display_order": 1,
      "question_type": "select",
      "response_area": "professional_assessment",
      "visibility_condition": null
     }
    ],
    "description": "Marca lo que revisaste en Mediciones, Laboratorios o el Recordatorio de 24 horas.",
    "section_key": "indicators",
    "display_order": 4
   },
   {
    "title": "Barreras y apoyos",
    "questions": [
     {
      "label": "¿Qué te dificultó cumplir tus objetivos y qué te ayudó?",
      "help_text": null,
      "is_required": false,
      "question_key": "barriers",
      "configuration": {
       "options": [
        "Dificultad con los horarios",
        "Dificultad por síntomas",
        "Costo o acceso a alimentos",
        "Dificultad para preparar comida",
        "Apoyo familiar o de otra persona",
        "Mejor organización",
        "Opciones prácticas de comida",
        "Recordatorios",
        "Otra dificultad o apoyo",
        "Ninguno identificado"
       ],
       "exclusive_options": [
        "Ninguno identificado"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué dificultad o apoyo conviene tomar en cuenta para el próximo periodo?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_followup_barriers_detail",
      "configuration": {
       "max_length": 400
      },
      "display_order": 1,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "contains": "Otra dificultad o apoyo",
       "question_key": "barriers"
      }
     }
    ],
    "description": null,
    "section_key": "adjustments",
    "display_order": 5
   },
   {
    "title": "Prioridad y decisión para el siguiente periodo",
    "questions": [
     {
      "label": "¿Qué te gustaría resolver o mejorar durante el siguiente periodo?",
      "help_text": null,
      "is_required": false,
      "question_key": "main_reason",
      "configuration": {
       "max_length": 400
      },
      "display_order": 0,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Decisión para el siguiente periodo",
      "help_text": null,
      "is_required": false,
      "question_key": "plan_decision",
      "configuration": {
       "options": [
        "Mantener lo que funciona",
        "Modificar una estrategia",
        "Agregar un objetivo",
        "Solicitar/revisar estudio",
        "Derivar o trabajo interdisciplinario"
       ]
      },
      "display_order": 1,
      "question_type": "multi_select",
      "response_area": "professional_assessment",
      "visibility_condition": null
     }
    ],
    "description": null,
    "section_key": "closure",
    "display_order": 6
   },
   {
    "title": "Diagnóstico nutricional (PES)",
    "questions": [
     {
      "label": "Problema nutricional (P)",
      "help_text": "¿Qué problema nutricional priorizarás? Usa terminología clínica según tu juicio.",
      "is_required": false,
      "question_key": "pes_problem",
      "configuration": {
       "max_length": 500
      },
      "display_order": 0,
      "question_type": "short_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Etiología (E)",
      "help_text": "¿Con qué está relacionado el problema? Describe causas o factores modificables.",
      "is_required": false,
      "question_key": "pes_etiology",
      "configuration": {
       "max_length": 1500
      },
      "display_order": 1,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Signos y síntomas (S)",
      "help_text": "¿Qué datos de la entrevista, exploración o estudios lo evidencian?",
      "is_required": false,
      "question_key": "pes_evidence",
      "configuration": {
       "max_length": 1500
      },
      "display_order": 2,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Enunciado PES final",
      "help_text": "Redacta: “Problema relacionado con Etiología, evidenciado por Signos y síntomas”. Revísalo y ajústalo antes de cerrar.",
      "is_required": false,
      "question_key": "pes_statement",
      "configuration": {
       "max_length": 2000
      },
      "display_order": 3,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     }
    ],
    "description": null,
    "section_key": "nutrition_diagnosis",
    "display_order": 7
   }
  ]
 },
 {
  "type": "initial",
  "name": "Primera consulta prenatal · 10 min",
  "estimated_duration_minutes": 10,
  "prenatal_optional_measurements": [
   "arm",
   "blood_pressure",
   "edema",
   "previous_weight"
  ],
  "sections": [
   {
    "title": "Señales de alarma",
    "questions": [
     {
      "label": "¿Presentas actualmente alguna de estas señales?",
      "help_text": "Si refiere alguna señal de alarma, prioriza la valoración médica urgente conforme al protocolo obstétrico.",
      "is_required": true,
      "question_key": "prenatal_alerts",
      "configuration": {
       "options": [
        "Sangrado vaginal",
        "Dolor abdominal intenso",
        "Desmayo",
        "Dolor de cabeza intenso que no cede",
        "Cambios en la visión",
        "Vómitos que impiden retener líquidos",
        "Salida de líquido por la vagina",
        "Fiebre",
        "Desde las 24 semanas, disminución de los movimientos del bebé",
        "Ninguna de estas señales"
       ],
       "exclusive_options": [
        "Ninguna de estas señales"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     }
    ],
    "description": "Antes de continuar, verifica si la paciente presenta alguna señal de alarma en este momento.",
    "section_key": "prenatal_safety",
    "display_order": 0
   },
   {
    "title": "Embarazo, antecedentes y derivación",
    "questions": [
     {
      "label": "Etapa actual",
      "help_text": null,
      "is_required": false,
      "question_key": "life_stage",
      "configuration": {
       "options": [
        "Embarazo",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Semanas cumplidas de gestación",
      "help_text": "Registra el dato del control prenatal si está disponible.",
      "is_required": false,
      "question_key": "prenatal_weeks",
      "configuration": {
       "max": 43,
       "min": 1,
       "step": 1
      },
      "display_order": 1,
      "question_type": "number",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Días adicionales de gestación",
      "help_text": "Si solo sabe las semanas, deja los días pendientes.",
      "is_required": false,
      "question_key": "prenatal_days",
      "configuration": {
       "max": 6,
       "min": 0,
       "step": 1
      },
      "display_order": 2,
      "question_type": "number",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Es embarazo único o múltiple?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_type",
      "configuration": {
       "options": [
        "Único",
        "Múltiple",
        "Por confirmar"
       ]
      },
      "display_order": 3,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué antecedentes de salud u obstétricos debemos considerar?",
      "help_text": "Incluye lo actual o previo. Aclara los detalles relevantes en Notas.",
      "is_required": false,
      "question_key": "prenatal_history",
      "configuration": {
       "options": [
        "Diabetes o diabetes gestacional",
        "Hipertensión o preeclampsia",
        "Anemia",
        "Bebé previo con bajo o alto peso al nacer",
        "Cirugía bariátrica",
        "Trastorno de la conducta alimentaria",
        "Otro antecedente",
        "Parto prematuro previo",
        "Enfermedad renal",
        "Alteración de la tiroides",
        "Ninguno referido",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Ninguno referido",
        "Por confirmar"
       ]
      },
      "display_order": 4,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Ya estás en control prenatal?",
      "help_text": "Si es relevante, anota quién lleva el control y cuándo es la próxima cita.",
      "is_required": false,
      "question_key": "prenatal_control",
      "configuration": {
       "options": [
        "Sí, ya está en seguimiento",
        "Tiene cita programada",
        "Aún no inicia",
        "Por confirmar"
       ]
      },
      "display_order": 5,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Quién te recomendó venir a esta consulta de nutrición?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_referral_source",
      "configuration": {
       "options": [
        "Una doctora o un doctor",
        "Un consultorio o una clínica",
        "Otro profesional de salud",
        "Vine por mi cuenta",
        "Otra persona / no lo recuerdo"
       ]
      },
      "display_order": 6,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Nombre de quien te derivó y otras derivaciones, si las hubo",
      "help_text": "Anota la doctora, el doctor o el consultorio. Si también te enviaron con otro profesional o consultorio, agrega su nombre.",
      "is_required": false,
      "question_key": "prenatal_referral_detail",
      "configuration": {
       "max_length": 250
      },
      "display_order": 7,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "in": [
        "Una doctora o un doctor",
        "Un consultorio o una clínica",
        "Otro profesional de salud"
       ],
       "question_key": "prenatal_referral_source"
      }
     },
     {
      "label": "¿Cuál es tu nivel de actividad física habitual?",
      "help_text": "Considera el movimiento de todo el día, incluido el trabajo, los traslados y el ejercicio.",
      "is_required": false,
      "question_key": "prenatal_activity",
      "configuration": {
       "options": [
        "Inactiva",
        "Poco activa",
        "Activa",
        "Muy activa"
       ]
      },
      "display_order": 8,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     }
    ],
    "description": "Verifica la edad en la ficha. Confirma las semanas de gestación y quién da seguimiento al embarazo.",
    "section_key": "health_history",
    "display_order": 1
   },
   {
    "title": "Peso antes del embarazo",
    "questions": [
     {
      "label": "¿De dónde proviene el peso de referencia?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_weight_source",
      "configuration": {
       "options": [
        "Medido antes del embarazo",
        "Recordado o estimado",
        "Registrado en el primer control prenatal",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Peso de referencia (kg)",
      "help_text": "Identifica si corresponde a antes del embarazo o al primer control. Son datos distintos.",
      "is_required": false,
      "question_key": "prenatal_weight_kg",
      "configuration": {
       "max": 500,
       "min": 20,
       "step": 0.01
      },
      "display_order": 1,
      "question_type": "number",
      "response_area": "patient_reported",
      "visibility_condition": {
       "in": [
        "Medido antes del embarazo",
        "Recordado o estimado",
        "Registrado en el primer control prenatal"
       ],
       "question_key": "prenatal_weight_source"
      }
     },
     {
      "label": "¿Has notado un cambio importante de peso desde antes del embarazo?",
      "help_text": "Registra lo que refiere la paciente. Revisa la trayectoria de ganancia en Mediciones.",
      "is_required": false,
      "question_key": "prenatal_weight_change",
      "configuration": {
       "options": [
        "Sí, perdí peso",
        "Sí, aumenté de peso",
        "Noté un cambio, pero no sé cuánto",
        "No",
        "Por confirmar"
       ]
      },
      "display_order": 2,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Desde cuándo notaste el cambio y a qué crees que se debe?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_weight_change_detail",
      "configuration": {
       "max_length": 400
      },
      "display_order": 3,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "in": [
        "Sí, perdí peso",
        "Sí, aumenté de peso",
        "Noté un cambio, pero no sé cuánto"
       ],
       "question_key": "prenatal_weight_change"
      }
     }
    ],
    "description": "El peso actual y la talla se registran en Mediciones.",
    "section_key": "prenatal_weight",
    "display_order": 2
   },
   {
    "title": "Alimentación y tolerancia",
    "questions": [
     {
      "label": "¿Qué molestias han afectado lo que comes, bebes o la cantidad que puedes consumir?",
      "help_text": null,
      "is_required": false,
      "question_key": "digestive_screen",
      "configuration": {
       "options": [
        "Náuseas",
        "Vómitos",
        "Acidez o reflujo",
        "Estreñimiento",
        "Poco apetito",
        "Aversión a algunos alimentos",
        "Otra molestia",
        "Me lleno muy pronto",
        "Distensión abdominal",
        "Diarrea",
        "Ninguna",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Ninguna",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué debemos tomar en cuenta de tu alimentación y qué te dificulta alimentarte como necesitas?",
      "help_text": "Aclara en Notas el alimento involucrado o la barrera que más afecta a la paciente.",
      "is_required": false,
      "question_key": "prenatal_food_context",
      "configuration": {
       "options": [
        "Alergia o intolerancia",
        "Alimentación vegetariana o vegana",
        "Pocas fuentes de calcio",
        "Dificultad para conseguir o preparar alimentos",
        "Consumo de bebidas con cafeína",
        "Consumo de alcohol",
        "Antojo de hielo u otras sustancias no alimentarias",
        "Otro",
        "Horarios de trabajo o poco tiempo",
        "Costo de los alimentos",
        "Ninguno",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Ninguno",
        "Por confirmar"
       ]
      },
      "display_order": 1,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué alimentos o líquidos toleras menos, o cuánto ha cambiado lo que puedes comer o beber?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_food_tolerance_impact",
      "configuration": {
       "max_length": 400
      },
      "display_order": 2,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": {
       "any_except": [
        "Ninguna",
        "Por confirmar"
       ],
       "question_key": "digestive_screen"
      }
     }
    ],
    "description": "Marca lo más importante para orientar la valoración. Usa Recordatorio de 24 horas para el detalle.",
    "section_key": "symptoms",
    "display_order": 3
   },
   {
    "title": "Medicamentos y suplementos",
    "questions": [
     {
      "label": "¿Tomas algún medicamento actualmente?",
      "help_text": null,
      "is_required": false,
      "question_key": "medication_status",
      "configuration": {
       "options": [
        "Sí",
        "No",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Medicamentos actuales",
      "help_text": null,
      "is_required": false,
      "question_key": "medication_list_v2",
      "configuration": {
       "fields": [
        {
         "key": "name",
         "type": "text",
         "label": "Nombre del producto",
         "required": true
        },
        {
         "key": "dose",
         "type": "text",
         "label": "Dosis y unidad, si las conoce"
        },
        {
         "key": "frequency",
         "type": "select",
         "label": "Frecuencia",
         "options": [
          "Diario",
          "2 veces al día",
          "3 veces al día",
          "Semanal",
          "Según necesidad",
          "Por confirmar",
          "Otra"
         ]
        },
        {
         "key": "details",
         "type": "text",
         "label": "Molestias, tolerancia u observaciones",
         "detail": true
        },
        {
         "key": "adherence",
         "type": "select",
         "label": "Cómo ha podido tomarlo",
         "detail": true,
         "options": [
          "Según lo indicado",
          "Algunas tomas omitidas",
          "Lo dejó de tomar",
          "Por confirmar"
         ]
        }
       ],
       "add_label": "Agregar medicamento"
      },
      "display_order": 1,
      "question_type": "repeatable_group",
      "response_area": "patient_reported",
      "visibility_condition": {
       "equals": "Sí",
       "question_key": "medication_status"
      }
     },
     {
      "label": "¿Qué suplementos tomas actualmente?",
      "help_text": null,
      "is_required": false,
      "question_key": "supplement_types",
      "configuration": {
       "options": [
        "Multivitamínico prenatal",
        "Ácido fólico",
        "Hierro",
        "Calcio o vitamina D",
        "Omega-3",
        "Vitamina B12",
        "Otro",
        "No utiliza",
        "Por confirmar"
       ],
       "exclusive_options": [
        "No utiliza",
        "Por confirmar"
       ]
      },
      "display_order": 2,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "Suplementos actuales",
      "help_text": null,
      "is_required": false,
      "question_key": "supplement_list_v2",
      "configuration": {
       "fields": [
        {
         "key": "name",
         "type": "text",
         "label": "Nombre del producto",
         "required": true
        },
        {
         "key": "dose",
         "type": "text",
         "label": "Dosis y unidad, si las conoce"
        },
        {
         "key": "frequency",
         "type": "select",
         "label": "Frecuencia",
         "options": [
          "Diario",
          "2 veces al día",
          "3 veces al día",
          "Semanal",
          "Según necesidad",
          "Por confirmar",
          "Otra"
         ]
        },
        {
         "key": "details",
         "type": "text",
         "label": "Molestias, tolerancia u observaciones",
         "detail": true
        },
        {
         "key": "adherence",
         "type": "select",
         "label": "Cómo ha podido tomarlo",
         "detail": true,
         "options": [
          "Según lo indicado",
          "Algunas tomas omitidas",
          "Lo dejó de tomar",
          "Por confirmar"
         ]
        }
       ],
       "add_label": "Agregar suplemento"
      },
      "display_order": 3,
      "question_type": "repeatable_group",
      "response_area": "patient_reported",
      "visibility_condition": {
       "any_except": [
        "No utiliza",
        "Por confirmar"
       ],
       "question_key": "supplement_types"
      }
     },
     {
      "label": "¿Has tenido dificultades para tomar tus suplementos o te han provocado alguna molestia?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_supplement_barriers",
      "configuration": {
       "options": [
        "Olvidos",
        "Horarios difíciles",
        "Náuseas",
        "Estreñimiento",
        "Otra molestia",
        "Costo o dificultad para conseguirlos",
        "Dudas sobre cómo tomarlos",
        "Ninguna dificultad",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Ninguna dificultad",
        "Por confirmar"
       ]
      },
      "display_order": 4,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": {
       "any_except": [
        "No utiliza",
        "Por confirmar"
       ],
       "question_key": "supplement_types"
      }
     }
    ],
    "description": "Registra lo que la paciente ya toma. Coteja nombre y dosis con el envase o receta cuando esté disponible.",
    "section_key": "treatments",
    "display_order": 4
   },
   {
    "title": "Estudios y prioridad de hoy",
    "questions": [
     {
      "label": "¿Qué estudios prenatales tienes disponibles?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_labs",
      "configuration": {
       "options": [
        "Biometría hemática",
        "Glucosa",
        "Ferritina",
        "Otros estudios",
        "Sin estudios disponibles",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Sin estudios disponibles",
        "Por confirmar"
       ]
      },
      "display_order": 0,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Te han informado de algún hallazgo actual?",
      "help_text": null,
      "is_required": false,
      "question_key": "prenatal_reported_findings",
      "configuration": {
       "options": [
        "Anemia",
        "Glucosa elevada",
        "Presión arterial alta",
        "Otro hallazgo",
        "Ninguno informado",
        "Por confirmar"
       ],
       "exclusive_options": [
        "Ninguno informado",
        "Por confirmar"
       ]
      },
      "display_order": 1,
      "question_type": "multi_select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Qué es lo que más te preocupa de tu alimentación o qué te gustaría resolver hoy?",
      "help_text": null,
      "is_required": false,
      "question_key": "main_reason",
      "configuration": {
       "max_length": 250
      },
      "display_order": 2,
      "question_type": "short_text",
      "response_area": "patient_reported",
      "visibility_condition": null
     }
    ],
    "description": "Registra los resultados disponibles en Laboratorios. Cierra con la prioridad que expresa la paciente.",
    "section_key": "interview_closure",
    "display_order": 5
   },
   {
    "title": "Recordatorio de 24 horas",
    "questions": [
     {
      "label": "Día al que corresponde el recordatorio",
      "help_text": null,
      "is_required": false,
      "question_key": "recall_date",
      "configuration": {},
      "display_order": 0,
      "question_type": "date",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "¿Cómo fue ese día?",
      "help_text": null,
      "is_required": false,
      "question_key": "recall_day_type",
      "configuration": {
       "options": [
        "Habitual entre semana",
        "Habitual de fin de semana",
        "Diferente por trabajo / viaje",
        "Enfermedad / poco apetito",
        "Celebración / evento",
        "Otro",
        "No sabe / no recuerda"
       ]
      },
      "display_order": 1,
      "question_type": "select",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "1. Lista rápida · 3. Horarios · 4. Detalles",
      "help_text": "Un registro por alimento o preparación. “Completar detalles” permite hacer la segunda pasada sin perder la lista rápida.",
      "is_required": false,
      "question_key": "recall_24h_v2",
      "configuration": {
       "fields": [
        {
         "key": "food",
         "type": "text",
         "label": "Alimento o bebida",
         "required": true,
         "placeholder": "Anota primero lo que recuerda"
        },
        {
         "key": "occasion",
         "type": "select",
         "label": "Ocasión",
         "options": [
          "Desayuno",
          "Colación matutina",
          "Comida",
          "Colación vespertina",
          "Cena",
          "Consumo nocturno",
          "Otro"
         ]
        },
        {
         "key": "time",
         "type": "time",
         "label": "Hora"
        },
        {
         "key": "amount",
         "type": "text",
         "label": "Cantidad y tamaño",
         "placeholder": "Ej. 1 taza, 2 tortillas, 1 pieza mediana"
        },
        {
         "key": "preparation",
         "type": "select",
         "label": "Preparación",
         "detail": true,
         "options": [
          "Crudo",
          "Hervido / vapor",
          "Asado / plancha",
          "Horneado",
          "Frito",
          "Guisado",
          "Envasado",
          "Otra",
          "No sabe / no recuerda"
         ]
        },
        {
         "key": "brand",
         "type": "text",
         "label": "Marca (si aplica)",
         "detail": true
        },
        {
         "key": "ingredients",
         "type": "text",
         "label": "Ingredientes / aceite / azúcar",
         "detail": true
        },
        {
         "key": "accompaniments",
         "type": "text",
         "label": "Salsas y acompañamientos",
         "detail": true
        },
        {
         "key": "place",
         "type": "select",
         "label": "Lugar",
         "detail": true,
         "options": [
          "Casa",
          "Trabajo / escuela",
          "Restaurante",
          "Comedor",
          "Calle",
          "En traslado",
          "Otro"
         ]
        }
       ],
       "add_label": "Agregar alimento o bebida"
      },
      "display_order": 2,
      "question_type": "repeatable_group",
      "response_area": "patient_reported",
      "visibility_condition": null
     },
     {
      "label": "2. Buscar olvidos: categorías que ya se preguntaron",
      "help_text": "Marcar significa que se revisó, no que lo consumió. Si recuerda algo, agrégalo en la lista.",
      "is_required": false,
      "question_key": "recall_forgotten_review",
      "configuration": {
       "options": [
        "Bebidas / agua",
        "Snacks / dulces",
        "Salsas / aderezos",
        "Aceites / grasas",
        "Alcohol",
        "Café / té",
        "Leche / azúcar añadida",
        "Probaditas al cocinar"
       ],
       "exclusive_options": [
        "Ninguno referido",
        "No sabe / no recuerda",
        "Prefiere no responder",
        "Ninguna",
        "No utiliza",
        "Sin dificultades"
       ]
      },
      "display_order": 3,
      "question_type": "multi_select",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "5. ¿Falta algo por anotar de lo que comió o bebió?",
      "help_text": null,
      "is_required": false,
      "question_key": "recall_final_check",
      "configuration": {
       "options": [
        "Revisado; no recuerda más",
        "Agregó alimentos y se revisó de nuevo",
        "Pendiente de completar"
       ]
      },
      "display_order": 4,
      "question_type": "select",
      "response_area": "professional_assessment",
      "visibility_condition": null
     }
    ],
    "description": "Primero escucha todo lo que comió y bebió desde que despertó hasta que se durmió, sin interrumpir. Después busca olvidos, completa horarios y cantidades, y revisa al final. Es un día concreto: no lo confundas con el consumo habitual ni calcules nutrientes sin una fuente de composición.",
    "section_key": "recall",
    "display_order": 6
   },
   {
    "title": "Diagnóstico nutricional (PES)",
    "questions": [
     {
      "label": "Problema nutricional (P)",
      "help_text": "¿Qué problema nutricional priorizarás? Usa terminología clínica según tu juicio.",
      "is_required": false,
      "question_key": "pes_problem",
      "configuration": {
       "max_length": 500
      },
      "display_order": 0,
      "question_type": "short_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Etiología (E)",
      "help_text": "¿Con qué está relacionado el problema? Describe causas o factores modificables.",
      "is_required": false,
      "question_key": "pes_etiology",
      "configuration": {
       "max_length": 1500
      },
      "display_order": 1,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Signos y síntomas (S)",
      "help_text": "¿Qué datos de la entrevista, exploración o estudios lo evidencian?",
      "is_required": false,
      "question_key": "pes_evidence",
      "configuration": {
       "max_length": 1500
      },
      "display_order": 2,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     },
     {
      "label": "Enunciado PES final",
      "help_text": "Redacta: “Problema relacionado con Etiología, evidenciado por Signos y síntomas”. Revísalo y ajústalo antes de cerrar.",
      "is_required": false,
      "question_key": "pes_statement",
      "configuration": {
       "max_length": 2000
      },
      "display_order": 3,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     }
    ],
    "description": "Guía profesional: redacta un problema nutricional, su etiología y los signos o síntomas que lo sustentan. La herramienta no genera ni valida un diagnóstico por sí sola.",
    "section_key": "nutrition_diagnosis",
    "display_order": 7
   },
   {
    "title": "Objetivo del tratamiento nutricional",
    "questions": [
     {
      "label": "Objetivo acordado con el paciente",
      "help_text": "Define en una frase clara el objetivo acordado con el paciente.",
      "is_required": false,
      "question_key": "treatment_objective",
      "configuration": {
       "max_length": 2000
      },
      "display_order": 0,
      "question_type": "long_text",
      "response_area": "professional_assessment",
      "visibility_condition": null
     }
    ],
    "description": null,
    "section_key": "treatment_objective",
    "display_order": 8
   }
  ]
 }
]
$designs$::jsonb) loop
    insert into public.consultation_templates
      (template_key, name, consultation_type, estimated_duration_minutes, is_system)
    values ('system_catalog_prenatal_' || (entry->>'type'),
      case entry->>'type' when 'initial' then 'Prenatal · consulta inicial' else 'Prenatal · seguimiento' end, entry->>'type',
      (entry->>'estimated_duration_minutes')::integer, true)
    returning id into template_id;

    for block in select value from jsonb_array_elements(entry->'sections') loop
      insert into public.consultation_template_sections
        (template_id, section_key, title, description, display_order)
      values (template_id, block->>'section_key', block->>'title', block->>'description', (block->>'display_order')::integer)
      returning id into section_id;

      for question in select value from jsonb_array_elements(coalesce(nullif(block->'questions', 'null'::jsonb), '[]'::jsonb)) loop
        insert into public.consultation_template_questions
          (section_id, question_key, label, question_type, help_text, response_area, configuration,
           visibility_condition, is_required, display_order)
        values (section_id, question->>'question_key', question->>'label', question->>'question_type',
          question->>'help_text', question->>'response_area', question->'configuration',
          nullif(question->'visibility_condition', 'null'::jsonb), (question->>'is_required')::boolean,
          (question->>'display_order')::integer);
      end loop;
    end loop;
  end loop;
end;
$catalog$;
create function private.portal_prenatal_sources_valid(p_patient uuid, p_owner uuid, p_sources jsonb)
returns boolean language sql stable security invoker set search_path='' as $$
  select case when jsonb_typeof(p_sources)='array' then
    jsonb_array_length(p_sources)>0 and not exists (
      select 1 from jsonb_array_elements_text(p_sources) source(id)
      where not exists (
        select 1 from public.consultations c
        join public.consultation_prenatal_measurements m on m.consultation_id=c.id and m.patient_id=c.patient_id and m.professional_id=c.professional_id
        where c.id::text=source.id and c.patient_id=p_patient and c.professional_id=p_owner
          and c.status='completed' and c.deleted_at is null
      )
    ) else false end
$$;
revoke all on function private.portal_prenatal_sources_valid(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function private.portal_prenatal_sources_valid(uuid,uuid,jsonb) to service_role;

-- Keep shared prenatal charts bound to finalized consultations, like shared results.
do $portal$
declare
  definition text := pg_get_functiondef('public.patient_portal(text,jsonb)'::regprocedure);
  publish_at constant text := 'update private.patient_portals set shared=p_data->''shared'',revision=revision+1,published_at=now() where patient_id=pid;';
  view_at constant text := '-- Whitelisted profile fields only; no birth date, identifiers or contacts.';
begin
  if strpos(definition, publish_at) = 0 or strpos(definition, view_at) = 0 then
    raise exception 'Portal prenatal sharing insertion point changed';
  end if;
  definition := replace(definition, publish_at, $check$
  if p_data->'shared' ? 'prenatal'
    and not private.portal_prenatal_sources_valid(pid,p.professional_id,p_data#>'{shared,prenatal,sourceIds}')
  then raise exception 'invalid_consultation'; end if;
  $check$ || publish_at);
  definition := replace(definition, view_at, $check$
  if actor='patient' and space.shared ? 'prenatal'
    and not private.portal_prenatal_sources_valid(pid,p.professional_id,space.shared#>'{prenatal,sourceIds}')
  then space.shared:=space.shared-'prenatal'; end if;
  $check$ || view_at);
  execute definition;
end $portal$;

commit;
