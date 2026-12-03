import {expect,it,vi} from 'vitest';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {PublishedPlanHistory} from './PublishedPlanHistory';
import {portalAction} from '@/src/services/patientPortal';
const {versions}=vi.hoisted(()=>({versions:[{id:'v2',title:'Plan dos',version_number:2,published_at:'2026-09-21',is_shared:true},{id:'v1',title:'Plan uno',version_number:1,published_at:'2026-09-01'}]}));
vi.mock('@/src/services/patientPortal',()=>({PortalError:class extends Error{},portalAction:vi.fn(async(_a,action,data)=>{
 if(action==='plan_history')return data?.retireVersionId?{ok:true,removedFromSharedPlan:data.retireVersionId==='v2'}:{versions};
 if(action==='plan_export_sections')return {sections:['meals']};
 if(action==='plan_edit_start')return {days:[{name:'Dieta 1',text:'Menú anterior'},{name:'Dieta 2',text:'Otra opción'}],instructions:'Indicaciones anteriores',hasShoppingList:true};
 if(action==='revise_plan_version')return {version:{id:'v3',title:'Plan corregido',version_number:3,published_at:'2026-12-03',corrected:true}};
 if(action==='share_plan_version')return {ok:true};
 return {plan:{title:data?.versionId==='v1'?'Arroz de v1':'Tortillas de v2',versionNumber:data?.versionId==='v1'?1:2,publishedAt:'2026-09-01',days:[]}};
})}));
it('lists published versions separately and opens the selected immutable version without editing',async()=>{
 render(<PublishedPlanHistory patientId="p"/>);
 const old=(await screen.findByText('Plan uno')).closest('article')!;
 expect(screen.getByText('Plan dos')).toBeVisible();
 fireEvent.click(within(old).getByRole('button',{name:'Ver'}));
 expect(await screen.findByRole('dialog',{name:'Plan publicado v1'})).toHaveTextContent('Arroz de v1');
 expect(portalAction).toHaveBeenCalledWith({patientId:'p'},'plan_version',{versionId:'v1'});
 fireEvent.click(screen.getByRole('button',{name:'Cerrar plan'}));
 fireEvent.click(within(old).getByRole('button',{name:'Exportar plan'}));
 expect(await screen.findByRole('checkbox',{name:'Prescripción y dietas'})).toBeChecked();
 expect(portalAction).toHaveBeenCalledWith({patientId:'p'},'plan_export_sections',{versionId:'v1'});
 expect(screen.getByRole('button',{name:'Descargar PDF'})).toBeEnabled();expect(screen.getByRole('button',{name:'Descargar TXT'})).toBeEnabled();
});

it('retires an obsolete publication from history after confirmation',async()=>{
 render(<PublishedPlanHistory patientId="p"/>);
 const old=(await screen.findByText('Plan uno')).closest('article')!;
 fireEvent.click(within(old).getByRole('button',{name:'Retirar versión 1 del historial'}));
 expect(screen.getByRole('dialog',{name:'Retirar versión publicada'})).toHaveTextContent('El registro clínico se conserva para auditoría');
 fireEvent.click(screen.getByRole('button',{name:'Retirar versión'}));
 expect(await screen.findByRole('status')).toHaveTextContent('Versión retirada del historial');
 expect(portalAction).toHaveBeenCalledWith({patientId:'p'},'plan_history',{retireVersionId:'v1'});
 expect(screen.queryByText('Plan uno')).not.toBeInTheDocument();
});

it('informs when retiring the version shared in Super Link',async()=>{
 render(<PublishedPlanHistory patientId="p"/>);
 const current=(await screen.findByText('Plan dos')).closest('article')!;
 fireEvent.click(within(current).getByRole('button',{name:'Retirar versión 2 del historial'}));
 fireEvent.click(screen.getByRole('button',{name:'Retirar versión'}));
 expect(await screen.findByRole('status')).toHaveTextContent('También se quitó el plan del Super Link');
});

it('saves edits as a new exportable version and shares only after confirmation',async()=>{
 render(<PublishedPlanHistory patientId="p"/>);
 const original=(await screen.findByText('Plan dos')).closest('article')!;
 fireEvent.click(within(original).getByRole('button',{name:'Editar'}));
 const dialog=await screen.findByRole('dialog',{name:'Editar plan · v2'});
 expect(within(dialog).getByRole('textbox',{name:'Dieta 1'})).toHaveValue('Menú anterior');
 expect(within(dialog).getByRole('textbox',{name:/Indicaciones para el paciente/})).toHaveValue('Indicaciones anteriores');
 const save=within(dialog).getByRole('button',{name:'Guardar nueva versión'});
 expect(save).toBeDisabled();
 fireEvent.change(within(dialog).getByRole('textbox',{name:'Dieta 1'}),{target:{value:''}});
 expect(save).toBeDisabled();
 fireEvent.change(within(dialog).getByRole('textbox',{name:'Dieta 1'}),{target:{value:'Menú editado'}});
 fireEvent.change(within(dialog).getByRole('textbox',{name:/Indicaciones para el paciente/}),{target:{value:'Nueva indicación'}});
 expect(within(dialog).getByRole('status')).toHaveTextContent('menú original');
 fireEvent.click(save);
 const revision=(await screen.findByText('Plan corregido')).closest('article')!;
 expect(portalAction).toHaveBeenCalledWith({patientId:'p'},'revise_plan_version',{
  versionId:'v2',days:{'0':'Menú editado'},instructions:'Nueva indicación',editKey:expect.any(String),
 });
 expect(within(revision).getByRole('button',{name:'Exportar plan'})).toBeEnabled();
 expect(within(original).getByText('Compartido con el paciente')).toBeVisible();
 fireEvent.click(within(revision).getByRole('button',{name:'Compartir versión'}));
 const share=screen.getByRole('dialog',{name:'Actualizar plan compartido'});
 expect(portalAction).not.toHaveBeenCalledWith({patientId:'p'},'share_plan_version',expect.anything());
 fireEvent.click(within(share).getByRole('button',{name:'Actualizar Super Link'}));
 expect(await within(revision).findByText('Compartido con el paciente')).toBeVisible();
 expect(within(original).queryByText('Compartido con el paciente')).not.toBeInTheDocument();
 expect(portalAction).toHaveBeenCalledWith({patientId:'p'},'share_plan_version',{versionId:'v3'});
});
