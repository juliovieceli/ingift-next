'use client'

import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Package, LayoutList } from 'lucide-react'
import { cmsApi } from '@/lib/api'
import { Abas } from '@/componentes/ui/Abas'
import { BadgeStatus } from '@/componentes/ui/BadgeStatus'
import { Botao } from '@/componentes/ui/Botao'
import { CabecalhoPagina } from '@/componentes/ui/CabecalhoPagina'
import { EstadoVazio } from '@/componentes/ui/EstadoVazio'
import { TabelaDados } from '@/componentes/ui/TabelaDados'
import { ModalPortfolio } from '@/funcionalidades/cms/modais/ModalPortfolio'
import { ModalSecao } from '@/funcionalidades/cms/modais/ModalSecao'
import { NOMES_SECAO, normalizarSlug } from '@/funcionalidades/cms/secaoCms'
import { parseConteudo } from '@/lib/parseConteudo'
import { parseConteudoServicos } from '@/funcionalidades/landing/conteudoServicos'
import { parseConteudoMarca } from '@/funcionalidades/landing/conteudoMarca'
import type { PortfolioItem, SecaoLanding } from '@/tipos/database'

type Aba = 'secoes' | 'produtos'

function previewSecao(secao: SecaoLanding): string {
  const c = parseConteudo(secao.conteudo)
  const slug = normalizarSlug(secao.slug)
  if (slug === 'marca') {
    const m = parseConteudoMarca(c)
    return `${m.nomeMarca} — ${m.urlLogo}`
  }
  if (slug === 'servicos') {
    return parseConteudoServicos(c).map((i) => i.titulo).join(', ')
  }
  if (slug === 'sobre' && typeof c.texto === 'string') return c.texto
  if (slug === 'hero') {
    const frases = Array.isArray(c.frasesRotativas) ? (c.frasesRotativas as string[]).join(' · ') : ''
    return [c.titulo, frases].filter(Boolean).join(' — ')
  }
  if (slug === 'portfolio') {
    return String(c.subtitulo ?? '')
  }
  if (slug === 'contato') {
    const redes = ['instagram', 'tiktok', 'youtube', 'shopee']
      .map((k) => c[k])
      .filter(Boolean)
    const partes = [c.whatsapp && `WhatsApp: ${c.whatsapp}`, redes.length && `${redes.length} rede(s)`].filter(Boolean)
    return partes.join(' · ') || 'Sem dados'
  }
  const vals = Object.values(c).flat().filter(Boolean)
  return vals.length > 0 ? String(vals[0]) : ''
}

function badgeProduto(item: PortfolioItem) {
  if (!item.publicado) return <BadgeStatus rotulo="Rascunho" variante="muted" />
  if (!item.disponivelVenda) return <BadgeStatus rotulo="Esgotado" variante="alerta" />
  return <BadgeStatus rotulo="Disponível" variante="sucesso" />
}

