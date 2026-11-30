import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import {
  defaultTheme,
  normalizeTheme,
  readTheme,
  storageKey,
  type DashboardTheme,
} from "./theme";
type Source = "cloud" | "local";
export function useDashboardTheme(userId?: string) {
  const [state, setState] = useState<{
    userId?: string;
    theme: DashboardTheme;
    source: Source;
    loading: boolean;
  }>({ theme: defaultTheme, source: "local", loading: false });
  const revision = useRef(0),
    currentUser = useRef(userId);
  currentUser.current = userId;
  useEffect(() => {
    let active = true;
    const ticket = ++revision.current;
    if (!userId) {
      setState({ theme: defaultTheme, source: "local", loading: false });
      return;
    }
    setState({
      userId,
      theme: readTheme(userId),
      source: "local",
      loading: true,
    });
    if (!supabase) {
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    void supabase
      .from("user_preferences")
      .select("brand_name,logo_data_url,colors")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active || ticket !== revision.current) return;
        if (!error && data) {
          const theme = normalizeTheme({
            brandName: data.brand_name,
            logoDataUrl: data.logo_data_url,
            colors: data.colors,
          });
          setState({ userId, theme, source: "cloud", loading: false });
          try {
            localStorage.setItem(storageKey(userId), JSON.stringify(theme));
          } catch {
            /* Cloud remains the source if local storage is full. */
          }
        } else
          setState((s) => ({
            ...s,
            loading: false,
            source: error ? "local" : "cloud",
          }));
      });
    return () => {
      active = false;
    };
  }, [userId]);
  async function save(theme: DashboardTheme) {
    if (!userId || !supabase)
      throw Error("Faça login para salvar a personalização.");
    const next = normalizeTheme(theme);
    ++revision.current;
    const { error } = await supabase.rpc("save_dashboard_preferences", {
      p_brand_name: next.brandName,
      p_logo_data_url: next.logoDataUrl || null,
      p_colors: next.colors,
    });
    const missing =
      !!error && ["PGRST202", "PGRST205", "42P01"].includes(error.code);
    if (error && !missing) throw Error(error.message);
    if (currentUser.current !== userId)
      throw Error("A sessão mudou. Entre novamente antes de personalizar.");
    let cached = true;
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
    } catch {
      cached = false;
    }
    if (error && !cached)
      throw Error(
        "Não foi possível salvar no navegador. Ative a migração de personalização no Supabase.",
      );
    setState({
      userId,
      theme: next,
      source: missing ? "local" : "cloud",
      loading: false,
    });
    return missing
      ? "Salvo neste navegador. Para sincronizar entre dispositivos, execute a migração 202611300002_dashboard_preferences.sql no Supabase."
      : "Personalização salva na sua conta.";
  }
  return {
    theme: state.userId === userId ? state.theme : defaultTheme,
    source: state.source,
    loading: state.loading || (!!userId && state.userId !== userId),
    save,
  };
}
