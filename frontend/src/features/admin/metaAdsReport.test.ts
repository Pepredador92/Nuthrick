import { describe, expect, it } from 'vitest';
import { parseMetaAdsCsv, readSavedMetaAdsReport, saveMetaAdsReport, summarizeMetaAds } from './metaAdsReport';
import { registrationJourneyText } from './exportRegistrationJourney';
import { landingChartDays, type RegistrationStats } from './registrationJourneyMetrics';

const headers = 'Nombre del anuncio,Nombre del conjunto de anuncios,Inicio del informe,Fin del informe,Configuración de atribución,Indicador de resultado,Resultados,Impresiones,Alcance,Monto gastado (MXN)';
const row = '"Video, toma ""A""",Conjunto,2026-11-08,2026-12-07,7 días tras clic,actions:link_click,9,50,41,13.5';
const second = 'Imagen,Conjunto,2026-11-08,2026-12-07,1 día tras clic,actions:link_click,1,50,44,1.5';

describe('reporte de anuncios de Meta', () => {
  it('lee encabezados en otro orden, BOM, CRLF y comillas, y calcula tasas ponderadas', () => {
    const report = parseMetaAdsCsv('\uFEFF' + [headers, row, second, ''].join('\r\n'));
    expect(report.ads[0].name).toBe('Video, toma "A"');
    expect(report.attribution).toBe('Varía por anuncio');
    expect(summarizeMetaAds(report)).toEqual({ impressions: 100, linkClicks: 10, spent: 15, clickRate: 0.1, costPerClick: 1.5 });
  });

  it('rechaza resultados de otro tipo, desgloses y periodos mezclados', () => {
    const withRows = (...rows: string[]) => [headers, ...rows].join('\n');
    expect(() => parseMetaAdsCsv(withRows(row.replace('actions:link_click', 'actions:landing_page_view')))).toThrow('indicador');
    expect(() => parseMetaAdsCsv(withRows(row, row))).toThrow('repite');
    expect(() => parseMetaAdsCsv(withRows(row, second.replace('2026-12-07', '2026-12-06')))).toThrow('mismo periodo');
  });

  it('exporta canales del landing y el CSV como periodos distintos', () => {
    const stats: RegistrationStats = {
      days: 7, since: null, landingVisits: 1, confirmed: 0, trials: 0, sessionPage: 1, totalJourneys: 1,
      funnel: [], clicks: [], plans: [], daily: [], recent: [],
      landing: {
        since: '2026-12-08T18:00:00Z', landingSessions: 1, measuredSessions: 1, registrationSessions: 1,
        activatedSessions: 1, firstConsultationSessions: 0,
        interests: { video: 3, energy: 2 }, adoption: { profiles: 1 }, purchases: { expansions: 1 },
        channels: [{ kind: 'landing_google_click', sessions: 1, clicks: 2 }], daily: [],
      },
    };
    const text = registrationJourneyText(stats, new Date('2026-12-08T18:00:00Z'), parseMetaAdsCsv([headers, row].join('\n')));
    expect(text).toContain('Continuar con Google\t1\t2');
    expect(text).toContain('Registrarte con correo\t0\t0');
    expect(text).toContain('Reprodujeron el video\t3');
    expect(text).toContain('Caso de cansancio\t2');
    expect(text).toContain('Completaron su perfil\t1');
    expect(text).toContain('Primera Expansión pagada\t1');
    expect(text).toContain('Meta Ads · Periodo del CSV 2026-11-08 a 2026-12-07');
    expect(text).toContain('Los clics de Meta no equivalen a sesiones');
  });
});

it('muestra tráfico existente sin rellenar etapas que todavía no tienen medición', () => {
  const landing = {
    since: null, landingSessions: 30, measuredSessions: 0, registrationSessions: 0,
    activatedSessions: 0, firstConsultationSessions: 0, channels: [], daily: [],
  };
  const daily = [
    { day: '2026-12-07', landing: 12, landingSessions: 10, starts: 4, registered: 2, plans: 1 },
    { day: '2026-12-08', landing: 21, landingSessions: 20, starts: 6, registered: 2, plans: 1 },
  ];
  expect(landingChartDays(landing, daily).map(day => [day.landingSessions, day.starts, day.registered]))
    .toEqual([[10, undefined, undefined], [20, undefined, undefined]]);
  const text = registrationJourneyText({
    landing, daily, days: 7, since: null, landingVisits: 33, confirmed: 0, trials: 0,
    sessionPage: 1, totalJourneys: 30, funnel: [], clicks: [], plans: [], recent: [],
  }, new Date('2026-12-08T18:00:00Z'));
  expect(text).toContain('Llegaron al landing\t30\t—');
  expect(text).toContain('Continuar con Google\t0\t0');
  expect(text).toContain('2026-12-08\t20\t—\t—');
});

it('recupera el último informe de la cuenta y lo elimina al limpiar', () => {
  const oldReport = parseMetaAdsCsv([headers, row].join('\n'));
  const latestReport = parseMetaAdsCsv([headers, second].join('\n'));
  saveMetaAdsReport('qa-admin', oldReport);
  expect(readSavedMetaAdsReport('qa-admin')).toEqual(oldReport);
  expect(readSavedMetaAdsReport('another-admin')).toBeNull();
  saveMetaAdsReport('qa-admin', latestReport);
  expect(readSavedMetaAdsReport('qa-admin')).toEqual(latestReport);
  saveMetaAdsReport('qa-admin', null);
  expect(readSavedMetaAdsReport('qa-admin')).toBeNull();
});
