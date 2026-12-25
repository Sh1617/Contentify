import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

const ADMIN_EMAIL = "anandratna348@gmail.com";

export function useAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (user?.email === ADMIN_EMAIL) {
        const { data: { session } } = await supabase.auth.getSession();

        const res = await fetch(
  "https://duqcurhskbamiqlisias.supabase.co/functions/v1/admin",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ action: "check_admin" }),
  }
);

const data = await res.json();

        if (!error && data?.isAdmin) {
          setIsAdmin(true);
        }
      }
    } catch (error) {
      console.error("Admin check error:", error);
    } finally {
      setLoading(false);
    }
  };

  return { isAdmin, loading };
}