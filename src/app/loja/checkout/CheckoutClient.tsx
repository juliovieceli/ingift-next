'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { formatarMoeda } from '@/lib/calculadora'
import { lojaApi, type FreteOpcao } from '@/lib/api'
import { urlLogin } from '@/lib/urlLogin'

const CAMPOS_ENDERECO = [
  { key: 'cep', label: 'CEP' },
  { key: 'logradouro', label: 'Logradouro' },
  { key: 'numero', label: 'Número' },
  { key: 'complemento', label: 'Complemento' },
  { key: 'bairro', label: 'Bairro' },
  { key: 'cidade', label: 'Cidade' },
  { key: 'uf', label: 'UF' },
] as const

type Etapa = 'endereco' | 'frete' | 'pagamento'

export default function CheckoutClient() {
  const router = useRouter()
  const params = useSearchParams()
  const [etapa, setEtapa] = useState<Etapa>('endereco')
  const [endereco, setEndereco] = useState<Record<string, string>>({})
  const [documento, setDocumento] = useState('')
  const [telefone, setTelefone] = useState('')
  const [salvarEndereco, setSalvarEndereco] = useState(true)
  const [opcoesFrete, setOpcoesFrete] = useState<FreteOpcao[]>([])
  const [freteSelecionado, setFreteSelecionado] = useState<FreteOpcao | null>(null)
  const [subtotal, setSubtotal] = useState(0)
  const [erroForm, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const mensagemCancelado =
    params.get('cancelado') === '1' ? 'Pagamento cancelado. Você pode tentar novamente.' : ''
  const erro = erroForm ?? mensagemCancelado

  useEffect(() => {
    let cancelado = false
    lojaApi.carrinho(true).then((data) => {
      if (cancelado) return
      const d = data as { subtotal?: number }
      setSubtotal(Number(d.subtotal ?? 0))
    })
    return () => {
      cancelado = true
    }
  }, [params])

  useEffect(() => {
    async function carregarPerfil() {
      try {
        const res = await fetch('/api/conta/perfil')
        if (!res.ok) return
        const json = await res.json()
        const data = json.data ?? json
        if (data.enderecoEntrega && typeof data.enderecoEntrega === 'object') {
          setEndereco(data.enderecoEntrega as Record<string, string>)
        }
        if (data.documento) setDocumento(data.documento)
        if (data.telefone) setTelefone(data.telefone)
      } catch {
        // perfil opcional no primeiro acesso
      }
    }
    carregarPerfil()
  }, [])

  async function avancarEndereco(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (!documento.trim() || !telefone.trim()) {
      setErro('CPF/CNPJ e telefone são obrigatórios')
      return
    }
    if (!endereco.cep?.trim()) {
      setErro('Informe o CEP')
      return
    }
    setCarregando(true)
    try {
      const { opcoes } = await lojaApi.cotarFrete(endereco.cep)
      setOpcoesFrete(opcoes)
      setFreteSelecionado(opcoes[0] ?? null)
      setEtapa('frete')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao cotar frete')
    } finally {
      setCarregando(false)
    }
  }

  async function finalizarPagamento(e: React.FormEvent) {
    e.preventDefault()
    if (!freteSelecionado) {
      setErro('Selecione uma opção de frete')
      return
    }
    setCarregando(true)
    setErro('')
    try {
      const { url } = await lojaApi.checkout({
        enderecoEntrega: endereco,
        salvarEndereco,
        documento: documento.trim(),
        telefone: telefone.trim(),
        freteSelecionado,
        metodoPagamento: 'cartao_credito',
      })
      if (url) window.location.href = url
      else setErro('Não foi possível iniciar o pagamento')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro no checkout')
      if (String(err).includes('401')) router.push(urlLogin({ redirect: '/loja/checkout' }))
    } finally {
      setCarregando(false)
    }
  }

  const total = subtotal + Number(freteSelecionado?.price ?? 0)

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-bold">Checkout — InGift</h1>
      <p className="mt-1 text-sm text-[var(--texto-secundario)]">
        Etapa {etapa === 'endereco' ? '1' : etapa === 'frete' ? '2' : '3'} de 3
      </p>

      {etapa === 'endereco' && (
        <form onSubmit={avancarEndereco} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm">CPF/CNPJ</span>
            <input
              required
              className="mt-1 w-full rounded border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
              value={documento}
              onChange={(e) => setDocumento(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="text-sm">Telefone</span>
            <input
              required
              className="mt-1 w-full rounded border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </label>
          {CAMPOS_ENDERECO.map(({ key, label }) => (
            <label key={key} className="block">
              <span className="text-sm">{label}</span>
              <input
                required={key !== 'complemento'}
                className="mt-1 w-full rounded border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
                value={endereco[key] ?? ''}
                onChange={(e) => setEndereco((p) => ({ ...p, [key]: e.target.value }))}
              />
            </label>
          ))}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={salvarEndereco}
              onChange={(e) => setSalvarEndereco(e.target.checked)}
            />
            Salvar como meu endereço padrão
          </label>
          {erro && <p className="text-sm text-[var(--erro)]">{erro}</p>}
          <button
            type="submit"
            disabled={carregando}
            className="w-full rounded-lg bg-[var(--primaria)] py-3 font-medium text-[var(--primaria-fg)] disabled:opacity-50"
          >
            {carregando ? 'Calculando frete…' : 'Continuar para frete'}
          </button>
        </form>
      )}

      {etapa === 'frete' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setEtapa('pagamento')
          }}
          className="mt-6 space-y-4"
        >
          <p className="text-sm text-[var(--texto-muted)]">Subtotal: {formatarMoeda(subtotal)}</p>
          <fieldset className="space-y-2">
            {opcoesFrete.map((o) => (
              <label
                key={o.id}
                className="flex cursor-pointer items-center justify-between rounded border border-[var(--borda)] p-3"
              >
                <span>
                  <input
                    type="radio"
                    name="frete"
                    checked={freteSelecionado?.id === o.id}
                    onChange={() => setFreteSelecionado(o)}
                    className="mr-2"
                  />
                  {o.company} — {o.name}
                  <span className="block text-xs text-[var(--texto-muted)]">
                    {o.delivery_time} dia(s) úteis
                  </span>
                </span>
                <span className="font-medium">{formatarMoeda(o.price)}</span>
              </label>
            ))}
          </fieldset>
          {opcoesFrete.length === 0 && (
            <p className="text-sm text-[var(--erro)]">Nenhuma opção de frete disponível.</p>
          )}
          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded border py-2" onClick={() => setEtapa('endereco')}>
              Voltar
            </button>
            <button
              type="submit"
              disabled={!freteSelecionado}
              className="flex-1 rounded-lg bg-[var(--primaria)] py-2 text-[var(--primaria-fg)] disabled:opacity-50"
            >
              Continuar
            </button>
          </div>
        </form>
      )}

      {etapa === 'pagamento' && freteSelecionado && (
        <form onSubmit={finalizarPagamento} className="mt-6 space-y-4">
          <div className="rounded border border-[var(--borda)] p-4 text-sm">
            <p>Subtotal: {formatarMoeda(subtotal)}</p>
            <p>Frete ({freteSelecionado.company}): {formatarMoeda(freteSelecionado.price)}</p>
            <p className="mt-2 text-lg font-semibold">Total: {formatarMoeda(total)}</p>
          </div>
          <label className="flex items-center gap-2 rounded border border-[var(--borda)] p-3">
            <input type="radio" name="pagamento" defaultChecked />
            Cartão de crédito (Stripe)
          </label>
          {erro && <p className="text-sm text-[var(--erro)]">{erro}</p>}
          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded border py-2" onClick={() => setEtapa('frete')}>
              Voltar
            </button>
            <button
              type="submit"
              disabled={carregando}
              className="flex-1 rounded-lg bg-[var(--primaria)] py-2 font-medium text-[var(--primaria-fg)] disabled:opacity-50"
            >
              {carregando ? 'Redirecionando…' : 'Pagar'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
