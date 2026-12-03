import {sharedObjectiveLabels,sharedStrategyLabels,clinicalRouteLabels,type ClinicalGuidance} from '../_shared/clinical-guidance.ts';
import {groupGroceries} from '../_shared/grocery-categories.ts';
import {patientSupplements,supplementDocumentDirections,supplementDocumentFields} from '../_shared/supplements.ts';
import {projectPortalPlan,type PortalPlan} from './portal-plan.ts';
import {type ProfessionalDocumentInfo} from './document-letterhead.ts';
import {jsPDF} from 'jspdf';
import {type DocumentField} from './document-layout.ts';
import {pdfLayout,pdfFooters} from './pdf-layout.ts';
import type {PdfDesign} from './document-design.ts';
import {planExportSectionLabels,type PlanExportSection} from './plan-export-sections.ts';
export type PlanDocumentContext = ClinicalGuidance & {
 birthDate?:string;sex?:string;recordReference?:string;
 consultationLabel?:string;consultationDate?:string;
 pes?:string;objective?:string;instructions?:string;sharedAt?:string;
};

export type PublishedNutritionPlanDocumentModel = {
  templateVersion:'clinical-letterhead-v1'; patientName:string; professional:ProfessionalDocumentInfo; plan:PortalPlan;
  context?:PlanDocumentContext;
  nutrition?: {energy?:number;carbohydrate?:number;protein?:number;fat?:number};
};
const safeText=(v:unknown,max=12000):string=>{
  if(typeof v!=='string'||v.length>max) throw new Error('invalid_plan');
  // deno-lint-ignore no-control-regex -- strip non-printable characters from document text.
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'');
};
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('invalid_plan');return v as Record<string,unknown>;};
/** One patient-safe document model. Neither renderer reads editable plans. */
export function buildPlanDocument(raw:unknown,profile:unknown,context:PlanDocumentContext={}):PublishedNutritionPlanDocumentModel {
 const source=obj(raw),snapshot=obj(source.snapshot),identity=obj(snapshot.professional),p=obj(profile);
 const plan=projectPortalPlan(raw);
 if(!plan||!Number.isInteger(plan.versionNumber)||!Number.isFinite(Date.parse(plan.publishedAt)))throw new Error('invalid_plan');
 const optional=(v:unknown)=>v==null?null:safeText(v,1000);
 const prescription=obj(snapshot.prescription),distribution=prescription.macro_distribution as Record<string,unknown>|null;
 if(plan.supplements?.length)plan.supplements=patientSupplements(distribution?.supplements,supplementDocumentDirections);
 const macros=distribution?.macros as Record<string,{grams?:unknown}>|undefined;
 const nutrient=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:undefined;
 const patient=obj(snapshot.patient),consultation=snapshot.consultation?obj(snapshot.consultation):{};
 const identityContext:PlanDocumentContext={recordReference:optional(patient.id)??undefined,consultationDate:optional(consultation.date)??undefined,...context};
 if(plan.instructions!==undefined)identityContext.instructions=plan.instructions||undefined;
 return {templateVersion:'clinical-letterhead-v1',patientName:safeText(patient.full_name,200),plan,context:identityContext,
  nutrition:{energy:nutrient(prescription.target_calories),carbohydrate:nutrient(macros?.CARBOHYDRATE?.grams),protein:nutrient(macros?.PROTEIN?.grams),fat:nutrient(macros?.FAT?.grams)},
  professional:{fullName:safeText(identity.full_name,200),professionalTitle:optional(identity.professional_title),licenseNumber:optional(p.licenseNumber),businessName:optional(p.businessName),businessAddress:optional(p.businessAddress),contactLines:Array.isArray(p.contactLines)?p.contactLines.map(v=>safeText(v,1000)):[]}};
}
export const planFileName=(model:PublishedNutritionPlanDocumentModel,format:'pdf'|'txt')=>{
 const name=model.patientName.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,80)||'paciente';
 return `plan_nutricional_${name}_v${model.plan.versionNumber}_${model.plan.publishedAt.slice(0,10)}.${format}`;
};
export const planDate=(value:string)=>new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?`${value}T12:00:00Z`:value).toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Mexico_City'});
const amount=(value:number)=>new Intl.NumberFormat('es-MX',{maximumFractionDigits:3}).format(value);
const macroAmount=(value:number)=>new Intl.NumberFormat('es-MX',{maximumFractionDigits:1}).format(value);
export type PlanDocumentBlock={kind:'day'|'meal'|'title'|'text'|'label'|'supplement-heading'|'supplement-title'|'supplement-text';text:string};
/** Content blocks for plain-text exports. */
export function planDocumentBlocks(model:PublishedNutritionPlanDocumentModel,section?:'meals'|'supplements'|'shopping'):PlanDocumentBlock[] {
 const blocks:PlanDocumentBlock[]=[];
 if((!section||section==='supplements')&&model.plan.supplements?.length){
  blocks.push({kind:'supplement-heading',text:'TU SUPLEMENTACIÓN'});
  for(const item of model.plan.supplements){
   blocks.push({kind:'supplement-title',text:item.name});
   for(const field of supplementDocumentFields(item))blocks.push({kind:'supplement-text',text:`${field.label}: ${field.value}`});
  }
 }
 if(!section||section==='meals')for(const day of model.plan.days){
  blocks.push({kind:'day',text:day.name});
  if(day.text!==undefined){for(const line of day.text.split('\n'))blocks.push({kind:'text',text:line||' '});continue;}
  for(const meal of day.meals){
   blocks.push({kind:'meal',text:[meal.name,meal.time].filter(Boolean).join(' · ')},{kind:'title',text:meal.title});
   for(const i of meal.ingredients)blocks.push({kind:'text',text:`${i.name} - ${amount(i.amount)} ${i.unit}`});
   if(meal.instructions.length){blocks.push({kind:'label',text:'Preparación'});for(const text of meal.instructions)blocks.push({kind:'text',text});}
   const alternatives=meal.ingredients.filter(i=>i.alternatives.length);
   if(alternatives.length){blocks.push({kind:'label',text:'Sustituciones'},{kind:'text',text:'Elige una alternativa; no la agregues a la porción.'});for(const i of alternatives)blocks.push({kind:'text',text:`${i.name}: ${i.alternatives.map(a=>`${amount(a.amount)} ${a.unit} de ${a.name}`).join(' o ')}.`});}
  }
 }
 if((!section||section==='shopping')&&model.plan.shoppingList){
  const list=model.plan.shoppingList;
  blocks.push({kind:'day',text:'Tu carrito del súper'},{kind:'text',text:groceryPeriod(list)});
  for(const group of groupGroceries(list.items)){blocks.push({kind:'label',text:group.label});for(const item of group.items)blocks.push({kind:'text',text:`${item.name} - ${amount(item.quantity)} ${item.unit}`});}
 }
 return blocks;
}
function groceryPeriod(list:NonNullable<PortalPlan['shoppingList']>):string {
 return 'Para una persona · '+list.schedule.reduce((n,row)=>n+row.days,0)+' días. '+list.schedule.filter(row=>row.days>0).map(row=>`${row.title}: ${row.days} días`).join(' · ');
}
/** Date-only birth dates must never move to the previous day in Mexico. */
export function birthDateDetails(birthDate:string|undefined,reference:string):string|undefined {
 if(!birthDate||!/^\d{4}-\d{2}-\d{2}$/.test(birthDate))return;
 const birth=new Date(`${birthDate}T12:00:00Z`);
 if(!Number.isFinite(birth.valueOf())||birth.toISOString().slice(0,10)!==birthDate)return;
 const ref=new Date(reference.length===10?`${reference}T12:00:00Z`:reference);
 if(!Number.isFinite(ref.valueOf()))return;
 const parts=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Mexico_City'}).formatToParts(ref);
 const part=(name:string)=>Number(parts.find(p=>p.type===name)?.value);
 const [year,month,day]=birthDate.split('-').map(Number);
 const age=part('year')-year-(part('month')<month||(part('month')===month&&part('day')<day)?1:0);
 if(age<0||age>130)return;
 return `${birth.toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})} · ${age} años`;
}
export function planIdentityFields(model:PublishedNutritionPlanDocumentModel):DocumentField[] {
 const c=model.context??{},birth=birthDateDetails(c.birthDate,c.consultationDate??model.plan.publishedAt);
 const [birthDate,age]=birth?.split(' · ')??[];
 return [
  ...(birthDate?[{label:'Fecha de nacimiento',value:birthDate},{label:c.consultationDate?'Edad en la consulta':'Edad al publicar',value:age}]:[]),
  ...(c.sex?[{label:'Sexo registrado',value:c.sex}]:[]),
  {label:'Consulta de origen',value:c.consultationDate?planDate(c.consultationDate):'Sin consulta asociada'},
  {label:'Plan de alimentación',value:model.plan.title},
 ];
}
export function planClinicalFields(model:PublishedNutritionPlanDocumentModel):DocumentField[] {
 const c=model.context??{};
 return [
  ...(c.pes?[{label:'Diagnóstico nutricional PES · aprobado',value:c.pes}]:[]),
  ...(c.objective&&!c.objectives?.length?[{label:'Objetivo acordado',value:c.objective}]:[]),
  ...(c.instructions?[{label:'Indicaciones para ti',value:c.instructions}]:[]),
  ...(c.sharedAt?[{label:'Objetivo e indicaciones compartidos',value:planDate(c.sharedAt)}]:[]),
 ];
}
export function planGuidanceCards(model:PublishedNutritionPlanDocumentModel):{title:string;fields:DocumentField[]}[] {
 const c=model.context??{};
 const fields=(labels:Record<string,string>,value:Record<string,unknown>)=>Object.entries(labels).flatMap(([key,label])=>typeof value[key]==='string'&&String(value[key]).trim()?[{label,value:String(value[key])}]:[]);
 return [
  ...(c.objectives??[]).map((goal,index)=>({title:`Objetivo ${index+1} · ${goal.outcome}`,fields:fields(sharedObjectiveLabels,goal)})),
  ...(c.strategies??[]).map((strategy,index)=>({title:`Estrategia ${index+1} · ${strategy.title}`,fields:[...fields(sharedStrategyLabels,strategy),...(clinicalRouteLabels[strategy.route]?[{label:'Vía',value:clinicalRouteLabels[strategy.route]}]:[])]})),
 ];
}
function planGuidanceTopics(model: PublishedNutritionPlanDocumentModel) {
 const clinical = planClinicalFields(model);
 const [diagnosis, objective, instructions] = ['Diagnóstico', 'Objetivo acordado', 'Indicaciones']
  .map(prefix => clinical.filter(field => field.label?.startsWith(prefix)));
 const shared = clinical.find(field => field.label === 'Objetivo e indicaciones compartidos');
 if (shared && instructions.length) instructions.push(shared);
 else if (shared && objective.length) objective.push(shared);
 const guidance = planGuidanceCards(model);
 const goals = guidance.filter(card => card.title.startsWith('Objetivo '));
 const strategies = guidance.filter(card => card.title.startsWith('Estrategia '));
 return [
  {id:'diagnosis' as const,cards:diagnosis.length ? [{title:'PES aprobado',fields:diagnosis}] : []},
  {id:'objectives' as const,cards:objective.length ? [{title:'Objetivo acordado',fields:objective},...goals] : goals},
  {id:'strategies' as const,cards:strategies},
  {id:'instructions' as const,cards:instructions.length ? [{title:'Indicaciones acordadas',fields:instructions}] : []},
 ].filter(topic => topic.cards.length);
}

