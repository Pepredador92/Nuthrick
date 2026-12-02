import {expect,it} from 'vitest';
import {availablePlanExportSections,buildPlanDocument,planDocumentBlocks,planFileName,renderPlanPdf,renderPlanText} from '../../../supabase/functions/agenda/plan-document';
const raw=(food:string,versionNumber:number)=>({versionNumber,publishedAt:'2026-09-21T18:00:00Z',snapshot:{plan:{title:'Plan_A #1 $500 50%'},patient:{full_name:'José & María'},professional:{full_name:'Nutrióloga Ñ',professional_title:'Nutrición'},prescription:{meal_distribution:{meal_times:[{id:'meal',display_name:'Comida',display_order:0}]}},calendar:[{day:'mon',assignments:[{meal_time_id:'meal',option_snapshot:{name:'Mi comida',entries:[{id:'food',name_snapshot:food,quantity:2,unit:'cup',food_snapshot:{group_code:'CEREALS_NO_FAT'}}]}}]}],debug:'SECRET'}});
it('projects only the immutable snapshot and uses the same clinical blocks for PDF and TXT',()=>{
 const one=buildPlanDocument(raw('Arroz',1),{}),two=buildPlanDocument(raw('Tortillas',2),{});
 expect(planDocumentBlocks(one).map(b=>b.text).join('\n')).toContain('Arroz - 2 taza');
 expect(renderPlanText(one)).toContain('Arroz');expect(renderPlanText(one)).not.toContain('Tortillas');
 expect(renderPlanText(two)).toContain('Tortillas');expect(JSON.stringify(one)).not.toContain('SECRET');
 expect(new TextDecoder().decode(renderPlanPdf(one)).startsWith('%PDF')).toBe(true);
 expect(planFileName(one,'pdf')).toBe('plan_nutricional_jose_maria_v1_2026-09-21.pdf');
});
it('preserves Spanish, user punctuation and the plain-text filename',()=>{
 const model=buildPlanDocument(raw('Arroz',1),{});
 const text=renderPlanText(model);
 expect(text).toContain('José & María');
 expect(text).toContain('Plan_A #1 $500 50%');
 expect(text).not.toContain('documentclass');
 expect(planFileName(model,'txt')).toBe('plan_nutricional_jose_maria_v1_2026-09-21.txt');
});
it('rejects drafts or malformed versions instead of exporting partial clinical content',()=>{
 expect(()=>buildPlanDocument({snapshot:{}},{})).toThrow();
 expect(()=>buildPlanDocument({...raw('Arroz',1),versionNumber:0},{})).toThrow();
});

import {supplementItem} from '../../tests/fixtures/supplements';
it('includes green supplementation in both documents, using the immutable patient projection',()=>{
 const source=raw('Arroz',1);
 const model=buildPlanDocument({...source,snapshot:{...source.snapshot,prescription:{...source.snapshot.prescription,macro_distribution:{supplements:[supplementItem]}}}},{});
 expect(planDocumentBlocks(model)[0]).toEqual({kind:'supplement-heading',text:'TU SUPLEMENTACIÓN'});
 expect(planDocumentBlocks(model).map(b=>b.text)).toContain('Cómo tomarlo: Toma una porción al día con tu desayuno. Una porción equivale a 1 medida (30 g).');
 expect(renderPlanText(model)).toContain('Proteína de ejemplo');
 expect(new TextDecoder().decode(renderPlanPdf(model))).toContain('Tu suplementaci');
});

it('puts the presentation before a single continuous dosing instruction in the published plan',()=>{
 const source=raw('Arroz',1);
 const item={...supplementItem,product:{...supplementItem.product,name:'Biotina de ejemplo',presentation:'Frasco de 60 cápsulas',serving_unit:'cápsula' as const},
  directions:{schedule:'Con el desayuno.',duration:'Durante dos meses',notes:'Después, revisaremos la pauta en consulta.'}};
 const model=buildPlanDocument({...source,snapshot:{...source.snapshot,prescription:{...source.snapshot.prescription,macro_distribution:{supplements:[item]}}}},{});
 const text=renderPlanText(model);
 expect(text).toContain('Biotina de ejemplo\nPresentación del producto: Frasco de 60 cápsulas · Marca de prueba\nCómo tomarlo: Toma una cápsula al día con el desayuno durante dos meses. Después, revisaremos la pauta en consulta.');
 expect(text).not.toMatch(/Porción diaria|Cuándo tomarlo|Duración o revisión/);
 for(const design of ['current','formal'] as const){
  const pdf=new TextDecoder('windows-1252').decode(renderPlanPdf(model,null,design));
  expect(pdf).toContain('Toma una cápsula al día con el desayuno durante dos meses.');
  expect(pdf.indexOf('Frasco de 60 cápsulas')).toBeLessThan(pdf.indexOf('Toma una cápsula'));
  expect(pdf).not.toContain('Porción diaria');
 }
});

it('keeps patient details fixed, uses the selected order, and puts the first menu below the prescription',()=>{
 const model=buildPlanDocument(raw('Arroz',1),{}, {
  birthDate:'1990-06-15',pes:'Diagnóstico que se omitirá',objective:'Objetivo que se omitirá',instructions:'Sigue las indicaciones de prueba.',
 });
 model.nutrition={energy:2200,carbohydrate:302.5,protein:82.5,fat:73.3};
 model.plan.supplements=[{name:'Suplemento de prueba',brand:'',presentation:'Frasco de 30 cápsulas',quantity:'',instructions:'Pauta de prueba.'}];
 const selection=['supplements','instructions','meals'] as const;
 expect(availablePlanExportSections(model)).toEqual(['diagnosis','objectives','instructions','supplements','meals']);
 const txt=renderPlanText(model,selection);
 const headings=['Paciente: José & María','Suplemento de prueba','Indicaciones para el paciente','Prescripción nutricional','Mi comida'];
 const positions=headings.map(heading=>txt.indexOf(heading));
 expect(positions.every(position=>position>=0)).toBe(true);
 expect(positions).toEqual([...positions].sort((a,b)=>a-b));
 expect(txt).not.toContain('que se omitirá');
 expect(renderPlanText(model,[])).toContain('Fecha de nacimiento');
 expect(renderPlanText(model,[])).not.toContain('Mi comida');
 for(const design of ['current','formal'] as const){
  const pages=new TextDecoder('windows-1252').decode(renderPlanPdf(model,null,design,selection)).match(/stream\n[\s\S]*?\nendstream/g)??[];
  expect(pages).toHaveLength(2);
  const [firstPage='',secondPage='']=pages;
  expect(firstPage).toContain('DATOS DEL PACIENTE Y DEL PLAN');
  expect(firstPage).toContain('Suplemento de prueba');
  expect(firstPage).toContain('Indicaciones para el paciente');
  expect(firstPage.indexOf('Suplemento de prueba')).toBeLessThan(firstPage.indexOf('Indicaciones para el paciente'));
  expect(firstPage).not.toContain('Prescripción nutricional');
  expect(secondPage).toContain('Prescripción nutricional');
  expect(secondPage).toContain('Mi comida');
  expect(secondPage.indexOf('Prescripción nutricional')).toBeLessThan(secondPage.indexOf('Mi comida'));
  expect(pages.join('\n')).not.toContain('que se omitirá');
  const mealsOnly=new TextDecoder('windows-1252').decode(renderPlanPdf(model,null,design,['meals'])).match(/stream\n[\s\S]*?\nendstream/g)??[];
  expect(mealsOnly).toHaveLength(1);
  expect(mealsOnly[0]).toContain('Mi comida');
 }
});
