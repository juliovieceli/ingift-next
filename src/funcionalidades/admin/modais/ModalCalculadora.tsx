'use client'

import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Botao } from '@/componentes/ui/Botao'
import { CampoImagensCms } from '@/componentes/ui/CampoImagensCms'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { FormularioItemAvulso } from '@/funcionalidades/admin/FormularioItemAvulso'
import { FormularioPecaOrcamento } from '@/funcionalidades/admin/FormularioPecaOrcamento'
import { pecaVazia, validarPecaOrcamento, type ErrosPecaOrcamento } from '@/funcionalidades/admin/pecaOrcamentoHelpers'
import { useConfirmacao } from '@/hooks/useConfirmacao'
import { useAoMudar } from '@/hooks/useAoMudar'
import { ModalSalvarModelo } from '@/funcionalidades/admin/modais/ModalSalvarModelo'
import { ModalDivergenciaPrecos } from '@/funcionalidades/admin/modais/ModalDivergenciaPrecos'
import { PainelConfigCalculadora } from '@/funcionalidades/admin/PainelConfigCalculadora'
import { PainelParamsMargem } from '@/funcionalidades/admin/PainelParamsMargem'
import {
  avulsoVazio,
  calcularItemAvulso,
  calcularItemPeca,
  paramsMargemDeConfig,
  type AvulsoCalculo,
  type ParamsMargemItem,
  type PecaCalculo,
} from '@/lib/calculadora'
import {
  materiaisNecessariosAvulso,
  materiaisNecessariosPeca,
  mensagemFaltaEstoque,
  verificarDisponibilidadeMateriais,
} from '@/lib/estoque'
import {
  aplicarModeloComEscolha,
  compararModeloComPrecosAtuais,
  modeloParaPeca,
  type DivergenciaPreco,
  type EscolhaPrecosModelo,
  type ModeloPecaComComposicao,
} from '@/lib/modeloPeca'
import {
  configDeItemPedido,
  itemPedidoParaAvulso,
  itemPedidoParaPeca,
  paramsDeItemPedido,
  type PedidoItemComComposicao,
} from '@/lib/pedidoItem'
import { impressoraCombinaConfig } from '@/lib/pecaCalculo'
import { estoqueApi, impressorasApi, modelosApi, pedidosApi, configuracoesApi } from '@/lib/api'
import { impressoraCalculoStore, useImpressoraCalculo } from '@/stores/impressoraCalculoStore'
import type { ImpressoraConfiguracao, Material, TaxaGatewayPagamento } from '@/tipos/database'

export type ItemEdicaoCalculadora = PedidoItemComComposicao

interface Props {
  aberto: boolean
  onFechar: () => void
  onSalvo: () => void
  /** Salva em PedidoVendaItem (tipo orcamento/venda) */
  pedidoId?: string
  /** Cria/edita ModeloPeca sem vínculo a pedido */
  modoModelo?: boolean
  modeloEdicao?: ModeloPecaComComposicao | null
  tipoItem?: 'peca' | 'avulso'
  itemEdicao?: ItemEdicaoCalculadora | null
  modeloIdInicial?: string | null
}

function clonarPeca(p: PecaCalculo): PecaCalculo {
  return {
    ...p,
    filamentos: p.filamentos.map((f) => ({ ...f })),
    insumos: (p.insumos ?? []).map((i) => ({ ...i })),
  }
}

