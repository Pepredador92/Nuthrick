import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/src/lib/supabase';
import { readSavedMetaAdsReport, saveMetaAdsReport, type MetaAdsReport } from './metaAdsReport';

export type MetaAdsHistoryEntry = {
  id: string;
  importedAt: string;
  start: string;
  end: string;
  impressions: number;
  clicks: number;
  spent: number;
};

type Dashboard = { activeId: string | null; active: MetaAdsReport | null; history: MetaAdsHistoryEntry[]; total: number };

export function useMetaAdsHistory(accountId?: string) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [previous, setPrevious] = useState<{ id: string; report: MetaAdsReport } | null>(null);
  const [localBackup, setLocalBackup] = useState(() => readSavedMetaAdsReport(accountId));
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const inProgress = useRef(false);

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const { data, error: failure } = await supabase.rpc('admin_meta_ads_history').abortSignal(controller.signal);
        if (failure || !data) throw failure;
        if (!controller.signal.aborted) setDashboard(data as Dashboard);
      } catch {
        if (!controller.signal.aborted) setError('No pudimos cargar el histórico de Meta Ads.');
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [accountId]);

  async function run(action: 'list' | 'get' | 'save' | 'clear', params: {
    p_page?: number; p_report_id?: string; p_report?: MetaAdsReport;
  } = {}) {
    if (inProgress.current) return;
    inProgress.current = true;
    setBusy(true);
    setError('');
    try {
      const { data, error: failure } = await supabase.rpc('admin_meta_ads_history', { p_action: action, ...params });
      if (failure || !data) throw failure;
      if (action === 'get' && params.p_report_id) {
        setPrevious({ id: params.p_report_id, report: data as MetaAdsReport });
      } else {
        setDashboard(data as Dashboard);
        setPage(params.p_page ?? 1);
        if (action !== 'list') setPrevious(null);
      }
      if (action === 'save' && (params.p_report === localBackup)) {
        try { saveMetaAdsReport(accountId, null); } catch { /* The copy on the server is already saved. */ }
        setLocalBackup(null);
      }
    } catch {
      setError(action === 'save' ? 'No pudimos guardar el informe en el sistema. El histórico sigue disponible.'
        : 'No pudimos actualizar la vista de Meta Ads. Intenta de nuevo.');
    } finally {
      inProgress.current = false;
      setBusy(false);
    }
  }

  return {
    report: previous?.report ?? dashboard?.active ?? null,
    selectedId: previous?.id ?? dashboard?.activeId ?? null,
    hasActive: Boolean(dashboard?.activeId),
    viewingHistory: Boolean(previous),
    history: dashboard?.history ?? [],
    total: dashboard?.total ?? 0,
    page, busy, error, localBackup,
    changePage: (next: number) => run('list', { p_page: next }),
    openReport: (id: string) => run('get', { p_report_id: id }),
    showActive: () => setPrevious(null),
    save: (report: MetaAdsReport) => run('save', { p_report: report }),
    clear: () => run('clear'),
  };
}
