import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../services/api";

export const useWebhookKeys = () =>
  useQuery({
    queryKey: ["webhook-keys"],
    queryFn: async () => (await api.get("/webhooks/keys")).data,
  });

export const useCreateWebhookKey = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body) => (await api.post("/webhooks/keys", body)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["webhook-keys"] }),
  });
};

export const useUpdateWebhookKey = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }) => (await api.patch(`/webhooks/keys/${id}`, body)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["webhook-keys"] }),
  });
};

export const useDeleteWebhookKey = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id) => (await api.delete(`/webhooks/keys/${id}`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["webhook-keys"] }),
  });
};
