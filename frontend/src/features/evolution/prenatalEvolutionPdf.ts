import { documentColors, documentRgb } from "../../../../supabase/functions/agenda/document-layout";
import type { pdfLayout } from "../../../../supabase/functions/agenda/pdf-layout";
import { gestationalWeekLabel, iomReferenceUrl, maxReferenceGestation } from "@/src/features/consultations/prenatalMeasurements";
import { prenatalTrendLayout, rateStartDay } from "@/src/features/consultations/prenatalChartGeometry";
import {
  formatKg, gainLabels, prenatalCharts, prenatalGainContext, prenatalGaugeScale,
  prenatalTrendObservations, prenatalTrendReference, signedKg, type PrenatalExport,
} from "./prenatalEvolution";
import { formatPatientDate } from "@/src/features/patients/patientUtils";

type Layout = ReturnType<typeof pdfLayout>;
type Gain = NonNullable<PrenatalExport["evolution"]["gain"]>;
type Trend = NonNullable<PrenatalExport["evolution"]["trend"]>;
const green = "#187d50";
const blue = "#215fc4";
const ink = documentColors.ink;
const muted = documentColors.muted;

function drawGain(layout: Layout, gain: Gain) {
  const { pdf, x, width } = layout;
  layout.ensure(60);
  layout.text(prenatalCharts[0].label, x, layout.y + 5, 11, true);
  layout.y += 10;
  const context = prenatalGainContext(gain);
  if (context) {
    layout.text(context, x, layout.y + 3, 9, false, muted);
    layout.y += 4;
  }
  const statusColor = gain.position === "above" || gain.position === "below" ? "#89531b" : green;
  layout.text(signedKg(gain.gain), x, layout.y + 6, 17, true, statusColor);
  layout.y += 10;
  if (gain.range) {
    const { min, max, ratio } = prenatalGaugeScale(gain.gain, gain.range);
    const gaugeWidth = width - 8;
    const start = x + 4;
    const at = (value: number) => start + gaugeWidth * ratio(value);
    const y = layout.y + 3;
    pdf.setFillColor(220, 231, 226);
    pdf.roundedRect(start, y, gaugeWidth, 3, 1.5, 1.5, "F");
    pdf.setFillColor(...documentRgb(green));
    const rangeWidth = at(gain.range[1]) - at(gain.range[0]);
    const radius = Math.min(1.5, rangeWidth / 2);
    pdf.roundedRect(at(gain.range[0]), y, rangeWidth, 3, radius, radius, "F");
    pdf.setDrawColor(...documentRgb(ink));
    pdf.setLineWidth(0.45);
    pdf.line(at(gain.gain), y - 1.5, at(gain.gain), y + 4.5);
    pdf.setFillColor(...documentRgb(ink));
    pdf.circle(at(gain.gain), y + 1.5, 1.65, "F");
    layout.text(formatKg(min), start, y + 8, 8, false, muted);
    const maxLabel = `${formatKg(max)} kg`;
    layout.text(maxLabel, start + gaugeWidth - pdf.getTextWidth(maxLabel), y + 8, 8, false, muted);
    layout.text(`${formatKg(gain.range[0], 2)} a ${formatKg(gain.range[1], 2)} kg · Intervalo orientativo`, x, y + 14, 9, true, green);
    layout.y = y + 16;
  }
  if (gain.position) {
    layout.text(gainLabels[gain.position], x, layout.y + 3, 8.5, true, statusColor);
    layout.y += 5;
  }
  if (gain.notice) {
    layout.text(gain.notice, x, layout.y + 3, 8, false, muted);
    layout.y += 5;
  }
  layout.y += 2;
}

