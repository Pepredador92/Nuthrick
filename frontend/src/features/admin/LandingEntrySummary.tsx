import {
  landingActivityTables, landingChannels, landingConversionNote, landingFunnel, landingUnmeasuredNote, localInstant, number, percentage, type LandingEntryMetrics,
} from './registrationJourneyMetrics';

export function LandingEntrySummary({ landing }: { landing: LandingEntryMetrics | undefined }) {
  if (!landing) {
    return <p className="admin-note">Las acciones del landing actual todavía no están disponibles. Puedes consultar el historial de registro abajo.</p>;
  }
  const { activatedSessions, measuredSessions, registrationSessions } = landing;
  const rate = registrationSessions ? percentage(activatedSessions / registrationSessions) : '—';
  const funnel = landingFunnel(landing);

  return <>
    <dl className="journey-kpis">
      <div><dt>Sesiones en el landing</dt><dd>{number(landing.landingSessions)}</dd></div>
      <div><dt>Iniciaron el registro</dt><dd>{landing.since ? number(registrationSessions) : '—'}</dd></div>
      <div><dt>Activaron su acceso gratuito</dt><dd>{landing.since ? number(activatedSessions) : '—'}</dd></div>
      <div><dt>De inicio a acceso gratuito</dt><dd>{rate}</dd></div>
    </dl>
      <div className="journey-current-breakdown">
        <section aria-label="Recorrido del landing actual">
          <h4>Recorrido hasta el primer uso</h4>
          <ol className="journey-funnel">
            {funnel.map(({ label, count }, index) => {
              const known = index === 0 || Boolean(landing.since);
              const share = measuredSessions ? count / measuredSessions : index === 0 && count > 0 ? 1 : 0;
              return <li key={label}>
                <div className="journey-bar-heading"><strong>{label}</strong><span>{known ? number(count) : '—'}{known && measuredSessions > 0 && ` · ${percentage(share)}`}</span></div>
                <div className="journey-track" aria-hidden="true"><i style={{ width: `${100 * share}%` }} /></div>
              </li>;
            })}
          </ol>
        </section>
        <section aria-label="Acciones del landing actual">
          <h4>Acciones en el landing</h4>
          <div className="journey-table-wrap"><table>
            <thead><tr><th scope="col">Acción</th><th scope="col">Sesiones</th><th scope="col">Clics</th></tr></thead>
            <tbody>{landingChannels(landing).map(action => <tr key={action.kind}>
              <th scope="row">{action.label}</th><td>{number(action.sessions)}</td><td>{number(action.clicks)}</td>
            </tr>)}</tbody>
          </table></div>
        </section>
      </div>
      <p className="admin-note">{landing.since
        ? `Primera acción medida el ${localInstant.format(new Date(landing.since))} · ${landingConversionNote}`
        : landingUnmeasuredNote}</p>
      <div className="journey-current-breakdown">{landingActivityTables(landing).map(table => <section key={table.title}>
        <h4>{table.title}</h4><div className="journey-table-wrap"><table>
          <thead><tr>{table.headings.map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{table.rows.map(([label,value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
        </table></div>
      </section>)}</div>
      {landing.interests && <p className="admin-note">Cada caso cuenta al elegirlo o avanzar. Una sesión puede explorar varios contenidos. Las altas incluyen registros sin atribución y excluyen las cuentas migradas. Las compras cuentan el primer pago de cada tipo, sin renovaciones.</p>}
  </>;
}
