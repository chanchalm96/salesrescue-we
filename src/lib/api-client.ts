export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
    },
  });
  let data: (T & { error?: string; message?: string }) | null = null;
  try {
    data = (await response.json()) as T & { error?: string; message?: string };
  } catch {
    data = null;
  }
  if (!response.ok || !data) {
    throw new Error(data?.error || data?.message || "অনুরোধটি সম্পন্ন হয়নি।");
  }
  return data;
}
