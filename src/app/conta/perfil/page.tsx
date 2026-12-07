'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

const CAMPOS_ENDERECO = [
  { key: 'cep', label: 'CEP' },
  { key: 'logradouro', label: 'Logradouro' },
  { key: 'numero', label: 'Número' },
  { key: 'complemento', label: 'Complemento' },
  { key: 'bairro', label: 'Bairro' },
  { key: 'cidade', label: 'Cidade' },
  { key: 'uf', label: 'UF' },
] as const

export default function PerfilContaPage() {
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [documento, setDocumento] = useState('')
  const [telefone, setTelefone] = useState('')
  const [endereco, setEndereco] = useState<Record<string, string>>({})
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    fetch('/api/conta/perfil')
      .then((r) => r.json())
      .then((json) => {
        const p = json.data ?? json
        setNome(p.nome ?? '')
        setEmail(p.email ?? '')
        setDocumento(p.documento ?? '')
        setTelefone(p.telefone ?? '')
        if (p.enderecoEntrega) setEndereco(p.enderecoEntrega)
      })
      .catch(() => setErro('Não foi possível carregar o perfil'))
  }, [])

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setMensagem('')
    try {
      const res = await fetch('/api/conta/perfil', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documento,
          telefone,
          enderecoEntrega: endereco,
        }),
      })
      if (!res.ok) throw new Error('Erro ao salvar')
      setMensagem('Perfil atualizado.')
    } catch {
      setErro('Erro ao salvar perfil')
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Meu perfil</h1>
        <Link href="/conta/pedidos" className="text-sm text-[var(--primaria)]">
          Meus pedidos
        </Link>
      </div>
      <form onSubmit={salvar} className="mt-6 space-y-3">
        <p className="text-sm text-[var(--texto-muted)]">{nome}</p>
        <p className="text-sm text-[var(--texto-muted)]">{email}</p>
        <label className="block">
          <span className="text-sm">CPF/CNPJ</span>
          <input
            required
            className="mt-1 w-full rounded border border-[var(--borda)] px-3 py-2"
            value={documento}
            onChange={(e) => setDocumento(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="text-sm">Telefone</span>
          <input
            required
            className="mt-1 w-full rounded border border-[var(--borda)] px-3 py-2"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
          />
        </label>
        {CAMPOS_ENDERECO.map(({ key, label }) => (
          <label key={key} className="block">
            <span className="text-sm">{label}</span>
            <input
              required={key !== 'complemento'}
              className="mt-1 w-full rounded border border-[var(--borda)] px-3 py-2"
              value={endereco[key] ?? ''}
              onChange={(e) => setEndereco((p) => ({ ...p, [key]: e.target.value }))}
            />
          </label>
        ))}
        {mensagem && <p className="text-sm text-green-600">{mensagem}</p>}
        {erro && <p className="text-sm text-[var(--erro)]">{erro}</p>}
        <button
          type="submit"
          className="w-full rounded-lg bg-[var(--primaria)] py-3 font-medium text-[var(--primaria-fg)]"
        >
          Salvar
        </button>
      </form>
    </div>
  )
}
