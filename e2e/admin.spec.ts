import { expect, test } from '@playwright/test'
import { ADMIN, CLIENTE, login, shot } from './helpers'

test.describe('admin', () => {
  test('visitante é barrado no painel', async ({ page }) => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/login=1/)
    await shot(page, 'admin-guarda-anonimo')
  })

  test('cliente comum não entra no painel', async ({ page }) => {
    await login(page, CLIENTE.email, CLIENTE.senha)
    await page.goto('/admin')
    await expect(page).not.toHaveURL(/\/admin\/?$/)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toHaveCount(0)
    await shot(page, 'admin-guarda-cliente')
  })

  test('admin percorre os módulos', async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.senha)
    await expect(page).toHaveURL(/\/admin/)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await shot(page, 'admin-dashboard')

    const paginas: [string, string, string][] = [
      ['/admin/pedidos', 'Pedidos', 'admin-pedidos'],
      ['/admin/pre-pedidos', 'Pré-pedidos', 'admin-pre-pedidos'],
      ['/admin/clientes', 'Clientes', 'admin-clientes'],
      ['/admin/estoque', 'Insumos de produção', 'admin-estoque'],
      ['/admin/cores', 'Cores', 'admin-cores'],
      ['/admin/modelos', 'Modelos de peça', 'admin-modelos'],
      ['/admin/consignacoes', 'Consignações', 'admin-consignacoes'],
      ['/admin/movimentacoes', 'Movimentações de estoque', 'admin-movimentacoes'],
      ['/admin/financeiro', 'Financeiro', 'admin-financeiro'],
      ['/admin/impressoras', 'Configuração de impressoras', 'admin-impressoras'],
      ['/admin/cms', 'Conteúdo do site', 'admin-cms'],
      ['/admin/configuracoes', 'Configurações', 'admin-configuracoes'],
    ]

    for (const [rota, titulo, arquivo] of paginas) {
      await page.goto(rota)
      await expect(page.getByRole('heading', { name: titulo })).toBeVisible()
      await shot(page, arquivo)
    }
  })

  test('pedido precisa de NF abre detalhe e o modal de status', async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.senha)
    await page.goto('/admin/pedidos')
    await page.getByRole('table').getByText('Precisa de NF').click()
    await expect(page).toHaveURL(/\/admin\/pedidos\//)
    await shot(page, 'admin-pedido-precisa-nf')
    await page.getByRole('button', { name: 'Alterar status' }).click()
    await expect(page.getByRole('heading', { name: 'Alterar status do pedido' })).toBeVisible()
    await shot(page, 'admin-pedido-status')
    await page.getByRole('dialog').locator('select').selectOption({ label: 'Em produção' })
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click()
    const erroStatus = page.getByRole('dialog').getByText(/Could not find the function|Erro ao alterar status/)
    await erroStatus.waitFor({ timeout: 15000 })
    await shot(page, 'admin-pedido-status-erro')
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('calculadora Shopee no registrar pagamento', async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.senha)
    await page.goto('/admin/pedidos')
    await page.getByRole('table').getByText('Aguardando pagamento').click()
    await page.getByRole('button', { name: 'Registrar pagamento' }).click()
    await expect(page.getByRole('heading', { name: 'Registrar pagamento' })).toBeVisible()
    await page.getByRole('button', { name: 'Shopee' }).click()
    await expect(page.getByText(/Shopee \(CNPJ\)/)).toBeVisible()
    await shot(page, 'admin-shopee')
  })

  test('consignação seed aparece na lista', async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.senha)
    await page.goto('/admin/consignacoes')
    await expect(page.getByText('Cliente Loja').first()).toBeVisible()
    await page.getByText('Cliente Loja').first().click()
    await shot(page, 'admin-consignacao-detalhe')
  })
})