export function PaginaCms() {
  const [aba, setAba] = useState<Aba>('secoes')
  const qc = useQueryClient()
  const [modalSecao, setModalSecao] = useState<{ aberto: boolean; secao: SecaoLanding | null }>({
    aberto: false,
    secao: null,
  })
  const [modalPortfolio, setModalPortfolio] = useState<{
    aberto: boolean
    item: PortfolioItem | null
  }>({
    aberto: false,
    item: null,
  })

  const secoes = useQuery({
    queryKey: ['cms-secoes'],
    queryFn: () => cmsApi.listarSecoes() as Promise<SecaoLanding[]>,
  })

  const produtos = useQuery({
    queryKey: ['cms-portfolio'],
    queryFn: () => cmsApi.listarPortfolio() as Promise<PortfolioItem[]>,
  })

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ['cms-secoes'] })
    qc.invalidateQueries({ queryKey: ['cms-portfolio'] })
    qc.invalidateQueries({ queryKey: ['landing'] })
  }

  const abrirSecao = useCallback((secao: SecaoLanding) => {
    setModalSecao({ aberto: true, secao })
  }, [])

  const abrirItem = (item: PortfolioItem | null) => {
    setModalPortfolio({ aberto: true, item })
  }

  const linhasSecoes = (secoes.data ?? []).map((secao) => ({
    id: secao.id,
    slug: secao.slug,
    nome: NOMES_SECAO[secao.slug] ?? NOMES_SECAO[normalizarSlug(secao.slug)] ?? secao.titulo,
    publicado: secao.publicado,
    preview: previewSecao(secao),
    secao,
  }))

  const listaProdutos = produtos.data ?? []

  return (
    <div className="space-y-6">
      <CabecalhoPagina titulo="Conteúdo do site" />
      <Abas
        variante="pills"
        abas={[
          { id: 'secoes', rotulo: (
            <span className="inline-flex items-center gap-1.5">
              <LayoutList className="h-4 w-4" /> Seções
            </span>
          ) },
          { id: 'produtos', rotulo: (
            <span className="inline-flex items-center gap-1.5">
              <Package className="h-4 w-4" /> Produtos
            </span>
          ) },
        ]}
        abaAtiva={aba}
        onMudarAba={(id) => setAba(id as Aba)}
      />

      {aba === 'secoes' && (
        <>
          {secoes.isLoading && <p className="text-sm text-[var(--texto-muted)]">Carregando seções...</p>}
          {secoes.isError && (
            <p className="text-sm text-erro">
              Erro ao carregar seções: {secoes.error instanceof Error ? secoes.error.message : 'Erro desconhecido'}
            </p>
          )}
          <TabelaDados
            idTabela="cms-secoes"
            colunasPadraoMobile={['nome', 'publicado', 'acoes']}
            colunas={[
              { id: 'nome', rotulo: 'Seção', obrigatoria: true },
              { id: 'slug', rotulo: 'Slug', render: (s) => <span className="font-mono text-xs">{s.slug}</span> },
              {
                id: 'publicado',
                rotulo: 'Status',
                render: (s) => (
                  <BadgeStatus
                    rotulo={s.publicado ? 'Publicado' : 'Rascunho'}
                    variante={s.publicado ? 'sucesso' : 'muted'}
                  />
                ),
              },
              {
                id: 'preview',
                rotulo: 'Conteúdo',
                render: (s) => (
                  <span className="line-clamp-1 text-[var(--texto-secundario)]">
                    {s.preview ? s.preview.slice(0, 60) + (s.preview.length > 60 ? '…' : '') : '—'}
                  </span>
                ),
              },
              {
                id: 'acoes',
                rotulo: '',
                render: (s) => (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      abrirSecao(s.secao)
                    }}
                    className="text-sm text-secondary-600 hover:underline"
                  >
                    Editar
                  </button>
                ),
              },
            ]}
            dados={linhasSecoes}
            chave={(s) => s.id}
            onLinhaClick={(s) => abrirSecao(s.secao)}
            vazio="Nenhuma seção cadastrada. Execute as migrations do Supabase."
          />
        </>
      )}

      {aba === 'produtos' && (
        <>
          <div className="flex justify-end">
            <Botao onClick={() => abrirItem(null)}>Novo produto</Botao>
          </div>
          {produtos.isError && (
            <p className="text-sm text-erro">
              Erro ao carregar produtos:{' '}
              {produtos.error instanceof Error ? produtos.error.message : 'Erro desconhecido'}
            </p>
          )}
          {listaProdutos.length === 0 && !produtos.isLoading && !produtos.isError ? (
            <EstadoVazio
              icone={Package}
              titulo="Nenhum produto cadastrado"
              descricao="Cadastre produtos para exibir na loja e nos destaques da home."
              acao={<Botao onClick={() => abrirItem(null)}>Novo produto</Botao>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {listaProdutos.map((item) => {
                const preview = item.urlsImagem[0]
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => abrirItem(item)}
                    className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--borda)] bg-[var(--superficie)] text-left transition hover:border-secondary-500/50"
                  >
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={preview}
                        alt={item.titulo}
                        loading="lazy"
                        decoding="async"
                        className="aspect-video w-full shrink-0 object-cover"
                      />
                    ) : (
                      <div className="flex aspect-video w-full shrink-0 items-center justify-center bg-[var(--superficie-elevada)] text-sm text-[var(--texto-muted)]">
                        Sem imagem
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 min-h-11 flex-1 font-semibold leading-snug text-[var(--texto)]">
                          {item.titulo}
                        </h3>
                        {badgeProduto(item)}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.destaque ? <BadgeStatus rotulo="Destaque" variante="secundario" /> : null}
                        {item.urlsImagem.length > 1 ? (
                          <span className="text-xs text-[var(--texto-muted)]">{item.urlsImagem.length} fotos</span>
                        ) : null}
                      </div>
                      <p className="mt-auto pt-2 text-xs text-[var(--texto-muted)]">Ordem: {item.ordem}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}

      <ModalSecao
        aberto={modalSecao.aberto}
        secao={modalSecao.secao}
        onFechar={() => setModalSecao({ aberto: false, secao: null })}
        onSalvo={invalidar}
      />

      <ModalPortfolio
        aberto={modalPortfolio.aberto}
        item={modalPortfolio.item}
        onFechar={() => setModalPortfolio({ aberto: false, item: null })}
        onSalvo={invalidar}
      />
    </div>
  )
}
