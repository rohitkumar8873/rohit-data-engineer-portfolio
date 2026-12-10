"use client";
import { useEffect } from "react";
import { ADMIN_FLAG } from "@/components/layout/visit-tracker";

/** Marks this browser as the owner's so visitor stats exclude it. */
export function MarkAdminBrowser() {
  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_FLAG, "1");
    } catch {}
  }, []);
  return null;
}
