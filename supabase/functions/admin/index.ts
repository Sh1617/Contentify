import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ADMIN_EMAIL = "anandratna348@gmail.com";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SERVICE_ROLE_KEY")!;
    const supabaseAnonKey = Deno.env.get("ANON_KEY")!;

    // Get auth header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "No authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Create client with user's token to verify identity
    //const token = authHeader.replace("Bearer ", "");

const supabaseAuth = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    global: {
      headers: {
        Authorization: authHeader,
      },
    },
  }
);

const { data: { user }, error } = await supabaseAuth.auth.getUser();

if (error || !user) {
  return new Response(JSON.stringify({ error: "Authentication failed" }), {
    status: 401,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

if (!user || user.error) {
  return new Response(JSON.stringify({ error: "Authentication failed" }), {
    status: 401,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

    // Verify admin email
    if (user.email !== ADMIN_EMAIL) {
      return new Response(JSON.stringify({ error: "Access denied" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use service role client for admin operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Ensure admin role exists for this user
    const { data: existingRole } = await supabaseAdmin
      .from("user_roles")
      .select("*")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!existingRole) {
      await supabaseAdmin.from("user_roles").insert({
        user_id: user.id,
        role: "admin",
      });
      console.log("Created admin role for", user.email);
    }

    const { action, ...params } = await req.json();
    console.log("Admin action:", action, params);

    switch (action) {
      case "get_all_users": {
        // Get all profiles with credits
        const { data: profiles, error: profilesError } = await supabaseAdmin
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false });

        if (profilesError) throw profilesError;

        // Get all credits
        const { data: credits, error: creditsError } = await supabaseAdmin
          .from("credits")
          .select("*");

        if (creditsError) throw creditsError;

        // Merge data
        const users = profiles?.map((profile) => {
          const userCredits = credits?.find((c) => c.user_id === profile.user_id);
          return {
            ...profile,
            credits_available: userCredits?.credits_available || 0,
            total_credits_purchased: userCredits?.total_credits_purchased || 0,
          };
        });

        return new Response(JSON.stringify({ users }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "get_user_transactions": {
        const { userId } = params;
        const { data: transactions, error } = await supabaseAdmin
          .from("credit_transactions")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        return new Response(JSON.stringify({ transactions }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "update_credits": {
        const { userId, amount, description } = params;
        
        // Get current credits
        const { data: currentCredits, error: getError } = await supabaseAdmin
          .from("credits")
          .select("*")
          .eq("user_id", userId)
          .single();

        if (getError) throw getError;

        const newCredits = currentCredits.credits_available + amount;
        if (newCredits < 0) {
          return new Response(JSON.stringify({ error: "Credits cannot be negative" }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Update credits
        const { error: updateError } = await supabaseAdmin
          .from("credits")
          .update({
            credits_available: newCredits,
            total_credits_purchased: amount > 0 
              ? currentCredits.total_credits_purchased + amount 
              : currentCredits.total_credits_purchased,
          })
          .eq("user_id", userId);

        if (updateError) throw updateError;

        // Log transaction
        await supabaseAdmin.from("credit_transactions").insert({
          user_id: userId,
          amount: amount,
          transaction_type: amount > 0 ? "admin_credit" : "admin_debit",
          description: description || `Admin ${amount > 0 ? "added" : "removed"} ${Math.abs(amount)} credits`,
        });

        return new Response(JSON.stringify({ success: true, new_credits: newCredits }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "toggle_pause": {
        const { userId, paused } = params;
        
        const { error } = await supabaseAdmin
          .from("profiles")
          .update({ is_paused: paused })
          .eq("user_id", userId);

        if (error) throw error;

        return new Response(JSON.stringify({ success: true, paused }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "check_admin": {
        return new Response(JSON.stringify({ isAdmin: true }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(JSON.stringify({ error: "Unknown action" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
  } catch (error: unknown) {
    console.error("Admin function error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});