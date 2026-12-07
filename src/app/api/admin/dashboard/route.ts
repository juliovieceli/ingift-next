import { exigirAdmin } from '@/server/auth'
import { ok, tratarErro } from '@/server/api-response'
import { obterStatsDashboard, obterStatsFinanceiro } from '@/server/services/dashboard'

export async function GET() {
  try {
    await exigirAdmin()
    const [stats, financeiro] = await Promise.all([obterStatsDashboard(), obterStatsFinanceiro()])
    return ok({ ...stats, ...financeiro })
  } catch (e) {
    return tratarErro(e)
  }
}
