import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../services/api";

export const STAGES = ["Prospect", "Qualification", "Proposal", "Negotiation", "Closed Won", "Closed Lost"];
export const SOURCES = ["Website", "Social Media", "Email", "Referral", "Cold Call", "Other"];

export const useLeads = ({ search = "", stage = "", source = "" } = {}) =>
  useQuery({
    queryKey: ["leads", { search, stage, source }],
    queryFn: async () => (await api.get("/leads", { params: { search, stage, source } })).data,
  });

export const useCreateLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await api.post("/leads", payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["leads"] }),
  });
};

export const useUpdateLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }) => (await api.put(`/leads/${id}`, payload)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["leads"] }),
  });
};

export const useDeleteLead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id) => (await api.delete(`/leads/${id}`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["leads"] }),
  });
};

export const useBulkLeadAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadIds, action, value }) =>
      (await api.patch("/leads/bulk-action", { leadIds, action, value })).data,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["leads"] }),
        queryClient.invalidateQueries({ queryKey: ["leads", "dashboard-stats"] }),
        queryClient.invalidateQueries({ queryKey: ["audit-logs"] }),
      ]);
    },
  });
};

const localDateStamp = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const useExportLeads = () =>
  useMutation({
    mutationFn: async (filters = {}) => {
      const { data } = await api.get("/leads/export", {
        params: filters,
        responseType: "blob",
      });
      const blob = new Blob([data], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `leads-export-${localDateStamp(new Date())}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    },
  });

export const useImportLeads = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append("file", file);
      return (await api.post("/leads/import", formData)).data;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["leads"] }),
        queryClient.invalidateQueries({ queryKey: ["leads", "dashboard-stats"] }),
      ]);
    },
  });
};
