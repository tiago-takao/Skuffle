import { useState } from 'react';

export default function Donate({ onBack }: { onBack: () => void }) {
  const [copied, setCopied] = useState(false);
  const pixKey = "34998776650";
  const pixKeyFormatted = "(34) 99877-6650";

  const copyKey = () => {
    navigator.clipboard.writeText(pixKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
        <button onClick={onBack} className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary">
          ← Voltar
        </button>
        <h2 className="text-xl font-extrabold text-foreground">Apoie o Skuffle</h2>
        <div className="w-[72px]" />
      </div>
      <div className="w-full max-w-[700px] bg-card border border-border rounded-2xl p-8 flex flex-col items-center text-center gap-6">
        <span className="text-4xl">💚</span>
        <div className="flex flex-col gap-2">
          <h3 className="text-lg font-bold text-foreground">Contribua via Pix</h3>
          <p className="text-sm text-muted-foreground max-w-[500px]">
            Ajude a manter o Skuffle no ar e a evoluir o app para todos os skatistas do Brasil!
          </p>
        </div>
        <div className="bg-surface2 border border-border p-4 rounded-xl flex flex-col items-center gap-3 w-full max-w-[320px]">
          <span className="text-xs font-semibold text-muted-foreground uppercase">Chave Pix (Telefone)</span>
          <div className="font-mono text-base font-bold text-foreground bg-card px-3 py-2 rounded border border-border w-full select-all">
            {pixKeyFormatted}
          </div>
          <button
            onClick={copyKey}
            className="w-full py-2.5 rounded-lg bg-green-500 text-white font-bold text-sm transition-all hover:opacity-90"
          >
            {copied ? '✓ Chave Copiada!' : 'Copiar Chave Pix'}
          </button>
        </div>
      </div>
    </div>
  );
}
