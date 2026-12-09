import { describe, expect, it } from 'vitest';
import { parseMetaAdsCsv, summarizeMetaAds } from './metaAdsReport';
import { registrationJourneyText } from './exportRegistrationJourney';
import type { RegistrationStats } from './registrationJourneyMetrics';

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
        channels: [{ kind: 'landing_google_click', sessions: 1, clicks: 2 }], daily: [],
      },
    };
    const text = registrationJourneyText(stats, new Date('2026-12-08T18:00:00Z'), parseMetaAdsCsv([headers, row].join('\n')));
    expect(text).toContain('Continuar con Google\t1\t2');
    expect(text).toContain('Registrarte con correo\t0\t0');
    expect(text).toContain('Meta Ads · Periodo del CSV 2026-11-08 a 2026-12-07');
    expect(text).toContain('Los clics de Meta no equivalen a sesiones');
  });
});
