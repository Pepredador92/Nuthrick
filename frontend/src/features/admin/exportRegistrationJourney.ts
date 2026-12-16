import { downloadBlob } from '@/src/features/consultations/exportText';
import { DocumentLayout, documentColors, documentRgb } from '../../../../supabase/functions/agenda/document-layout';
import { drawDocumentFooters } from '../../../../supabase/functions/agenda/document-letterhead';
import {
  clickMetrics, dayLabel, funnelMetrics, funnelNote, dailyLines, dailyTableLines, localInstant, number, percentage,
  landingActivityTables, landingChannels, landingChartDays, landingConversionNote, landingFunnel, landingUnmeasuredNote, registrationExportPeriod, registrationTrialRows, reportTitle, trackingNote, type RegistrationStats,
} from './registrationJourneyMetrics';
import { metaReportNote, pesos, summarizeMetaAds, type MetaAdsReport } from './metaAdsReport';

type Table = {
  title: string;
  headings: string[];
  widths: number[];
  rows: string[][];
  shares?: (number | null)[];
};

const timezone = 'Horario de Ciudad de México';
const confidentiality = 'Informe administrativo confidencial';

function reportData(stats: RegistrationStats, generatedAt: Date, meta?: MetaAdsReport | null) {
  const period = registrationExportPeriod(stats, generatedAt);
  const clicks = clickMetrics(stats.clicks);
  const starts = clicks.find(row => row.kind === 'start_free');
  const seriesByDay = dailyTableLines(stats.daily);
  const sections = [
    ...(stats.newProfessionalsToday == null ? [] : [{ label: 'Profesionales registrados hoy', value: number(stats.newProfessionalsToday) }]),
    { label: 'Visitas al landing', value: number(stats.landingVisits) },
    { label: 'Clics de inicio de registro (histórico)', value: number(starts?.clicks ?? 0) },
    { label: 'Sesiones con inicio de registro (histórico)', value: number(starts?.sessions ?? 0) },
    { label: 'Membresías del modelo anterior activadas (histórico)', value: number(stats.confirmed) },
    { label: 'Pruebas del modelo anterior iniciadas (histórico)', value: number(stats.trials) },
    { label: 'Sesiones con recorrido registrado', value: number(stats.totalJourneys) },
  ];
  const funnel = funnelMetrics(stats.funnel);
  const tables: Table[] = [
    {
      title: stats.trial ? 'Embudo de membresías anteriores · histórico' : 'Embudo desde el landing',
      headings: ['Etapa', 'Sesiones', '% del landing', 'Sin avanzar', '% de salida'],
      widths: [0.48, 0.11, 0.14, 0.14, 0.13],
      rows: funnel.map(row => [
        row.label, number(row.sessions), row.share === null ? '-' : percentage(row.share),
        row.dropoff ? number(row.dropoff.count) : '-', row.dropoff ? percentage(row.dropoff.share) : '-',
      ]),
      shares: funnel.map(row => row.share),
    },
    {
      title: 'Interés en membresías anteriores',
      headings: ['Plan', 'Clics', 'Sesiones', 'Mensual', 'Anual', 'Activaciones'],
      widths: [0.38, 0.11, 0.12, 0.12, 0.11, 0.16],
      rows: stats.plans.map(plan => [
        plan.name, number(plan.clicks), number(plan.sessions), number(plan.monthly), number(plan.annual), number(plan.confirmed),
      ]),
    },
    {
      title: 'Clics por paso del registro',
      headings: ['Acción', 'Clics', 'Sesiones'],
      widths: [0.66, 0.17, 0.17],
      rows: clicks.map(row => [row.label, number(row.clicks), number(row.sessions)]),
    },
    {
      title: 'Datos por día',
      headings: ['Fecha', ...seriesByDay.map(series => series.label)],
      widths: [0.16, ...seriesByDay.map(() => 0.84 / seriesByDay.length)],
      rows: stats.daily.map(day => [day.day, ...seriesByDay.map(series => number(day[series.key] ?? 0))]),
    },
  ];
  const trial = stats.trial;
  const trialTable: Table | null = trial ? {
    title: 'Registro con prueba anterior · histórico',
    headings: ['Etapa', 'Total'],
    widths: [0.75, 0.25],
    rows: [
      ...registrationTrialRows(trial).map(([label, value]) => [label, value]),
      ['Cuentas verificadas que completaron una consulta', trial.verified ? percentage(trial.consultations_completed / trial.verified) : '-'],
    ],
  } : null;
  const landing = stats.landing;
  const landingDaily = landing ? landingChartDays(landing, stats.daily) : [];
  const landingTables: Table[] = landing ? [
    {
      title: 'Del landing a la primera consulta',
      headings: ['Etapa', 'Sesiones', '% de las llegadas medidas'],
      widths: [.59, .16, .25],
      rows: landingFunnel(landing).map((row, index) => [
        row.label, index === 0 || landing.since ? number(row.count) : '—', landing.measuredSessions ? percentage(row.count / landing.measuredSessions) : '—',
      ]),
    },
    {
      title: 'Acciones en el landing',
      headings: ['Acción', 'Sesiones', 'Clics'],
      widths: [.66, .17, .17],
      rows: landingChannels(landing).map(row => [row.label, number(row.sessions), number(row.clicks)]),
    },
    {
      title: 'Datos por día del landing actual',
      headings: ['Fecha', ...dailyLines(landingDaily, true).map(series => series.label)],
      widths: [.22, .26, .26, .26],
      rows: landingDaily.map(day => [day.day, ...dailyLines(landingDaily, true).map(series => day[series.key] == null ? '—' : number(day[series.key]!))]),
    },
    ...landingActivityTables(landing),
  ] : [];
  const totals = meta ? summarizeMetaAds(meta) : null;
  const metaTable: Table | null = meta && totals ? {
    title: `Meta Ads · Periodo del CSV ${meta.start} a ${meta.end}`,
    headings: ['Anuncio', 'Impresiones', 'Alcance', 'Clics de enlace', 'Gasto', 'Costo por clic'],
    widths: [.32, .14, .12, .15, .13, .14],
    rows: [
      ['Total', number(totals.impressions), '—', number(totals.linkClicks), pesos(totals.spent),
        totals.costPerClick == null ? '—' : pesos(totals.costPerClick)],
      ...meta.ads.map(ad => [ad.name, number(ad.impressions), ad.reach == null ? '—' : number(ad.reach),
        number(ad.linkClicks), pesos(ad.spent), ad.linkClicks ? pesos(ad.spent / ad.linkClicks) : '—']),
    ],
  } : null;
  const metaNotes = meta && totals ? [
    `Atribución de Meta: ${meta.attribution || 'sin especificar'}.`,
    `CTR de enlace: ${totals.clickRate == null ? '—' : percentage(totals.clickRate)}.`,
    metaReportNote,
  ] : [];
  return { period, sections, tables, trialTable, landingTables, landingDaily, metaTable, metaNotes, since: trackingNote(stats.since) };
}

