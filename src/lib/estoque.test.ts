import { describe, expect, it } from 'vitest'
import type { PecaCalculo } from './calculadora'
import {
  disponivelMaterial,
  ehMovimentacaoManual,
  materiaisNecessariosAvulso,
  materiaisNecessariosPeca,
  mensagemFaltaEstoque,
  verificarDisponibilidadeMateriais,
} from './estoque'

const materiais = [
  { id: 'pla', nome: 'PLA preto', estoqueAtual: 100, estoqueReservado: 30, unidadeMedida: 'gr' },
  { id: 'ima', nome: 'Imã', estoqueAtual: 4, estoqueReservado: 1, unidadeMedida: 'un' },
]

describe('disponibilidade de estoque', () => {
  it('desconta o reservado do atual', () => {
    expect(disponivelMaterial(100, 30)).toBe(70)
  })

  it('reconhece só os códigos de movimentação manual', () => {
    expect(ehMovimentacaoManual('entrada_compra')).toBe(true)
    expect(ehMovimentacaoManual('baixa_pedido')).toBe(false)
    expect(ehMovimentacaoManual(null)).toBe(false)
  })

  it('multiplica filamento e insumo pela quantidade da peça', () => {
    const peca: PecaCalculo = {
      nomePeca: 'Chaveiro',
      tempoHoras: 1,
      tempoMinutos: 0,
      quantidade: 2,
      observacoes: '',
      filamentos: [{ materialId: 'pla', tipo: 'PLA', cor: 'preto', precoPorKg: 80, pesoG: 15 }],
      insumos: [{ materialId: 'ima', nome: 'Imã', quantidade: 1, custoUnitario: 0.5 }],
    }
    const mapa = materiaisNecessariosPeca(peca, materiais)
    expect(mapa.get('pla')).toMatchObject({ quantidade: 30, nome: 'PLA preto', unidadeMedida: 'gr' })
    expect(mapa.get('ima')).toMatchObject({ quantidade: 2, nome: 'Imã', unidadeMedida: 'un' })
  })

  it('lista falta só quando o necessário passa do disponível', () => {
    const necessarios = materiaisNecessariosAvulso(
      { nome: 'Imã avulso', quantidade: 10, custoUnitario: 1, materialId: 'ima', aplicarMargem: false },
      materiais,
    )
    const faltas = verificarDisponibilidadeMateriais(necessarios, materiais)
    expect(faltas).toEqual([
      {
        materialId: 'ima',
        nome: 'Imã',
        necessario: 10,
        disponivel: 3,
        unidadeMedida: 'un',
      },
    ])
    expect(mensagemFaltaEstoque(faltas)).toContain('necessário 10 un')
    expect(mensagemFaltaEstoque(faltas)).toContain('disponível 3 un')
  })
})
