"use client";

import { useEffect } from "react";
import { registrarOrigem } from "@/lib/origem";

// Guarda de onde a cliente veio assim que ela abre o site (o painel do Luiz fica de fora)
export function CapturaOrigem() {
  useEffect(() => {
    if (!location.pathname.startsWith("/admin")) registrarOrigem();
  }, []);
  return null;
}
