import {beforeEach,describe,expect,it,vi} from 'vitest';
import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter,Route,Routes,useLocation} from 'react-router-dom';
import {PatientDetailPage} from './PatientDetailPage';
import {deleteConsultationRecord,renameConsultation,loadPatientAgreements} from '@/src/services/consultations';
import {getPatient,listConsultations,updatePatient} from '@/src/services/patients';
import {EvolutionExportDialog} from '@/src/components/patients/EvolutionExportDialog';
import {loadProfessionalDocumentProfile} from '@/src/services/profile';
import {getSignedMediaUrl} from '@/src/services/media';
import {listPatientSupplementation} from '@/src/services/patientSupplementation';
import {downloadSupplementationPdf,downloadSupplementationText} from '@/src/features/supplements/exportSupplementation';
import type {Patient} from '@/src/types/domain';
import {supplementItem} from '../../tests/fixtures/supplements';
vi.mock('@/src/lib/supabase',()=>({supabase:{}}));
vi.mock('@/src/features/auth/AuthProvider',()=>({useAuth:()=>({user:{id:'owner'}})}));
vi.mock('@/src/components/patients/EvolutionCharts',()=>({PatientEvolutionCharts:()=>null}));
vi.mock('@/src/components/patients/PatientEvolutionTable',()=>({PatientEvolutionTable:()=>null}));
vi.mock('@/src/components/patients/EvolutionExportDialog',()=>({EvolutionExportDialog:vi.fn(()=>null)}));
vi.mock('@/src/services/profile',()=>({loadProfessionalDocumentProfile:vi.fn()}));
vi.mock('@/src/services/clinicalProgress',()=>({listProgressSources:vi.fn(async()=>[])}));
vi.mock('@/src/services/media',()=>({getSignedMediaUrl:vi.fn(),getSignedPatientPhotoUrl:vi.fn(),uploadPatientProgressPhoto:vi.fn()}));
vi.mock('@/src/services/patientSupplementation',()=>({listPatientSupplementation:vi.fn(),savePatientSupplementation:vi.fn()}));
vi.mock('@/src/features/supplements/exportSupplementation',()=>({downloadSupplementationPdf:vi.fn(),downloadSupplementationText:vi.fn()}));
vi.mock('@/src/components/consultations/SnapshotHistory',()=>({SnapshotHistory:()=> <p>Cuestionario conservado de solo lectura</p>}));
vi.mock('@/src/services/consultations',()=>({deleteConsultationRecord:vi.fn(),renameConsultation:vi.fn(),getSnapshot:vi.fn(),listAnswers:vi.fn(),loadPatientAgreements:vi.fn()}));
vi.mock('@/src/services/patients',()=>({
 getPatient:vi.fn(async()=>({id:'patient',full_name:'Paciente de prueba',status:'active',birth_date:null,email:null,phone:null,gender:null,height_cm:null,timezone:'America/Mexico_City'})),
 listConsultations:vi.fn(async()=>[{id:'completed',patient_id:'patient',professional_id:'owner',consultation_date:'2026-09-15T10:00:00Z',consultation_type:'initial',sequence_number:1,status:'completed',summary:null}]),
 listPatientNotes:async()=>[],listNutritionPlans:async()=>[],listProgressPhotos:async()=>[],
 archivePatient:vi.fn(),createPatientNote:vi.fn(),deletePatientNote:vi.fn(),deletePatient:vi.fn(),registerProgressPhoto:vi.fn(),restorePatient:vi.fn(),updatePatient:vi.fn(),updatePatientNote:vi.fn(),
}));
const heightTestPatient={id:'patient',full_name:'Paciente de prueba',status:'active',birth_date:null,email:null,phone:null,gender:null,height_cm:null,timezone:'America/Mexico_City'} as Patient;
beforeEach(()=>{
 vi.clearAllMocks();
 vi.mocked(getPatient).mockResolvedValue({id:'patient',full_name:'Paciente de prueba',status:'active',birth_date:null,email:null,phone:null,gender:null,height_cm:null,timezone:'America/Mexico_City'} as Awaited<ReturnType<typeof getPatient>>);
 vi.mocked(updatePatient).mockImplementation(async(_id,input)=>({...heightTestPatient,...input} as Patient));
 HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 HTMLDialogElement.prototype.close=function(){this.open=false;};
});
describe('patient height editing',()=>{
 async function editHeight() {
  render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Editar datos'}));
  return screen.getByRole('spinbutton',{name:'Estatura (cm)'});
 }
 it('prefills, saves, displays, and reopens the updated height',async()=>{
  vi.mocked(getPatient).mockResolvedValue({...heightTestPatient,height_cm:168.5});
  const height=await editHeight();
  expect(height).toHaveValue(168.5);
  fireEvent.change(height,{target:{value:'174.5'}});
  fireEvent.submit(height.closest('form')!);
  await waitFor(()=>expect(updatePatient).toHaveBeenCalledWith('patient',expect.objectContaining({height_cm:174.5})));
  expect(await screen.findByText('174.5 cm')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Editar datos'}));
  expect(screen.getByRole('spinbutton',{name:'Estatura (cm)'})).toHaveValue(174.5);
 });
 it('captures a missing height and rejects invalid values without updating the patient',async()=>{
  const height=await editHeight();
  expect(height).toHaveValue(null);
  fireEvent.change(height,{target:{value:'19'}});
  fireEvent.submit(height.closest('form')!);
  expect(await screen.findByText('La estatura debe estar entre 20 y 300 cm.')).toBeInTheDocument();
  expect(updatePatient).not.toHaveBeenCalled();
  fireEvent.change(height,{target:{value:'170'}});
  fireEvent.submit(height.closest('form')!);
  expect(await screen.findByText('170 cm')).toBeInTheDocument();
 });
 it('allows an existing height to be explicitly cleared',async()=>{
  vi.mocked(getPatient).mockResolvedValue({...heightTestPatient,height_cm:170});
  const height=await editHeight();
  fireEvent.change(height,{target:{value:''}});
  fireEvent.submit(height.closest('form')!);
  await waitFor(()=>expect(updatePatient).toHaveBeenCalledWith('patient',expect.objectContaining({height_cm:null})));
 });
 it('preserves the entered height when the save fails and allows retry',async()=>{
  vi.mocked(updatePatient).mockRejectedValueOnce(new Error('No pudimos guardar los datos.'));
  const height=await editHeight();
  fireEvent.change(height,{target:{value:'175.5'}});
  fireEvent.submit(height.closest('form')!);
  expect(await screen.findByText('No pudimos guardar los datos.')).toBeInTheDocument();
  expect(height).toHaveValue(175.5);
  fireEvent.submit(height.closest('form')!);
  expect(await screen.findByText('175.5 cm')).toBeInTheDocument();
 });
});
function CurrentLocation() { const location=useLocation(); return <output aria-label="Ruta actual">{location.pathname}{location.search}</output>; }
async function openDelete() {
 render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
 fireEvent.click(await screen.findByRole('button',{name:'Historial de consultas'}));
 fireEvent.click(within(screen.getByRole('dialog',{name:'Historial del paciente'})).getByRole('button',{name:'Eliminar'}));
 fireEvent.click(screen.getByRole('button',{name:'Eliminar consulta'}));
}
describe('consultation removal feedback',()=>{
 it('renames a closed visit from recent consultations without entering the clinical editor',async()=>{
  vi.mocked(renameConsultation).mockImplementation(async(c,name)=>({...c,display_name:name}));
  render(<MemoryRouter initialEntries={['/patients/patient']}><CurrentLocation/><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Cambiar nombre de Consulta de inicio'}));
  const dialog=within(screen.getByRole('dialog',{name:'Cambiar nombre de consulta'}));
  fireEvent.change(dialog.getByLabelText('Nombre de la consulta'),{target:{value:'Primera valoración'}});
  fireEvent.click(dialog.getByRole('button',{name:'Guardar nombre'}));
  expect(await screen.findByRole('button',{name:'Cambiar nombre de Primera valoración'})).toBeVisible();
  expect(renameConsultation).toHaveBeenCalledWith(expect.objectContaining({id:'completed',status:'completed'}),'Primera valoración');
  expect(screen.getByLabelText('Ruta actual')).toHaveTextContent('/patients/patient');
  fireEvent.click(screen.getByRole('button',{name:'Historial de consultas'}));
  const history=within(screen.getByRole('dialog',{name:'Historial del paciente'}));
  expect(history.getByRole('button',{name:'Cambiar nombre de Primera valoración'})).toBeVisible();
  expect(history.getAllByText('Consulta cerrada').length).toBeGreaterThan(0);
 });
 it('keeps the entered name and shows a save failure inside the name dialog',async()=>{
  vi.mocked(renameConsultation).mockRejectedValue(new Error('No pudimos cambiar el nombre.'));
  render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Cambiar nombre de Consulta de inicio'}));
  const dialog=within(screen.getByRole('dialog',{name:'Cambiar nombre de consulta'}));
  fireEvent.change(dialog.getByLabelText('Nombre de la consulta'),{target:{value:'Nuevo nombre'}});
  fireEvent.click(dialog.getByRole('button',{name:'Guardar nombre'}));
  expect(await dialog.findByRole('alert')).toHaveTextContent('No pudimos cambiar el nombre.');
  expect(dialog.getByLabelText('Nombre de la consulta')).toHaveValue('Nuevo nombre');
  expect(screen.getByRole('button',{name:'Cambiar nombre de Consulta de inicio'})).toBeInTheDocument();
 });
 it('allows saving portal access without email for the manual-code flow',async()=>{
  vi.mocked(updatePatient).mockResolvedValue({id:'patient',full_name:'Paciente de prueba',status:'active',email:null,portal_access_enabled:true} as Awaited<ReturnType<typeof updatePatient>>);
  render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Editar datos'}));
  fireEvent.click(screen.getByRole('checkbox',{name:/Permitir acceso al portal/}));
  fireEvent.submit(screen.getByRole('button',{name:'Guardar'}).closest('form')!);
  await waitFor(()=>expect(updatePatient).toHaveBeenCalledWith('patient',expect.objectContaining({email:null,portal_access_enabled:true})));
 });
 it('removes the consultation from both history and recent list after success',async()=>{
  vi.mocked(deleteConsultationRecord).mockResolvedValue(undefined);
  await openDelete();
  await waitFor(()=>expect(deleteConsultationRecord).toHaveBeenCalledWith('completed'));
  await waitFor(()=>expect(screen.queryAllByText('Consulta de inicio')).toHaveLength(0));
  expect(within(screen.getByRole('dialog',{name:'Historial del paciente'})).getByRole('status')).toHaveTextContent('Consulta retirada');
 });
 it('keeps the consultation and exposes a failed removal inside the open modal',async()=>{
  vi.mocked(deleteConsultationRecord).mockRejectedValue(new Error('No pudimos eliminar la consulta.'));
  await openDelete();
  const history=within(screen.getByRole('dialog',{name:'Historial del paciente'}));
  expect(await history.findByRole('alert')).toHaveTextContent('No pudimos eliminar la consulta.');
  expect(history.getByRole('button',{name:'Eliminar'})).toBeVisible();
 });
});

describe('progress report professional identity',()=>{
 it.each([true,false])('loads the configured logo and rejects an unavailable signed URL (available: %s)',async available=>{
  vi.mocked(loadProfessionalDocumentProfile).mockResolvedValue({profile:{full_name:'Nutrióloga de prueba'},business:{logo_path:'owner/logo.png'},contacts:[],locations:[]} as never);
  vi.mocked(getSignedMediaUrl).mockResolvedValue(available?'https://example.com/signed-logo.png':null);
  render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Ver evolución'}));
  fireEvent.click(screen.getByRole('button',{name:'Exportar'}));
  const getInfo=vi.mocked(EvolutionExportDialog).mock.calls.at(-1)![0].getProfessionalInfo;
  if (available) await expect(getInfo()).resolves.toMatchObject({fullName:'Nutrióloga de prueba',logoUrl:'https://example.com/signed-logo.png'});
  else await expect(getInfo()).rejects.toThrow('No pudimos cargar el logo del nutriólogo');
  expect(loadProfessionalDocumentProfile).toHaveBeenCalledWith('owner');
  expect(getSignedMediaUrl).toHaveBeenCalledWith('owner/logo.png');
 });
});

describe('consultation status and history navigation',()=>{
 it('opens supplementation in the patient history and exports only the selected record in either format',async()=>{
  const patient = {...heightTestPatient, professional_id:'owner'};
  const linked = {id:'linked',patient_id:'patient',consultation_id:'completed',items:[supplementItem],tags:[],created_at:'2026-11-25',updated_at:'2026-11-25'};
  const independent = {...linked,id:'independent',consultation_id:null,items:[{...supplementItem, product:{...supplementItem.product,name:'Suplemento independiente'}}]};
  vi.mocked(getPatient).mockResolvedValue(patient);
  vi.mocked(listPatientSupplementation).mockResolvedValue([linked, independent]);
  render(<MemoryRouter initialEntries={['/app/patients/patient']}><Routes><Route path="/app/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Historial de consultas'}));
  const history = within(screen.getByRole('dialog',{name:'Historial del paciente'}));
  fireEvent.click(history.getByRole('button',{name:'Suplementación e indicaciones'}));
  const linkedCard = within((await history.findByText(supplementItem.product.name)).closest('article')!);
  fireEvent.click(linkedCard.getByRole('button',{name:'Exportar'}));
  const dialog = () => within(screen.getByRole('dialog',{name:'Exportar suplementación e indicaciones'}));
  fireEvent.click(dialog().getByRole('button',{name:'Descargar TXT'}));
  await waitFor(()=>expect(downloadSupplementationText).toHaveBeenCalledWith(
    patient, linked, expect.stringContaining('Consulta de inicio'), undefined,
  ));
  expect(downloadSupplementationPdf).not.toHaveBeenCalled();
  await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Exportar suplementación e indicaciones'})).not.toBeInTheDocument());

  const independentCard = within(history.getByText('Suplemento independiente').closest('article')!);
  fireEvent.click(independentCard.getByRole('button',{name:'Exportar'}));
  fireEvent.click(dialog().getByRole('radio',{name:/Tradicional formal/}));
  fireEvent.click(dialog().getByRole('button',{name:'Descargar PDF'}));
  await waitFor(()=>expect(downloadSupplementationPdf).toHaveBeenCalledWith(patient, independent, 'formal', undefined, undefined));
  await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Exportar suplementación e indicaciones'})).not.toBeInTheDocument());

  fireEvent.click(history.getByRole('button',{name:'Cerrar historial'}));
  fireEvent.click(screen.getByRole('button',{name:'Suplementación e indicaciones'}));
  expect(await within(screen.getByRole('dialog',{name:'Historial del paciente'})).findByText('Suplemento independiente')).toBeVisible();
 });
 it.each([true, false])('exports finalized instructions with or without supplementation (combined: %s)', async combined=>{
  const patient = {...heightTestPatient, professional_id:'owner'};
  const record = {id:'linked', patient_id:'patient', consultation_id:'completed', items:[supplementItem], tags:[], created_at:'2026-11-25', updated_at:'2026-11-25'};
  const text = 'Prepara la colación que acordamos.';
  vi.mocked(getPatient).mockResolvedValue(patient);
  vi.mocked(listPatientSupplementation).mockResolvedValue([record]);
  vi.mocked(loadPatientAgreements).mockResolvedValue({revision:1, text});
  render(<MemoryRouter initialEntries={['/app/patients/patient?view=history']}><Routes><Route path="/app/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  const history = within(await screen.findByRole('dialog',{name:'Historial del paciente'}));
  fireEvent.click(history.getByRole('button',{name:'Suplementación e indicaciones'}));
  await history.findByText(supplementItem.product.name);
  fireEvent.click(history.getByRole('button',{name:'Exportar documentos'}));
  const dialog = within(screen.getByRole('dialog',{name:'Exportar suplementación e indicaciones'}));
  if (!combined) fireEvent.click(dialog.getByRole('checkbox',{name:'Suplementación'}));
  fireEvent.click(dialog.getByRole('checkbox',{name:'Indicaciones del paciente'}));
  const download = dialog.getByRole('button',{name:'Descargar TXT'});
  await waitFor(()=>expect(download).toBeEnabled());
  fireEvent.click(download);
  await waitFor(()=>expect(downloadSupplementationText).toHaveBeenCalledWith(
    patient, combined ? record : undefined, combined ? expect.stringContaining('Consulta de inicio') : undefined,
    expect.objectContaining({consultationId:'completed', text}),
  ));
  expect(loadPatientAgreements).toHaveBeenCalledWith('patient','completed');
 });
 it('opens progress for the consultation selected in the history',async()=>{
  render(<MemoryRouter initialEntries={['/app/patients/patient?view=history']}><Routes><Route path="/app/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  const history=within(await screen.findByRole('dialog',{name:'Historial del paciente'}));
  fireEvent.click(history.getByRole('button',{name:'Ver acuerdos y progreso'}));
  const progress=within(screen.getByRole('dialog',{name:'Progreso del paciente'}));
  expect(await progress.findByText('Esta consulta no tiene acuerdos ni revisiones de progreso.')).toBeVisible();
  fireEvent.click(progress.getByRole('button',{name:'Cerrar progreso'}));
  expect(screen.getByRole('dialog',{name:'Historial del paciente'})).toBeVisible();
 });
 it('opens history from the Superlink URL and keeps other parameters when closed',async()=>{
  render(<MemoryRouter initialEntries={['/app/patients/patient?view=history&from=portal']}><CurrentLocation/><Routes><Route path="/app/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  const history=within(await screen.findByRole('dialog',{name:'Historial del paciente'}));
  expect(history.getByRole('button',{name:'Reabrir y editar'})).toBeVisible();
  expect(history.getByRole('link',{name:'Configurar gráficas en Superlink'})).toHaveAttribute('href','/app/patients/patient/portal');
  fireEvent.click(history.getByRole('button',{name:'Cerrar historial'}));
  expect(screen.queryByRole('dialog',{name:'Historial del paciente'})).not.toBeInTheDocument();
  expect(screen.getByLabelText('Ruta actual')).toHaveTextContent('/app/patients/patient?from=portal');
  fireEvent.click(screen.getByRole('button',{name:'Historial de consultas'}));
  expect(screen.getByRole('dialog',{name:'Historial del paciente'})).toBeVisible();
 });
 it('distinguishes pending, closed and cancelled consultations in desktop and mobile history',async()=>{
  vi.mocked(listConsultations).mockResolvedValueOnce(['draft','completed','cancelled'].map((status,index)=>({id:status,patient_id:'patient',professional_id:'owner',consultation_date:'2026-09-15T12:00:00Z',consultation_type:'follow_up',sequence_number:index+1,status,summary:null})) as never);
  render(<MemoryRouter initialEntries={['/app/patients/patient?view=history']}><Routes><Route path="/app/patients/:patientId" element={<PatientDetailPage/>}/><Route path="/app/patients/:patientId/consultations/:id" element={<p>Editor de consulta</p>}/></Routes></MemoryRouter>);
  const history=within(await screen.findByRole('dialog',{name:'Historial del paciente'}));
  const overview=()=>within(history.getByRole('button',{name:/^(Editar|Reabrir y editar)$/}).closest('article')!);
  expect(overview().getByText('Pendiente de cerrar')).toHaveClass('bg-amber-50');
  expect(overview().getByText(/entra en Editar y usa Revisar cierre de consulta/)).toBeVisible();
  expect(history.getByRole('option',{name:/Pendiente de cerrar/})).toBeInTheDocument();
  expect(history.getByRole('option',{name:/Consulta cerrada/})).toBeInTheDocument();
  expect(history.getByRole('option',{name:/Consulta cancelada/})).toBeInTheDocument();
  fireEvent.click(history.getByRole('button',{name:/Seguimiento.*Consulta cerrada/}));
  expect(overview().getByText('Consulta cerrada')).toHaveClass('bg-emerald-50');
  expect(overview().getByText(/selecciona los resultados en Superlink y pulsa Publicar/)).toBeVisible();
  fireEvent.change(history.getByLabelText('Seleccionar consulta'),{target:{value:'cancelled'}});
  expect(overview().getByText('Consulta cancelada')).toHaveClass('bg-slate-100');
  expect(history.getByRole('button',{name:'Reabrir y editar'})).toBeVisible();
  expect(overview().queryByText('Pendiente de cerrar')).not.toBeInTheDocument();
  fireEvent.change(history.getByLabelText('Seleccionar consulta'),{target:{value:'draft'}});
  fireEvent.click(history.getByRole('button',{name:'Editar'}));
  expect(await screen.findByText('Editor de consulta')).toBeVisible();
 });
 it('opens a completed consultation from recent visits in read-only mode without entering the editor',async()=>{
  render(<MemoryRouter initialEntries={['/app/patients/patient']}><CurrentLocation/><Routes><Route path="/app/patients/:patientId" element={<PatientDetailPage/>}/><Route path="/app/patients/:patientId/consultations/:id" element={<p>Editor de consulta</p>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:/Consulta de inicio.*Ver/}));
  const history=within(await screen.findByRole('dialog',{name:'Historial del paciente'}));
  expect(history.getByRole('region',{name:'Consulta en lectura'})).toHaveTextContent('Consulta cerrada');
  expect(history.getByText('Cuestionario conservado de solo lectura')).toBeVisible();
  expect(screen.queryByText('Editor de consulta')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Ruta actual')).toHaveTextContent('/app/patients/patient?view=history');
  fireEvent.click(history.getByRole('button',{name:'Volver al resumen'}));
  expect(history.getByRole('button',{name:'Ver consulta'})).toBeVisible();
  fireEvent.click(history.getByRole('button',{name:'Ver consulta'}));
  expect(history.getByRole('region',{name:'Consulta en lectura'})).toBeVisible();
  expect(screen.queryByText('Editor de consulta')).not.toBeInTheDocument();
 });
});

describe('WhatsApp in the patient chart', () => {
 it.each([
  [null, /Guarda un teléfono válido y confírmalo/],
  ['+12025550100', /Confirma que .* pertenece al paciente/],
 ])('shows the action and guides setup with phone %s', async (phone, instruction) => {
  vi.mocked(getPatient).mockResolvedValue({...heightTestPatient,phone});
  render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Contactar por WhatsApp'}));
  expect(screen.getByRole('textbox',{name:'Teléfono'})).toBeVisible();
  expect(screen.getByText(instruction)).toBeVisible();
  expect(screen.queryByRole('dialog',{name:'Contactar por WhatsApp'})).not.toBeInTheDocument();
 });
 it('opens the contact dialog for a confirmed phone', async () => {
  vi.mocked(getPatient).mockResolvedValue({...heightTestPatient,phone:'+12025550100',whatsapp_phone_confirmed_at:'2026-12-09T12:00:00Z'});
  render(<MemoryRouter initialEntries={['/patients/patient']}><Routes><Route path="/patients/:patientId" element={<PatientDetailPage/>}/></Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button',{name:'Contactar por WhatsApp'}));
  expect(await screen.findByRole('dialog',{name:'Contactar por WhatsApp'})).toBeVisible();
 });
});
