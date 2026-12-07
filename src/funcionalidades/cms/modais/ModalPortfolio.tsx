'use client'

import { useEffect, useMemo, useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation, useQuery } from '@tanstack/react-query'
import { cmsApi, configuracoesApi, coresApi, modelosApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { CampoImagensCms, removerImagensCms } from '@/componentes/ui/CampoImagensCms'
import { Checkbox } from '@/componentes/ui/Checkbox'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { RodapeModal } from '@/componentes/ui/RodapeModal'
import { useConfirmacao } from '@/hooks/useConfirmacao'
import {
  calcularItemPeca,
  configSnapshotDeConfig,
  formatarMoeda,
} from '@/lib/calculadora'
import { grossUpGateway } from '@/lib/pagamento/taxasGateway'
import { modeloParaPeca, type ModeloPecaComComposicao } from '@/lib/modeloPeca'
import type { PortfolioItem, TaxaGatewayPagamento } from '@/tipos/database'

interface Props {
  aberto: boolean
  item: PortfolioItem | null
  onFechar: () => void
  onSalvo: () => void
}

type SkuForm = {
  id?: string
  rotulo: string
  corId: string
  estoque: number
  precoVenda: string
  ativo: boolean
  exigeTexto: boolean
  ordem: number
}

type ModeloLinha = { modeloId: string; quantidade: number }

type EixoTipo = 'cor' | 'tamanho' | 'texto'

type EixoForm = {
  key: string
  tipo: EixoTipo
  rotulo: string
  corIds: string[]
  /** Valores separados por vírgula (tamanho/texto) */
  valoresTexto: string
  exigeTextoLivre: boolean
}

type OpcaoEixo = { rotulo: string; corId: string; exigeTexto: boolean }

function parseValores(texto: string): string[] {
  return texto
    .split(/[,;\n]/)
    .map((v) => v.trim())
    .filter(Boolean)
}

function opcoesDoEixo(
  eixo: EixoForm,
  cores: { id: string; nome: string }[],
): OpcaoEixo[] {
  if (eixo.tipo === 'cor') {
    return eixo.corIds.map((id) => ({
      rotulo: cores.find((c) => c.id === id)?.nome ?? id,
      corId: id,
      exigeTexto: false,
    }))
  }
  return parseValores(eixo.valoresTexto).map((v) => ({
    rotulo: v,
    corId: '',
    exigeTexto: eixo.tipo === 'texto' && eixo.exigeTextoLivre,
  }))
}

function gerarSkusCartesianos(
  eixos: EixoForm[],
  cores: { id: string; nome: string }[],
): SkuForm[] {
  const listas = eixos
    .map((e) => opcoesDoEixo(e, cores))
    .filter((l) => l.length > 0)
  if (listas.length === 0) return []

  let combos: OpcaoEixo[][] = [[]]
  for (const lista of listas) {
    combos = combos.flatMap((prefix) => lista.map((item) => [...prefix, item]))
  }

  return combos.map((parts, i) => ({
    rotulo: parts.map((p) => p.rotulo).join(' / '),
    corId: parts.find((p) => p.corId)?.corId ?? '',
    estoque: 0,
    precoVenda: '',
    ativo: true,
    exigeTexto: parts.some((p) => p.exigeTexto),
    ordem: i,
  }))
}

function eixoVazio(tipo: EixoTipo): EixoForm {
  const rotulos: Record<EixoTipo, string> = {
    cor: 'Cor',
    tamanho: 'Tamanho',
    texto: 'Texto',
  }
  return {
    key: `${tipo}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    tipo,
    rotulo: rotulos[tipo],
    corIds: [],
    valoresTexto: tipo === 'tamanho' ? 'P, M, G' : tipo === 'texto' ? 'Com texto, Sem texto' : '',
    exigeTextoLivre: tipo === 'texto',
  }
}

function valoresIniciais(item: PortfolioItem | null) {
  if (item) {
    return {
      titulo: item.titulo,
      descricao: item.descricao ?? '',
      urlsImagem: item.urlsImagem,
      ordem: item.ordem,
      publicado: item.publicado,
      destaque: Boolean(item.destaque),
      preco: Number(item.preco ?? 0),
      precoModelo: Number((item as PortfolioItem & { precoModelo?: number }).precoModelo ?? item.preco ?? 0),
      pesoG: Number(item.pesoG ?? 0),
      disponivelVenda: Boolean(item.disponivelVenda),
    }
  }
  return {
    titulo: '',
    descricao: '',
    urlsImagem: [] as string[],
    ordem: 99,
    publicado: false,
    destaque: false,
    preco: 0,
    precoModelo: 0,
    pesoG: 0,
    disponivelVenda: false,
  }
}

function FormularioProduto({
  item,
  onFechar,
  onSalvo,
}: {
  item: PortfolioItem | null
  onFechar: () => void
  onSalvo: () => void
}) {
  const init = valoresIniciais(item)
  const [titulo, setTitulo] = useState(init.titulo)
  const [descricao, setDescricao] = useState(init.descricao)
  const [urlsImagem, setUrlsImagem] = useState(init.urlsImagem)
  const [ordem, setOrdem] = useState(init.ordem)
  const [publicado, setPublicado] = useState(init.publicado)
  const [destaque, setDestaque] = useState(init.destaque)
  const [preco, setPreco] = useState(init.preco)
  const [precoModelo, setPrecoModelo] = useState(init.precoModelo)
  const [pesoG, setPesoG] = useState(init.pesoG)
  const [disponivelVenda, setDisponivelVenda] = useState(init.disponivelVenda)
  const [modelosLinha, setModelosLinha] = useState<ModeloLinha[]>([])
  const [skus, setSkus] = useState<SkuForm[]>([
    { rotulo: 'Padrão', corId: '', estoque: 0, precoVenda: '', ativo: true, exigeTexto: false, ordem: 0 },
  ])
  const [eixos, setEixos] = useState<EixoForm[]>([])
  const [modalPrecos, setModalPrecos] = useState(false)
  const [erro, setErro] = useState('')
  const { confirmar, Confirmacao } = useConfirmacao()

  const modelos = useQuery({
    queryKey: ['modelos-peca'],
    queryFn: () => modelosApi.listar() as Promise<ModeloPecaComComposicao[]>,
  })
  const cores = useQuery({
    queryKey: ['cores'],
    queryFn: () => coresApi.listar() as Promise<{ id: string; nome: string; hex: string; ativo: boolean }[]>,
  })
  const taxasGateway = useQuery({
    queryKey: ['taxas-gateway'],
    queryFn: () => configuracoesApi.listarTaxasGateway() as Promise<TaxaGatewayPagamento[]>,
  })

  const resumoPrecos = useMemo(() => {
    let custoProducao = 0
    let liquido = 0
    for (const linha of modelosLinha) {
      const modelo = (modelos.data ?? []).find((m) => m.id === linha.modeloId)
      if (!modelo) continue
      const { peca, config, params } = modeloParaPeca(modelo)
      const r = calcularItemPeca(configSnapshotDeConfig(config), peca, {
        ...params,
        taxaGatewayPercentual: 0,
        taxaGatewayFixa: 0,
      })
      const q = Number(linha.quantidade) || 1
      custoProducao += Number(r.custoProducaoTotal || 0) * q
      liquido += Number(r.precoAntesTaxa || 0) * q
    }
    const taxas = (taxasGateway.data ?? []).filter((t) => t.ativo)
    const presencial = taxas.map((t) => {
      const g = grossUpGateway(liquido, {
        percentual: Number(t.percentual),
        taxaFixa: Number(t.taxaFixa),
      })
      return {
        taxa: t,
        taxaValor: g.taxaGatewayValor,
        precoFinal: g.precoComGateway,
      }
    })
    return { custoProducao, liquido, presencial }
  }, [modelosLinha, modelos.data, taxasGateway.data])

  const temModeloSelecionado = modelosLinha.some((m) => m.modeloId)

  useAoMudar([item], () => {
    const v = valoresIniciais(item)
    setTitulo(v.titulo)
    setDescricao(v.descricao)
    setUrlsImagem(v.urlsImagem)
    setOrdem(v.ordem)
    setPublicado(v.publicado)
    setDestaque(v.destaque)
    setPreco(v.preco)
    setPrecoModelo(v.precoModelo)
    setPesoG(v.pesoG)
    setDisponivelVenda(v.disponivelVenda)
    setErro('')
    if (!item) {
      setModelosLinha([])
      setSkus([{ rotulo: 'Padrão', corId: '', estoque: 0, precoVenda: '', ativo: true, exigeTexto: false, ordem: 0 }])
      setEixos([])
    }
  })

  useEffect(() => {
    if (!item) return
    let cancelado = false
    void cmsApi.obterSkusProduto(item.id).then((data) => {
      if (cancelado) return
      const mods = (data.modelos ?? []) as { modeloId: string; quantidade: number }[]
      setModelosLinha(mods.map((m) => ({ modeloId: m.modeloId, quantidade: Number(m.quantidade) || 1 })))
      const lista = (data.skus ?? []) as {
        id: string
        rotulo: string
        corId: string | null
        estoque: number
        precoVenda: number | null
        ativo: boolean
        exigeTexto?: boolean
        ordem: number
      }[]
      if (lista.length === 0) {
        setSkus([{ rotulo: 'Padrão', corId: '', estoque: 0, precoVenda: '', ativo: true, exigeTexto: false, ordem: 0 }])
      } else {
        setSkus(
          lista.map((s) => ({
            id: s.id,
            rotulo: s.rotulo,
            corId: s.corId ?? '',
            estoque: Number(s.estoque ?? 0),
            precoVenda: s.precoVenda == null ? '' : String(s.precoVenda),
            ativo: s.ativo !== false,
            exigeTexto: Boolean(s.exigeTexto),
            ordem: s.ordem ?? 0,
          })),
        )
      }
    })
    return () => {
      cancelado = true
    }
  }, [item])

  const marcarDisponivel = (valor: boolean) => {
    setDisponivelVenda(valor)
    if (valor) setPublicado(true)
  }

  const recalcularPrecoModelos = () => {
    // Preço modelo / loja = líquido sem gateway
    setPrecoModelo(resumoPrecos.liquido)
    if (!item || preco === init.preco || preco === 0) setPreco(resumoPrecos.liquido)
  }

  const salvar = useMutation({
    mutationFn: async () => {
      if (urlsImagem.length === 0) throw new Error('Selecione ao menos uma imagem')
      if (disponivelVenda && (!pesoG || pesoG <= 0)) {
        throw new Error('Informe o peso (g) para itens disponíveis')
      }
      if (skus.length === 0) throw new Error('Cadastre ao menos um SKU')

      const payload = {
        titulo,
        descricao: descricao || null,
        urlsImagem,
        urlLoja: null,
        ordem,
        publicado: disponivelVenda ? true : publicado,
        destaque,
        preco,
        precoModelo,
        pesoG: pesoG || null,
        disponivelVenda,
        estoqueDisponivel: skus.reduce((acc, s) => acc + (s.ativo ? Number(s.estoque) || 0 : 0), 0),
        modeloId: modelosLinha[0]?.modeloId || null,
      }

      let itemId = item?.id
      if (item) {
        await cmsApi.salvarPortfolio(item.id, payload)
      } else {
        itemId = (await cmsApi.salvarPortfolio(null, payload)) as string
      }
      if (!itemId) throw new Error('Falha ao salvar produto')

      await cmsApi.salvarSkusProduto(itemId, {
        modelos: modelosLinha.filter((m) => m.modeloId),
        skus: skus.map((s, i) => ({
          id: s.id,
          rotulo: s.rotulo || 'Padrão',
          corId: s.corId || null,
          estoque: Number(s.estoque) || 0,
          precoVenda: s.precoVenda === '' ? null : Number(s.precoVenda),
          ativo: s.ativo,
          exigeTexto: s.exigeTexto,
          ordem: s.ordem ?? i,
        })),
      })
    },
    onSuccess: () => {
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  const excluir = useMutation({
    mutationFn: async () => {
      if (!item) throw new Error('Item inválido')
      if (
        !(await confirmar({
          titulo: 'Excluir produto',
          mensagem: `Excluir "${item.titulo}"? Esta ação não pode ser desfeita.`,
          destrutivo: true,
          rotuloConfirmar: 'Excluir',
        }))
      ) {
        return
      }
      await removerImagensCms(item.urlsImagem)
      await cmsApi.excluirPortfolio(item.id)
    },
    onSuccess: () => {
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao excluir'),
  })

  const pendente = salvar.isPending || excluir.isPending

  return (
    <>
      {Confirmacao}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          salvar.mutate()
        }}
        className="space-y-4"
      >
        <CampoImagensCms
          valor={urlsImagem}
          onChange={setUrlsImagem}
          preset="portfolio"
          rotulo="Imagens (até 10)"
          obrigatorio
        />
        <Input rotulo="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--texto-secundario)]">Descrição</span>
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2 text-[var(--texto)]"
            rows={3}
          />
        </label>
        <Input rotulo="Ordem" type="number" value={ordem} onChange={(e) => setOrdem(+e.target.value)} />

        <div className="rounded-xl border border-[var(--borda)] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--texto)]">Modelos do produto</p>
            <Botao
              type="button"
              variante="fantasma"
              onClick={() => setModelosLinha((m) => [...m, { modeloId: '', quantidade: 1 }])}
            >
              Adicionar modelo
            </Botao>
          </div>
          {modelosLinha.length === 0 ? (
            <p className="text-xs text-[var(--texto-muted)]">Nenhum modelo. Opcional para calcular preço base.</p>
          ) : (
            modelosLinha.map((linha, idx) => (
              <div key={idx} className="flex flex-wrap gap-2">
                <select
                  value={linha.modeloId}
                  onChange={(e) =>
                    setModelosLinha((arr) =>
                      arr.map((x, i) => (i === idx ? { ...x, modeloId: e.target.value } : x)),
                    )
                  }
                  className="min-w-0 flex-1 rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2 text-sm"
                >
                  <option value="">Selecione</option>
                  {(modelos.data ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.favorito ? '★ ' : ''}
                      {m.nome}
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1}
                  value={linha.quantidade}
                  onChange={(e) =>
                    setModelosLinha((arr) =>
                      arr.map((x, i) => (i === idx ? { ...x, quantidade: +e.target.value } : x)),
                    )
                  }
                  className="w-24"
                />
                <Botao
                  type="button"
                  variante="fantasma"
                  onClick={() => setModelosLinha((arr) => arr.filter((_, i) => i !== idx))}
                >
                  Remover
                </Botao>
              </div>
            ))
          )}
          <div className="flex flex-wrap gap-2">
            <Botao type="button" variante="fantasma" onClick={recalcularPrecoModelos} disabled={!temModeloSelecionado}>
              Recalcular preço dos modelos
            </Botao>
            <Botao
              type="button"
              variante="secundario"
              onClick={() => setModalPrecos(true)}
              disabled={!temModeloSelecionado}
            >
              Ver preços
            </Botao>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            rotulo="Preço modelo (R$)"
            type="number"
            min={0}
            step="0.01"
            value={precoModelo}
            onChange={(e) => setPrecoModelo(+e.target.value)}
          />
          <Input
            rotulo="Preço venda (R$)"
            type="number"
            min={0}
            step="0.01"
            value={preco}
            onChange={(e) => setPreco(+e.target.value)}
          />
        </div>
        <p className="text-xs text-[var(--texto-muted)]">
          Preço modelo vem do cálculo dos modelos; preço venda é o cobrado (ajustável). SKUs podem sobrescrever o preço.
        </p>

        <Input
          rotulo="Peso para frete (g)"
          type="number"
          min={0}
          value={pesoG}
          onChange={(e) => setPesoG(+e.target.value)}
        />

        <div className="rounded-xl border border-[var(--borda)] p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[var(--texto)]">Gerador de SKUs</p>
              <p className="text-xs text-[var(--texto-muted)]">
                Defina eixos (cor × tamanho × texto) e gere todas as combinações.
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <Botao type="button" variante="fantasma" onClick={() => setEixos((e) => [...e, eixoVazio('cor')])}>
                + Cor
              </Botao>
              <Botao type="button" variante="fantasma" onClick={() => setEixos((e) => [...e, eixoVazio('tamanho')])}>
                + Tamanho
              </Botao>
              <Botao type="button" variante="fantasma" onClick={() => setEixos((e) => [...e, eixoVazio('texto')])}>
                + Texto
              </Botao>
            </div>
          </div>

          {eixos.map((eixo) => (
            <div key={eixo.key} className="space-y-2 rounded-lg border border-[var(--borda)] bg-[var(--superficie-elevada)]/40 p-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Input
                  rotulo="Nome do eixo"
                  value={eixo.rotulo}
                  onChange={(ev) =>
                    setEixos((arr) =>
                      arr.map((x) => (x.key === eixo.key ? { ...x, rotulo: ev.target.value } : x)),
                    )
                  }
                />
                <Botao
                  type="button"
                  variante="fantasma"
                  className="text-erro"
                  onClick={() => setEixos((arr) => arr.filter((x) => x.key !== eixo.key))}
                >
                  Remover eixo
                </Botao>
              </div>
              {eixo.tipo === 'cor' ? (
                <div className="flex flex-wrap gap-2">
                  {(cores.data ?? [])
                    .filter((c) => c.ativo)
                    .map((c) => {
                      const marcado = eixo.corIds.includes(c.id)
                      return (
                        <label
                          key={c.id}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-sm ${
                            marcado
                              ? 'border-secondary-500 bg-secondary-500/10'
                              : 'border-[var(--borda)]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={marcado}
                            onChange={() =>
                              setEixos((arr) =>
                                arr.map((x) =>
                                  x.key !== eixo.key
                                    ? x
                                    : {
                                        ...x,
                                        corIds: marcado
                                          ? x.corIds.filter((id) => id !== c.id)
                                          : [...x.corIds, c.id],
                                      },
                                ),
                              )
                            }
                          />
                          <span
                            className="inline-block h-3 w-3 rounded-full border border-[var(--borda)]"
                            style={{ backgroundColor: c.hex }}
                            aria-hidden
                          />
                          {c.nome}
                        </label>
                      )
                    })}
                  {(cores.data ?? []).filter((c) => c.ativo).length === 0 ? (
                    <p className="text-xs text-[var(--texto-muted)]">Cadastre cores em Admin → Cores.</p>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-2">
                  <Input
                    rotulo="Opções (separadas por vírgula)"
                    value={eixo.valoresTexto}
                    onChange={(ev) =>
                      setEixos((arr) =>
                        arr.map((x) =>
                          x.key === eixo.key ? { ...x, valoresTexto: ev.target.value } : x,
                        ),
                      )
                    }
                    placeholder={eixo.tipo === 'tamanho' ? 'P, M, G' : 'Com nome, Sem nome'}
                  />
                  {eixo.tipo === 'texto' ? (
                    <Checkbox
                      rotulo="SKUs deste eixo exigem texto personalizado do cliente"
                      checked={eixo.exigeTextoLivre}
                      onChange={(v) =>
                        setEixos((arr) =>
                          arr.map((x) =>
                            x.key === eixo.key ? { ...x, exigeTextoLivre: v } : x,
                          ),
                        )
                      }
                    />
                  ) : null}
                </div>
              )}
            </div>
          ))}

          {eixos.length > 0 ? (
            <Botao
              type="button"
              variante="secundario"
              onClick={() => {
                const gerados = gerarSkusCartesianos(eixos, cores.data ?? [])
                if (gerados.length === 0) {
                  setErro('Preencha ao menos um valor em cada eixo antes de gerar.')
                  return
                }
                setErro('')
                setSkus(gerados)
              }}
            >
              Gerar SKUs ({(() => {
                const n = eixos
                  .map((e) => opcoesDoEixo(e, cores.data ?? []).length)
                  .filter((x) => x > 0)
                return n.length ? n.reduce((a, b) => a * b, 1) : 0
              })()} combinações)
            </Botao>
          ) : null}

          <div className="flex items-center justify-between gap-2 border-t border-[var(--borda)] pt-3">
            <p className="text-sm font-medium text-[var(--texto)]">SKUs / variações</p>
            <Botao
              type="button"
              variante="fantasma"
              onClick={() =>
                setSkus((s) => [
                  ...s,
                  {
                    rotulo: `Variação ${s.length + 1}`,
                    corId: '',
                    estoque: 0,
                    precoVenda: '',
                    ativo: true,
                    exigeTexto: false,
                    ordem: s.length,
                  },
                ])
              }
            >
              Adicionar SKU
            </Botao>
          </div>
          {skus.map((sku, idx) => (
            <div key={sku.id ?? idx} className="space-y-2 rounded-lg border border-[var(--borda)] p-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  rotulo="Rótulo"
                  value={sku.rotulo}
                  onChange={(e) =>
                    setSkus((arr) => arr.map((x, i) => (i === idx ? { ...x, rotulo: e.target.value } : x)))
                  }
                />
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-[var(--texto-secundario)]">Cor</span>
                  <select
                    value={sku.corId}
                    onChange={(e) =>
                      setSkus((arr) => arr.map((x, i) => (i === idx ? { ...x, corId: e.target.value } : x)))
                    }
                    className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
                  >
                    <option value="">Sem cor</option>
                    {(cores.data ?? []).map((c) => (
                      <option key={c.id} value={c.id} disabled={!c.ativo}>
                        {c.nome}
                        {!c.ativo ? ' (inativa)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  rotulo="Estoque"
                  type="number"
                  min={0}
                  value={sku.estoque}
                  onChange={(e) =>
                    setSkus((arr) => arr.map((x, i) => (i === idx ? { ...x, estoque: +e.target.value } : x)))
                  }
                />
                <Input
                  rotulo="Preço SKU (opcional)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={sku.precoVenda}
                  onChange={(e) =>
                    setSkus((arr) => arr.map((x, i) => (i === idx ? { ...x, precoVenda: e.target.value } : x)))
                  }
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Checkbox
                  rotulo="Ativo"
                  checked={sku.ativo}
                  onChange={(v) => setSkus((arr) => arr.map((x, i) => (i === idx ? { ...x, ativo: v } : x)))}
                />
                <Checkbox
                  rotulo="Exige texto personalizado"
                  checked={sku.exigeTexto}
                  onChange={(v) =>
                    setSkus((arr) => arr.map((x, i) => (i === idx ? { ...x, exigeTexto: v } : x)))
                  }
                />
                {skus.length > 1 ? (
                  <Botao
                    type="button"
                    variante="fantasma"
                    className="text-erro"
                    onClick={() => setSkus((arr) => arr.filter((_, i) => i !== idx))}
                  >
                    Remover SKU
                  </Botao>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        <Checkbox rotulo="Publicado" checked={publicado || disponivelVenda} onChange={setPublicado} />
        <Checkbox rotulo="Disponível" checked={disponivelVenda} onChange={marcarDisponivel} />
        <Checkbox rotulo="Destaque na home" checked={destaque} onChange={setDestaque} />

        <RodapeModal
          onCancelar={onFechar}
          confirmando={pendente}
          desabilitado={!titulo || urlsImagem.length === 0}
          erro={erro || null}
          esquerda={
            item ? (
              <Botao
                type="button"
                variante="fantasma"
                className="text-erro hover:bg-erro/10"
                onClick={() => excluir.mutate()}
                disabled={pendente}
              >
                {excluir.isPending ? 'Excluindo...' : 'Excluir produto'}
              </Botao>
            ) : undefined
          }
        />
      </form>

      <Modal
        aberto={modalPrecos}
        onFechar={() => setModalPrecos(false)}
        titulo="Preços a partir dos modelos"
        largura="md"
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--borda)] p-3">
              <p className="text-xs text-[var(--texto-muted)]">Custo de produção</p>
              <p className="text-lg font-semibold">{formatarMoeda(resumoPrecos.custoProducao)}</p>
            </div>
            <div className="rounded-lg border border-[var(--borda)] p-3">
              <p className="text-xs text-[var(--texto-muted)]">Líquido (loja / preço modelo)</p>
              <p className="text-lg font-semibold text-secondary-600">
                {formatarMoeda(resumoPrecos.liquido)}
              </p>
              <p className="mt-1 text-xs text-[var(--texto-muted)]">Sem taxa de gateway</p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--texto-muted)]">
              Presencial (com gateway)
            </p>
            {resumoPrecos.presencial.length === 0 ? (
              <p className="text-sm text-[var(--texto-muted)]">
                Nenhuma taxa gateway ativa. Cadastre em Configurações.
              </p>
            ) : (
              <div className="space-y-2">
                {resumoPrecos.presencial.map(({ taxa, taxaValor, precoFinal }) => (
                  <div
                    key={taxa.id}
                    className="flex flex-wrap items-end justify-between gap-2 rounded-lg border border-[var(--borda)] p-3"
                  >
                    <div>
                      <p className="font-medium text-[var(--texto)]">
                        {taxa.nome}
                        {taxa.padraoPresencial ? ' · padrão' : ''}
                      </p>
                      <p className="text-xs text-[var(--texto-muted)]">
                        {(Number(taxa.percentual) * 100).toFixed(2)}%
                        {Number(taxa.taxaFixa) > 0 ? ` + ${formatarMoeda(Number(taxa.taxaFixa))}` : ''}
                        {' · '}
                        taxa {formatarMoeda(taxaValor)}
                      </p>
                    </div>
                    <p className="text-lg font-bold text-sucesso">{formatarMoeda(precoFinal)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--borda)] pt-3">
            <Botao
              type="button"
              variante="fantasma"
              onClick={() => {
                setPrecoModelo(resumoPrecos.liquido)
                setModalPrecos(false)
              }}
            >
              Usar como preço modelo
            </Botao>
            <Botao
              type="button"
              onClick={() => {
                setPrecoModelo(resumoPrecos.liquido)
                setPreco(resumoPrecos.liquido)
                setModalPrecos(false)
              }}
            >
              Usar como preço venda (loja)
            </Botao>
          </div>
        </div>
      </Modal>
    </>
  )
}

export function ModalPortfolio({ aberto, item, onFechar, onSalvo }: Props) {
  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={item ? 'Editar produto' : 'Novo produto'} largura="xl">
      {aberto && (
        <FormularioProduto key={item?.id ?? 'novo'} item={item} onFechar={onFechar} onSalvo={onSalvo} />
      )}
    </Modal>
  )
}
