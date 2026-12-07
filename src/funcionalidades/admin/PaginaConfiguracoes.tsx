'use client'

import { useCallback, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatarMoeda } from '@/lib/calculadora'
import { configuracoesApi, usuariosAdminApi, type UsuarioAdminResumo } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Card, TituloCard } from '@/componentes/ui/Card'
import { Input } from '@/componentes/ui/Input'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { useOrdenacaoPaginacao } from '@/hooks/useOrdenacaoPaginacao'
import { ModalConfigSistema } from '@/funcionalidades/admin/modais/ModalConfigSistema'
import { ModalStatusOrcamento } from '@/funcionalidades/admin/modais/ModalStatusOrcamento'
import { ModalTaxaGateway } from '@/funcionalidades/admin/modais/ModalTaxaGateway'
import type { Database, PedidoVendaStatus, TaxaGatewayPagamento } from '@/tipos/database'

type ConfigSistema = Database['public']['Tables']['SistemaConfiguracao']['Row']

export function PaginaConfiguracoes() {
  const qc = useQueryClient()
  const [modalStatus, setModalStatus] = useState<{ aberto: boolean; status: PedidoVendaStatus | null }>({
    aberto: false,
    status: null,
  })
  const [modalSistema, setModalSistema] = useState(false)
  const [modalTaxa, setModalTaxa] = useState<{ aberto: boolean; taxa: TaxaGatewayPagamento | null }>({
    aberto: false,
    taxa: null,
  })
  const [emailPromover, setEmailPromover] = useState('')
  const [msgPromover, setMsgPromover] = useState('')
  const [erroPromover, setErroPromover] = useState('')

  const status = useQuery({
    queryKey: ['status-pedido'],
    queryFn: () => configuracoesApi.listarStatus() as Promise<PedidoVendaStatus[]>,
  })

  const sistema = useQuery({
    queryKey: ['config-sistema'],
    queryFn: () => configuracoesApi.obterSistema() as Promise<ConfigSistema | null>,
  })

  const taxasGateway = useQuery({
    queryKey: ['taxas-gateway'],
    queryFn: () => configuracoesApi.listarTaxasGateway() as Promise<TaxaGatewayPagamento[]>,
  })

  const usuarios = useQuery({
    queryKey: ['usuarios-admin'],
    queryFn: () => usuariosAdminApi.listar(),
  })

  const dados = status.data ?? []
  const tabela = useOrdenacaoPaginacao(dados, 'ordem', 'asc')

  const abrirEditarStatus = useCallback((s: PedidoVendaStatus) => {
    setModalStatus({ aberto: true, status: s })
  }, [])

  const promover = useMutation({
    mutationFn: async () => {
      const email = emailPromover.trim()
      if (!email) throw new Error('Informe o e-mail')
      return usuariosAdminApi.promover(email)
    },
    onSuccess: (r) => {
      setErroPromover('')
      setMsgPromover(
        r.jaEraAdmin
          ? 'Este usuário já era admin ativo.'
          : 'Usuário promovido a admin com sucesso.',
      )
      setEmailPromover('')
      qc.invalidateQueries({ queryKey: ['usuarios-admin'] })
    },
    onError: (e) => {
      setMsgPromover('')
      setErroPromover(e instanceof Error ? e.message : 'Erro ao promover')
    },
  })

  const admins = (usuarios.data ?? []).filter((u) => u.papel === 'admin')

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-[var(--texto)]">Configurações</h2>

      <Card className="flex items-center justify-between">
        <div>
          <TituloCard>Sistema</TituloCard>
          <p className="text-sm text-[var(--texto-secundario)]">
            Validade padrão de orçamentos:{' '}
            <strong>{sistema.data?.validadeOrcamentoDias ?? 15} dias</strong>
          </p>
        </div>
        <Botao variante="fantasma" onClick={() => setModalSistema(true)}>
          Editar
        </Botao>
      </Card>

      <div>
        <div className="mb-4">
          <h3 className="font-semibold text-[var(--texto)]">Taxas gateway (presencial)</h3>
          <p className="text-sm text-[var(--texto-muted)]">
            Stripe Cartão e Pix — embutidas no preço final da calculadora. Loja do site usa o líquido
            (sem gateway).
          </p>
        </div>
        <TabelaDados
          idTabela="config-taxas-gateway"
          colunasPadraoMobile={['nome', 'percentual', 'taxaFixa', 'acoes']}
          colunas={[
            { id: 'nome', rotulo: 'Nome', obrigatoria: true },
            {
              id: 'provedor',
              rotulo: 'Provedor',
              render: (t) => t.provedor,
            },
            {
              id: 'metodo',
              rotulo: 'Método',
              render: (t) => t.metodo,
            },
            {
              id: 'percentual',
              rotulo: '%',
              render: (t) => `${(Number(t.percentual) * 100).toFixed(2)}%`,
            },
            {
              id: 'taxaFixa',
              rotulo: 'Fixa',
              render: (t) => formatarMoeda(Number(t.taxaFixa)),
            },
            {
              id: 'padraoPresencial',
              rotulo: 'Padrão',
              render: (t) => (t.padraoPresencial ? 'Sim' : '—'),
            },
            {
              id: 'ativo',
              rotulo: 'Ativo',
              render: (t) => (t.ativo ? 'Sim' : 'Não'),
            },
            {
              id: 'acoes',
              rotulo: '',
              render: (t) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setModalTaxa({ aberto: true, taxa: t })
                  }}
                  className="text-sm text-secondary-600 hover:underline"
                >
                  Editar
                </button>
              ),
            },
          ]}
          dados={taxasGateway.data ?? []}
          chave={(t) => t.id}
          onLinhaClick={(t) => setModalTaxa({ aberto: true, taxa: t })}
          vazio="Nenhuma taxa cadastrada. Execute a migration 055."
        />
      </div>

      <Card>
        <TituloCard>Administradores</TituloCard>
        <p className="mt-1 text-sm text-[var(--texto-secundario)]">
          Só um admin ativo pode promover outro usuário. A pessoa precisa ter se cadastrado na
          loja antes (e-mail confirmado).
        </p>

        {admins.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-[var(--texto)]">
            {admins.map((u: UsuarioAdminResumo) => (
              <li key={u.id} className="flex flex-wrap gap-x-2">
                <span className="font-medium">{u.nomeCompleto}</span>
                <span className="text-[var(--texto-muted)]">{u.email ?? u.id}</span>
                {!u.ativo && <span className="text-alerta">(inativo)</span>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1">
            <Input
              rotulo="E-mail do usuário"
              type="email"
              value={emailPromover}
              onChange={(e) => setEmailPromover(e.target.value)}
              placeholder="usuario@email.com"
            />
          </div>
          <Botao
            onClick={() => promover.mutate()}
            disabled={promover.isPending || !emailPromover.trim()}
          >
            {promover.isPending ? 'Promovendo…' : 'Tornar admin'}
          </Botao>
        </div>
        {msgPromover && <p className="mt-2 text-sm text-sucesso">{msgPromover}</p>}
        {erroPromover && <p className="mt-2 text-sm text-erro">{erroPromover}</p>}
      </Card>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-[var(--texto)]">Status de pedido</h3>
            <p className="text-sm text-[var(--texto-muted)]">
              Flags controlam reserva, baixa e travamento (orcamento, venda e consignação).
            </p>
          </div>
          <Botao onClick={() => setModalStatus({ aberto: true, status: null })}>Novo status</Botao>
        </div>

        <TabelaDados
          idTabela="config-status-pedido"
          colunasPadraoMobile={['ordem', 'nome', 'ativo', 'acoes']}
          colunas={[
            { id: 'ordem', rotulo: 'Ordem', ordenavel: true },
            { id: 'nome', rotulo: 'Nome', ordenavel: true },
            {
              id: 'codigo',
              rotulo: 'Código',
              render: (s) => <span className="font-mono text-xs">{s.codigo}</span>,
            },
            { id: 'reservaEstoque', rotulo: 'Reserva', render: (s) => (s.reservaEstoque ? '✓' : '—') },
            { id: 'baixaEstoque', rotulo: 'Baixa', render: (s) => (s.baixaEstoque ? '✓' : '—') },
            { id: 'travaEdicao', rotulo: 'Trava', render: (s) => (s.travaEdicao ? '✓' : '—') },
            { id: 'ativo', rotulo: 'Ativo', render: (s) => (s.ativo ? 'Sim' : 'Não') },
            {
              id: 'acoes',
              rotulo: '',
              render: (s) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    abrirEditarStatus(s)
                  }}
                  className="text-sm text-secondary-600 hover:underline"
                >
                  Editar
                </button>
              ),
            },
          ]}
          dados={tabela.dadosPaginados}
          chave={(s) => s.id}
          ordenacao={tabela.ordenacao}
          onOrdenar={tabela.alternarOrdenacao}
          onLinhaClick={abrirEditarStatus}
          pagina={tabela.pagina}
          totalPaginas={tabela.totalPaginas}
          totalItens={tabela.totalItens}
          itensPorPagina={tabela.itensPorPagina}
          onPagina={tabela.irParaPagina}
          onItensPorPagina={tabela.setItensPorPagina}
        />
      </div>

      <ModalStatusOrcamento
        aberto={modalStatus.aberto}
        status={modalStatus.status}
        onFechar={() => setModalStatus({ aberto: false, status: null })}
        onSalvo={() => qc.invalidateQueries({ queryKey: ['status-pedido'] })}
      />

      <ModalConfigSistema
        aberto={modalSistema}
        config={sistema.data ?? null}
        onFechar={() => setModalSistema(false)}
        onSalvo={() => qc.invalidateQueries({ queryKey: ['config-sistema'] })}
      />

      <ModalTaxaGateway
        aberto={modalTaxa.aberto}
        taxa={modalTaxa.taxa}
        onFechar={() => setModalTaxa({ aberto: false, taxa: null })}
        onSalvo={() => qc.invalidateQueries({ queryKey: ['taxas-gateway'] })}
      />
    </div>
  )
}