function prescriptionFields(model:PublishedNutritionPlanDocumentModel) {
 const nutrition=model.nutrition;
 const energy=nutrition?.energy ? [{label:'Energía total',value:`${amount(nutrition.energy)} kcal / día`}] : [];
 const macros=([['Carbohidratos',nutrition?.carbohydrate],['Proteínas',nutrition?.protein],['Grasas',nutrition?.fat]] as const)
  .flatMap(([label,value])=>value===undefined?[]:[{label,value:`${macroAmount(value)} g`}]);
 return {energy,macros};
}

export function availablePlanExportSections(model:PublishedNutritionPlanDocumentModel):PlanExportSection[] {
 const {energy,macros}=prescriptionFields(model);
 const available=new Set<PlanExportSection>(planGuidanceTopics(model).map(topic=>topic.id));
 if(model.plan.supplements?.length)available.add('supplements');
 if(model.plan.days.length||energy.length||macros.length)available.add('meals');
 if(model.plan.shoppingList)available.add('shopping');
 return [...available];
}

function orderedPlanExportSections(model:PublishedNutritionPlanDocumentModel,selection?:readonly PlanExportSection[]) {
 const available=availablePlanExportSections(model);
 return selection?.filter(section=>available.includes(section))??available;
}
/** Recognize the saved text-diet format without changing its clinical wording. */
function textDietCards(text:string):{title:string;fields:DocumentField[]}[] {
 return text.split(/\n\s*\n/).filter(part=>part.trim()).map(part=>{
  const lines=part.split(/\r?\n/);
  const preparation=lines.findIndex(line=>/^\s*Preparaci[oó]n\s*:/i.test(line));
  const meal=preparation>1&&lines.slice(1,preparation).some(line=>/^\s*[•*-]\s/.test(line));
  const start=meal?1:0;
  if(preparation<0)return {title:'Indicaciones del día',fields:[{value:part}]};
  const before=lines.slice(start,preparation).join('\n');
  const body=lines.slice(preparation).join('\n').replace(/^\s*Preparaci[oó]n\s*:\s*/i,'');
  return {title:meal?lines[0]:'Indicaciones del día',fields:[...(before.trim()?[{value:before}]:[]),{label:'Preparación',value:body,inlineLabel:true,spaceBefore:3}]};
 });
}
export function renderPlanPdf(model:PublishedNutritionPlanDocumentModel,logo:string|null=null,design:PdfDesign='current',selection?:readonly PlanExportSection[]):Uint8Array {
 const pdf=new jsPDF({unit:'mm',format:'a4'}),layout=pdfLayout(pdf,model.professional,logo,design,{contacts:true,title:'Plan de alimentación',continuation:model.patientName});
 layout.section('Plan de alimentación','Documento nutricional personalizado');
 layout.card(model.patientName,planIdentityFields(model),{tone:'blue',columns:3,eyebrow:'DATOS DEL PACIENTE Y DEL PLAN'});
 const guidance=planGuidanceTopics(model);
 for(const [index,section] of orderedPlanExportSections(model,selection).entries()){
  if(section==='meals'){
   renderMealPlanPdf(layout,model,index>0);
  }else if(section==='supplements'){
   layout.section('Tu suplementación');
   for(const item of model.plan.supplements??[])layout.card(item.name,supplementDocumentFields(item),{tone:'mint',flow:true});
  }else if(section==='shopping'&&model.plan.shoppingList){
   const list=model.plan.shoppingList;
   layout.section('Tu carrito del súper',groceryPeriod(list));
   layout.card('Antes de comprar',[{value:'Revisa lo que ya tienes en casa. Las cantidades corresponden a las porciones del plan y conservan el estado indicado, crudo o cocido; no son conversiones a peso de compra ni a tamaños de envase.'}],{tone:'mint',justify:true});
   for(const group of groupGroceries(list.items))for(let i=0;i<group.items.length;i+=12)layout.card(group.label+(i>0?' · continuación':''),group.items.slice(i,i+12).map(item=>({label:item.name,value:`${amount(item.quantity)} ${item.unit}`})),{tone:'mint',columns:2});
  }else{
   const topic=guidance.find(item=>item.id===section);
   if(!topic)continue;
   layout.section(planExportSectionLabels[topic.id]);
   for(const card of topic.cards)layout.card(card.title,card.fields,{tone:'mint',flow:true,justify:true});
  }
 }
 layout.flushSection();pdfFooters(pdf,design);return new Uint8Array(pdf.output('arraybuffer'));
}

