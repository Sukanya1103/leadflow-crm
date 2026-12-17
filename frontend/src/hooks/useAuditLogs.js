import { keepPreviousData, useQuery } from "@tanstack/react-query";
import api from "../services/api";

export const useAuditLogs = ({ page = 1, limit = 20, entityType = "", action = "", performedBy = "" } = {}) =>
  useQuery({
    queryKey: ["audit-logs", page, limit, entityType, action, performedBy],
    queryFn: async () => {
      const params = { page, limit };
      if (entityType) params.entityType = entityType;
      if (action) params.action = action;
      if (performedBy) params.performedBy = performedBy;
      return (await api.get("/audit-logs", { params })).data;
    },
    placeholderData: keepPreviousData,
  });

export const useEntityAuditLogs = (entityType, entityId) =>
  useQuery({
    queryKey: ["audit-logs", entityType, entityId],
    queryFn: async () => (await api.get(`/audit-logs/entity/${entityType}/${entityId}`)).data,
    enabled: Boolean(entityType && entityId),
  });
