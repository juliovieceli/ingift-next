'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { pedidosApi } from '@/lib/api'
import { Botao } from '@/componentes/ui/Botao'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'

interface ItemPedido {
  id: string
  descricao: string
  quantidade: number
  valorTotal: number
  tipo: string
}

interface Props {
  aberto: boolean
  pedidoId: string
  item: ItemPedido | null
  onFechar: () => void
}

export function ModalEditarItemPedido({ aberto, pedidoId, item, onFechar }: Props) {
  const qc = useQueryClient()
  const [descricao, setDescricao] = useState('')
  const [quantidade, setQuantidade] = useState('1')
  const [valorTotal, setValorTotal] = useState('0')
  const [erro, setErro] = useState('')

  useAoMudar([aberto, item], () => {
    if (!aberto || !item) return
    setDescricao(item.descricao)
    setQuantidade(String(item.quantidade))
    setValorTotal(String(item.valorTotal))
    setErro('')
  })

  const salvar = useMutation({
    mutationFn: async () => {
      if (!item) throw new Error('Item inválido')
      const qtd = Number(quantidade)
      const total = Number(valorTotal)
      if (!descricao.trim()) throw new Error('Informe a descrição')
      if (!(qtd > 0)) throw new Error('Quantidade deve ser maior que zero')
      if (!(total >= 0)) throw new Error('Valor inválido')
      await pedidosApi.atualizarItem(pedidoId, item.id, {
        descricao: descricao.trim(),
        quantidade: qtd,
        valorTotal: total,
      })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pedido', pedidoId] })
      qc.invalidateQueries({ queryKey: ['pedidos'] })
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar item'),
  })

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Editar item" largura="md">
      <div className="space-y-4">
        <Input
          rotulo="Descrição"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
        />
        <Input
          rotulo="Quantidade"
          type="number"
          step="0.01"
          min="0.01"
          value={quantidade}
          onChange={(e) => setQuantidade(e.target.value)}
        />
        <Input
          rotulo="Valor (R$)"
          type="number"
          step="0.01"
          min="0"
          value={valorTotal}
          onChange={(e) => setValorTotal(e.target.value)}
        />
        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao type="button" disabled={salvar.isPending} onClick={() => salvar.mutate()}>
            {salvar.isPending ? 'Salvando…' : 'Salvar'}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