export function registrationJourneyText(stats: RegistrationStats, generatedAt: Date, meta?: MetaAdsReport | null) {
  const report = reportData(stats, generatedAt, meta);
  const allTables = [
    ...report.landingTables, ...report.tables,
    ...(report.trialTable ? [report.trialTable] : []), ...(report.metaTable ? [report.metaTable] : []),
  ];
  return [
    `Nuthrick · ${reportTitle}`, report.period.label, timezone, `Generado el ${localInstant.format(generatedAt)}`,
    '', 'Resumen del periodo', ...report.sections.map(({ label, value }) => `${label}\t${value}`),
    '', report.since, funnelNote,
    ...(report.landingTables.length ? [stats.landing?.since ? landingConversionNote : landingUnmeasuredNote] : []),
    ...allTables.flatMap(table => [
      '', table.title, table.headings.join('\t'),
      ...table.rows.map(row => row.map(cell => cell.replace(/\s+/g, ' ')).join('\t')),
    ]),
    ...report.metaNotes, '', confidentiality, '',
  ].join('\n');
}

function drawTable(layout: DocumentLayout, table: Table) {
  const { pdf, x, width } = layout;
  const padding = 2.5, size = 8, lineHeight = 3.7, barSpace = table.shares ? 2.5 : 0;
  const widths = table.widths.map(fraction => fraction * width);
  const positions = widths.map((_, index) => x + widths.slice(0, index).reduce((sum, value) => sum + value, 0));
  const wrapped = (row: string[], header = false) => row.map((cell, index) =>
    layout.lines(cell, widths[index] - padding * 2, size, header),
  );
  const rowHeight = (cells: string[][]) => Math.max(...cells.map(cell => cell.length)) * lineHeight + 2;
  const headings = wrapped(table.headings, true);
  const firstHeight = table.rows.length ? rowHeight(wrapped(table.rows[0])) + barSpace : 6;

  layout.section(table.title);
  layout.flushSection(rowHeight(headings) + firstHeight + 1);
  const drawRow = (cells: string[][], height: number, header = false, share: number | null = null) => {
    if (header) {
      pdf.setFillColor(...documentRgb(documentColors.blue));
      pdf.rect(x, layout.y, width, height, 'F');
    }
    cells.forEach((cell, index) => layout.text(cell, positions[index] + padding, layout.y + 3.5, size, header));
    if (share !== null) {
      const y = layout.y + height - 2.2;
      const span = widths[0] - padding * 2;
      pdf.setFillColor(...documentRgb(documentColors.line));
      pdf.rect(x + padding, y, span, .7, 'F');
      if (share > 0) {
        pdf.setFillColor(...documentRgb(documentColors.teal));
        pdf.rect(x + padding, y, span * share, .7, 'F');
      }
    }
    pdf.setLineWidth(.15);
    pdf.setDrawColor(...documentRgb(documentColors.line));
    pdf.line(x, layout.y + height, x + width, layout.y + height);
    layout.y += height;
  };
  drawRow(headings, rowHeight(headings), true);
  table.rows.forEach((row, index) => {
    const cells = wrapped(row);
    const height = rowHeight(cells) + barSpace;
    if (layout.y + height > layout.bottom) {
      layout.newPage();
      layout.section(`${table.title} · continuación`);
      layout.flushSection(rowHeight(headings) + height);
      drawRow(headings, rowHeight(headings), true);
    }
    drawRow(cells, height, false, table.shares?.[index] ?? null);
  });
  if (!table.rows.length) {
    layout.text('Sin datos para el periodo.', x + padding, layout.y + 4, size, false, documentColors.muted);
    layout.y += 6;
  }
  layout.y += 5;
}

