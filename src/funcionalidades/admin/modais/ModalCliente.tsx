'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { selecionarTextoAoFocar } from '@/lib/selecionarAoFocar'
import { useMutation } from '@tanstack/react-query'
import { clientesApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Checkbox } from '@/componentes/ui/Checkbox'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { useConfirmacao } from '@/hooks/useConfirmacao'
import type { Cliente } from '@/tipos/database'

interface Props {
  aberto: boolean
  cliente: Cliente | null
  onFechar: () => void
  onSalvo: () => void
}

const vazio = {
  nome: '',
  telefone: '',
  email: '',
  documento: '',
  endereco: '',
  observacoes: '',
  ativo: true,
}

function formDeCliente(cliente: Cliente | null) {
  if (!cliente) return vazio
  return {
    nome: cliente.nome,
    telefone: cliente.telefone ?? '',
    email: cliente.email ?? '',
    documento: cliente.documento ?? '',
    endereco: cliente.endereco ?? '',
    observacoes: cliente.observacoes ?? '',
    ativo: cliente.ativo,
  }
}

export function ModalCliente({ aberto, cliente, onFechar, onSalvo }: Props) {
  const [form, setForm] = useState(() => formDeCliente(cliente))
  const [erro, setErro] = useState('')
  const { confirmar, Confirmacao } = useConfirmacao()

  useAoMudar([cliente, aberto], () => {
    setForm(formDeCliente(cliente))
    setErro('')
  })

  const salvar = useMutation({
    mutationFn: async () => {
      const payload = {
        nome: form.nome,
        telefone: form.telefone || null,
        email: form.email || null,
        documento: form.documento || null,
        endereco: form.endereco || null,
        observacoes: form.observacoes || null,
        ativo: form.ativo,
      }
      if (cliente) {
        await clientesApi.atualizar(cliente.id, payload)
      } else {
        await clientesApi.criar(payload)
      }
    },
    onSuccess: () => {
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  const excluir = useMutation({
    mutationFn: async () => {
      if (!cliente) throw new Error('Cliente inválido')
      if (!(await confirmar({
        titulo: 'Excluir cliente',
        mensagem: `Excluir cliente "${cliente.nome}"? Esta ação não pode ser desfeita.`,
        destrutivo: true,
        rotuloConfirmar: 'Excluir',
      }))) return
      await clientesApi.excluir(cliente.id)
    },
    onSuccess: () => {
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao excluir'),
  })

  return (
    <>
      {Confirmacao}
      <Modal aberto={aberto} onFechar={onFechar} titulo={cliente ? 'Editar cliente' : 'Novo cliente'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          salvar.mutate()
        }}
        className="flex flex-col gap-3"
      >
        <Input rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
        <Input rotulo="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
        <Input rotulo="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <Input rotulo="Documento" value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} />
        <Input rotulo="Endereço" value={form.endereco} onChange={(e) => setForm({ ...form, endereco: e.target.value })} />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--texto-secundario)]">Observações</span>
          <textarea
            value={form.observacoes}
            onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
            onFocus={selecionarTextoAoFocar}
            className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2"
            rows={2}
          />
        </label>
        {cliente && (
          <Checkbox rotulo="Ativo" checked={form.ativo} onChange={(ativo) => setForm({ ...form, ativo })} />
        )}
        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="flex items-center justify-between gap-2 pt-2">
          {cliente ? (
            <button
              type="button"
              onClick={() => excluir.mutate()}
              disabled={excluir.isPending || salvar.isPending}
              className="text-sm text-erro hover:underline disabled:opacity-50"
            >
              {excluir.isPending ? 'Excluindo...' : 'Excluir cliente'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Botao type="button" variante="fantasma" onClick={onFechar}>Cancelar</Botao>
            <Botao type="submit" disabled={salvar.isPending || excluir.isPending}>
              {salvar.isPending ? 'Salvando...' : 'Salvar'}
            </Botao>
          </div>
        </div>
      </form>
    </Modal>
    </>
  )
}