function renderMealPlanPdf(layout:ReturnType<typeof pdfLayout>,model:PublishedNutritionPlanDocumentModel,startNewPage:boolean) {
 const {energy,macros}=prescriptionFields(model);
 if(startNewPage)layout.newPage();
 if(energy.length||macros.length){
  layout.section('Prescripción nutricional');
  if(energy.length)layout.card('Prescripción diaria',energy);
  if(macros.length)layout.card('Macronutrientes totales',macros,{eyebrow:'Alimentos y suplementos',columns:3,metrics:true,tone:'mint'});
 }
 for(const day of model.plan.days){
  layout.section(day.name);
  if(day.text!==undefined){
   for(const card of textDietCards(day.text))layout.card(card.title,card.fields,{flow:true,justify:true,spaceAfter:8});
   continue;
  }
  for(const meal of day.meals){
   const fields:DocumentField[]=[{label:'Ingredientes y porciones',value:meal.ingredients.map(i=>`${amount(i.amount)} ${i.unit} - ${i.name}`).join('\n')}];
   if(meal.instructions.length)fields.push({label:'Preparación',value:meal.instructions.join('\n\n'),inlineLabel:true,spaceBefore:3});
   const alternatives=meal.ingredients.filter(i=>i.alternatives.length);
   if(alternatives.length)fields.push({label:'Puedes sustituir',value:'Elige una alternativa; no la agregues a la porción.\n'+alternatives.map(i=>`${i.name}: ${i.alternatives.map(a=>`${amount(a.amount)} ${a.unit} de ${a.name}`).join(' o ')}.`).join('\n')});
   layout.card(meal.title,fields,{eyebrow:[day.name,meal.name,meal.time].filter(Boolean).join(' · '),flow:true,justify:true,spaceAfter:8});
  }
 }
}
export function renderPlanText(model:PublishedNutritionPlanDocumentModel,selection?:readonly PlanExportSection[]):string {
 const professional = model.professional;
 const field = ({label,value}: DocumentField) => label ? `${label}: ${value}` : value;
 const guidance=planGuidanceTopics(model);
 return [
  'Nuthrick · Plan de alimentación',
  `Paciente: ${model.patientName}`,
  `Profesional: ${professional.fullName}`,
  professional.professionalTitle ?? '',
  professional.licenseNumber ? `Cédula profesional: ${professional.licenseNumber}` : '',
  professional.businessName ?? '', professional.businessAddress ?? '', ...(professional.contactLines ?? []),
  ...planIdentityFields(model).map(field),
  ...orderedPlanExportSections(model,selection).flatMap(section=>{
   if(section==='meals'||section==='supplements'||section==='shopping'){
    const {energy,macros}=prescriptionFields(model);
    const nutrients=[...energy,...macros];
    return [
     ...(section==='meals'&&nutrients.length?['','Prescripción nutricional',...nutrients.map(field)]:[]),
     ...planDocumentBlocks(model,section).flatMap(block=>
      ['day','meal','supplement-heading','supplement-title'].includes(block.kind)?['',block.text]:[block.text]),
    ];
   }
   const topic=guidance.find(item=>item.id===section);
   return topic?['',planExportSectionLabels[topic.id],...topic.cards.flatMap(card=>[card.title,...card.fields.map(field)])]:[];
  }),
  '',
 ].filter((line,index,all)=>line || (index>0 && all[index-1])).join('\n');
}
