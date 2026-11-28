import { GRAVIDADES, VEREDITOS } from "../rotulos";

export function SeloGravidade({ gravidade }) {
  const g = GRAVIDADES[gravidade];
  return (
    <span className={`selo selo--${g.classe}`}>
      <i className={g.icone} aria-hidden="true" />
      {g.texto}
    </span>
  );
}

export function SeloVeredito({ veredito }) {
  const v = VEREDITOS[veredito];
  return (
    <span className={`selo selo--${v.classe}`}>
      <i className={v.icone} aria-hidden="true" />
      {v.texto}
    </span>
  );
}
