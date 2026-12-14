/**
 * RSO Permissions API Client
 * API client for viewing permissions
 */

import { tx } from "@/platform/i18n/tx";
import { getRSOToken } from './auth';

const API_BASE = '/api/v1/rso';

export interface RSOPermission {
  id: number;
  role: string;
  module: string;
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export interface PermissionsListResponse {
  permissions: RSOPermission[];
}

/**
 * List all permissions
 */
export async function listPermissions(): Promise<PermissionsListResponse> {
  const token = getRSOToken();
  if (!token) {
    throw new Error(tx("screens.common.nonAuthentifie"));
  }

  const response = await fetch(`${API_BASE}/permissions`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Tenant': 'aspci',
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: tx("screens.lib.rso.permissionsApi.erreurLorsDeLaRecuperationDes") }));
    throw new Error(error.message || tx("screens.lib.rso.permissionsApi.erreurLorsDeLaRecuperationDes"));
  }

  return response.json();
}

