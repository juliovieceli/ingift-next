export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type Tabela<T extends Record<string, unknown>> = {
  Row: T
  Insert: Partial<T> & Record<string, unknown>
  Update: Partial<T>
}

export interface Database {
  public: {
    Tables: {
      Perfil: Tabela<{
        id: string
        nomeCompleto: string
        papel: string
        ativo: boolean
        criadoEm: string
        atualizadoEm: string
      }>
      ImpressoraConfiguracao: Tabela<{
        id: string
        nome: string
        modelo: string | null
        consumoKwh: number
        precoKwh: number
        valorMaquina: number
        vidaUtilHoras: number
        margemMultiplicador: number
        taxaFalha: number
        taxaMarketplace: number
        ativo: boolean
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      SistemaConfiguracao: Tabela<{
        id: number
        validadeOrcamentoDias: number
        templateMargemMultiplicador: number
        templateTaxaFalha: number
        templateTaxaMarketplace: number
        templateCustoEmbalagem: number
        templateCustoFrete: number
        templateCustoAcabamento: number
        templateOutrosFixos: number
        pedidoFechamentoContaCaixaId: string | null
        pedidoFechamentoPlanoReceitaId: string | null
        pedidoFechamentoPlanoDespesaTaxaId: string | null
        cepOrigem: string | null
        pacotePadraoComprimentoCm: number
        pacotePadraoLarguraCm: number
        pacotePadraoAlturaCm: number
        pacotePadraoPesoMinimoG: number
        freteRemetenteNome: string | null
        freteRemetenteDocumento: string | null
        freteRemetenteTelefone: string | null
        freteRemetenteEmail: string | null
        freteRemetenteLogradouro: string | null
        freteRemetenteNumero: string | null
        freteRemetenteComplemento: string | null
        freteRemetenteBairro: string | null
        freteRemetenteCidade: string | null
        freteRemetenteUf: string | null
        atualizadoEm: string
        atualizadoPor: string | null
      }>
      TaxaGatewayPagamento: Tabela<{
        id: string
        nome: string
        provedor: 'stripe' | 'asaas' | 'outro'
        metodo: 'cartao' | 'pix' | 'boleto' | 'outro'
        percentual: number
        taxaFixa: number
        padraoPresencial: boolean
        ativo: boolean
        criadoEm: string
        atualizadoEm: string
      }>
      Cliente: Tabela<{
        id: string
        nome: string
        telefone: string | null
        email: string | null
        documento: string | null
        endereco: string | null
        observacoes: string | null
        ativo: boolean
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      SecaoLanding: Tabela<{
        id: string
        slug: string
        titulo: string
        conteudo: Json
        publicado: boolean
        ordem: number
        atualizadoEm: string
        atualizadoPor: string | null
      }>
      PortfolioGrupo: Tabela<{
        id: string
        nome: string
        descricao: string | null
        urlsImagem: string[]
        publicado: boolean
        ordem: number
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      PortfolioItem: Tabela<{
        id: string
        titulo: string
        descricao: string | null
        urlsImagem: string[]
        urlLoja: string | null
        slug: string | null
        preco: number | null
        estoqueDisponivel: number | null
        disponivelVenda: boolean | null
        destaque: boolean | null
        precoModelo: number | null
        pesoG: number | null
        modeloId: string | null
        publicado: boolean
        ordem: number
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      PortfolioItemGrupo: Tabela<{
        itemId: string
        grupoId: string
      }>
      FinanceiroPlanoConta: Tabela<{
        id: string
        codigo: string
        nome: string
        tipo: 'receita' | 'despesa'
        paiId: string | null
        ordem: number
        ativo: boolean
        criadoEm: string
        criadoPor: string | null
      }>
      FinanceiroContaCaixa: Tabela<{
        id: string
        nome: string
        tipo: 'caixa' | 'banco' | 'pix' | 'outro'
        saldoAtual: number
        ativo: boolean
        criadoEm: string
        criadoPor: string | null
      }>
      FinanceiroTitulo: Tabela<{
        id: string
        tipo: 'receita' | 'despesa'
        planoContaId: string
        valor: number
        valorBaixado: number
        status: 'pendente' | 'parcial' | 'quitado'
        dataEmissao: string
        dataVencimento: string
        descricao: string
        clienteId: string | null
        pedidoVendaId: string | null
        consignacaoId: string | null
        movimentacaoEstoqueId: string | null
        fornecedor: string | null
        observacoes: string | null
        criadoEm: string
        criadoPor: string | null
      }>
      FinanceiroBaixa: Tabela<{
        id: string
        tituloId: string
        contaCaixaId: string
        valor: number
        dataBaixa: string
        observacoes: string | null
        criadoEm: string
        criadoPor: string | null
      }>
      FinanceiroLogOperacao: Tabela<{
        id: string
        operacao: 'estorno_baixa' | 'exclusao_titulo'
        tituloId: string | null
        pedidoVendaId: string | null
        snapshots: Json
        motivo: string | null
        executadoPor: string | null
        executadoEm: string
      }>
      Material: Tabela<{
        id: string
        nome: string
        descricao: string | null
        categoria: string
        unidadeMedida: string
        estoqueAtual: number
        estoqueReservado: number
        estoqueMinimo: number
        custoMedioUnitario: number
        tipoMaterial: string | null
        cor: string | null
        corId: string | null
        marca: string | null
        ativo: boolean
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      EstoqueMovimentacao: Tabela<{
        id: string
        numeroSequencial: number
        materialId: string | null
        tipoMovimentacaoId: string
        quantidade: number | null
        quantidadeG: number | null
        valorTotal: number | null
        fornecedor: string | null
        dataMovimentacao: string | null
        pedidoVendaId: string | null
        observacoes: string | null
        criadoEm: string
        criadoPor: string | null
      }>
      EstoqueTipoMovimentacao: Tabela<{
        id: string
        codigo: string
        nome: string
        ativo: boolean
      }>
      ModeloPeca: Tabela<{
        id: string
        nome: string
        nomePeca: string
        tempoHoras: number
        tempoMinutos: number
        quantidade: number
        observacoes: string | null
        urlModelo: string | null
        urlsImagem: string[]
        configuracaoImpressoraId: string | null
        consumoKwh: number
        precoKwh: number
        valorMaquina: number
        vidaUtilHoras: number
        taxaFalha: number
        margemMultiplicador: number
        taxaMarketplace: number
        taxaGatewayPercentual: number
        taxaGatewayFixa: number
        adicional: number
        desconto: number
        favorito: boolean
        ativo: boolean
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      ModeloPecaComposicao: Tabela<{
        id: string
        modeloId: string
        materialId: string
        categoria: string
        descricao: string | null
        tipo: string | null
        cor: string | null
        quantidade: number
        unidadeMedida: string
        custoUnitario: number
        pesoG: number | null
        ordem: number
      }>
      PedidoVendaStatus: Tabela<{
        id: string
        codigo: string
        nome: string
        ordem: number
        cor: string | null
        ativo: boolean
        travaEdicao: boolean
        reservaEstoque: boolean
        baixaEstoque: boolean
        liberaReserva: boolean
        visivelCliente: boolean
      }>
      PedidoTipoStatus: Tabela<{
        tipo: 'orcamento' | 'pedido_venda' | 'consignacao'
        statusCodigo: string
        permitido: boolean
      }>
      PedidoVenda: Tabela<{
        id: string
        numeroSequencial: number
        clienteId: string
        statusPedidoVendaId: string
        origem: 'loja' | 'marketplace' | 'orcamento' | 'interno'
        tipo: 'orcamento' | 'pedido_venda' | 'consignacao'
        consignacaoId: string | null
        prePedidoMarketplaceId: string | null
        configuracaoImpressoraId: string | null
        travado: boolean
        custoSubtotal: number
        precoSubtotal: number
        valorFrete: number
        valorDesconto: number
        precoTotal: number
        enderecoEntrega: Record<string, unknown>
        observacoes: string | null
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      PedidoVendaItem: Tabela<{
        id: string
        pedidoVendaId: string
        tipo: 'peca' | 'avulso' | 'portfolio' | 'frete'
        descricao: string
        quantidade: number
        custoUnitario: number
        precoUnitario: number
        valorTotal: number
        portfolioItemId: string | null
        modeloId: string | null
        materialId: string | null
        dadosCalculo: Record<string, unknown> | null
        ordem: number
        criadoEm: string
      }>
      PedidoVendaItemComposicao: Tabela<{
        id: string
        pedidoVendaItemId: string
        materialId: string
        categoria: string
        descricao: string | null
        tipo: string | null
        cor: string | null
        quantidade: number
        unidadeMedida: string
        custoUnitario: number
        custoTotal: number
        pesoG: number | null
        ordem: number
      }>
      Consignacao: Tabela<{
        id: string
        numeroSequencial: number
        clienteId: string
        status: 'aberta' | 'encerrada'
        observacoes: string | null
        abertaEm: string
        encerradaEm: string | null
        criadoEm: string
        atualizadoEm: string
        criadoPor: string | null
        atualizadoPor: string | null
      }>
      ConsignacaoItem: Tabela<{
        id: string
        consignacaoId: string
        pedidoVendaId: string | null
        pedidoVendaItemId: string | null
        descricao: string
        quantidade: number
        precoUnitario: number
        valorTotal: number
        vendido: boolean
        consignadoEm: string
        criadoEm: string
        criadoPor: string | null
      }>
      ConsignacaoRecebimento: Tabela<{
        id: string
        consignacaoId: string
        valor: number
        dataRecebimento: string
        contaCaixaId: string
        financeiroTituloId: string | null
        observacoes: string | null
        criadoEm: string
        criadoPor: string | null
      }>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
  }
}

export type ImpressoraConfiguracao = Database['public']['Tables']['ImpressoraConfiguracao']['Row']
export type Cliente = Database['public']['Tables']['Cliente']['Row']
export type SecaoLanding = Database['public']['Tables']['SecaoLanding']['Row']
export type PortfolioGrupo = Database['public']['Tables']['PortfolioGrupo']['Row']
export type PortfolioItem = Database['public']['Tables']['PortfolioItem']['Row']
export type PortfolioItemGrupo = Database['public']['Tables']['PortfolioItemGrupo']['Row']

/** Item de portfólio com grupos agregados (view pública / landing). */
export type PortfolioItemComGrupos = PortfolioItem & { grupoIds: string[] }
export type Material = Database['public']['Tables']['Material']['Row']
export type EstoqueMovimentacao = Database['public']['Tables']['EstoqueMovimentacao']['Row']
export type EstoqueTipoMovimentacao = Database['public']['Tables']['EstoqueTipoMovimentacao']['Row']
export type ModeloPeca = Database['public']['Tables']['ModeloPeca']['Row']
export type ModeloPecaComposicao = Database['public']['Tables']['ModeloPecaComposicao']['Row']
export type TaxaGatewayPagamento = Database['public']['Tables']['TaxaGatewayPagamento']['Row']
export type PedidoVenda = Database['public']['Tables']['PedidoVenda']['Row']
export type PedidoVendaItem = Database['public']['Tables']['PedidoVendaItem']['Row']
export type PedidoVendaItemComposicao = Database['public']['Tables']['PedidoVendaItemComposicao']['Row']
export type PedidoVendaStatus = Database['public']['Tables']['PedidoVendaStatus']['Row']
export type PedidoTipoStatus = Database['public']['Tables']['PedidoTipoStatus']['Row']
export type Perfil = Database['public']['Tables']['Perfil']['Row']
export type FinanceiroPlanoConta = Database['public']['Tables']['FinanceiroPlanoConta']['Row']
export type FinanceiroContaCaixa = Database['public']['Tables']['FinanceiroContaCaixa']['Row']
export type FinanceiroTitulo = Database['public']['Tables']['FinanceiroTitulo']['Row']
export type FinanceiroBaixa = Database['public']['Tables']['FinanceiroBaixa']['Row']
export type FinanceiroLogOperacao = Database['public']['Tables']['FinanceiroLogOperacao']['Row']
export type Consignacao = Database['public']['Tables']['Consignacao']['Row']
export type ConsignacaoItem = Database['public']['Tables']['ConsignacaoItem']['Row']
export type ConsignacaoRecebimento = Database['public']['Tables']['ConsignacaoRecebimento']['Row']
