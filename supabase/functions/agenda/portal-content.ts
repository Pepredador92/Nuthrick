import {sharedObjectiveLabels,sharedStrategyLabels,type ClinicalGuidance,type ClinicalSource,type SharedObjective,type SharedStrategy} from '../_shared/clinical-guidance.ts';
export type SharedClassificationRule = {
  id: string; label: string; lower: number | null; upper: number | null;
};
export type SharedClassification = {
  label: string; origin: string; source: string; consultationId: string;
  marker: number; low: number; high: number; rules: SharedClassificationRule[];
};
export type SharedWeightReference = {
  recorded?: { value: number; method: string | null };
  interval?: { lower: number; upper: number; heightCm: number };
  target?: { value: number; bmi: number };
};
export type SharedResultPresentation = {
  classification?: SharedClassification;
  currentReason?: string;
  weightReference?: SharedWeightReference;
};
export type SharedResult = {
  id: string; label: string; unit: string; method: string;
  conceptCode?: string; visualization?: 'line' | 'somatochart';
  presentation?: SharedResultPresentation;
  points: { consultationId: string; date: string; value: string; classificationLabel?: string }[];
};
const prenatalCategories = ['Bajo peso', 'Normopeso', 'Sobrepeso', 'Obesidad'] as const;
type PrenatalCategory = typeof prenatalCategories[number];
export type SharedPrenatalEvolution = {
  sourceIds: string[];
  evolution: {
    consultationId: string;
    date: string;
    gain: {
      gain: number;
      range: readonly [number, number] | null;
      position: 'inside' | 'below' | 'above' | null;
      weekLabel: string | null;
      category: PrenatalCategory | null;
      notice: string | null;
    } | null;
    trend: {
      points: { id: string; days: number; date?: string; daysKnown?: boolean; current?: boolean; weight: number }[];
      baseline: number;
      rate: readonly [number, number] | null;
      pointNotice: string | null;
      referenceNotice: string | null;
    } | null;
  };
};
export type PortalContent = ClinicalGuidance & {
  goal: string; instructions: string; results: SharedResult[];
  prenatal?: SharedPrenatalEvolution;
  goalSource?: {consultationId:string;revision:number;questionKey:string}|null;
  consultations: { id: string; date: string; title: string; summary: string }[];
};
export const uuid = (v: unknown): string => {
  if (typeof v !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v)) throw new Error('invalid_input');
  return v;
};
const obj = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('invalid_input');
  return v as Record<string, unknown>;
};
const str = (v: unknown, max: number, required = false) => {
  if (typeof v !== 'string' || v.length > max || (required && !v.trim())) throw new Error('invalid_input');
  return v.trim();
};
const arr = (v: unknown, max: number) => {
  if (!Array.isArray(v) || v.length > max) throw new Error('invalid_input');
  return v;
};
const date = (v: unknown) => {
  const s = str(v, 40, true);
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('invalid_input');
  return s;
};
const finite = (v: unknown, min = -1e9, max = 1e9) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('invalid_input');
  return v;
};
const nullableFinite = (v: unknown) => v === null ? null : finite(v);
function classificationRule(value: unknown): SharedClassificationRule {
  const rule = obj(value);
  return {
    id: str(rule.id, 120, true), label: str(rule.label, 160, true),
    lower: nullableFinite(rule.lower), upper: nullableFinite(rule.upper),
  };
}
function resultPresentation(value: unknown): SharedResultPresentation {
  const presentation = obj(value);
  const classificationValue = presentation.classification;
  const weightValue = presentation.weightReference;
  const result: SharedResultPresentation = {};
  if (classificationValue !== undefined && classificationValue !== null) {
    const classification = obj(classificationValue);
    const rules = arr(classification.rules, 20).map(classificationRule);
    result.classification = {
      label: str(classification.label, 160, true), origin: str(classification.origin, 160, true), source: str(classification.source, 300, true),
      consultationId: uuid(classification.consultationId), marker: finite(classification.marker, 0, 100), low: finite(classification.low), high: finite(classification.high), rules,
    };
  }
  if (typeof presentation.currentReason === 'string' && presentation.currentReason.trim()) result.currentReason = str(presentation.currentReason, 500);
  if (weightValue !== undefined && weightValue !== null) {
    const weight = obj(weightValue);
    const reference: SharedWeightReference = {};
    if (weight.recorded !== undefined && weight.recorded !== null) {
      const recorded = obj(weight.recorded);
      reference.recorded = { value: finite(recorded.value, 0), method: recorded.method === null ? null : str(recorded.method, 240) };
    }
    if (weight.interval !== undefined && weight.interval !== null) {
      const interval = obj(weight.interval);
      reference.interval = { lower: finite(interval.lower, 0), upper: finite(interval.upper, 0), heightCm: finite(interval.heightCm, 1, 300) };
    }
    if (weight.target !== undefined && weight.target !== null) {
      const target = obj(weight.target);
      reference.target = { value: finite(target.value, 0), bmi: finite(target.bmi, 1, 100) };
    }
    result.weightReference = reference;
  }
  return result;
}
/** Construct a patient-only DTO, never forward raw clinical snapshots. */
function sanitizePrenatal(value: unknown): SharedPrenatalEvolution {
  const { sourceIds, evolution } = obj(value);
  const ids = [...new Set(arr(sourceIds, 100).map(uuid))];
  const record = obj(evolution);
  const consultationId = uuid(record.consultationId);
  if (!ids.includes(consultationId) || (!record.gain && !record.trend)) throw new Error('invalid_input');
  const nullableText = (value: unknown) => value === null ? null : str(value, 300, true);
  const range = (value: unknown): [number, number] | null => {
    if (value === null) return null;
    const pair = arr(value, 2);
    const lower = finite(pair[0], 0, 1000);
    return [lower, finite(pair[1], lower, 1000)];
  };
  const gain = record.gain ? obj(record.gain) : null;
  const trend = record.trend ? obj(record.trend) : null;
  const position = gain?.position;
  const category = prenatalCategories.find(value => value === gain?.category) ?? null;
  if (gain && gain.category !== null && !category) throw new Error('invalid_input');
  if (gain && position !== null && position !== 'above' && position !== 'below' && position !== 'inside') throw new Error('invalid_input');
  const points = trend ? arr(trend.points, 400).map(value => {
    const point = obj(value);
    return { id: str(point.id, 100, true), days: finite(point.days, 0, 307), weight: finite(point.weight, 0.1, 1000),
      ...(point.date ? { date: date(point.date) } : {}),
      ...(typeof point.daysKnown === 'boolean' ? { daysKnown: point.daysKnown } : {}),
      ...(typeof point.current === 'boolean' ? { current: point.current } : {}) };
  }) : [];
  if (trend && !points.length) throw new Error('invalid_input');
  return { sourceIds: ids, evolution: {
    consultationId,
    date: date(record.date),
    gain: gain ? { gain: finite(gain.gain, -1000, 1000), range: range(gain.range),
      position: position as 'above' | 'below' | 'inside' | null, weekLabel: nullableText(gain.weekLabel),
      category, notice: nullableText(gain.notice) } : null,
    trend: trend ? { points, baseline: finite(trend.baseline, 0.1, 1000), rate: range(trend.rate),
      pointNotice: nullableText(trend.pointNotice), referenceNotice: nullableText(trend.referenceNotice) } : null,
  } };
}
export function sanitizePortalContent(value: unknown): PortalContent {
  const content = obj(value);
  return {
    ...sanitizeClinicalGuidance(content),
    ...(content.prenatal ? { prenatal: sanitizePrenatal(content.prenatal) } : {}),
    goal: str(content.goal, 12000), instructions: str(content.instructions, 12000),
    ...(content.goalSource ? {goalSource:goalSource(content.goalSource)} : {}),
    results: arr(content.results, 60).map(value => {
      const r = obj(value);
      const visualization = r.visualization === undefined || r.visualization === null ? undefined : r.visualization === 'line' || r.visualization === 'somatochart' ? r.visualization : (() => { throw new Error('invalid_input'); })();
      return { id: str(r.id, 500, true), label: str(r.label, 250, true), unit: str(r.unit, 80), method: str(r.method, 300),
        ...(typeof r.conceptCode === 'string' && r.conceptCode.trim() ? { conceptCode: str(r.conceptCode, 120) } : {}),
        ...(visualization ? { visualization } : {}),
        ...(r.presentation !== undefined && r.presentation !== null ? { presentation: resultPresentation(r.presentation) } : {}),
        points: arr(r.points, 100).map(value => {
          const p = obj(value);
          return { consultationId: uuid(p.consultationId), date: date(p.date), value: str(p.value, 120, true), ...(typeof p.classificationLabel === 'string' && p.classificationLabel.trim() ? { classificationLabel: str(p.classificationLabel, 160) } : {}) };
        }),
      };
    }),
    consultations: arr(content.consultations, 100).map(value => {
      const c = obj(value);
      return { id: uuid(c.id), date: date(c.date), title: str(c.title, 160, true), summary: str(c.summary, 2000) };
    }),
  };
}
function goalSource(value:unknown) {
 const source=obj(value);
 if(!Number.isInteger(source.revision)||Number(source.revision)<1||!['objectives','treatment_objective','next_objectives'].includes(String(source.questionKey)))throw new Error('invalid_input');
 return {consultationId:uuid(source.consultationId),revision:Number(source.revision),questionKey:String(source.questionKey)};
}

