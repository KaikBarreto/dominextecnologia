import { createContext, useContext } from 'react';
import type { RemoteSignatureShareContext } from './RemoteSignatureLinkControl';

/**
 * Dados para montar a mensagem do link de assinatura (número da OS, empresa e
 * telefone do cliente). Só a tela do técnico logado fornece; sem provider, os
 * campos de assinatura não oferecem o envio por link.
 */
export const RemoteSignatureShareCtx = createContext<RemoteSignatureShareContext | null>(null);

export const useRemoteSignatureShare = () => useContext(RemoteSignatureShareCtx);
