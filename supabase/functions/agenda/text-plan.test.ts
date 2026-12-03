import {strict as assert} from 'node:assert';
import {projectPortalPlan} from './portal-plan.ts';
import {buildPlanDocument,planDocumentBlocks,renderPlanPdf,renderPlanText} from './plan-document.ts';
import type {TextDiet} from '../_shared/text-diet.ts';
import {editablePlanDays} from './published-plan-edits.ts';
Deno.test('published text is preserved across portal, PDF and TXT; source context stays private',()=>{
 const text='Desayuno\n• 2 tortillas\n• Huevo a la mexicana\nPreparación: cocinar.\nCambio profesional: 50% menos & sin queso.\n\\input{secret}';
 const draft:TextDiet={schema_version:1,requested_count:3,diets:[1,2,3].map(i=>({id:`d${i}`,title:`Dieta ${i}`,text:text+`\nDía ${i}`})),meals:[{name:'Desayuno',time:'08:00'}],reviewed_at:'2026-10-04T12:00:00Z',prescription:{target_calories:2000,macro_distribution:null}};
 const raw={versionNumber:1,publishedAt:'2026-10-04T12:00:00Z',snapshot:{text_diet:draft,plan:{title:'Plan de prueba'},patient:{full_name:'Paciente sintético'},professional:{full_name:'Profesional sintético'},prescription:{macro_distribution:null},clinical:{privateNote:'DO NOT SHARE'}}};
 const projection=projectPortalPlan(raw)!;assert.equal(projection.days.length,3);assert.equal(projection.days[0].text,draft.diets[0].text);assert.ok(!JSON.stringify(projection).includes('DO NOT SHARE'));assert.ok(!JSON.stringify(projection).includes('target_calories'));
 const model=buildPlanDocument(raw,{}),blocks=planDocumentBlocks(model);assert.equal(blocks.filter(b=>b.kind==='day').length,3);assert.ok(blocks.some(b=>b.text==='• 2 tortillas'));
 const txt=renderPlanText(model);assert.ok(txt.includes('50% menos & sin queso'));assert.ok(txt.includes('\\input{secret}'));assert.ok(!txt.includes('DO NOT SHARE'));
 const pdf=renderPlanPdf(model);assert.equal(new TextDecoder().decode(pdf.slice(0,4)),'%PDF');
 raw.snapshot.text_diet.reviewed_at=null;assert.throws(()=>projectPortalPlan(raw),/invalid_plan/);
});

Deno.test('a history revision renders the edited day and instructions without replacing other saved days',()=>{
 const base={versionNumber:1,publishedAt:'2026-10-04T12:00:00Z',snapshot:{
  plan:{title:'Plan de prueba'},patient:{full_name:'Paciente sintético'},professional:{full_name:'Nutriólogo de prueba'},
  prescription:{target_calories:2000,meal_distribution:{meal_times:[{id:'meal',display_name:'Comida',display_order:0}]}},
  calendar:['mon','tue'].map((day,index)=>({day,assignments:[{meal_time_id:'meal',option_snapshot:{name:'Mi comida',entries:[{
   id:'food',name_snapshot:index?'Verduras conservadas':'Alimento anterior',quantity:2,unit:'cup',food_snapshot:{group_code:'CEREALS_NO_FAT'},
  }]}}]})),
 }};
 const portal=projectPortalPlan(base)!;
 assert.match(editablePlanDays(portal)[0].text,/2 taza de Alimento anterior/);
 const revised={...base,versionNumber:2,snapshot:{...base.snapshot,history_edit:{
  days:{0:'Menú nuevo de prueba'},instructions:'Indicaciones corregidas',source_version_id:'private-lineage',
 }}};
 const model=buildPlanDocument(revised,{}, {instructions:'Indicaciones anteriores'});
 const projected=projectPortalPlan(revised)!;
 assert.equal(projected.days[0].text,'Menú nuevo de prueba');
 assert.deepEqual(projected.days[1],portal.days[1]);
 assert.equal(projected.instructions,'Indicaciones corregidas');
 assert.doesNotMatch(JSON.stringify(projected),/private-lineage/);
 const pdf=new TextDecoder('windows-1252').decode(renderPlanPdf(model));
 const pdfText=[...pdf.matchAll(/\(([^()]+)\) Tj/g)].map(match=>match[1]).join(' ');
 for(const content of [renderPlanText(model),pdfText]) {
  assert.match(content,/Menú nuevo de prueba/);
  assert.match(content,/Indicaciones corregidas/);
  assert.doesNotMatch(content,/Indicaciones anteriores|Alimento anterior/);
 }
 assert.match(renderPlanText(buildPlanDocument(base,{})),/Alimento anterior/);
});