/** Validate field limits without changing the approved text being selected. */
export function sanitizeClinicalGuidance(content: Record<string,unknown>): ClinicalGuidance {
 const field = (value: unknown, max: number) => { if(typeof value!=='string'||value.length>max)throw new Error('invalid_input'); return value; };
 const source = (value: unknown, kind: 'objective'|'strategy'): ClinicalSource => {
  const s=obj(value);
  if(!Number.isInteger(s.revision)||Number(s.revision)<1)throw new Error('invalid_input');
  const base={consultationId:uuid(s.consultationId),revision:Number(s.revision),approvedAt:date(s.approvedAt)};
  if(kind==='objective'){
   if(!['objectives','treatment_objective','next_objectives'].includes(String(s.questionKey))||!Number.isInteger(s.goalIndex)||Number(s.goalIndex)<0||Number(s.goalIndex)>2)throw new Error('invalid_input');
   return {...base,questionKey:String(s.questionKey),goalIndex:Number(s.goalIndex)};
  }
  if(!Number.isInteger(s.version)||Number(s.version)<1)throw new Error('invalid_input');
  return {...base,strategyId:uuid(s.strategyId),version:Number(s.version)};
 };
 return {
  ...(content.objectives!==undefined?{objectives:arr(content.objectives,12).map(value=>{const g=obj(value);return {...Object.fromEntries(Object.keys(sharedObjectiveLabels).map(k=>[k,field(g[k],400)])),source:source(g.source,'objective')} as SharedObjective;})}:{}),
  ...(content.strategies!==undefined?{strategies:arr(content.strategies,30).map(value=>{const s=obj(value);if(!['not_applicable','oral','enteral','parenteral'].includes(String(s.route)))throw new Error('invalid_input');return {...Object.fromEntries(Object.keys(sharedStrategyLabels).map(k=>[k,field(s[k],1500)])),route:String(s.route),source:source(s.source,'strategy')} as SharedStrategy;})}:{}),
 };
}
