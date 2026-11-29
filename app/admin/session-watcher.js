"use client";

import { useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";

export default function SessionWatcher() {
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && key) createBrowserClient(url, key).auth.getSession();
  }, []);
  return null;
}
