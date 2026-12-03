import type {PdfDesign} from "../../../supabase/functions/agenda/document-design";
import {readPlanExportSections,type PlanExportSection} from "../../../supabase/functions/agenda/plan-export-sections";
import {portalAction,type PortalAccess} from '@/src/services/patientPortal';
export type PublishedPlanSummary={id:string;title:string;version_number:number;published_at:string;corrected?:boolean;is_shared?:boolean};
export async function listPublishedPlanExportSections(access:{patientId:string},versionId:string){
 const result=await portalAction<{sections:unknown}>(access,'plan_export_sections',{versionId});
 return readPlanExportSections(result.sections);
}
export async function downloadPublishedPlan(access:PortalAccess,format:'pdf'|'txt',versionId?:string,design:PdfDesign='current',sections?:readonly PlanExportSection[]){
 const result=await portalAction<{filename:string;mime:string;base64:string}>(access,'export_plan',{format,...(format==='pdf'&&design==='formal'?{design}:{}),...(versionId?{versionId}:{}),...(sections?{sections}:{})});
 const binary=atob(result.base64),bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const url=URL.createObjectURL(new Blob([bytes],{type:result.mime})),a=document.createElement('a');
 a.href=url;a.download=result.filename;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
