import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PRICES: Record<string, number> = {
  "النظام المحاسبي والفوترة الإلكترونية": 575,
  "تيلكس": 1700,
  "أطلس": 770,
  "أثر": 960,
};

function addMonths(start: Date, months: number) {
  const end = new Date(start);
  const originalDay = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(originalDay, lastDay));
  return end.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const jsonResponse = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const defaultPassword = Deno.env.get("DEFAULT_ACCOUNT_PASSWORD");
    if (!defaultPassword) throw new Error("Default account password is not configured");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "غير مصرح لك بتنفيذ العملية" }, 401);

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "جلسة المستخدم غير صالحة" }, 401);

    const { data: adminProfile, error: profileError } = await userClient
      .from("profiles").select("role").eq("id", user.id).single();
    if (profileError || adminProfile?.role !== "admin") {
      return jsonResponse({ error: "هذه العملية متاحة للمدير فقط" }, 403);
    }

    const body = await req.json();
    const full_name = String(body.full_name || "").trim();
    const username = String(body.username || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const role = String(body.role || "");

    if (!full_name || !username || !email || !phone || !role) {
      return jsonResponse({ error: "يرجى تعبئة جميع الحقول" }, 400);
    }
    if (!["employee", "customer"].includes(role)) {
      return jsonResponse({ error: "نوع الحساب غير صحيح" }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: "البريد الإلكتروني غير صحيح" }, 400);
    }
    if (!/^05\d{8}$/.test(phone)) {
      return jsonResponse({ error: "رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام" }, 400);
    }
    if (role === "employee" && !email.endsWith("@demo.com")) {
      return jsonResponse({ error: "بريد الموظف يجب أن ينتهي بـ @demo.com" }, 400);
    }

    let subscription: {
      system_name: string;
      price: number;
      duration_months: number;
      discount_amount: number;
    } | null = null;
    if (role === "customer") {
      const requested = body.subscription || {};
      const system_name = String(requested.system_name || "");
      const price = SYSTEM_PRICES[system_name];
      const duration_months = Number(requested.duration_months);
      const discount_amount = Number(requested.discount_amount);
      if (price === undefined) return jsonResponse({ error: "النظام المختار غير متاح" }, 400);
      if (![6, 12].includes(duration_months)) {
        return jsonResponse({ error: "مدة الاشتراك يجب أن تكون 6 أو 12 شهرًا" }, 400);
      }
      if (!Number.isFinite(discount_amount) || discount_amount < 0 || discount_amount > price) {
        return jsonResponse({ error: "الخصم يجب أن يكون صفرًا أو أكثر، وألا يتجاوز سعر النظام" }, 400);
      }
      subscription = { system_name, price, discount_amount, duration_months };
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: authData, error: createAuthError } = await adminClient.auth.admin.createUser({
      email,
      password: defaultPassword,
      email_confirm: true,
    });
    if (createAuthError) return jsonResponse({ error: createAuthError.message }, 400);

    const customerId = authData.user.id;
    const { error: profileSaveError } = await adminClient.from("profiles").upsert({
      id: customerId,
      username,
      full_name,
      email,
      phone,
      role,
    }, { onConflict: "id" });

    if (profileSaveError) {
      await adminClient.auth.admin.deleteUser(customerId);
      return jsonResponse({ error: profileSaveError.message }, 400);
    }

    if (subscription) {
      const start_date = new Date().toISOString().slice(0, 10);
      const end_date = addMonths(new Date(`${start_date}T00:00:00Z`), Number(subscription.duration_months));
      const price = Number(subscription.price);
      const discount_amount = Number(subscription.discount_amount);
      const { error: subscriptionError } = await adminClient.from("subscriptions").insert({
        customer_id: customerId,
        system_name: subscription.system_name,
        price,
        discount_amount,
        final_price: price - discount_amount,
        duration_months: Number(subscription.duration_months),
        start_date,
        end_date,
        status: "active",
        payment_status: "paid",
        notes: null,
      });

      if (subscriptionError) {
        await adminClient.from("profiles").delete().eq("id", customerId);
        await adminClient.auth.admin.deleteUser(customerId);
        return jsonResponse({ error: `تعذر تسجيل الاشتراك: ${subscriptionError.message}` }, 400);
      }
    }

    return jsonResponse({ success: true, message: "تم إنشاء الحساب والاشتراك بنجاح", id: customerId, email, role });
  } catch (error) {
    console.error("Create account error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "حدث خطأ غير متوقع" }, 500);
  }
});
