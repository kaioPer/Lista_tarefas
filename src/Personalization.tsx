import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  colorNames,
  contrast,
  defaultTheme,
  normalizeTheme,
  palettes,
  themeStyles,
  type ColorKey,
  type DashboardTheme,
} from "./theme";
export function Personalization({
  theme,
  source,
  onPreview,
  onSave,
  onClose,
}: {
  theme: DashboardTheme;
  source: "cloud" | "local";
  onPreview: (theme: DashboardTheme | null) => void;
  onSave: (theme: DashboardTheme) => Promise<string>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => normalizeTheme(theme)),
    [busy, setBusy] = useState(false),
    [logoLoading, setLogoLoading] = useState(false),
    [error, setError] = useState(""),
    [result, setResult] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    fileGeneration = useRef(0),
    saved = useRef(theme);
  useEffect(() => {
    dialog.current?.showModal();
    return () => {
      fileGeneration.current++;
      dialog.current?.close();
    };
  }, []);
  useEffect(() => {
    onPreview(draft);
  }, [draft, onPreview]);
  const close = () => {
    if (busy) return;
    onPreview(null);
    onClose();
  };
  async function logo(file?: File) {
    if (!file) return;
    setError("");
    const ticket = ++fileGeneration.current;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 100 * 1024
    ) {
      setError("Escolha um logo PNG, JPEG ou WebP de até 100 KB.");
      return;
    }
    setLogoLoading(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(Error("Não foi possível ler a imagem."));
        reader.readAsDataURL(file);
      });
      if (ticket === fileGeneration.current)
        setDraft((previous) => ({ ...previous, logoDataUrl: data }));
    } catch {
      if (ticket === fileGeneration.current)
        setError("Não foi possível carregar o logo.");
    } finally {
      if (ticket === fileGeneration.current) setLogoLoading(false);
    }
  }
  const lowContrast =
    contrast(draft.colors.text, draft.colors.surface) < 4.5 ||
    contrast(draft.colors.text, draft.colors.background) < 4.5 ||
    contrast(draft.colors.muted, draft.colors.surface) < 3;
  return (
    <dialog
      ref={dialog}
      className="personalization-dialog"
      aria-label="Personalizar dashboard"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="modal-head">
        <div>
          <h2>Personalizar dashboard</h2>
          <p className="personalization-note">
            Sua identidade visual, em todos os seus quadros.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          aria-label="Fechar personalização"
          onClick={close}
        >
          ✕
        </button>
      </div>
      <p className="personalization-note">
        Preferências individuais.{" "}
        {source === "cloud"
          ? "Sincronização com sua conta disponível."
          : "Preferências carregadas deste navegador. A sincronização depende da configuração do Supabase."}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {result && (
        <p role="status" className="notice">
          {result}
        </p>
      )}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError("");
          setResult("");
          try {
            const message = await onSave(draft);
            saved.current = normalizeTheme(draft);
            setDraft(saved.current);
            setResult(message);
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Não foi possível salvar.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy || logoLoading}>
          <div className="personalization-layout">
            <div>
              <h3>Identidade</h3>
              <label>
                Nome da aplicação
                <input
                  value={draft.brandName}
                  maxLength={60}
                  required
                  onChange={(event) =>
                    setDraft({ ...draft, brandName: event.target.value })
                  }
                />
              </label>
              <label>
                Logo da aplicação
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(event) => {
                    void logo(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              <p className="personalization-note">
                PNG, JPEG ou WebP · até 100 KB. A imagem fica nas suas
                preferências, sem serviço externo de imagens.
              </p>
              {draft.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    fileGeneration.current++;
                    setDraft({ ...draft, logoDataUrl: "" });
                  }}
                >
                  Remover logo
                </button>
              )}
              <h3>Paletas prontas</h3>
              <div className="row wrap">
                {Object.entries(palettes).map(([name, colors]) => (
                  <button
                    type="button"
                    key={name}
                    onClick={() =>
                      setDraft({ ...draft, colors: { ...colors } })
                    }
                  >
                    {name}
                  </button>
                ))}
              </div>
              <h3>Cores</h3>
              <div className="color-grid">
                {(Object.entries(colorNames) as [ColorKey, string][]).map(
                  ([key, label]) => (
                    <label className="color-control" key={key}>
                      <span>{label}</span>
                      <span className="color-value">
                        <input
                          aria-label={label}
                          type="color"
                          value={draft.colors[key]}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              colors: {
                                ...draft.colors,
                                [key]: event.target.value,
                              },
                            })
                          }
                        />
                        <code>{draft.colors[key].toUpperCase()}</code>
                      </span>
                    </label>
                  ),
                )}
              </div>
            </div>
            <div
              className="theme-preview"
              style={themeStyles(draft) as CSSProperties}
              aria-label="Prévia da personalização"
            >
              <div className="preview-brand">
                {draft.logoDataUrl && (
                  <img src={draft.logoDataUrl} alt="Logo personalizado" />
                )}
                <strong>{draft.brandName || "Sua marca"}</strong>
              </div>
              <h3>Seu dashboard</h3>
              <p>Prévia imediata das cores e da identidade.</p>
              <div className="preview-column">
                <strong>
                  A fazer <small>2</small>
                </strong>
                <div className="preview-card">
                  Planejar a próxima entrega
                  <p>Descrição de uma tarefa de exemplo.</p>
                  <span className="preview-tag">Disponível</span>
                </div>
                <div className="preview-card">
                  Revisar os resultados
                  <p>As suas tarefas continuam no mesmo lugar.</p>
                </div>
                <button type="button" className="primary" tabIndex={-1}>
                  Adicionar tarefa
                </button>
              </div>
              {lowContrast && (
                <p className="contrast-warning" role="status">
                  O contraste de algumas cores está baixo. Ajuste o texto ou o
                  fundo para melhorar a leitura.
                </p>
              )}
            </div>
          </div>
          <div className="personalization-actions">
            <button
              type="button"
              onClick={() => {
                fileGeneration.current++;
                setDraft(normalizeTheme(defaultTheme));
                setError("");
                setResult(
                  "Padrão restaurado na prévia. Clique em Salvar personalização para manter.",
                );
              }}
            >
              Restaurar padrão
            </button>
            <div className="row">
              <button type="button" onClick={close}>
                Fechar
              </button>
              <button
                className="primary"
                type="submit"
                disabled={!draft.brandName.trim()}
              >
                {busy ? "Salvando…" : "Salvar personalização"}
              </button>
            </div>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
