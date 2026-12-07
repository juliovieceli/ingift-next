'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Palette } from 'lucide-react'
import { coresApi } from '@/lib/api'
import { BadgeStatus } from '@/componentes/ui/BadgeStatus'
import { Botao } from '@/componentes/ui/Botao'
import { CabecalhoPagina } from '@/componentes/ui/CabecalhoPagina'
import { Checkbox } from '@/componentes/ui/Checkbox'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { useConfirmacao } from '@/hooks/useConfirmacao'

type Cor = {
  id: string
  nome: string
  hex: string
  ativo: boolean
  ordem: number
}

export function PaginaCores() {
  const qc = useQueryClient()
  const { confirmar, Confirmacao } = useConfirmacao()
  const [aberto, setAberto] = useState(false)
  const [editando, setEditando] = useState<Cor | null>(null)
  const [nome, setNome] = useState('')
  const [hex, setHex] = useState('#888888')
  const [ordem, setOrdem] = useState(0)
  const [ativo, setAtivo] = useState(true)
  const [erro, setErro] = useState('')

  const cores = useQuery({
    queryKey: ['cores'],
    queryFn: () => coresApi.listar() as Promise<Cor[]>,
  })

  useAoMudar([aberto, editando], () => {
    if (!aberto) return
    setNome(editando?.nome ?? '')
    setHex(editando?.hex ?? '#888888')
    setOrdem(editando?.ordem ?? 0)
    setAtivo(editando?.ativo ?? true)
    setErro('')
  })

  const salvar = useMutation({
    mutationFn: async () => {
      if (!nome.trim()) throw new Error('Informe o nome da cor')
      await coresApi.salvar(editando?.id ?? null, { nome: nome.trim(), hex, ordem, ativo })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cores'] })
      setAberto(false)
      setEditando(null)
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  const excluir = useMutation({
    mutationFn: async (cor: Cor) => {
      if (!(await confirmar({
        titulo: 'Excluir cor',
        mensagem: `Excluir "${cor.nome}"? SKUs/materiais ligados ficarão sem cor.`,
        destrutivo: true,
        rotuloConfirmar: 'Excluir',
      }))) return
      await coresApi.excluir(cor.id)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cores'] }),
  })

  return (
    <div className="space-y-6">
      {Confirmacao}
      <CabecalhoPagina
        titulo="Cores"
        descricao="Cadastro de cores ligadas a materiais e SKUs da loja. Inativar uma cor esgota SKUs dessa cor."
        acoes={<Botao onClick={() => { setEditando(null); setAberto(true) }}>Nova cor</Botao>}
      />

      {(cores.data?.length ?? 0) === 0 && !cores.isLoading ? (
        <EstadoVazio
          icone={Palette}
          titulo="Nenhuma cor cadastrada"
          descricao="Cadastre cores para usar em materiais e variações de produto."
          acao={<Botao onClick={() => { setEditando(null); setAberto(true) }}>Nova cor</Botao>}
        />
      ) : (
        <TabelaDados
          idTabela="cores"
          dados={cores.data ?? []}
          chave={(c) => c.id}
          onLinhaClick={(c) => { setEditando(c); setAberto(true) }}
          vazio="Nenhuma cor cadastrada."
          colunas={[
            {
              id: 'cor',
              rotulo: 'Cor',
              obrigatoria: true,
              render: (c) => (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 rounded-full border border-[var(--borda)]" style={{ backgroundColor: c.hex }} />
                  {c.nome}
                </span>
              ),
            },
            { id: 'hex', rotulo: 'Hex', render: (c) => <span className="font-mono text-xs">{c.hex}</span> },
            {
              id: 'status',
              rotulo: 'Status',
              render: (c) => (
                <BadgeStatus rotulo={c.ativo ? 'Ativa' : 'Inativa'} variante={c.ativo ? 'sucesso' : 'alerta'} />
              ),
            },
            { id: 'ordem', rotulo: 'Ordem' },
          ]}
        />
      )}

      <Modal
        aberto={aberto}
        onFechar={() => setAberto(false)}
        titulo={editando ? 'Editar cor' : 'Nova cor'}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            salvar.mutate()
          }}
        >
          <Input rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-[var(--texto-secundario)]">Hex</span>
            <div className="flex gap-2">
              <input
                type="color"
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded border border-[var(--borda)] bg-transparent"
              />
              <Input value={hex} onChange={(e) => setHex(e.target.value)} className="flex-1" />
            </div>
          </label>
          <Input rotulo="Ordem" type="number" value={ordem} onChange={(e) => setOrdem(+e.target.value)} />
          <Checkbox rotulo="Ativa" checked={ativo} onChange={setAtivo} />
          {!ativo ? (
            <p className="text-xs text-[var(--texto-muted)]">
              Cores inativas tornam indisponíveis (Esgotado) os SKUs que as usam.
            </p>
          ) : null}
          {erro ? <p className="text-sm text-erro">{erro}</p> : null}
          <div className="flex justify-between gap-2">
            {editando ? (
              <Botao
                type="button"
                variante="fantasma"
                className="text-erro"
                onClick={() => excluir.mutate(editando)}
              >
                Excluir
              </Botao>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Botao type="button" variante="fantasma" onClick={() => setAberto(false)}>
                Cancelar
              </Botao>
              <Botao type="submit" disabled={salvar.isPending}>
                Salvar
              </Botao>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
