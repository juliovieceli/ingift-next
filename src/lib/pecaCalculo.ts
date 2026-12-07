import type { ConfigOperacional } from '@/lib/calculadora'
import type { ImpressoraConfiguracao } from '@/tipos/database'

/**
 * Compara (com tolerância a arredondamento) os valores de uma impressora
 * cadastrada com a configuração de um item, para reselecionar no formulário
 * qual impressora foi usada — o item guarda só o snapshot numérico.
 */
export function impressoraCombinaConfig(
  imp: ImpressoraConfiguracao,
  config: ConfigOperacional,
  tolerancia = 0.0001,
): boolean {
  const aprox = (a: number, b: number) => Math.abs(Number(a) - b) < tolerancia
  return (
    aprox(imp.consumoKwh, config.consumoKwh) &&
    aprox(imp.precoKwh, config.precoKwh) &&
    aprox(imp.valorMaquina, config.valorMaquina) &&
    aprox(imp.vidaUtilHoras, config.vidaUtilHoras) &&
    aprox(imp.margemMultiplicador, config.margemMultiplicador) &&
    aprox(imp.taxaFalha, config.taxaFalha) &&
    aprox(imp.taxaMarketplace, config.taxaMarketplace)
  )
}
