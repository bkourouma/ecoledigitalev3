"use client";

import { tx } from "@/platform/i18n/tx";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { createApiHeaders } from '@/lib/api-utils';
import {
  Classroom,
  CreateClassroom,
  UpdateClassroom,
  ClassroomWithReservations,
  ClassroomType,
  ClassroomStatus
} from "@ecoledigitale/contracts";

interface ClassroomsQueryParams {
  type?: ClassroomType;
  status?: ClassroomStatus;
  building?: string;
  isActive?: boolean;
  includeReservations?: boolean;
  page?: number;
  limit?: number;
}

interface ClassroomsResponse {
  data: Classroom[] | ClassroomWithReservations[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ClassroomResponse {
  data: Classroom | ClassroomWithReservations;
}

/**
 * Tenant courant, dérivé de la session — jamais codé en dur.
 * Sert aussi de discriminant de cache : sans lui, deux tenants partagent
 * les mêmes entrées TanStack Query.
 */
function useTenantId(): string {
  const { data: session } = useSession();
  return (session as { tenantId?: string } | null)?.tenantId ?? "no-tenant";
}

// Fetch classrooms with optional filters
export function useClassrooms(params: ClassroomsQueryParams = {}) {
  const { data: session } = useSession();
  const tenantId = useTenantId();

  return useQuery<ClassroomsResponse>({
    queryKey: ["classrooms", tenantId, params],
    queryFn: async () => {
      const searchParams = new URLSearchParams();

      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          searchParams.append(key, value.toString());
        }
      });

      const response = await fetch(
        `/api/v1/classrooms?${searchParams}`,
        {
          credentials: "include",
          headers: createApiHeaders(session),
        }
      );

      if (!response.ok) {
        throw new Error(tx("screens.lib.hooks.useClassrooms.erreurLorsDeLaRecuperationDes"));
      }

      return response.json();
    },
    enabled: !!session && tenantId !== "no-tenant",
  });
}

// Fetch single classroom by ID
export function useClassroom(id: string, includeReservations = false) {
  const { data: session } = useSession();
  const tenantId = useTenantId();

  return useQuery<ClassroomResponse>({
    queryKey: ["classroom", tenantId, id, includeReservations],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (includeReservations) {
        searchParams.append("includeReservations", "true");
      }

      const response = await fetch(
        `/api/v1/classrooms/${id}?${searchParams}`,
        {
          credentials: "include",
          headers: createApiHeaders(session),
        }
      );

      if (!response.ok) {
        throw new Error(tx("screens.lib.hooks.useClassrooms.erreurLorsDeLaRecuperationDe"));
      }

      return response.json();
    },
    enabled: !!id && !!session && tenantId !== "no-tenant",
  });
}

// Create classroom mutation
export function useCreateClassroom() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: async (classroomData: CreateClassroom): Promise<ClassroomResponse> => {
      const response = await fetch(`/api/v1/classrooms`, {
        method: "POST",
        headers: createApiHeaders(session),
        credentials: "include",
        body: JSON.stringify(classroomData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || tx("screens.lib.hooks.useClassrooms.erreurLorsDeLaCreationDe"));
      }

      return response.json();
    },
    onSuccess: () => {
      // Invalidate and refetch classrooms
      queryClient.invalidateQueries({ queryKey: ["classrooms"] });
    },
  });
}

