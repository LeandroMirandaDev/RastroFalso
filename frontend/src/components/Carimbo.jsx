import { VEREDITOS } from "../rotulos";

// Elemento-assinatura: o veredito aparece como um carimbo postal.
export default function Carimbo({ veredito, tamanho = "grande" }) {
  const v = VEREDITOS[veredito];
  return (
    <div className={`carimbo carimbo--${v.classe} carimbo--${tamanho}`} role="img" aria-label={`Veredito: ${v.texto}`}>
      <i className={v.icone} aria-hidden="true" />
      <span>{v.carimbo}</span>
    </div>
  );
}
