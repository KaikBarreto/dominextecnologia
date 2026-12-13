import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import { getProposalAccessGrant, setProposalAccess } from "@/lib/proposalAccess";

/** Isolated grant: never writes admin_permissions or promotes the salesperson's role. */
export function ProposalAccessPermission({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["proposal-access-grant", userId];
  const grant = useQuery({ queryKey, queryFn: () => getProposalAccessGrant(userId), retry: false, staleTime: 0 });
  const update = useMutation({
    mutationFn: (allowed: boolean) => setProposalAccess(userId, allowed),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({ queryKey: ["proposal-access"] });
    },
  });
  return <section className="rounded-lg border bg-background p-3" aria-label="Permissão de propostas">
    <label className="flex items-center justify-between gap-4 text-sm font-medium">
      Simulador de propostas
      <Switch checked={grant.data === true} disabled={grant.isPending || grant.isError || update.isPending} onCheckedChange={allowed => update.mutate(allowed)} aria-label="Permitir acesso ao simulador de propostas" />
    </label>
    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">Salvo ao alterar. Vendedores ativos recebem este acesso por padrão; desligar aqui revoga até o vendedor ser reativado. Não libera outras áreas do sistema.</p>
    {(grant.isError || update.isError) && <p role="alert" className="mt-2 text-xs text-destructive">Não foi possível {grant.isError ? "consultar" : "salvar"} esta permissão. <button type="button" className="underline" onClick={() => { update.reset(); void grant.refetch(); }}>Tentar novamente</button></p>}
  </section>;
}
