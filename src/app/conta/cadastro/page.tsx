'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authApi } from '@/lib/api'
import { urlLogin } from '@/lib/urlLogin'

export default function CadastroContaPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    nome: '',
    email: '',
    senha: '',
    documento: '',
    telefone: '',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    cidade: '',
    uf: '',
  })
  const [erro, setErro] = useState('')

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault()
    const { nome, email, senha, documento, telefone, cep, logradouro, numero, complemento, bairro, cidade, uf } = form
    try {
      await authApi.cadastro({
        nome,
        email,
        senha,
        documento,
        telefone,
        enderecoEntrega: { cep, logradouro, numero, complemento, bairro, cidade, uf },
      })
      router.push(`/conta/cadastro/enviado?email=${encodeURIComponent(email)}`)
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro no cadastro')
    }
  }

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }))

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-bold">Criar conta na loja InGift</h1>
      <p className="text-sm text-[var(--texto-secundario)]">Dados para nota fiscal e entrega</p>
      <form onSubmit={cadastrar} className="mt-6 grid gap-3 sm:grid-cols-2">
        {[
          ['nome', 'Nome completo'],
          ['email', 'E-mail'],
          ['senha', 'Senha'],
          ['documento', 'CPF/CNPJ'],
          ['telefone', 'Telefone'],
          ['cep', 'CEP'],
          ['logradouro', 'Logradouro'],
          ['numero', 'Número'],
          ['complemento', 'Complemento'],
          ['bairro', 'Bairro'],
          ['cidade', 'Cidade'],
          ['uf', 'UF'],
        ].map(([k, label]) => (
          <label key={k} className={k === 'nome' || k === 'email' ? 'sm:col-span-2' : ''}>
            <span className="text-sm">{label}</span>
            <input
              type={k === 'senha' ? 'password' : k === 'email' ? 'email' : 'text'}
              required={k !== 'complemento'}
              className="mt-1 w-full rounded border border-[var(--borda)] px-3 py-2"
              value={form[k as keyof typeof form]}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
        {erro && <p className="sm:col-span-2 text-sm text-red-600">{erro}</p>}
        <button type="submit" className="sm:col-span-2 rounded-lg bg-[var(--primaria)] py-3 text-white">
          Criar conta
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        Já tem conta? <Link href={urlLogin()}>Entrar</Link>
      </p>
    </div>
  )
}
