import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ROLE_RANK, UserRole, type Language } from '@topdim/constants';
import type { CurrentUser } from '@topdim/shared-types';
import type { UpdateMeInput } from '@topdim/validation';
import { api, qk } from '@/shared/api';
import { setLanguage } from '@/shared/lib/i18n';

export function useMe() {
  return useQuery({ queryKey: qk.me, queryFn: () => api.users.me(), staleTime: 60_000 });
}

/** Current user; only call below the auth gate where the user is guaranteed to exist. */
export function useCurrentUser(): CurrentUser | undefined {
  return useMe().data;
}

export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMeInput) => api.users.updateMe(input),
    onSuccess: async (user) => {
      qc.setQueryData(qk.me, user);
      await setLanguage(user.language as Language);
    },
  });
}

export function hasRole(user: Pick<CurrentUser, 'role'> | undefined, min: UserRole): boolean {
  return Boolean(user && ROLE_RANK[user.role] >= ROLE_RANK[min]);
}

export const isModerator = (user: Pick<CurrentUser, 'role'> | undefined) => hasRole(user, UserRole.MODERATOR);
export const isAdmin = (user: Pick<CurrentUser, 'role'> | undefined) => hasRole(user, UserRole.ADMIN);

export { PublicUserCard } from './ui/PublicUserCard';
