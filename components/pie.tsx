import Link from "next/link";

export function Pie() {
  return (
    <footer className="pie">
      <div className="contenedor pie__interior">
        <div>
          <p className="marca">RAON</p>
          <p>Automatización, IA y ciberseguridad para pymes.</p>
        </div>
        <nav aria-label="Enlaces del pie">
          <Link href="/">Inicio</Link>
          <Link href="/ejemplo">Ejemplo</Link>
        </nav>
        <p className="pie__legal">
          Revisión pasiva de información pública. No reemplaza una auditoría.
        </p>
      </div>
    </footer>
  );
}
