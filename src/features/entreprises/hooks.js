import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entreprisesApi } from './api';

export const useEntreprises = () =>
  useQuery({ queryKey: ['entreprises'], queryFn: entreprisesApi.list });

export const useCreateEntreprise = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: entreprisesApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['entreprises'] }),
  });
};
