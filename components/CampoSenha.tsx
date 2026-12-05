"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Campo da palavra-passe com o olho para a ver enquanto se escreve (volta a escondê-la ao carregar outra vez). */
export function CampoSenha({ id, value, onChange, autoComplete = "current-password", required, oQue = "a palavra-passe" }: {
  id: string;
  value: string;
  onChange: (valor: string) => void;
  autoComplete?: string;
  required?: boolean;
  /** O que o campo esconde, para o rótulo do olho («a palavra-passe», «a chave»). */
  oQue?: string;
}) {
  const [ver, setVer] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        className="field pr-12"
        type={ver ? "text" : "password"}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
      />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-muted hover:text-ink"
        aria-label={ver ? `Esconder ${oQue}` : `Mostrar ${oQue}`}
        aria-pressed={ver}
        aria-controls={id}
      >
        {ver ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
  );
}