function drawDailyChart(layout: DocumentLayout, daily: RegistrationStats['daily'], current = false) {
  if (!daily.length) return;
  const { pdf, x, width } = layout;
  const chartHeight = 47;
  layout.section(current ? 'Actividad del landing actual por día' : 'Actividad por día');
  layout.flushSection(chartHeight + 13);
  const left = x + 13, right = x + width - 2;
  const top = layout.y + 2, bottom = top + chartHeight - 10;
  const lines = dailyLines(daily, current);
  const ceiling = Math.max(1, ...daily.flatMap(day => lines.map(series => day[series.key] ?? 0)));
  const plotX = (index: number) => daily.length === 1 ? (left + right) / 2 : left + index * (right - left) / (daily.length - 1);
  const plotY = (value: number) => bottom - value * (bottom - top) / ceiling;
  for (const tick of new Set([0, Math.round(ceiling / 2), ceiling])) {
    const y = plotY(tick);
    const label = number(tick);
    layout.text(label, x, y + 1, 7, false, documentColors.muted);
    pdf.setDrawColor(...documentRgb(documentColors.line));
    pdf.setLineWidth(.2);
    pdf.line(left, y, right, y);
  }
  for (const series of lines) {
    const color = documentRgb(series.printColor);
    pdf.setDrawColor(...color);
    pdf.setFillColor(...color);
    pdf.setLineWidth(.55);
    daily.forEach((day, index) => {
      const value = day[series.key];
      const previous = daily[index - 1]?.[series.key];
      if (current && value == null) return;
      if (index > 0 && (!current || previous != null)) {
        pdf.line(plotX(index - 1), plotY(previous ?? 0), plotX(index), plotY(value ?? 0));
      } else if (daily.length === 1 || current) {
        pdf.circle(plotX(index), plotY(value ?? 0), .7, 'F');
      }
    });
  }
  for (const index of new Set([0, Math.floor((daily.length - 1) / 2), daily.length - 1])) {
    const date = dayLabel(daily[index].day);
    pdf.setFont(layout.font, 'normal');
    pdf.setFontSize(7);
    const labelX = Math.min(right - pdf.getTextWidth(date), Math.max(left, plotX(index) - pdf.getTextWidth(date) / 2));
    layout.text(date, labelX, bottom + 4, 7, false, documentColors.muted);
  }
  lines.forEach((series, index) => {
    const legendX = x + index * width / lines.length;
    pdf.setFillColor(...documentRgb(series.printColor));
    pdf.circle(legendX + 1.3, bottom + 9, 1, 'F');
    layout.text(layout.lines(series.label, width / lines.length - 7, 7), legendX + 4, bottom + 10, 7);
  });
  layout.y = bottom + 20;
}