function drawTrend(layout: Layout, trend: Trend, throughTerm: boolean) {
  const { pdf, x, width } = layout;
  const plotWidth = 640;
  const plotHeight = 212;
  const scale = width / plotWidth;
  layout.ensure(86);
  layout.text(prenatalCharts[1].label, x, layout.y + 5, 11, true);
  const top = layout.y + 10;
  const plot = prenatalTrendLayout(prenatalTrendObservations(trend.points, trend.baseline), trend.rate, throughTerm, plotWidth, plotHeight, signedKg);
  const px = (value: number) => x + value * scale;
  const py = (value: number) => top + value * scale;
  const path = (points: Array<[number, number]>, style: "FD" | "S", closed: boolean) => {
    const [firstX, firstY] = points[0];
    const segments = points.slice(1).map(([left, upper], index) => [(left - points[index][0]) * scale, (upper - points[index][1]) * scale]);
    pdf.lines(segments, px(firstX), py(firstY), [1, 1], style, closed);
  };

  layout.text("Ganancia (kg)", x, py(17), 8, false, muted);
  for (const tick of plot.ticks) {
    const y = py(plot.y(tick));
    pdf.setDrawColor(219, 231, 224);
    pdf.setLineWidth(0.18);
    pdf.line(px(plot.left), y, px(plot.right), y);
    layout.text(String(tick), px(plot.left - 10) - pdf.getTextWidth(String(tick)), y + 0.9, 8, false, muted);
  }
  for (const { start, end, from, to } of plot.band) {
    const first = plot.x(start / 7);
    const last = plot.x(end / 7);
    pdf.setDrawColor(...documentRgb(green));
    pdf.setFillColor(222, 241, 229);
    pdf.setLineWidth(0.3);
    if (start < rateStartDay) pdf.setLineDashPattern([1, 1], 0);
    path([[first, plot.y(from[0])], [last, plot.y(to[0])], [last, plot.y(to[1])], [first, plot.y(from[1])]], "FD", true);
    pdf.setLineDashPattern([], 0);
  }
  pdf.setDrawColor(...documentRgb(blue));
  pdf.setLineWidth(0.6);
  if (plot.chartPoints.length > 1) path(plot.chartPoints.map(point => [point.x, point.y]), "S", false);
  pdf.setFillColor(...documentRgb(blue));
  pdf.setDrawColor(255, 255, 255);
  pdf.setLineWidth(0.35);
  for (const point of plot.chartPoints) pdf.circle(px(point.x), py(point.y), point.current ? 1.35 : 1.1, "FD");
  const centered = (value: string, center: number, y: number, size: number, color: string, bold = false) => {
    pdf.setFont(layout.font, bold ? "bold" : "normal");
    pdf.setFontSize(size);
    layout.text(value, center - pdf.getTextWidth(value) / 2, y, size, bold, color);
  };
  for (const label of plot.labels) centered(label.text, px(label.x), py(label.y) + 0.9, 8, ink, true);
  for (const week of plot.weeks) centered(String(week), px(plot.x(week)), py(plot.bottom + 19), 7.4, muted);
  centered("Semanas de gestación", x + width / 2, py(plotHeight) + 1, 8.5, ink, true);

  layout.y = py(plotHeight) + 5;
  layout.text("Evolución de la paciente", x, layout.y, 8, true, blue);
  if (plot.band.length) layout.text("Intervalo orientativo", x + 46, layout.y, 8, true, green);
  layout.y += 4;
  const notes = [
    plot.band.length ? prenatalTrendReference(trend.points[0].days) : null,
    trend.referenceNotice,
    trend.pointNotice,
  ].filter((note): note is string => Boolean(note));
  for (const note of notes) {
    const lines = layout.lines(note, width, 8);
    layout.ensure(lines.length * 4 + 3);
    layout.text(lines, x, layout.y + 2, 8, false, muted);
    layout.y += lines.length * 4;
  }
  layout.y += 3;
}

function drawRecordedWeights(layout: Layout, trend: Trend) {
  const gap = 6;
  const columnWidth = (layout.width - gap) / 2;
  const rows = trend.points.map(point => layout.lines(
    `${gestationalWeekLabel(point.days, point.daysKnown)} · ${formatKg(point.weight, 2)} kg · Ganancia ${signedKg(point.weight - trend.baseline)}${point.date ? ` · ${formatPatientDate(point.date)}` : ""}`,
    columnWidth, 8,
  ));
  for (let index = 0; index < rows.length; index += 2) {
    const row = rows.slice(index, index + 2);
    const height = Math.max(...row.map(lines => lines.length)) * 3.7 + 1;
    const heading = index === 0 || layout.y + height > layout.bottom;
    layout.ensure(height + (heading ? 6 : 0));
    if (heading) {
      layout.text(`Pesos registrados · Peso pregestacional ${formatKg(trend.baseline, 2)} kg`, layout.x, layout.y + 3, 9, true);
      layout.y += 6;
    }
    row.forEach((lines, column) => layout.text(lines, layout.x + column * (columnWidth + gap), layout.y + 2.8, 8, false, muted));
    layout.y += height;
  }
  layout.y += 3;
}

export function drawPrenatalEvolution(layout: Layout, selection?: PrenatalExport, continuePage = false) {
  if (!selection) return;
  const { evolution: { gain, trend }, ids, throughTerm = false } = selection;
  const showGain = gain && ids.includes("prenatal-gain") ? gain : null;
  const showTrend = trend && ids.includes("prenatal-trend") ? trend : null;
  if (!showGain && !showTrend) return;
  if (continuePage) layout.section("Evolución prenatal");
  else layout.topic("Evolución prenatal");
  layout.flushSection(showGain ? 60 : 86);
  if (showGain) drawGain(layout, showGain);
  if (showTrend) drawTrend(layout, showTrend, throughTerm);
  if (showGain?.range || (showTrend?.rate && showTrend.points[0].days < maxReferenceGestation)) {
    layout.ensure(10);
    layout.text("Referencia IOM 2009", layout.x, layout.y + 3, 8, true, green);
    layout.pdf.link(layout.x, layout.y, 29, 4, { url: iomReferenceUrl });
    layout.y += 7;
  }
  if (showTrend) drawRecordedWeights(layout, showTrend);
}
