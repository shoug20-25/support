import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const jsonResponse = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const defaultPassword = Deno.env.get("DEFAULT_ACCOUNT_PASSWORD");

    if (!defaultPassword) {
      throw new Error("Default account password is not configured");
    }

    // التحقق من جلسة المدير
    const authHeader = req.headers.get("Authorization");

    if (!authHeader) {
      return jsonResponse(
        { error: "غير مصرح لك بتنفيذ العملية" },
        401,
      );
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: {
          Authorization: authHeader,
        },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse(
        { error: "جلسة المستخدم غير صالحة" },
        401,
      );
    }

    // التأكد أن المستخدم مدير
    const { data: adminProfile, error: profileError } =
      await userClient
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (profileError || adminProfile?.role !== "admin") {
      return jsonResponse(
        { error: "هذه العملية متاحة للمدير فقط" },
        403,
      );
    }

    const body = await req.json();

    const full_name = String(body.full_name || "").trim();
    const username = String(body.username || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const role = String(body.role || "");

    // التحقق من البيانات
    if (!full_name || !username || !email || !phone || !role) {
      return jsonResponse(
        { error: "يرجى تعبئة جميع الحقول" },
        400,
      );
    }

    if (!["employee", "customer"].includes(role)) {
      return jsonResponse(
        { error: "نوع الحساب غير صحيح" },
        400,
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse(
        { error: "البريد الإلكتروني غير صحيح" },
        400,
      );
    }

    if (!/^05\d{8}$/.test(phone)) {
      return jsonResponse(
        { error: "رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام" },
        400,
      );
    }

    if (role === "employee" && !email.endsWith("@demo.com")) {
      return jsonResponse(
        { error: "بريد الموظف يجب أن ينتهي بـ @demo.com" },
        400,
      );
    }

    // إنشاء عميل بصلاحيات الإدارة
    const adminClient = createClient(
      supabaseUrl,
      serviceRoleKey,
    );

    // إنشاء حساب Auth
    const {
      data: authData,
      error: createAuthError,
    } = await adminClient.auth.admin.createUser({
      email,
      password: defaultPassword,
      email_confirm: true,
    });

    if (createAuthError) {
      return jsonResponse(
        { error: createAuthError.message },
        400,
      );
    }

    // حفظ بيانات الملف الشخصي أو تحديثها إذا أنشأها Trigger مسبقًا
    const { error: profileSaveError } = await adminClient
      .from("profiles")
      .upsert(
        {
          id: authData.user.id,
          username,
          full_name,
          email,
          phone,
          role,
        },
        {
          onConflict: "id",
        },
      );

    if (profileSaveError) {
      console.error("Profile save error:", profileSaveError);

      await adminClient.auth.admin.deleteUser(authData.user.id);

      return jsonResponse(
        { error: profileSaveError.message },
        400,
      );
    }

    return jsonResponse({
      success: true,
      message: "تم إنشاء الحساب بنجاح",
      id: authData.user.id,
      email,
      role,
    });
  } catch (error) {
    console.error("Create account error:", error);

    return jsonResponse(
      {
        error: error instanceof Error
          ? error.message
          : "حدث خطأ غير متوقع",
      },
      500,
    );
  }
});