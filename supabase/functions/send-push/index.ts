import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const DEFAULT_ALLOWED_ORIGINS: string[] = [];

function resolveAllowedOrigins(): string[] {
  const raw = Deno.env.get("ALLOWED_ORIGINS") || "";
  const parsed = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_ORIGINS;
}

function buildCorsHeaders(request: Request): Record<string, string> {
  const allowed = resolveAllowedOrigins();
  const origin = request.headers.get("Origin") || "";
  const originAllowed = !origin || allowed.includes("*") || allowed.includes(origin);
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin && originAllowed) {
    headers["Access-Control-Allow-Origin"] = allowed.includes("*") ? "*" : origin;
  }
  return headers;
}

const preferenceColumn: Record<string, string> = {
  newReleases: "new_releases",
  newMovies: "new_movies",
  newSeries: "new_series",
  reminders: "reminders",
  appUpdates: "app_updates",
  accountActivity: "account_activity",
};

function readJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
  } catch {
    return null;
  }
}

function jsonResponse(request: Request, status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...buildCorsHeaders(request), "Content-Type": "application/json" },
  });
}

function normalizeInternalNotificationPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const base = new URL("https://miltvplus.invalid/");
    const parsed = new URL(value, base);
    if (parsed.origin !== base.origin) return "/";
    return `${parsed.pathname}${parsed.search}${parsed.hash}`.slice(0, 500);
  } catch {
    return "/";
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: buildCorsHeaders(request) });
  if (request.method !== "POST") return jsonResponse(request, 405, { error: "Method not allowed" });

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  const claims = readJwtPayload(token);
  // The Edge gateway verifies the JWT signature. Only a service-role JWT may send
  // notifications; regular users must never be able to send arbitrary push messages.
  if (!claims || claims.role !== "service_role") {
    return jsonResponse(request, 403, { error: "A service-role token is required." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT");
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return jsonResponse(request, 503, { error: "Push delivery is not configured on the server." });
  }

  let payload: {
    userId?: string;
    category?: string;
    title?: string;
    body?: string;
    url?: string;
    tag?: string;
    test?: boolean;
  };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, 400, { error: "Invalid JSON body." });
  }

  if (!payload.userId || !/^[0-9a-f-]{36}$/i.test(payload.userId)) {
    return jsonResponse(request, 400, { error: "A valid userId is required." });
  }
  if (!payload.category || !preferenceColumn[payload.category]) {
    return jsonResponse(request, 400, { error: "Unsupported notification category." });
  }
  const title = typeof payload.title === "string" ? payload.title.trim().slice(0, 100) : "";
  const body = typeof payload.body === "string" ? payload.body.trim().slice(0, 240) : "";
  const url = normalizeInternalNotificationPath(payload.url);
  if (!title || !body) return jsonResponse(request, 400, { error: "Title and body are required." });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Explicit self-test notifications may bypass category preferences, but only
  // after the service-role authorization check above. Normal notifications never bypass them.
  if (payload.test !== true) {
    const { data: preferences, error: preferencesError } = await admin
      .from("notification_preferences")
      .select("new_releases,new_movies,new_series,reminders,app_updates,account_activity")
      .eq("user_id", payload.userId)
      .maybeSingle();
    if (preferencesError) return jsonResponse(request, 500, { error: "Could not read notification preferences." });

    const column = preferenceColumn[payload.category];
    const defaults: Record<string, boolean> = {
      new_releases: true,
      new_movies: true,
      new_series: true,
      reminders: true,
      app_updates: false,
      account_activity: true,
    };
    const enabled = preferences ? Boolean(preferences[column]) : defaults[column];
    if (!enabled) return jsonResponse(request, 200, { sent: 0, skipped: "Notification category disabled by user." });
  }

  const { data: subscriptions, error: subscriptionsError } = await admin
    .from("push_subscriptions")
    .select("id,endpoint,p256dh,auth")
    .eq("user_id", payload.userId);
  if (subscriptionsError) return jsonResponse(request, 500, { error: "Could not load push subscriptions." });
  if (!subscriptions?.length) return jsonResponse(request, 200, { sent: 0, expired: 0 });

  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  } catch {
    return jsonResponse(request, 500, { error: "VAPID key configuration is invalid." });
  }

  let sent = 0;
  let expired = 0;
  const results = await Promise.allSettled(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        JSON.stringify({
          title,
          body,
          url,
          tag: typeof payload.tag === "string" ? payload.tag.slice(0, 80) : `miltvplus-${payload.category}`,
        }),
        { TTL: 120, urgency: "normal" },
      );
      sent += 1;
    } catch (error) {
      const statusCode = Number((error as { statusCode?: number }).statusCode || 0);
      if (statusCode === 404 || statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("id", subscription.id);
        expired += 1;
        return;
      }
      throw error;
    }
  }));

  const failed = results.filter((result) => result.status === "rejected").length;
  return jsonResponse(request, 200, { sent, expired, failed });
});
