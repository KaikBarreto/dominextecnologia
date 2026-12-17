import { useEffect, useState } from 'react';
import { AlertTriangle, Copy, Link2, Loader2, Mail, Shield } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import {
  useAdminCompanyAccessUsers,
  useGenerateAdminCompanyResetLink,
  useUpdateAdminCompanyLoginEmail,
} from '@/hooks/useAdminCompanyAccess';

interface CompanyAccessTabProps {
  companyId: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CompanyAccessTab({ companyId }: CompanyAccessTabProps) {
  const { toast } = useToast();
  const { hasFunctionAccess } = useAdminPermissions();
  const canManageAccess = hasFunctionAccess('admin_empresas_acesso');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [generatedLink, setGeneratedLink] = useState('');
  const usersQuery = useAdminCompanyAccessUsers(companyId, canManageAccess);
  const generateLink = useGenerateAdminCompanyResetLink();
  const updateLoginEmail = useUpdateAdminCompanyLoginEmail();
  const [newLoginEmail, setNewLoginEmail] = useState('');
  const [confirmingEmailChange, setConfirmingEmailChange] = useState(false);

  const selectedUser = (usersQuery.data ?? []).find((user) => user.id === selectedUserId);
  const normalizedNewEmail = newLoginEmail.trim().toLowerCase();
  const newEmailIsValid = EMAIL_PATTERN.test(normalizedNewEmail);
  const newEmailChanged = !!selectedUser && normalizedNewEmail !== selectedUser.email.trim().toLowerCase();

  useEffect(() => {
    setSelectedUserId('');
    setGeneratedLink('');
    setNewLoginEmail('');
    setConfirmingEmailChange(false);
  }, [companyId]);

  const handleUserChange = (userId: string) => {
    setSelectedUserId(userId);
    setGeneratedLink('');
    setNewLoginEmail('');
    setConfirmingEmailChange(false);
  };

  const handleConfirmEmailChange = () => {
    if (!selectedUserId || !newEmailIsValid || !newEmailChanged) return;
    updateLoginEmail.mutate(
      { companyId, userId: selectedUserId, email: normalizedNewEmail },
      {
        onSuccess: ({ email }) => {
          setConfirmingEmailChange(false);
          setNewLoginEmail('');
          // Um link gerado antes da troca aponta para o login antigo e deixa de valer.
          setGeneratedLink('');
          toast({
            title: 'E-mail de acesso alterado!',
            description: `O usuário agora entra com ${email}. A senha continua a mesma.`,
          });
        },
        onError: (error: Error) => {
          toast({
            variant: 'destructive',
            title: 'Erro ao trocar e-mail de acesso',
            description: error.message,
          });
        },
      },
    );
  };

  const handleGenerate = () => {
    if (!selectedUserId) return;
    generateLink.mutate(
      { companyId, userId: selectedUserId },
      {
        onSuccess: (link) => {
          setGeneratedLink(link);
          toast({
            title: 'Link gerado!',
            description: 'Use o botão “Copiar link” para compartilhar com o usuário.',
          });
        },
        onError: (error: Error) => {
          toast({
            variant: 'destructive',
            title: 'Erro ao gerar link',
            description: error.message,
          });
        },
      },
    );
  };

  const handleCopy = async () => {
    if (!generatedLink) return;

    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard indisponível');
      await navigator.clipboard.writeText(generatedLink);
      toast({ title: 'Link copiado!' });
    } catch {
      const input = document.getElementById('generated-company-reset-link') as HTMLInputElement | null;
      input?.focus();
      input?.select();

      try {
        if (document.execCommand?.('copy')) {
          toast({ title: 'Link copiado!' });
          return;
        }
      } catch {
        // O link permanece selecionado para cópia manual.
      }

      toast({
        title: 'Link selecionado',
        description: 'Copie o texto selecionado para compartilhar com o usuário.',
      });
    }
  };

