import { expect, test } from '@playwright/test'
import { shot } from './helpers'

test.describe('loja pública', () => {
  test('home mostra a landing', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Loja' }).first()).toBeVisible()
    await shot(page, 'loja-home')
  })

  test('catálogo lista o produto seed', async ({ page }) => {
    await page.goto('/loja')
    await expect(page.getByRole('heading', { name: 'Loja de impressão 3D' })).toBeVisible()
    await expect(page.getByRole('link', { name: /Chaveiro InGift/ })).toBeVisible()
    await shot(page, 'loja-catalogo')
  })

  test('página do produto mostra preço e botão de carrinho', async ({ page }) => {
    await page.goto('/loja/chaveiro-ingift')
    await expect(page.getByRole('heading', { name: 'Chaveiro InGift' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Adicionar ao carrinho' })).toBeVisible()
    await shot(page, 'loja-produto')
  })

  test('adicionar ao carrinho sem login', async ({ page }) => {
    await page.goto('/loja/chaveiro-ingift')
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click()
    const erroCarrinho = page.getByText(/obterCarrinho|Não foi possível adicionar/)
    await erroCarrinho.waitFor({ timeout: 15000 })
    await shot(page, 'loja-carrinho-erro')
    await expect(page).toHaveURL(/\/loja\/carrinho/)
    await expect(page.getByText('Chaveiro InGift')).toBeVisible()
    await shot(page, 'loja-carrinho')
  })
})
