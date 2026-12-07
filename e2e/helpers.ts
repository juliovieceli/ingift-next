import fs from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'

export const ADMIN = { email: 'admin@ingift.test', senha: 'Admin123456' }
export const CLIENTE = { email: 'cliente@ingift.test', senha: 'Cliente123456' }

const dir = path.join('e2e', 'capturas')

export async function shot(page: Page, nome: string) {
  fs.mkdirSync(dir, { recursive: true })
  await page.screenshot({ path: path.join(dir, `${nome}.png`), fullPage: true })
}

export async function login(page: Page, email: string, senha: string, redirect?: string) {
  const qs = new URLSearchParams({ login: '1' })
  if (redirect) qs.set('redirect', redirect)
  await page.goto(`/?${qs.toString()}`)
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('E-mail').fill(email)
  await dialog.getByLabel('Senha').fill(senha)
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/conta/login')),
    dialog.getByRole('button', { name: 'Entrar' }).click(),
  ])
}
