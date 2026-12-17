import React, { useEffect, useState } from 'react';
import { getFriends } from '../social';
import { getCurrentUser } from '../auth';

export const Friends: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [friends, setFriends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const user = await getCurrentUser();
        if (user) {
          const list = await getFriends(user.id);
          setFriends(list);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="w-full flex flex-col items-center p-6">
      <div className="w-full max-w-[700px] flex items-center justify-between mb-6">
        <button onClick={onBack} className="px-3.5 py-2 rounded-lg border border-border bg-card text-muted-foreground text-sm hover:border-primary hover:text-primary">
          ← Voltar
        </button>
        <h2 className="text-xl font-extrabold text-foreground">Amigos & Comunidade</h2>
        <div />
      </div>
      <div className="w-full max-w-[700px] bg-card border border-border rounded-2xl p-6 flex flex-col gap-4">
        {loading ? (
          <p className="text-muted-foreground text-center py-6">Carregando amigos...</p>
        ) : friends.length === 0 ? (
          <p className="text-muted-foreground text-center py-6">Nenhum amigo adicionado ainda.</p>
        ) : (
          friends.map((f, i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-surface2 rounded-xl">
              <span className="text-foreground font-medium">{f.profiles?.email || 'Skatista'}</span>
              <span className="text-xs text-primary font-semibold">Conectado</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
