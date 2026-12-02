export function FormularioDominio({
  valorInicial = "",
  mensaje,
  compacto = false,
}: {
  valorInicial?: string;
  mensaje?: string;
  compacto?: boolean;
}) {
  return (
    <form
      id={compacto ? undefined : "revisar"}
      className={compacto ? "formulario formulario--compacto" : "formulario"}
      method="get"
      action="/d"
    >
      <label htmlFor={compacto ? "dominio-otro" : "dominio"}>
        Escribí tu dominio o tu mail
      </label>
      <div className="formulario__fila">
        <input
          id={compacto ? "dominio-otro" : "dominio"}
          name="dominio"
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="tuempresa.com.uy"
          defaultValue={valorInicial}
          aria-describedby={mensaje ? "error-dominio" : undefined}
          aria-invalid={mensaje ? true : undefined}
        />
        <button className="boton" type="submit">
          Revisar mi dominio
        </button>
      </div>
      {mensaje ? (
        <p className="mensaje-error" id="error-dominio" role="alert">
          {mensaje}
        </p>
      ) : null}
    </form>
  );
}
