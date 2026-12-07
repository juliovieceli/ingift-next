import { exigirCliente } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { cotarFreteLoja } from '@/server/services/frete'

export async function POST(request: Request) {
  try {
    await exigirCliente()
    const { cepDestino } = await request.json()
    if (!cepDestino) return tratarErro(new Error('CEP de destino obrigatório'))
    return ok(await cotarFreteLoja(String(cepDestino)))
  } catch (e) {
    return tratarErro(e)
  }
}
