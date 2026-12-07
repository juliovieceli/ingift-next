'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation } from '@tanstack/react-query'
import { configuracoesApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Checkbox } from '@/componentes/ui/Checkbox'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import type { PedidoVendaStatus } from '@/tipos/database'

interface Props {
  aberto: boolean
  status: PedidoVendaStatus | null
  onFechar: () => void
  onSalvo: () => void
}

const vazio = {
  codigo: '',
  nome: '',
  ordem: 0,
  cor: '',
  ativo: true,
  travaEdicao: false,
  reservaEstoque: false,
  baixaEstoque: false,
  liberaReserva: false,
  visivelCliente: false,
}

export function ModalStatusOrcamento({ aberto, status, onFechar, onSalvo }: Props) {
  const [form, setForm] = useState(vazio)
  const [erro, setErro] = useState('')

  useAoMudar([status, aberto], () => {
    if (status) {
      setForm({
        codigo: status.codigo,
        nome: status.nome,
        ordem: status.ordem,
        cor: status.cor ?? '',
        ativo: status.ativo,
        travaEdicao: status.travaEdicao,
        reservaEstoque: status.reservaEstoque,
        baixaEstoque: status.baixaEstoque,
        liberaReserva: status.liberaReserva,
        visivelCliente: status.visivelCliente,
      })
    } else {
      setForm(vazio)
    }
    setErro('')
  })

  const salvar = useMutation({
    mutationFn: async () => {
      const payload = {
        nome: form.nome,
        ordem: form.ordem,
        cor: form.cor || null,
        ativo: form.ativo,
        travaEdicao: form.travaEdicao,
        reservaEstoque: form.reservaEstoque,
        baixaEstoque: form.baixaEstoque,
        liberaReserva: form.liberaReserva,
        visivelCliente: form.visivelCliente,
        ...(status ? {} : { codigo: form.codigo }),
      }
      await configuracoesApi.salvarStatus(status?.id ?? null, payload)
    },
    onSuccess: () => { onSalvo(); onFechar() },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo={status ? 'Editar status' : 'Novo status'}>
      <form onSubmit={(e) => { e.preventDefault(); salvar.mutate() }} className="flex flex-col gap-3">
        <Input
          rotulo="Código"
          value={form.codigo}
          onChange={(e) => setForm({ ...form, codigo: e.target.value })}
          disabled={Boolean(status)}
          required
        />
        <Input rotulo="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
        <Input rotulo="Ordem" type="number" value={form.ordem} onChange={(e) => setForm({ ...form, ordem: +e.target.value })} />
        <Input rotulo="Cor (hex ou nome)" value={form.cor} onChange={(e) => setForm({ ...form, cor: e.target.value })} />
        <Checkbox rotulo="Ativo" checked={form.ativo} onChange={(ativo) => setForm({ ...form, ativo })} />
        <Checkbox rotulo="Trava edição" checked={form.travaEdicao} onChange={(travaEdicao) => setForm({ ...form, travaEdicao })} />
        <Checkbox rotulo="Reserva estoque" checked={form.reservaEstoque} onChange={(reservaEstoque) => setForm({ ...form, reservaEstoque })} />
        <Checkbox rotulo="Baixa estoque" checked={form.baixaEstoque} onChange={(baixaEstoque) => setForm({ ...form, baixaEstoque })} />
        <Checkbox rotulo="Libera reserva" checked={form.liberaReserva} onChange={(liberaReserva) => setForm({ ...form, liberaReserva })} />
        <Checkbox rotulo="Visível ao cliente" checked={form.visivelCliente} onChange={(visivelCliente) => setForm({ ...form, visivelCliente })} />
        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onFechar}>Cancelar</Botao>
          <Botao type="submit" disabled={salvar.isPending}>Salvar</Botao>
        </div>
      </form>
    </Modal>
  )
}