export function ModalCalculadora({
  aberto,
  onFechar,
  onSalvo,
  pedidoId,
  modoModelo = false,
  modeloEdicao = null,
  tipoItem: tipoItemProp = 'peca',
  itemEdicao,
  modeloIdInicial = null,
}: Props) {
  const tipoItem = modoModelo ? 'peca' : tipoItemProp
  const qc = useQueryClient()
  const { confirmar, Confirmacao } = useConfirmacao()
  const { impressoraId, config } = useImpressoraCalculo()
  const [peca, setPeca] = useState<PecaCalculo>(pecaVazia())
  const [avulso, setAvulso] = useState<AvulsoCalculo>(avulsoVazio())
  const [params, setParams] = useState<ParamsMargemItem>(paramsMargemDeConfig(config))
  const [erro, setErro] = useState('')
  const [errosCampo, setErrosCampo] = useState<ErrosPecaOrcamento>({})
  const [modeloSelecionadoId, setModeloSelecionadoId] = useState('')
  const [modeloPendente, setModeloPendente] = useState<ModeloPecaComComposicao | null>(null)
  const [divergencias, setDivergencias] = useState<DivergenciaPreco[]>([])
  const [modalDivergencia, setModalDivergencia] = useState(false)
  const [modalSalvarModelo, setModalSalvarModelo] = useState(false)
  const [erroSalvarModelo, setErroSalvarModelo] = useState('')
  const [modeloIdUsado, setModeloIdUsado] = useState<string | null>(modeloIdInicial)
  const [nomeModelo, setNomeModelo] = useState('')
  const [urlModelo, setUrlModelo] = useState('')
  const [urlsImagem, setUrlsImagem] = useState<string[]>([])

  const impressoras = useQuery({
    queryKey: ['impressoras'],
    enabled: aberto,
    queryFn: () => impressorasApi.listarAtivas() as Promise<ImpressoraConfiguracao[]>,
  })

  const modelos = useQuery({
    queryKey: ['modelos-peca'],
    enabled: aberto && tipoItem === 'peca' && !modoModelo,
    queryFn: () => modelosApi.listar() as Promise<ModeloPecaComComposicao[]>,
  })

  const pedido = useQuery({
    queryKey: ['pedido-impressora', pedidoId],
    enabled: aberto && Boolean(pedidoId),
    queryFn: async () => {
      const data = await pedidosApi.obter(pedidoId!)
      return data as { configuracaoImpressoraId: string | null } | null
    },
  })

  const materiais = useQuery({
    queryKey: ['materiais'],
    enabled: aberto,
    queryFn: () => estoqueApi.listarMateriais() as Promise<Material[]>,
  })

  const taxasGateway = useQuery({
    queryKey: ['taxas-gateway'],
    enabled: aberto,
    queryFn: () => configuracoesApi.listarTaxasGateway() as Promise<TaxaGatewayPagamento[]>,
  })

  const impressoraAtual = useMemo(() => {
    const lista = impressoras.data ?? []
    if (impressoraId) return lista.find((i) => i.id === impressoraId) ?? lista[0]
    return lista[0]
  }, [impressoras.data, impressoraId])

  const padraoGateway = (taxasGateway.data ?? []).find((t) => t.ativo && t.padraoPresencial)
  useAoMudar([aberto, taxasGateway.data, itemEdicao, modeloEdicao], () => {
    if (!aberto || !padraoGateway) return
    // Só aplica padrão em item/modelo novo (gateway ainda zerado)
    setParams((p) => {
      if (p.taxaGatewayPercentual !== 0 || p.taxaGatewayFixa !== 0) return p
      if (itemEdicao || modeloEdicao) return p
      return {
        ...p,
        taxaGatewayPercentual: Number(padraoGateway.percentual),
        taxaGatewayFixa: Number(padraoGateway.taxaFixa),
      }
    })
  })

  useAoMudar([aberto, itemEdicao, tipoItem, modoModelo, modeloEdicao, modeloIdInicial], () => {
    if (!aberto) return
    setErro('')
    setErrosCampo({})
    setModeloSelecionadoId('')
    setModeloPendente(null)
    setDivergencias([])
    setModalDivergencia(false)
    setModalSalvarModelo(false)
    setErroSalvarModelo('')

    if (modoModelo) {
      if (modeloEdicao) {
        const { peca: p, params: pm } = modeloParaPeca(modeloEdicao)
        setPeca(clonarPeca(p))
        setParams(pm)
        setNomeModelo(modeloEdicao.nome)
        setUrlModelo(modeloEdicao.urlModelo ?? '')
        setUrlsImagem(modeloEdicao.urlsImagem ?? [])
        setModeloIdUsado(modeloEdicao.id)
      } else {
        setPeca(pecaVazia())
        setParams(paramsMargemDeConfig(impressoraCalculoStore.getState().config))
        setNomeModelo('')
        setUrlModelo('')
        setUrlsImagem([])
        setModeloIdUsado(null)
      }
      return
    }

    if (itemEdicao) {
      setModeloIdUsado(itemEdicao.modeloId ?? modeloIdInicial)
      if (tipoItem === 'peca') {
        const { peca: p, params: pm } = itemPedidoParaPeca(itemEdicao)
        setPeca(clonarPeca(p))
        setParams(pm)
      } else {
        setAvulso({ ...itemPedidoParaAvulso(itemEdicao) })
        setParams(paramsDeItemPedido(itemEdicao))
      }
    } else {
      setPeca(pecaVazia())
      setAvulso(avulsoVazio())
      setParams(paramsMargemDeConfig(impressoraCalculoStore.getState().config))
      setModeloIdUsado(modeloIdInicial)
    }
  })

  useEffect(() => {
    if (!aberto) return
    if (modoModelo && modeloEdicao) {
      const { config: c, configuracaoImpressoraId } = modeloParaPeca(modeloEdicao)
      impressoraCalculoStore.setConfig(c)
      impressoraCalculoStore.setImpressoraId(configuracaoImpressoraId ?? '')
      return
    }
    if (!modoModelo && itemEdicao) {
      impressoraCalculoStore.setConfig(configDeItemPedido(itemEdicao))
    }
  }, [aberto, itemEdicao, modoModelo, modeloEdicao])

  useEffect(() => {
    if (!aberto || !impressoras.data) return

    if (modoModelo && modeloEdicao) {
      if (modeloEdicao.configuracaoImpressoraId) {
        impressoraCalculoStore.setImpressoraId(modeloEdicao.configuracaoImpressoraId)
        return
      }
      const { config: c } = modeloParaPeca(modeloEdicao)
      const impressoraUsada = impressoras.data.find((i) => impressoraCombinaConfig(i, c))
      impressoraCalculoStore.setImpressoraId(impressoraUsada?.id ?? '')
      return
    }

    if (itemEdicao) {
      const configItem = configDeItemPedido(itemEdicao)
      const impressoraUsada = impressoras.data.find((i) => impressoraCombinaConfig(i, configItem))
      impressoraCalculoStore.setImpressoraId(impressoraUsada?.id ?? '')
      return
    }

    if (modoModelo) {
      const imp = impressoras.data[0]
      if (imp) impressoraCalculoStore.aplicarImpressora(imp)
      return
    }

    const impId = pedido.data?.configuracaoImpressoraId
    const imp = impId ? impressoras.data.find((i) => i.id === impId) : impressoras.data[0]
    if (imp) impressoraCalculoStore.aplicarImpressora(imp)
  }, [aberto, impressoras.data, pedido.data, itemEdicao, modoModelo, modeloEdicao])

  const aplicarModeloNoFormulario = (
    modelo: ModeloPecaComComposicao,
    escolha: EscolhaPrecosModelo,
  ) => {
    const mats = materiais.data ?? []
    const { peca: p, config: c, params: pm } = aplicarModeloComEscolha(
      modelo,
      escolha,
      mats,
      impressoraAtual,
    )
    setPeca(clonarPeca(p))
    impressoraCalculoStore.setConfig(c)
    setParams(pm)
    setModeloIdUsado(modelo.id)

    if (escolha === 'modelo') {
      if (modelo.configuracaoImpressoraId) {
        impressoraCalculoStore.setImpressoraId(modelo.configuracaoImpressoraId)
      } else {
        const imp = impressoras.data?.find((i) => impressoraCombinaConfig(i, c))
        impressoraCalculoStore.setImpressoraId(imp?.id ?? '')
      }
    }

    setModeloSelecionadoId(modelo.id)
    setErrosCampo({})
    setErro('')
  }

  const selecionarModelo = (id: string) => {
    setModeloSelecionadoId(id)
    if (!id) return

    const modelo = modelos.data?.find((m) => m.id === id)
    if (!modelo) return

    const divs = compararModeloComPrecosAtuais(modelo, materiais.data ?? [], impressoraAtual)
    if (divs.length > 0) {
      setModeloPendente(modelo)
      setDivergencias(divs)
      setModalDivergencia(true)
      return
    }

    aplicarModeloNoFormulario(modelo, 'atuais')
  }

  const confirmarDivergencia = (escolha: EscolhaPrecosModelo) => {
    if (!modeloPendente) return
    aplicarModeloNoFormulario(modeloPendente, escolha)
    setModeloPendente(null)
    setDivergencias([])
    setModalDivergencia(false)
  }

  const cancelarDivergencia = () => {
    setModeloPendente(null)
    setDivergencias([])
    setModalDivergencia(false)
    setModeloSelecionadoId('')
  }

  const previewPeca = useMemo(() => {
    if (tipoItem !== 'peca' || !peca.nomePeca) return null
    try {
      return calcularItemPeca(
        {
          consumoKwh: config.consumoKwh,
          precoKwh: config.precoKwh,
          valorMaquina: config.valorMaquina,
          vidaUtilHoras: config.vidaUtilHoras,
        },
        peca,
        params,
      )
    } catch {
      return null
    }
  }, [tipoItem, peca, params, config])

  const previewAvulso = useMemo(() => {
    if (tipoItem !== 'avulso' || !avulso.nome) return null
    return calcularItemAvulso(avulso, params)
  }, [tipoItem, avulso, params])

  const pecaValidaParaModelo = useMemo(() => {
    if (tipoItem !== 'peca' || modoModelo) return false
    return Object.keys(validarPecaOrcamento(peca)).length === 0
  }, [tipoItem, peca, modoModelo])

  const payloadModelo = () => ({
    nome: nomeModelo.trim() || peca.nomePeca,
    peca,
    config,
    params,
    configuracaoImpressoraId: impressoraId || null,
    urlModelo: urlModelo.trim() || null,
    urlsImagem,
  })

  const salvar = useMutation({
    mutationFn: async () => {
      if (modoModelo) {
        const nome = nomeModelo.trim() || peca.nomePeca.trim()
        if (!nome) throw new Error('Informe o nome do modelo')
        const payload = { ...payloadModelo(), nome }
        if (modeloEdicao) {
          await modelosApi.atualizar(modeloEdicao.id, payload)
        } else {
          await modelosApi.salvar(payload)
        }
        return
      }
      if (pedidoId) {
        if (tipoItem === 'peca') {
          await pedidosApi.salvarItem(pedidoId, {
            peca,
            config,
            params,
            modeloId: modeloIdUsado,
            itemId: itemEdicao?.id,
          })
        } else {
          await pedidosApi.salvarItem(pedidoId, {
            tipo: 'avulso',
            avulso,
            config,
            params,
            itemId: itemEdicao?.id,
          })
        }
        return
      }
      throw new Error('Informe pedidoId ou use modoModelo')
    },
    onSuccess: () => {
      if (modoModelo) {
        qc.invalidateQueries({ queryKey: ['modelos-peca'] })
      }
      if (pedidoId) {
        qc.invalidateQueries({ queryKey: ['pedido', pedidoId] })
        qc.invalidateQueries({ queryKey: ['pedidos'] })
      }
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  const salvarModelo = useMutation({
    mutationFn: async (nome: string) => {
      await modelosApi.salvar({
        nome,
        peca,
        config,
        params,
        configuracaoImpressoraId: impressoraId || null,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['modelos-peca'] })
      setModalSalvarModelo(false)
      setErroSalvarModelo('')
    },
    onError: (e) => setErroSalvarModelo(e instanceof Error ? e.message : 'Erro ao salvar modelo'),
  })

  const limparErro = (chave: string) => {
    setErrosCampo((prev) => {
      if (!(chave in prev)) return prev
      const next = { ...prev }
      delete next[chave]
      return next
    })
    setErro('')
  }

  const tentarSalvar = async () => {
    if (tipoItem === 'peca') {
      const erros = validarPecaOrcamento(peca)
      if (Object.keys(erros).length > 0) {
        setErrosCampo(erros)
        setErro('Corrija os campos destacados.')
        return
      }
      if (modoModelo && !(nomeModelo.trim() || peca.nomePeca.trim())) {
        setErro('Informe o nome do modelo')
        return
      }
    } else if (!avulso.nome.trim()) {
      setErro('Informe o nome do item')
      return
    }

    if (!modoModelo) {
      const mats = materiais.data ?? []
      const necessarios = tipoItem === 'peca'
        ? materiaisNecessariosPeca(peca, mats)
        : materiaisNecessariosAvulso(avulso, mats)
      const faltas = verificarDisponibilidadeMateriais(necessarios, mats)
      if (faltas.length > 0) {
        const continuar = await confirmar({
          titulo: 'Estoque insuficiente',
          mensagem: `${mensagemFaltaEstoque(faltas)}\n\nO estoque disponível considera reservas de outros orçamentos.\nDeseja adicionar o item mesmo assim?`,
        })
        if (!continuar) return
      }
    }

    setErrosCampo({})
    setErro('')
    salvar.mutate()
  }

  const abrirSalvarModelo = () => {
    const erros = validarPecaOrcamento(peca)
    if (Object.keys(erros).length > 0) {
      setErrosCampo(erros)
      setErro('Preencha a peça antes de salvar como modelo.')
      return
    }
    setErroSalvarModelo('')
    setModalSalvarModelo(true)
  }

  const titulo = modoModelo
    ? modeloEdicao
      ? 'Editar modelo'
      : 'Novo modelo'
    : itemEdicao
      ? tipoItem === 'peca'
        ? 'Editar peça'
        : 'Editar material / serviço'
      : tipoItem === 'peca'
        ? 'Adicionar peça'
        : 'Adicionar material / serviço'

  const rotuloSalvar = (() => {
    if (salvar.isPending) return 'Salvando...'
    if (modoModelo) return modeloEdicao ? 'Salvar alterações' : 'Salvar modelo'
    if (itemEdicao) return 'Salvar alterações'
    if (pedidoId) return 'Adicionar ao pedido'
    return 'Adicionar ao orçamento'
  })()

  const preview = tipoItem === 'peca' ? previewPeca : previewAvulso
  const editandoItemOuModelo = Boolean(itemEdicao) || Boolean(modeloEdicao)

  return (
    <>
      {Confirmacao}
      <Modal aberto={aberto} onFechar={onFechar} titulo={titulo} largura="2xl">
        <div className="space-y-6">
          {modoModelo && (
            <div className="space-y-4 rounded-xl border border-[var(--borda)] bg-[var(--fundo)]/40 p-4">
              <Input
                rotulo="Nome do modelo"
                value={nomeModelo}
                onChange={(e) => setNomeModelo(e.target.value)}
                placeholder={peca.nomePeca || 'Ex.: Chaveiro logo P'}
                autoFocus
              />
              <Input
                rotulo="Link do arquivo 3D"
                value={urlModelo}
                onChange={(e) => setUrlModelo(e.target.value)}
                placeholder="https://…"
                type="url"
              />
              <CampoImagensCms
                valor={urlsImagem}
                onChange={setUrlsImagem}
                preset="modelo"
                rotulo="Fotos de referência"
              />
            </div>
          )}

          <PainelConfigCalculadora
            variante="cotacao"
            onConfigAlterada={() => {
              if (!editandoItemOuModelo) setParams(paramsMargemDeConfig(config))
            }}
          />

          {tipoItem === 'peca' && !itemEdicao && !modoModelo && (modelos.data?.length ?? 0) > 0 && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[var(--texto-secundario)]">Usar modelo salvo</span>
              <select
                value={modeloSelecionadoId}
                onChange={(e) => selecionarModelo(e.target.value)}
                className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2 text-[var(--texto)]"
              >
                <option value="">Selecione um modelo...</option>
                {(modelos.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>{m.nome}</option>
                ))}
              </select>
            </label>
          )}

          {tipoItem === 'peca' ? (
            <FormularioPecaOrcamento
              config={config}
              peca={peca}
              onChange={setPeca}
              resultado={previewPeca}
              materiais={materiais.data ?? []}
              mostrarCalcular={false}
              erros={errosCampo}
              onLimparErro={limparErro}
            />
          ) : (
            <FormularioItemAvulso avulso={avulso} onChange={setAvulso} materiais={materiais.data ?? []} />
          )}

          {(tipoItem === 'peca' || avulso.aplicarMargem) && (
            <PainelParamsMargem
              params={params}
              onChange={setParams}
              custoProducao={preview && 'custoProducaoTotal' in preview ? preview.custoProducaoTotal : undefined}
              custoAposFalha={preview?.custoAposFalha}
              precoComMargem={preview?.precoComMargem}
              precoAntesTaxa={preview?.precoAntesTaxa}
              taxaGatewayValor={preview?.taxaGatewayValor}
              precoFinal={preview?.precoFinal}
              lucroEfetivo={preview?.lucroEfetivo}
              margemEfetiva={preview?.margemEfetiva}
            />
          )}

          {erro && <p className="text-sm text-erro">{erro}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            {tipoItem === 'peca' && pecaValidaParaModelo && (
              <Botao
                type="button"
                variante="fantasma"
                onClick={abrirSalvarModelo}
                className="mr-auto sm:mr-0"
              >
                Salvar como modelo
              </Botao>
            )}
            <Botao type="button" variante="fantasma" onClick={onFechar}>Cancelar</Botao>
            <Botao type="button" onClick={tentarSalvar} disabled={salvar.isPending}>
              {rotuloSalvar}
            </Botao>
          </div>
        </div>
      </Modal>

      <ModalDivergenciaPrecos
        aberto={modalDivergencia}
        divergencias={divergencias}
        onCancelar={cancelarDivergencia}
        onAplicar={confirmarDivergencia}
      />

      <ModalSalvarModelo
        aberto={modalSalvarModelo}
        nomeSugerido={peca.nomePeca}
        onFechar={() => setModalSalvarModelo(false)}
        onSalvar={(nome) => salvarModelo.mutate(nome)}
        salvando={salvarModelo.isPending}
        erro={erroSalvarModelo}
      />
    </>
  )
}
