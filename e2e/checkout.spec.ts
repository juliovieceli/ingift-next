import { expect, test } from '@playwright/test'
import { CLIENTE, login, shot } from './helpers'

test.describe('checkout até o pagamento simulado', () => {
  test('cotação, pagamento stub e retorno em Minhas compras', async ({ page }) => {
    await page.goto('/loja/chaveiro-ingift')
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()
    await page.getByText(/obterCarrinho|Não foi possível adicionar/).waitFor({ timeout: 15000 })
    await shot(page, 'checkout-carrinho-erro')
    await expect(page).toHaveURL(/\/loja\/carrinho/)
    await page.getByRole('button', { name: 'Finalizar compra' }).click()
    await login(page, CLIENTE.email, CLIENTE.senha, '/loja/checkout')
    await expect(page).toHaveURL(/\/loja\/checkout/)
    await shot(page, 'checkout-endereco')

    await page.getByLabel('CPF/CNPJ').fill('12345678901')
    await page.getByLabel('Telefone').fill('11999990000')
    await page.getByLabel('CEP').fill('01310100')
    await page.getByLabel('Logradouro').fill('Av. Paulista')
    await page.getByLabel('Número').fill('1000')
    await page.getByLabel('Bairro').fill('Bela Vista')
    await page.getByLabel('Cidade').fill('São Paulo')
    await page.getByLabel('UF').fill('SP')
    await page.getByRole('button', { name: 'Continuar para frete' }).click()
    await expect(page.getByText(/PAC|SEDEX|Correios/)).toBeVisible()
    await shot(page, 'checkout-frete')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await shot(page, 'checkout-pagamento')
    await page.getByRole('button', { name: 'Pagar' }).click()

    await expect(page.getByRole('heading', { name: 'Pagamento simulado (sem Stripe real)' })).toBeVisible()
    await shot(page, 'checkout-stripe-stub')
    await page.getByRole('button', { name: 'Confirmar pagamento de teste' }).click()
    await expect(page).toHaveURL(/\/conta\/pedidos/)
    await expect(page.getByText(/Pagamento recebido/)).toBeVisible()
    await shot(page, 'checkout-confirmacao')
  })
})
