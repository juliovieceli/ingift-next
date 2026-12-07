import { useState } from 'react'

/**
 * Roda `aplicar` durante o render quando algum item de `deps` muda
 * (comparação com Object.is), no lugar de um effect que chama setState.
 * Não dispara na montagem: o estado inicial precisa refletir as props atuais.
 */
export function useAoMudar(deps: readonly unknown[], aplicar: () => void) {
  const [visto, setVisto] = useState(deps)
  const mudou = visto.length !== deps.length || visto.some((item, i) => !Object.is(item, deps[i]))
  if (mudou) {
    setVisto(deps)
    aplicar()
  }
}
