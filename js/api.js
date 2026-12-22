
export const API = {
    users: "http://127.0.0.1:8001",
    reports: "http://127.0.0.1:8002",
    matching: "http://127.0.0.1:8003"
};

export async function apiRequest(
    serviceUrl,
    endpoint,
    options = {}
) {
    const response = await fetch(`${serviceUrl}${endpoint}`, {
        ...options,
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.detail || "حدث خطأ أثناء الاتصال بالخادم"
        );
    }

    return data;
}

