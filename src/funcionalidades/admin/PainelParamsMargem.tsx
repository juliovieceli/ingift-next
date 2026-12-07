import { useQuery } from '@tanstack/react-query'
import { Input } from '@/componentes/ui/Input'
import { configuracoesApi } from '@/lib/api'
import { formatarMoeda, formatarPercentual, type ParamsMargemItem } from '@/lib/calculadora'
import type { TaxaGatewayPagamento } from '@/tipos/database'

interface Props {
  params: ParamsMargemItem
  onChange: (params: ParamsMargemItem) => void
  custoProducao?: number
  custoAposFalha?: number
  precoComMargem?: number
  precoAntesTaxa?: number
  taxaGatewayValor?: number
  lucroEfetivo?: number
  margemEfetiva?: number
  precoFinal?: number
}

export function PainelParamsMargem({
  params,
  onChange,
  custoProducao,
  custoAposFalha,
  precoComMargem,
  precoAntesTaxa,
  taxaGatewayValor,
  lucroEfetivo,
  margemEfetiva,
  precoFinal,
}: Props) {
  const taxas = useQuery({
    queryKey: ['taxas-gateway'],
    queryFn: () => configuracoesApi.listarTaxasGateway() as Promise<TaxaGatewayPagamento[]>,
  })

  const set = (campo: keyof ParamsMargemItem, valor: number) =>
    onChange({ ...params, [campo]: valor })

  const ativas = (taxas.data ?? []).filter((t) => t.ativo)

  const aplicarTaxa = (t: TaxaGatewayPagamento) => {
    onChange({
      ...params,
      taxaGatewayPercentual: Number(t.percentual),
      taxaGatewayFixa: Number(t.taxaFixa),
    })
  }

  const selecionada =
    ativas.find(
      (t) =>
        Math.abs(Number(t.percentual) - params.taxaGatewayPercentual) < 1e-9 &&
        Math.abs(Number(t.taxaFixa) - params.taxaGatewayFixa) < 1e-9,
    ) ?? null

  return (
    <div className="space-y-3 rounded-xl border border-[var(--borda)] p-4">
      <p className="text-xs font-medium uppercase tracking-wider text-[var(--texto-muted)]">
        Margem e preço do item
      </p>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <Input
          rotulo="Taxa falha"
          type="number"
          step="0.01"
          value={params.taxaFalha}
          onChange={(e) => set('taxaFalha', +e.target.value)}
        />
        <Input
          rotulo="Margem (×)"
          type="number"
          step="0.1"
          value={params.margemMultiplicador}
          onChange={(e) => set('margemMultiplicador', +e.target.value)}
        />
        <Input
          rotulo="Marketplace"
          type="number"
          step="0.01"
          value={params.taxaMarketplace}
          onChange={(e) => set('taxaMarketplace', +e.target.value)}
        />
        <Input
          rotulo="Adicional (R$)"
          type="number"
          step="0.01"
          value={params.adicional}
          onChange={(e) => set('adicional', +e.target.value)}
        />
        <Input
          rotulo="Desconto (R$)"
          type="number"
          step="0.01"
          value={params.desconto}
          onChange={(e) => set('desconto', +e.target.value)}
        />
      </div>

      <div className="space-y-2 rounded-lg border border-[var(--borda)] bg-[var(--superficie-elevada)]/40 p-3">
        <p className="text-xs font-medium uppercase tracking-wider text-[var(--texto-muted)]">
          Gateway presencial
        </p>
        {ativas.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Método</span>
            <select
              value={selecionada?.id ?? ''}
              onChange={(e) => {
                const t = ativas.find((x) => x.id === e.target.value)
                if (t) aplicarTaxa(t)
              }}
              className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            >
              <option value="">Personalizado</option>
              {ativas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome} ({(Number(t.percentual) * 100).toFixed(2)}%
                  {Number(t.taxaFixa) > 0 ? ` + ${formatarMoeda(Number(t.taxaFixa))}` : ''})
                  {t.padraoPresencial ? ' · padrão' : ''}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Input
            rotulo="Gateway %"
            type="number"
            step="0.0001"
            value={params.taxaGatewayPercentual}
            onChange={(e) => set('taxaGatewayPercentual', +e.target.value)}
          />
          <Input
            rotulo="Gateway fixa (R$)"
            type="number"
            step="0.01"
            value={params.taxaGatewayFixa}
            onChange={(e) => set('taxaGatewayFixa', +e.target.value)}
          />
        </div>
      </div>

      {precoFinal != null && (
        <div className="space-y-2 border-t border-[var(--borda)] pt-3 text-sm">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {custoProducao != null && (
              <div>
                <p className="text-xs text-[var(--texto-muted)]">Custo produção</p>
                <p className="font-medium">{formatarMoeda(custoProducao)}</p>
              </div>
            )}
            {custoAposFalha != null && (
              <div>
                <p className="text-xs text-[var(--texto-muted)]">Após falha</p>
                <p className="font-medium">{formatarMoeda(custoAposFalha)}</p>
              </div>
            )}
            {precoComMargem != null && (
              <div>
                <p className="text-xs text-[var(--texto-muted)]">Com margem</p>
                <p className="font-medium">{formatarMoeda(precoComMargem)}</p>
              </div>
            )}
            {precoAntesTaxa != null && (
              <div>
                <p className="text-xs text-[var(--texto-muted)]">Líquido (loja/Shopee)</p>
                <p className="font-medium">{formatarMoeda(precoAntesTaxa)}</p>
              </div>
            )}
            {taxaGatewayValor != null && (
              <div>
                <p className="text-xs text-[var(--texto-muted)]">Taxa gateway</p>
                <p className="font-medium text-alerta">{formatarMoeda(taxaGatewayValor)}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-[var(--texto-muted)]">Preço final presencial</p>
              <p className="font-bold text-secondary-600">{formatarMoeda(precoFinal)}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--texto-muted)]">Lucro efetivo</p>
              <p className="font-semibold text-sucesso">{formatarMoeda(lucroEfetivo ?? 0)}</p>
            </div>
            <div>
              <p className="text-xs text-[var(--texto-muted)]">Margem efetiva</p>
              <p className="font-semibold">{formatarPercentual(margemEfetiva ?? 0)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
