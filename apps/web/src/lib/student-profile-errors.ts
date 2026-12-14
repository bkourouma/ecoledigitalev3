import { tx } from "@/platform/i18n/tx";
/** Évalué à l'appel : le message suit la langue active, et les comparaisons restent cohérentes. */
export const studentProfileMissingMessage = (): string =>
  tx("screens.common.ceCompteNEstPasEncore");

type StudentApiErrorPayload = {
  error?: string;
  message?: string;
  details?: {
    error?: string;
    message?: string;
  };
};

export async function getStudentApiError(
  response: Response,
  fallbackMessage: string,
): Promise<Error> {
  const errorText = await response.text();
  let errorData: StudentApiErrorPayload = {};

  if (errorText) {
    try {
      errorData = JSON.parse(errorText) as StudentApiErrorPayload;
    } catch {
      errorData = { message: errorText };
    }
  }

  const detailMessage = errorData.details?.message;
  const detailError = errorData.details?.error;
  const normalizedMessage = [
    errorData.error,
    errorData.message,
    detailError,
    detailMessage,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (
    response.status === 404 &&
    (normalizedMessage.includes("student not found") ||
      normalizedMessage.includes("no student profile found") ||
      normalizedMessage.includes("student record not found"))
  ) {
    return new Error(studentProfileMissingMessage());
  }

  return new Error(
    detailMessage || errorData.message || detailError || errorData.error || fallbackMessage,
  );
}

export function isStudentProfileMissingError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const normalizedMessage = error.message.toLowerCase();

  return (
    normalizedMessage === studentProfileMissingMessage().toLowerCase() ||
    normalizedMessage.includes("student not found") ||
    normalizedMessage.includes("no student profile found") ||
    normalizedMessage.includes("student record not found")
  );
}
