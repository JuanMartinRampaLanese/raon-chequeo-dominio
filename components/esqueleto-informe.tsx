export function EsqueletoInforme({ dominio }: { dominio: string }) {
  return (
    <section className="informe-cargando" aria-live="polite" aria-busy="true">
      <div className="contenedor">
        <p className="sobretitulo">Chequeo en curso</p>
        <h1>Revisando el correo y la web de {dominio}…</h1>
        <div className="esqueleto-tira" aria-hidden="true">
          {Array.from({ length: 7 }, (_, indice) => (
            <span key={indice} />
          ))}
        </div>
        <div className="esqueleto-lineas" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </section>
  );
}
