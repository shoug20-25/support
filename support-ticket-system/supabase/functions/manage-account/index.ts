import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const respond = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authorization = request.headers.get("Authorization");

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return respond({ error: "إعدادات Supabase للدالة غير مكتملة." }, 500);
    }
    if (!authorization) return respond({ error: "يلزم تسجيل الدخول." }, 401);

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return respond({ error: "جلسة الدخول غير صالحة." }, 401);

    const { data: adminProfile, error: adminError } = await userClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (adminError || adminProfile?.role !== "admin") {
      return respond({ error: "هذه العملية متاحة لمدير النظام فقط." }, 403);
    }

    const body = await request.json();
    const action = String(body.action || "");
    const accountId = String(body.account_id || "");
    if (!accountId || !["update", "delete"].includes(action)) {
      return respond({ error: "بيانات العملية غير مكتملة." }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: target, error: targetError } = await adminClient
      .from("profiles")
      .select("id, role, email")
      .eq("id", accountId)
      .single();
    if (targetError || !target || !["employee", "customer"].includes(target.role)) {
      return respond({ error: "لم يتم العثور على حساب موظف أو عميل." }, 404);
    }

    if (action === "delete") {
      const { error: deactivateError } = await adminClient
        .from("profiles")
        .update({ is_active: false })
        .eq("id", accountId);
      if (deactivateError) return respond({ error: deactivateError.message }, 400);

      const { error: banError } = await adminClient.auth.admin.updateUserById(accountId, {
        ban_duration: "876000h",
      });
      if (banError) {
        await adminClient.from("profiles").update({ is_active: true }).eq("id", accountId);
        return respond({ error: banError.message }, 400);
      }
      return respond({ success: true });
    }

    const changes = body.changes || {};
    const fullName = String(changes.full_name || "").trim();
    const username = String(changes.username || "").trim();
    const email = String(changes.email || "").trim().toLowerCase();
    const phone = String(changes.phone || "").trim();

    if (!fullName || !username || !email || !phone) {
      return respond({ error: "يرجى تعبئة الاسم واسم المستخدم والبريد والجوال." }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return respond({ error: "البريد الإلكتروني غير صحيح." }, 400);
    }
    if (target.role === "employee" && !email.endsWith("@demo.com")) {
      return respond({ error: "بريد الموظف يجب أن ينتهي بـ @demo.com." }, 400);
    }
    if (!/^05\d{8}$/.test(phone)) {
      return respond({ error: "رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام." }, 400);
    }

    const emailChanged = email !== String(target.email || "").toLowerCase();
    if (emailChanged) {
      const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(accountId, {
        email,
        email_confirm: true,
      });
      if (authUpdateError) return respond({ error: authUpdateError.message }, 400);
    }

    const { error: profileUpdateError } = await adminClient
      .from("profiles")
      .update({ full_name: fullName, username, email, phone })
      .eq("id", accountId);

    if (profileUpdateError) {
      if (emailChanged && target.email) {
        await adminClient.auth.admin.updateUserById(accountId, {
          email: target.email,
          email_confirm: true,
        });
      }
      return respond({ error: profileUpdateError.message }, 400);
    }

    return respond({ success: true });
  } catch (error) {
    console.error("Manage account error:", error);
    return respond({ error: error instanceof Error ? error.message : "حدث خطأ غير متوقع." }, 500);
  }
});