// Update classroom mutation
export function useUpdateClassroom() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: async ({
      id,
      data
    }: {
      id: string;
      data: UpdateClassroom
    }): Promise<ClassroomResponse> => {
      // Ensure data is not empty and is a valid object
      if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) {
        throw new Error(tx("screens.lib.hooks.useClassrooms.aucuneDonneeAMettreAJour"));
      }

      const body = JSON.stringify(data);

      // Ensure body is not empty
      if (!body || body === '{}' || body === 'null' || body === 'undefined') {
        throw new Error(tx("screens.lib.hooks.useClassrooms.leCorpsDeLaRequeteNe"));
      }

      const response = await fetch(`/api/v1/classrooms/${id}`, {
        method: "PUT",
        headers: createApiHeaders(session),
        credentials: "include",
        body: body,
      });

      if (!response.ok) {
        let errorMessage = tx("screens.lib.hooks.useClassrooms.erreurLorsDeLaMiseA");
        try {
        const error = await response.json();
          errorMessage = error.message || error.error || errorMessage;
        } catch {
          // If response is not JSON, use status text
          errorMessage = tx("screens.common.erreur4", { status: response.status, statusText: response.statusText });
        }
        throw new Error(errorMessage);
      }

      return response.json();
    },
    onSuccess: (_, { id }) => {
      // Invalidate and refetch classrooms and specific classroom
      queryClient.invalidateQueries({ queryKey: ["classrooms"] });
      queryClient.invalidateQueries({ queryKey: ["classroom"] });
    },
  });
}

// Delete classroom mutation
export function useDeleteClassroom() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const response = await fetch(`/api/v1/classrooms/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: createApiHeaders(session),
      });

      if (!response.ok) {
        let errorMessage = tx("screens.lib.hooks.useClassrooms.erreurLorsDeLaSuppressionDe");
        try {
        const error = await response.json();
          errorMessage = error.message || error.error || errorMessage;
        } catch {
          // If response is not JSON, use status text
          errorMessage = tx("screens.common.erreur4", { status: response.status, statusText: response.statusText });
        }
        throw new Error(errorMessage);
      }
    },
    onSuccess: () => {
      // Invalidate and refetch classrooms
      queryClient.invalidateQueries({ queryKey: ["classrooms"] });
    },
  });
}

// Get available classrooms for a specific time period
export function useAvailableClassrooms(startDatetime?: Date, endDatetime?: Date) {
  const { data: session } = useSession();
  const tenantId = useTenantId();

  return useQuery<ClassroomsResponse>({
    queryKey: ["available-classrooms", tenantId, startDatetime, endDatetime],
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.append("status", "disponible");
      searchParams.append("isActive", "true");

      if (startDatetime && endDatetime) {
        // This would require additional API endpoint to check availability
        // For now, we'll just return active classrooms
      }

      const response = await fetch(
        `/api/v1/classrooms?${searchParams}`,
        {
          credentials: "include",
          headers: createApiHeaders(session),
        }
      );

      if (!response.ok) {
        throw new Error(tx("screens.lib.hooks.useClassrooms.erreurLorsDeLaRecuperationDes2"));
      }

      return response.json();
    },
    enabled: !!startDatetime && !!endDatetime && !!session && tenantId !== "no-tenant",
  });
}

// Get classroom statistics
export function useClassroomStats() {
  const { data: session } = useSession();
  const tenantId = useTenantId();

  return useQuery({
    queryKey: ["classroom-stats", tenantId],
    queryFn: async () => {
      const response = await fetch(
        `/api/v1/classrooms?limit=1000`,
        {
          credentials: "include",
          headers: createApiHeaders(session),
        }
      );

      if (!response.ok) {
        throw new Error(tx("screens.common.erreurLorsDeLaRecuperationDes2"));
      }

      const data: ClassroomsResponse = await response.json();

      const stats = {
        total: data.pagination.total,
        available: data.data.filter((c: any) => c.status === 'disponible').length,
        occupied: data.data.filter((c: any) => c.status === 'occupe').length,
        maintenance: data.data.filter((c: any) => c.status === 'maintenance').length,
        outOfService: data.data.filter((c: any) => c.status === 'hors_service').length,
        byType: data.data.reduce((acc: any, classroom: any) => {
          acc[classroom.type] = (acc[classroom.type] || 0) + 1;
          return acc;
        }, {}),
        totalCapacity: data.data.reduce((sum: number, classroom: any) => sum + classroom.capacity, 0),
      };

      return stats;
    },
    enabled: !!session && tenantId !== "no-tenant",
  });
}
