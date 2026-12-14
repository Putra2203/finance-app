export async function send<T>(path: string, method: "POST" | "PATCH", body?: unknown) {
  try {
    const response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = await response.json();
    if (response.ok) return { data: payload.data as T };
    return {
      error:
        typeof payload.error?.message === "string"
          ? payload.error.message
          : "Request failed. Nothing was changed.",
      fields: payload.error?.fieldErrors as Record<string, string[]> | undefined,
    };
  } catch {
    return { error: "Could not reach the server. Check your connection and try again." };
  }
}
