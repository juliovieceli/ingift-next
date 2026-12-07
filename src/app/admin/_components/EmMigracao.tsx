export function EmMigracao({ titulo }: { titulo: string }) {
  return (
    <div className="rounded-xl border border-[var(--borda)] bg-[var(--superficie)] p-8 text-center">
      <h2 className="text-xl font-semibold">{titulo}</h2>
      <p className="mt-2 text-[var(--texto-muted)]">Módulo em migração do Vite — em breve.</p>
    </div>
  )
}