  if (!canManageAccess) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <div className="rounded-full bg-muted p-3">
          <Shield className="h-6 w-6 text-muted-foreground" />
        </div>
        <p className="max-w-sm text-sm text-muted-foreground">
          A gestão de acesso dos usuários está disponível apenas para usuários autorizados da plataforma.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg bg-muted p-4">
        <p className="text-sm text-muted-foreground">
          Escolha um usuário desta empresa para trocar o e-mail que ele usa no login ou gerar um link de
          redefinição de senha. O e-mail de contato da aba Empresa não altera o login.
        </p>
        <p className="mt-2 text-xs font-medium text-foreground">
          Estas ações são aplicadas imediatamente e não dependem do botão “Salvar alterações”.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="company-user-reset">Usuário da empresa</Label>
        <Select value={selectedUserId} onValueChange={handleUserChange} disabled={usersQuery.isLoading}>
          <SelectTrigger id="company-user-reset">
            <SelectValue placeholder={usersQuery.isLoading ? 'Carregando usuários...' : 'Selecione um usuário'} />
          </SelectTrigger>
          <SelectContent>
            {(usersQuery.data ?? []).map((user) => {
              const displayName = user.full_name || user.email;
              return (
                <SelectItem key={user.id} value={user.id}>
                  <span className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      {user.avatar_url ? <AvatarImage src={user.avatar_url} alt={displayName} /> : null}
                      <AvatarFallback className="bg-slate-600 text-[9px] font-semibold text-white">{initials(displayName)}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 truncate">
                      {user.full_name ? `${user.full_name} (${user.email})` : user.email}
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
        {usersQuery.isError && (
          <p className="text-xs text-destructive">Não foi possível carregar os usuários desta empresa.</p>
        )}
        {!usersQuery.isLoading && !usersQuery.isError && (usersQuery.data?.length ?? 0) === 0 && (
          <p className="text-xs text-muted-foreground">Nenhum usuário com e-mail de acesso foi encontrado nesta empresa.</p>
        )}
      </div>

      {selectedUser && (
        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="company-user-login-email" className="flex items-center gap-2">
            <Mail className="h-4 w-4" />
            E-mail de login
          </Label>
          <p className="text-xs text-muted-foreground">
            Hoje o usuário entra com <span className="font-medium text-foreground break-words">{selectedUser.email}</span>.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="company-user-login-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={newLoginEmail}
              onChange={(event) => {
                setNewLoginEmail(event.target.value);
                setConfirmingEmailChange(false);
              }}
              placeholder="novo-email@empresa.com"
              disabled={updateLoginEmail.isPending}
              className="sm:flex-1"
            />
            {!confirmingEmailChange && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmingEmailChange(true)}
                disabled={!newEmailIsValid || !newEmailChanged || updateLoginEmail.isPending}
              >
                Trocar e-mail de login
              </Button>
            )}
          </div>
          {newLoginEmail.trim() !== '' && !newEmailIsValid && (
            <p className="text-xs text-destructive">Informe um e-mail válido.</p>
          )}
          {confirmingEmailChange && (
            <div className="space-y-3 rounded-lg bg-warning p-3 text-warning-foreground">
              <p className="flex gap-2 text-sm">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                O login passa de <span className="font-medium break-words">{selectedUser.email}</span> para{' '}
                <span className="font-medium break-words">{normalizedNewEmail}</span>. A senha continua a mesma e o
                e-mail antigo deixa de funcionar no login.
                </span>
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmingEmailChange(false)}
                  disabled={updateLoginEmail.isPending}
                  className="border-white/70 bg-transparent text-white hover:border-destructive hover:bg-destructive hover:text-destructive-foreground"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmEmailChange}
                  disabled={updateLoginEmail.isPending}
                  className="bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                >
                  {updateLoginEmail.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirmar troca
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="border-t pt-4 text-xs text-muted-foreground">
        Gera um link de uso único para o usuário criar uma nova senha. O link expira em 60 minutos.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          onClick={handleGenerate}
          disabled={!selectedUserId || generateLink.isPending || usersQuery.isLoading}
          className="bg-foreground text-background hover:bg-foreground/90 hover:text-background sm:flex-1"
        >
          {generateLink.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Link2 className="mr-2 h-4 w-4" />
          )}
          Gerar link de redefinição
        </Button>
        <Button type="button" variant="outline" onClick={handleCopy} disabled={!generatedLink}>
          <Copy className="mr-2 h-4 w-4" />
          Copiar link
        </Button>
      </div>

      {generatedLink && (
        <div className="space-y-2">
          <Label htmlFor="generated-company-reset-link">Link gerado</Label>
          <Input id="generated-company-reset-link" value={generatedLink} readOnly />
        </div>
      )}
    </div>
  );
}
