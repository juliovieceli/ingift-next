import { expect, test } from '@playwright/test'
import { CLIENTE, login, shot } from './helpers'

test.describe('conta do cliente', () => {
  test('cadastro pede confirmação e o stub guarda o e-mail', async ({ page }) => {
    const email = `novo.${Date.now()}@ingift.test`
    await page.goto('/conta/cadastro')
    await shot(page, 'conta-cadastro')
    const campos: Record<string, string> = {
      'Nome completo': 'Novo Cliente',
      'E-mail': email,
      Senha: 'Nova123456',
      'CPF/CNPJ': '12345678901',
      Telefone: '11988887777',
      CEP: '01310100',
      Logradouro: 'Av. Paulista',
      Número: '1000',
      Bairro: 'Bela Vista',
      Cidade: 'São Paulo',
      UF: 'SP',
    }
    for (const [rotulo, valor] of Object.entries(campos)) {
      await page.getByLabel(rotulo).fill(valor)
    }
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await expect(page).toHaveURL(/\/conta\/cadastro\/enviado/)
    await shot(page, 'conta-cadastro-enviado')

    const inbox = await page.request.get('http://127.0.0.1:4010/inbox')
    expect(inbox.ok()).toBeTruthy()
    const emails = (await inbox.json()) as { to?: string; html?: string }[]
    const enviado = [...emails].reverse().find((e) => JSON.stringify(e).includes(email))
    expect(enviado, 'e-mail de confirmação no stub Resend').toBeTruthy()
    const html = JSON.stringify(enviado)
    const match = html.match(/conta\/confirmar\?token=([a-f0-9]+)/)
    expect(match, 'link de confirmação no e-mail').toBeTruthy()
    await page.goto(`/conta/confirmar?token=${match![1]}`)
    await page.waitForTimeout(1500)
    await shot(page, 'conta-confirmar')
  })

  test('login do cliente seed e Minhas compras', async ({ page }) => {
    await login(page, CLIENTE.email, CLIENTE.senha, '/conta/pedidos')
    await expect(page).toHaveURL(/\/conta\/pedidos/)
    await expect(page.getByRole('heading', { name: 'Minhas compras' })).toBeVisible()
    await shot(page, 'conta-minhas-compras')
    await page.getByRole('link', { name: 'Meu perfil' }).click()
    await expect(page.getByRole('heading', { name: 'Meu perfil' })).toBeVisible()
    await shot(page, 'conta-perfil')
  })
})
