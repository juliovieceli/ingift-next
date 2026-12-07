'use client'

import { useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { estoqueApi } from '@/lib/api'
import { formatarMoeda } from '@/lib/calculadora'
import { Botao } from '@/componentes/ui/Botao'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { useOrdenacaoPaginacao } from '@/hooks/useOrdenacaoPaginacao'
import { ModalMovimentacaoEstoque } from '@/funcionalidades/admin/modais/ModalMovimentacaoEstoque'
import {
  ModalDetalheMovimentacao,
  type MovimentacaoDetalhe,
} from '@/funcionalidades/admin/modais/ModalDetalheMovimentacao'

export function PaginaMovimentacoes() {
  const qc = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [modalCriarManual, setModalCriarManual] = useState(false)
  const [detalheManual, setDetalheManual] = useState<MovimentacaoDetalhe | null>(null)
  const materialIdUrl = searchParams.get('materialId') ?? undefined
  const idUrl = searchParams.get('id') ?? undefined

  const modalCriarAberto = Boolean(materialIdUrl) || modalCriarManual

  const historico = useQuery({
    queryKey: ['movimentacoes'],
    queryFn: () => estoqueApi.listarMovimentacoes(100) as Promise<MovimentacaoDetalhe[]>,
  })

  const detalheNaLista = idUrl
    ? (historico.data?.find((m) => m.id === idUrl) ?? null)
    : null

  const detalhePorId = useQuery({
    queryKey: ['movimentacao', idUrl],
    enabled: Boolean(idUrl) && !detalheNaLista,
    queryFn: async () => {
      if (!idUrl) return null
      return estoqueApi.obterMovimentacao(idUrl) as Promise<MovimentacaoDetalhe | null>
    },
  })

  const detalheViaUrl = detalheNaLista ?? detalhePorId.data ?? null
  const detalhe = detalheViaUrl ?? detalheManual
  const abriuViaUrl = Boolean(detalheViaUrl)

  const tabela = useOrdenacaoPaginacao(historico.data ?? [], 'criadoEm', 'desc')

  const atualizarParams = (mutate: (params: URLSearchParams) => void) => {
    const next = new URLSearchParams(searchParams.toString())
    mutate(next)
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname)
  }

  const limparParamId = () => {
    if (!searchParams.has('id')) return
    atualizarParams((p) => p.delete('id'))
  }

  const fecharDetalhe = () => {
    setDetalheManual(null)
    limparParamId()
  }

  const fecharModalCriar = () => {
    setModalCriarManual(false)
    if (materialIdUrl) {
      atualizarParams((p) => p.delete('materialId'))
    }
  }

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['movimentacoes'] })
    qc.invalidateQueries({ queryKey: ['materiais'] })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-[var(--texto)]">Movimentações de estoque</h2>
        <Botao onClick={() => setModalCriarManual(true)}>Nova movimentação</Botao>
      </div>

      <TabelaDados
        idTabela="movimentacoes-estoque"
        colunasPadraoMobile={['numeroSequencial', 'criadoEm', 'material', 'tipo', 'quantidade']}
        onLinhaClick={(m) => {
          setDetalheManual(m)
        }}
        colunas={[
          {
            id: 'numeroSequencial',
            rotulo: '#',
            ordenavel: true,
            render: (m) => `#${m.numeroSequencial}`,
          },
          {
            id: 'criadoEm',
            rotulo: 'Data',
            ordenavel: true,
            render: (m) => new Date(m.criadoEm).toLocaleDateString('pt-BR'),
          },
          { id: 'material', rotulo: 'Material', render: (m) => m.Material?.nome ?? '—' },
          { id: 'tipo', rotulo: 'Tipo', render: (m) => m.EstoqueTipoMovimentacao?.nome ?? '—' },
          {
            id: 'quantidade',
            rotulo: 'Qtd',
            render: (m) => `${m.quantidade ?? 0} ${m.Material?.unidadeMedida ?? ''}`,
          },
          {
            id: 'valorTotal',
            rotulo: 'Valor',
            render: (m) => (m.valorTotal != null ? formatarMoeda(Number(m.valorTotal)) : '—'),
          },
          { id: 'fornecedor', rotulo: 'Fornecedor', render: (m) => m.fornecedor ?? '—' },
          { id: 'observacoes', rotulo: 'Obs', render: (m) => m.observacoes ?? '—' },
        ]}
        dados={tabela.dadosPaginados}
        chave={(m) => m.id}
        ordenacao={tabela.ordenacao}
        onOrdenar={tabela.alternarOrdenacao}
        pagina={tabela.pagina}
        totalPaginas={tabela.totalPaginas}
        totalItens={tabela.totalItens}
        itensPorPagina={tabela.itensPorPagina}
        onPagina={tabela.irParaPagina}
        onItensPorPagina={tabela.setItensPorPagina}
        vazio="Nenhuma movimentação registrada."
      />

      <ModalMovimentacaoEstoque
        aberto={modalCriarAberto}
        materialIdInicial={materialIdUrl}
        onFechar={fecharModalCriar}
        onSalvo={invalidar}
      />

      <ModalDetalheMovimentacao
        aberto={Boolean(detalhe)}
        movimentacao={detalhe}
        voltarComHistorico={abriuViaUrl}
        onFechar={fecharDetalhe}
        onExcluido={() => {
          fecharDetalhe()
          invalidar()
        }}
      />
    </div>
  )
}
