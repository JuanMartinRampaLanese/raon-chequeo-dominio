import Link from "next/link";

export function Cabecera() {
  return (
    <header className="cabecera">
      <div className="contenedor cabecera__interior">
        <a className="saltar" href="#contenido">
          Saltar al contenido
        </a>
        <Link className="marca" href="/" aria-label="RAON, ir al inicio">
          RAON
        </Link>
        <nav aria-label="Navegación principal">
          <Link href="/ejemplo">Ejemplo</Link>
          <Link className="boton boton--chico" href="/#revisar">
            Revisar dominio
          </Link>
        </nav>
      </div>
    </header>
  );
}
