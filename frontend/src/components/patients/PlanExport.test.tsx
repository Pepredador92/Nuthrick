import {expect,it,vi} from 'vitest';
import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {PlanExport} from './PlanExport';
import {downloadPublishedPlan,listPublishedPlanExportSections} from '@/src/services/planDocuments';
vi.mock('@/src/services/planDocuments',()=>({downloadPublishedPlan:vi.fn(),listPublishedPlanExportSections:vi.fn()}));
it('patient gets PDF and TXT and repeated clicks share one request',async()=>{
 let complete!:()=>void;
 vi.mocked(downloadPublishedPlan).mockImplementation(async()=>await new Promise<void>(r=>{complete=r;}));
 render(<PlanExport access={{session:'s'}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Descargar plan'}));
 expect(downloadPublishedPlan).not.toHaveBeenCalled();
 expect(screen.getByRole('button',{name:'Descargar TXT'})).toBeEnabled();
 fireEvent.click(screen.getByRole('radio',{name:/Tradicional formal/}));
 const button=within(screen.getByRole('dialog')).getByRole('button',{name:'Descargar PDF'});fireEvent.click(button);fireEvent.click(button);
 expect(downloadPublishedPlan).toHaveBeenCalledOnce();expect(downloadPublishedPlan).toHaveBeenCalledWith({session:'s'},'pdf',undefined,'formal',undefined);
 expect(screen.queryByText(/LaTeX/)).not.toBeInTheDocument();expect(within(screen.getByRole('dialog')).getByRole('button',{name:'Preparando PDF…'})).toBeDisabled();
 await act(async()=>complete());
 expect(screen.getByRole('button',{name:'Descargar plan'})).toBeEnabled();
});
it('hides internal errors when the server rejects an export',async()=>{
 vi.mocked(downloadPublishedPlan).mockRejectedValue(new Error('SQL private path and stack'));
 render(<PlanExport access={{session:'s'}}/>);fireEvent.click(screen.getByRole('button',{name:'Descargar plan'}));fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Descargar PDF'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos generar el archivo. Intenta nuevamente.');expect(screen.queryByText(/SQL/)).not.toBeInTheDocument();
});

it.each(['pdf','txt'] as const)('exports the selected sections in the displayed order as %s',async format=>{
 vi.mocked(downloadPublishedPlan).mockResolvedValue(undefined);
 vi.mocked(listPublishedPlanExportSections).mockResolvedValue(['diagnosis','instructions','supplements','meals']);
 render(<PlanExport access={{patientId:'patient'}} versionId="published"/>);
 fireEvent.click(screen.getByRole('button',{name:'Exportar plan'}));
 expect(screen.getByRole('button',{name:'Descargar PDF'})).toBeDisabled();
 await screen.findByRole('checkbox',{name:'Suplementación'});
 expect(listPublishedPlanExportSections).toHaveBeenLastCalledWith({patientId:'patient'},'published');
 expect(screen.getByText('Datos del paciente')).toBeVisible();
 expect(screen.queryByRole('checkbox',{name:'Datos del paciente'})).not.toBeInTheDocument();
 expect(screen.queryByRole('checkbox',{name:'Carrito del súper'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('checkbox',{name:'Diagnóstico nutricional'}));
 fireEvent.click(screen.getByRole('button',{name:'Subir Suplementación'}));
 expect(screen.getAllByRole('checkbox').map(item=>item.parentElement?.textContent)).toEqual([
  'Diagnóstico nutricional','Suplementación','Indicaciones para el paciente','Prescripción y dietas',
 ]);
 fireEvent.click(screen.getByRole('button',{name:`Descargar ${format.toUpperCase()}`}));
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
 expect(downloadPublishedPlan).toHaveBeenLastCalledWith({patientId:'patient'},format,'published',format==='pdf'?'current':undefined,['supplements','instructions','meals']);
});

it('allows retry when availability could not be read',async()=>{
 vi.mocked(listPublishedPlanExportSections).mockRejectedValueOnce(new Error('private')).mockResolvedValueOnce([]);
 render(<PlanExport access={{patientId:'patient'}} versionId="published"/>);
 fireEvent.click(screen.getByRole('button',{name:'Exportar plan'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las secciones del plan.');
 expect(screen.getByRole('button',{name:'Descargar TXT'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
 await screen.findByText('Este plan solo contiene los datos del paciente.');
 expect(screen.getByRole('button',{name:'Descargar TXT'})).toBeEnabled();
});
