'use client'

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Star, Trash2 } from 'lucide-react'
import { modelosApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { CampoPesquisa } from '@/componentes/ui/CampoPesquisa'
import { Modal } from '@/componentes/ui/Modal'
import { PainelFiltros } from '@/componentes/ui/PainelFiltros'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { ModalCalculadora } from '@/funcionalidades/admin/modais/ModalCalculadora'
import { useOrdenacaoPaginacao } from '@/hooks/useOrdenacaoPaginacao'
import { usePesquisa } from '@/hooks/usePesquisa'
import {
  contarComposicao,
  type ModeloPecaComComposicao,
} from '@/lib/modeloPeca'

export function PaginaModelosPeca() {
  const qc = useQueryClient()
  const [modalCalc, setModalCalc] = useState<{
    aberto: boolean
    modelo: ModeloPecaComComposicao | null
  }>({ aberto: false, modelo: null })
  const [modalExcluir, setModalExcluir] = useState<ModeloPecaComComposicao | null>(null)
  const [erro, setErro] = useState('')
  const [soFavoritos, setSoFavoritos] = useState(false)

  const lista = useQuery({
    queryKey: ['modelos-peca'],
    queryFn: () => modelosApi.listar() as Promise<ModeloPecaComComposicao[]>,
  })

  const extrairTexto = useCallback((m: ModeloPecaComComposicao) => {
    const { filamentos, insumos } = contarComposicao(m)
    return [
      m.nome,
      m.nomePeca,
      m.observacoes ?? '',
      m.urlModelo ?? '',
      `${filamentos} filamentos`,
      `${insumos} insumos`,
      new Date(m.criadoEm).toLocaleDateString('pt-BR'),
    ].join(' ')
  }, [])

  const base = useMemo(() => {
    const todos = lista.data ?? []
    return soFavoritos ? todos.filter((m) => m.favorito) : todos
  }, [lista.data, soFavoritos])

  const { termo, setTermo, filtrados } = usePesquisa(base, extrairTexto, 200)
  const tabela = useOrdenacaoPaginacao(filtrados, 'nome', 'asc')

  const abrirNovo = useCallback(() => {
    setErro('')
    setModalCalc({ aberto: true, modelo: null })
  }, [])

  const abrirEditar = useCallback((modelo: ModeloPecaComComposicao) => {
    setErro('')
    setModalCalc({ aberto: true, modelo })
  }, [])

  const favoritar = useMutation({
    mutationFn: async ({ id, favorito }: { id: string; favorito: boolean }) => {
      await modelosApi.favoritar(id, favorito)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['modelos-peca'] }),
  })

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      await modelosApi.excluir(id)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['modelos-peca'] })
      setModalExcluir(null)
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao excluir'),
  })

  const resumoExclusao = useMemo(() => {
    if (!modalExcluir) return null
    const { filamentos, insumos } = contarComposicao(modalExcluir)
    const partes: string[] = []
    if (filamentos > 0) partes.push(`${filamentos} filamento(s)`)
    if (insumos > 0) partes.push(`${insumos} insumo(s)`)
    return partes.join(' · ') || 'Sem composição'
  }, [modalExcluir])

  return (
    <div>
      <Link
        href="/admin/pedidos"
        className="mb-4 inline-flex items-center gap-1 text-sm text-[var(--texto-muted)] hover:text-[var(--texto)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar aos pedidos
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[var(--texto)]">Modelos de peça</h2>
          <p className="mt-1 text-sm text-[var(--texto-muted)]">
            Receitas reutilizáveis para calcular e montar pedidos. Favoritos aparecem primeiro na
            busca.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {filtrados.length > 0 && (
            <p className="text-sm text-[var(--texto-muted)]">
              {filtrados.length} {filtrados.length === 1 ? 'modelo' : 'modelos'}
            </p>
          )}
          <Botao type="button" onClick={abrirNovo}>
            + Novo modelo
          </Botao>
        </div>
      </div>

      <PainelFiltros className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[12rem] flex-1 flex-col gap-1 text-sm">
          <span className="text-[var(--texto-secundario)]">Pesquisar modelo</span>
          <CampoPesquisa
            valor={termo}
            onChange={setTermo}
            placeholder="Por nome do modelo ou da peça..."
            className="w-full max-w-none"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-[var(--texto-secundario)]">
          <input
            type="checkbox"
            checked={soFavoritos}
            onChange={(e) => setSoFavoritos(e.target.checked)}
          />
          Só favoritos
        </label>
      </PainelFiltros>

      <div className="mt-6">
        <TabelaDados
          idTabela="modelos-peca-lista"
          colunasPadraoMobile={['nome', 'nomePeca', 'composicao', 'acoes']}
          colunas={[
            { id: 'nome', rotulo: 'Modelo', ordenavel: true, obrigatoria: true },
            { id: 'nomePeca', rotulo: 'Peça', ordenavel: true, render: (m) => m.nomePeca },
            {
              id: 'composicao',
              rotulo: 'Composição',
              render: (m) => {
                const { filamentos, insumos } = contarComposicao(m)
                const partes: string[] = []
                if (filamentos > 0) partes.push(`${filamentos} fil.`)
                if (insumos > 0) partes.push(`${insumos} ins.`)
                return partes.join(', ') || '—'
              },
            },
            {
              id: 'quantidade',
              rotulo: 'Qtd padrão',
              render: (m) => m.quantidade,
            },
            {
              id: 'criadoEm',
              rotulo: 'Criado em',
              ordenavel: true,
              render: (m) => new Date(m.criadoEm).toLocaleDateString('pt-BR'),
            },
            {
              id: 'favorito',
              rotulo: 'Fav.',
              render: (m) => (m.favorito ? '★' : '—'),
            },
            {
              id: 'acoes',
              rotulo: '',
              obrigatoria: true,
              ocultavel: false,
              exibirNoCard: true,
              render: (m) => (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      favoritar.mutate({ id: m.id, favorito: !m.favorito })
                    }}
                    className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg text-alerta hover:bg-alerta/10"
                    aria-label={m.favorito ? 'Remover favorito' : 'Marcar favorito'}
                    title={m.favorito ? 'Remover favorito' : 'Marcar favorito'}
                  >
                    <Star className={`h-4 w-4 ${m.favorito ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      abrirEditar(m)
                    }}
                    className="text-sm text-secondary-600 hover:underline dark:text-secondary-400"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setModalExcluir(m)
                    }}
                    className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg text-erro hover:bg-erro/10"
                    aria-label={`Excluir modelo ${m.nome}`}
                    title="Excluir modelo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ),
            },
          ]}
          dados={tabela.dadosPaginados}
          chave={(m) => m.id}
          ordenacao={tabela.ordenacao}
          onOrdenar={tabela.alternarOrdenacao}
          onLinhaClick={abrirEditar}
          pagina={tabela.pagina}
          totalPaginas={tabela.totalPaginas}
          totalItens={tabela.totalItens}
          itensPorPagina={tabela.itensPorPagina}
          onPagina={tabela.irParaPagina}
          onItensPorPagina={tabela.setItensPorPagina}
          vazio={
            termo
              ? 'Nenhum modelo encontrado para essa pesquisa.'
              : soFavoritos
                ? 'Nenhum favorito ainda.'
                : 'Nenhum modelo salvo. Crie um com “Novo modelo” ou salve uma peça pela calculadora.'
          }
        />
      </div>

      <ModalCalculadora
        aberto={modalCalc.aberto}
        onFechar={() => setModalCalc({ aberto: false, modelo: null })}
        onSalvo={() => qc.invalidateQueries({ queryKey: ['modelos-peca'] })}
        modoModelo
        modeloEdicao={modalCalc.modelo}
        tipoItem="peca"
      />

      <Modal
        aberto={Boolean(modalExcluir)}
        onFechar={() => setModalExcluir(null)}
        titulo="Excluir modelo"
        largura="md"
      >
        {modalExcluir && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--texto-secundario)]">
              O modelo <strong className="text-[var(--texto)]">{modalExcluir.nome}</strong> será removido
              e não aparecerá mais ao adicionar peças em novos orçamentos.
            </p>
            <div className="rounded-lg border border-[var(--borda)] bg-[var(--fundo)]/50 px-3 py-2 text-sm">
              <p>
                <span className="text-[var(--texto-muted)]">Peça:</span> {modalExcluir.nomePeca}
              </p>
              <p className="mt-1">
                <span className="text-[var(--texto-muted)]">Composição:</span> {resumoExclusao}
              </p>
              <p className="mt-1">
                <span className="text-[var(--texto-muted)]">Qtd padrão:</span> {modalExcluir.quantidade}
              </p>
            </div>
            <p className="text-xs text-[var(--texto-muted)]">
              Orçamentos que já usaram esta receita não são alterados.
            </p>
            {erro && <p className="text-sm text-erro">{erro}</p>}
            <div className="flex justify-end gap-2">
              <Botao type="button" variante="fantasma" onClick={() => setModalExcluir(null)}>
                Cancelar
              </Botao>
              <Botao
                type="button"
                className="bg-erro text-white hover:opacity-90"
                onClick={() => excluir.mutate(modalExcluir.id)}
                disabled={excluir.isPending}
              >
                {excluir.isPending ? 'Excluindo...' : 'Excluir modelo'}
              </Botao>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
