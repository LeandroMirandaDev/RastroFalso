import { useCallback, useEffect, useState } from "react";

export function useDados(carregar, dependencias = []) {
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const recarregar = useCallback(() => {
    setCarregando(true);
    setErro(null);
    carregar()
      .then(setDados)
      .catch((e) => setErro(e.message))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);

  useEffect(recarregar, [recarregar]);
  return { dados, erro, carregando, recarregar };
}
