import React, { useState } from 'react';
import { Header } from '@/components/Header';
import { triggerHaptic } from '@/services/haptics';
import { Heart, Copy, Check, Sparkles, ShieldCheck, QrCode } from 'lucide-react';
import pixQrImage from '@/assets/PixQRcode.jpeg';

export const Donate: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [copied, setCopied] = useState(false);
  const pixKey = "150.210.206-41";

  const handleCopy = () => {
    triggerHaptic('success');
    navigator.clipboard.writeText(pixKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="w-full max-w-[720px] mx-auto px-4 pb-24 flex flex-col items-center">
      <Header
        title="Apoie o Skuffle"
        subtitle="Contribua para a evolução do aplicativo para a comunidade do skate"
        showBack
        onBack={onBack}
      />

      <div className="w-full flex flex-col gap-4 mt-2">
        {/* Support Card */}
        <div className="bg-card border border-green-500/30 rounded-2xl p-6 shadow-[0_0_30px_rgba(34,197,94,0.1)] flex flex-col items-center text-center gap-3">
          <div className="p-3.5 rounded-2xl bg-green-500/15 text-green-400 border border-green-500/30">
            <Heart size={32} className="fill-green-400 text-green-400" />
          </div>

          <h3 className="text-xl font-black text-foreground">
            Feito por Skatista para Skatistas 🛹
          </h3>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-lg">
            O <strong>Skuffle</strong> foi criado para ajudar na evolução de cada atleta, 
            divertir nas sessões e impulsionar o skate. Sua doação de qualquer valor ajuda a manter os servidores ativos,
            desenvolver o multiplayer online e publicar o app na <strong>Play Store</strong> e <strong>App Store</strong>.
          </p>

          {/* QR Code Pix */}
          <div className="flex flex-col items-center gap-2 p-4 bg-surface2/90 border border-border rounded-2xl w-full max-w-[280px] shadow-md my-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <QrCode size={16} className="text-green-400" />
              <span>Pagar com QR Code Pix</span>
            </div>
            <div className="p-2 bg-white rounded-xl shadow-inner overflow-hidden">
              <img
                src={pixQrImage}
                alt="QR Code Pix Skuffle"
                className="w-48 h-48 object-contain rounded-lg"
              />
            </div>
            <span className="text-[10px] text-muted-foreground">
              Abra o app do seu banco e escaneie
            </span>
          </div>

          {/* Chave Pix Copia e Cola */}
          <div className="w-full bg-surface2/80 border border-border rounded-xl p-3.5 mt-1 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                Chave Pix (CPF):
              </span>
              <span className="text-green-400 font-bold flex items-center gap-1 text-[11px]">
                <ShieldCheck size={13} />
                Chave Oficial
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={pixKey}
                className="flex-1 bg-card border border-border rounded-xl px-3 py-2 text-xs sm:text-sm font-mono font-bold text-foreground focus:outline-none"
              />
              <button
                onClick={handleCopy}
                className="px-4 py-2 rounded-xl bg-green-500 hover:bg-green-600 text-white font-bold text-xs shadow-md transition-all active:scale-95 flex items-center gap-1.5"
              >
                {copied ? (
                  <>
                    <Check size={14} />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* What your support helps build */}
        <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm">
          <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
            <Sparkles size={14} className="text-primary" />
            <span>Próximos Passos do Skuffle</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 bg-surface2/60 rounded-xl border border-border/60 flex items-start gap-2.5">
              <span className="text-base">🚀</span>
              <div>
                <strong className="text-foreground block">Publicação nas Lojas</strong>
                <span className="text-muted-foreground text-[11px]">Lançamento oficial na Google Play Store e Apple App Store.</span>
              </div>
            </div>

            <div className="p-3 bg-surface2/60 rounded-xl border border-border/60 flex items-start gap-2.5">
              <span className="text-base">🌐</span>
              <div>
                <strong className="text-foreground block">Multiplayer Online</strong>
                <span className="text-muted-foreground text-[11px]">Dispute Game of Skate em tempo real com skatistas do mundo todo.</span>
              </div>
            </div>

            <div className="p-3 bg-surface2/60 rounded-xl border border-border/60 flex items-start gap-2.5">
              <span className="text-base">📹</span>
              <div>
                <strong className="text-foreground block">Jornada na Nuvem Cloudflare</strong>
                <span className="text-muted-foreground text-[11px]">Upload ilimitado de vídeos das suas manobras gravadas na base.</span>
              </div>
            </div>

            <div className="p-3 bg-surface2/60 rounded-xl border border-border/60 flex items-start gap-2.5">
              <span className="text-base">🏆</span>
              <div>
                <strong className="text-foreground block">Rankings e Campeonatos</strong>
                <span className="text-muted-foreground text-[11px]">Eventos mensais com prêmios e destaques para os melhores atletas.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Donate;
