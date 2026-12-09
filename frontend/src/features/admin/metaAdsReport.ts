type MetaAd = {
  name: string;
  adSet: string;
  impressions: number;
  reach: number | null;
  linkClicks: number;
  spent: number;
};

export type MetaAdsReport = { start: string; end: string; attribution: string; ads: MetaAd[] };

export const metaReportNote = 'Los clics de Meta no equivalen a sesiones ni permiten atribuir registros. El alcance se muestra por anuncio para evitar sumar audiencias repetidas.';

export const pesos = (amount: number) => amount.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

function csvRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false, closedQuote = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (input[index + 1] === '"') { cell += '"'; index++; }
      else { quoted = false; closedQuote = true; }
    } else if (char === ',' || char === '\r' || char === '\n') {
      row.push(cell);
      cell = '';
      closedQuote = false;
      if (char !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (char === '\r' && input[index + 1] === '\n') index++;
      }
    } else {
      if (closedQuote || (char === '"' && cell !== '')) throw new Error('Hay comillas inválidas en el CSV.');
      if (char === '"') quoted = true;
      else cell += char;
    }
  }
  if (quoted) throw new Error('El CSV termina con una celda entre comillas sin cerrar.');
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const columns = {
  start: 'Inicio del informe', end: 'Fin del informe', name: 'Nombre del anuncio',
  adSet: 'Nombre del conjunto de anuncios', attribution: 'Configuración de atribución',
  indicator: 'Indicador de resultado', results: 'Resultados', impressions: 'Impresiones',
  reach: 'Alcance', spent: 'Monto gastado (MXN)',
} as const;

function decimal(value: string, whole = false) {
  if (!(whole ? /^\d+$/ : /^\d+(?:\.\d+)?$/).test(value)) {
    throw new Error('El CSV contiene una métrica numérica inválida.');
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed > Number.MAX_SAFE_INTEGER) throw new Error('Una métrica está fuera del rango admitido.');
  return parsed;
}

function isDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseMetaAdsCsv(text: string): MetaAdsReport {
  const [head, ...rows] = csvRows(text);
  if (!head || !rows.length) throw new Error('El CSV no contiene anuncios.');
  const fields = Object.entries(columns).map(([key, name]) => [key, head.findIndex(cell => cell.trim() === name)] as const);
  if (fields.some(([, index]) => index === -1)) throw new Error('Usa la exportación de anuncios de Meta en español con el gasto en MXN.');
  const ads: MetaAd[] = [];
  const names = new Set<string>();
  let start = '', end = '', attribution = '';
  for (const row of rows) {
    if (row.length !== head.length) throw new Error('El CSV tiene filas con distinto número de columnas.');
    const fieldsInRow = Object.fromEntries(fields.map(([key, index]) => [key, row[index].trim()])) as Record<keyof typeof columns, string>;
    const ad = fieldsInRow;
    if (!ad.name || !isDay(ad.start) || !isDay(ad.end) || ad.start > ad.end) throw new Error('El anuncio o las fechas del informe no son válidos.');
    if (!ads.length) { start = ad.start; end = ad.end; attribution = ad.attribution; }
    if (start !== ad.start || end !== ad.end) throw new Error('Carga un informe con el mismo periodo para todos los anuncios.');
    if (attribution !== ad.attribution) attribution = 'Varía por anuncio';
    if (ad.indicator !== 'actions:link_click') throw new Error('El indicador de resultados debe ser «Clics en el enlace» en todos los anuncios.');
    const key = JSON.stringify([ad.adSet, ad.name]);
    if (names.has(key)) throw new Error('El informe repite un anuncio. Exporta una fila por anuncio sin desgloses.');
    names.add(key);
    ads.push({
      name: ad.name, adSet: ad.adSet, impressions: decimal(ad.impressions, true),
      reach: ad.reach ? decimal(ad.reach, true) : null, linkClicks: decimal(ad.results || '0', true), spent: decimal(ad.spent),
    });
  }
  return { start, end, attribution, ads };
}

export function summarizeMetaAds(report: MetaAdsReport) {
  const totals = report.ads.reduce((sum, ad) => ({
    impressions: sum.impressions + ad.impressions,
    linkClicks: sum.linkClicks + ad.linkClicks,
    spent: sum.spent + ad.spent,
  }), { impressions: 0, linkClicks: 0, spent: 0 });
  return {
    ...totals,
    clickRate: totals.impressions ? totals.linkClicks / totals.impressions : null,
    costPerClick: totals.linkClicks ? totals.spent / totals.linkClicks : null,
  };
}

function savedReportKey(accountId: string) {
  return `nuthrick:admin:meta-ads-report:v1:${accountId}`;
}

export function readSavedMetaAdsReport(accountId?: string): MetaAdsReport | null {
  if (!accountId) return null;
  try {
    const report: MetaAdsReport | null = JSON.parse(localStorage.getItem(savedReportKey(accountId)) ?? 'null');
    const isMetric = (value: number) => Number.isFinite(value) && value >= 0;
    if (!report || !isDay(report.start) || !isDay(report.end) || report.start > report.end
      || typeof report.attribution !== 'string' || !Array.isArray(report.ads) || !report.ads.length
      || !report.ads.every(ad => ad && typeof ad.name === 'string' && typeof ad.adSet === 'string'
        && isMetric(ad.impressions) && (ad.reach === null || isMetric(ad.reach))
        && isMetric(ad.linkClicks) && isMetric(ad.spent))) return null;
    return report;
  } catch {
    return null;
  }
}

export function saveMetaAdsReport(accountId: string | undefined, report: MetaAdsReport | null) {
  if (!accountId) throw new Error('Inicia sesión para guardar el informe.');
  try {
    const key = savedReportKey(accountId);
    if (report) localStorage.setItem(key, JSON.stringify(report));
    else localStorage.removeItem(key);
  } catch {
    throw new Error(report ? 'El navegador no pudo guardar el informe. Revisa los permisos de almacenamiento.'
      : 'El navegador no pudo limpiar el informe guardado.');
  }
}
