import * as SecureStore from "expo-secure-store";

export const API_URL = "https://srms.com.br";

const TOKEN_KEY = "srms.accessToken";

export type User = {
  id: string;
  name: string;
  email: string;
  picture: string | null;
  roles: string[];
  permissions: string[];
};

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class SessionExpiredError extends ApiError {
  constructor() {
    super("Sua sessão expirou. Entre novamente.", 401);
    this.name = "SessionExpiredError";
  }
}

export async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const controller = new AbortController();
  const externalSignal = options.signal;

  let timedOut = false;

  const abort = () => controller.abort();

  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener("abort", abort);
  }

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 30000);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "omit",
      signal: controller.signal,
    });

    if (response.status === 401) {
      throw new SessionExpiredError();
    }

    const text = await response.text();

    let data: unknown;

    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(
        `A API retornou uma resposta inesperada (HTTP ${response.status}).`,
        response.status
      );
    }

    if (!response.ok) {
      const message =
        typeof data === "object" &&
        data !== null &&
        "error" in data &&
        typeof data.error === "string"
          ? data.error
          : `Não foi possível concluir a solicitação (HTTP ${response.status}).`;

      throw new ApiError(message, response.status);
    }

    return data as T;
  } catch (error) {
    if (timedOut) {
      throw new Error(
        "A conexão demorou demais. Tente novamente."
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abort);
  }
}

function validateUser(value: unknown): User {
  if (
    typeof value !== "object" ||
    value === null ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !("email" in value) ||
    typeof value.email !== "string" ||
    !("roles" in value) ||
    !Array.isArray(value.roles) ||
    !value.roles.every(
      (role: unknown) => typeof role === "string"
    ) ||
    !("permissions" in value) ||
    !Array.isArray(value.permissions) ||
    !value.permissions.every(
      (permission: unknown) => typeof permission === "string"
    )
  ) {
    throw new Error(
      "A API retornou dados de usuário inválidos."
    );
  }

  if (!value.permissions.includes("RISK_VIEW")) {
    throw new ApiError(
      "Sua conta não tem permissão para consultar RMs.",
      403
    );
  }

  return {
    id: value.id,
    name: value.name,
    email: value.email,
    roles: value.roles,
    permissions: value.permissions,
    picture:
      "picture" in value &&
      typeof value.picture === "string"
        ? value.picture
        : null,
  };
}

export async function getToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearSession() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function authenticatedRequest<T>(
  path: string,
  signal?: AbortSignal
): Promise<T> {
  const token = await getToken();

  if (!token) {
    throw new SessionExpiredError();
  }

  return requestJson<T>(path, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    signal,
  });
}

export async function login(
  email: string,
  password: string
): Promise<User> {
  let data: { accessToken?: unknown };

  try {
    data = await requestJson("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Client-Type": "mobile",
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    });
  } catch (error) {
    if (error instanceof SessionExpiredError) {
      throw new Error("E-mail ou senha inválidos.");
    }

    throw error;
  }

  if (
    !data ||
    typeof data.accessToken !== "string" ||
    !data.accessToken
  ) {
    throw new Error(
      "A API não retornou o token de acesso mobile."
    );
  }

  const profile = await requestJson<unknown>("/api/me", {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${data.accessToken}`,
    },
  });

  const user = validateUser(profile);

  await SecureStore.setItemAsync(
    TOKEN_KEY,
    data.accessToken
  );

  return user;
}

export async function restoreSession(): Promise<User | null> {
  const token = await getToken();

  if (!token) return null;

  try {
    const profile = await requestJson<unknown>("/api/me", {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    return validateUser(profile);
  } catch (error) {
    if (error instanceof SessionExpiredError) {
      await clearSession();
      return null;
    }

    if (error instanceof ApiError && error.status === 403) {
      await clearSession();
    }

    // Falhas de rede não apagam um token potencialmente válido.
    throw error;
  }
}