export async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  if (typeof options?.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch("/api" + path, {
      ...options,
      headers,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("Không kết nối được server. Kiểm tra server đang chạy rồi thử lại.", { cause: error });
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = body?.message;
    const translated = message === 'Internal server error'
      ? 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.'
      : message;
    throw new Error(translated ?? "Không thực hiện được yêu cầu. Vui lòng thử lại.");
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