export async function buildRegistrationJourneyPdf(stats: RegistrationStats, generatedAt: Date, meta?: MetaAdsReport | null) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({ title: `Nuthrick · ${reportTitle}`, author: 'Nuthrick' });
  const report = reportData(stats, generatedAt, meta);
  const layout = new DocumentLayout(pdf, { fullName: 'Panel administrativo' }, null, {
    title: reportTitle, generatedAt: generatedAt.toISOString(),
  }, true);

  layout.section(reportTitle, `${report.period.label} · ${timezone}`);
  layout.card('Resumen del periodo', report.sections, { columns: 3, tone: 'blue', metrics: true });
  layout.text(report.since, layout.x, layout.y + 2, 8, false, documentColors.muted);
  layout.text(funnelNote, layout.x, layout.y + 7, 8, false, documentColors.muted);
  layout.y += 12;

  const [funnel, plans, clicks, daily] = report.tables;
  drawTable(layout, funnel);
  layout.newPage();
  drawTable(layout, plans);
  drawTable(layout, clicks);
  layout.newPage();
  drawDailyChart(layout, stats.daily);
  drawTable(layout, daily);
  if (report.trialTable) {
    layout.newPage();
    drawTable(layout, report.trialTable);
  }
  if (report.landingTables.length) {
    layout.newPage();
    const [funnel, channels, daily, ...activity] = report.landingTables;
    drawTable(layout, funnel);
    drawTable(layout, channels);
    const note = layout.lines(stats.landing?.since ? landingConversionNote : landingUnmeasuredNote, layout.width, 8);
    layout.text(note, layout.x, layout.y + 2, 8, false, documentColors.muted);
    layout.y += note.length * 4 + 4;
    drawDailyChart(layout, report.landingDaily, true);
    drawTable(layout, daily);
    for (const table of activity) drawTable(layout, table);
  }
  if (report.metaTable) {
    layout.newPage();
    drawTable(layout, report.metaTable);
    for (const note of report.metaNotes) {
      const lines = layout.lines(note, layout.width, 8);
      if (layout.y + lines.length * 4 + 4 > layout.bottom) layout.newPage();
      layout.text(lines, layout.x, layout.y + 2, 8, false, documentColors.muted);
      layout.y += lines.length * 4 + 4;
    }
  }
  drawDocumentFooters(pdf, confidentiality, true);
  return pdf;
}

export async function exportRegistrationJourney(stats: RegistrationStats, format: 'pdf' | 'txt' | 'print', preview: Window | null, meta?: MetaAdsReport | null) {
  const generatedAt = new Date();
  const { filename } = registrationExportPeriod(stats, generatedAt);
  if (format === 'txt') {
    downloadBlob(`${filename}.txt`, new Blob([registrationJourneyText(stats, generatedAt, meta)], { type: 'text/plain;charset=utf-8' }));
    return;
  }

  const pdf = await buildRegistrationJourneyPdf(stats, generatedAt, meta);
  if (format === 'pdf') {
    downloadBlob(`${filename}.pdf`, pdf.output('blob'));
    return;
  }

  if (!preview || preview.closed) throw new Error('print_preview_unavailable');
  pdf.autoPrint();
  const url = URL.createObjectURL(pdf.output('blob'));
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  preview.location.replace(url);
}
