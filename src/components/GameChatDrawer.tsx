import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n';
import type { ProfileItem } from '../social';

export interface ChatDrawerMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

interface GameChatDrawerProps {
  messages: ChatDrawerMessage[];
  userId: string;
  hostProfile?: ProfileItem;
  guestProfile?: ProfileItem;
  hostId: string;
  unreadCount: number;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSendMessage: (body: string) => Promise<void>;
}

export const GameChatDrawer: React.FC<GameChatDrawerProps> = ({
  messages,
  userId,
  hostProfile,
  guestProfile,
  hostId,
  unreadCount,
  isOpen,
  onToggleOpen,
  onSendMessage,
}) => {
  const { lang, t } = useLanguage();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || sending) return;
    setSending(true);
    try {
      await onSendMessage(clean);
      setInput('');
    } finally {
      setSending(false);
    }
  };

  const getSender = (senderId: string) => {
    const prof = senderId === hostId ? hostProfile : guestProfile;
    const label = prof?.username
      ? `@${prof.username}`
      : prof?.display_name || senderId.slice(0, 8);
    return { label, avatar: prof?.avatar_url };
  };

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onToggleOpen}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
            isOpen
              ? 'border-primary bg-primary/15 text-primary'
              : 'border-border bg-card text-foreground hover:border-primary'
          }`}
        >
          <span>💬 {isOpen ? t.gamePolish.chatClose : t.gamePolish.chatButton}</span>
          {!isOpen && unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-primary text-black text-[0.65rem] font-extrabold leading-none">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {isOpen && (
        <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t.gamePolish.chatTitle}
          </div>

          <div className="max-h-[220px] overflow-y-auto flex flex-col gap-2 pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                {t.gamePolish.chatEmpty}
              </p>
            ) : (
              messages.map((m) => {
                const isMe = m.sender_id === userId;
                const sender = getSender(m.sender_id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-2 ${
                      isMe ? 'flex-row-reverse text-right' : 'flex-row text-left'
                    }`}
                  >
                    <div className="w-6 h-6 rounded-full overflow-hidden border border-border bg-surface2 flex items-center justify-center text-[0.6rem] font-bold text-primary shrink-0 mt-0.5">
                      {sender.avatar ? (
                        <img
                          src={sender.avatar}
                          alt={sender.label}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        sender.label.replace(/^@/, '').slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div
                      className={`max-w-[80%] rounded-xl px-3 py-1.5 text-xs break-words ${
                        isMe
                          ? 'bg-primary text-black font-medium'
                          : 'bg-surface2 border border-border text-foreground'
                      }`}
                    >
                      <div
                        className={`text-[0.64rem] font-bold mb-0.5 ${
                          isMe ? 'text-black/70' : 'text-muted-foreground'
                        }`}
                      >
                        {sender.label} ·{' '}
                        {new Date(m.created_at).toLocaleTimeString(
                          lang === 'pt' ? 'pt-BR' : 'en-US',
                          { hour: '2-digit', minute: '2-digit' }
                        )}
                      </div>
                      <div className="whitespace-pre-wrap">{m.body}</div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder={t.gamePolish.chatPlaceholder}
              className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface2 text-foreground text-xs outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="px-4 py-2 rounded-xl bg-primary text-black text-xs font-extrabold disabled:opacity-40 shrink-0"
            >
              {t.gamePolish.chatSend}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
