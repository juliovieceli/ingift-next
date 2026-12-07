'use client'

import { useState } from 'react'
import { useAoMudar } from '@/hooks/useAoMudar'
import { useMutation } from '@tanstack/react-query'
import { Botao } from '@/componentes/ui/Botao'
import { CampoImagensCms } from '@/componentes/ui/CampoImagensCms'
import { Input } from '@/componentes/ui/Input'
import { Modal } from '@/componentes/ui/Modal'
import { modelosApi } from '@/lib/api'
import type { ModeloPecaComComposicao } from '@/lib/modeloPeca'

interface Props {
  aberto: boolean
  modelo: ModeloPecaComComposicao | null
  onFechar: () => void
  onSalvo: () => void
}

export function ModalEditarModelo({ aberto, modelo, onFechar, onSalvo }: Props) {
  const [nome, setNome] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [urlModelo, setUrlModelo] = useState('')
  const [urlsImagem, setUrlsImagem] = useState<string[]>([])
  const [erro, setErro] = useState('')

  useAoMudar([modelo, aberto], () => {
    if (!modelo || !aberto) return
    setNome(modelo.nome)
    setObservacoes(modelo.observacoes ?? '')
    setUrlModelo(modelo.urlModelo ?? '')
    setUrlsImagem(modelo.urlsImagem ?? [])
    setErro('')
  })

  const salvar = useMutation({
    mutationFn: async () => {
      if (!modelo) throw new Error('Modelo inválido')
      const nomeTrim = nome.trim()
      if (!nomeTrim) throw new Error('Informe o nome')
      await modelosApi.atualizar(modelo.id, {
        nome: nomeTrim,
        observacoes: observacoes.trim() || null,
        urlModelo: urlModelo.trim() || null,
        urlsImagem,
      })
    },
    onSuccess: () => {
      onSalvo()
      onFechar()
    },
    onError: (e) => setErro(e instanceof Error ? e.message : 'Erro ao salvar'),
  })

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Editar modelo" largura="lg">
      <div className="space-y-4">
        <Input
          rotulo="Nome do modelo"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          autoFocus
        />
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-[var(--texto-secundario)]">Observações</span>
          <textarea
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            rows={3}
            className="rounded-lg border border-[var(--borda)] bg-[var(--superficie)] px-3 py-2 text-[var(--texto)]"
            placeholder="Notas sobre a peça, impressão, acabamento…"
          />
        </label>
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
        {erro && <p className="text-sm text-erro">{erro}</p>}
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
          <Botao
            onClick={() => salvar.mutate()}
            disabled={salvar.isPending || !nome.trim()}
          >
            {salvar.isPending ? 'Salvando...' : 'Salvar'}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
