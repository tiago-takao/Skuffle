import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEFAULT_OWNER_EMAIL = 'tiago@uberlandia.com';

interface BatchVideoItem {
  trickName: string;
  trickStance: string;
  effectiveLevel: number;
  videoUrl: string;
  startSeconds?: number | null;
  endSeconds?: number | null;
}

interface NewVideoPayload {
  eventType?: 'new_video' | 'video_suspended' | 'deck_match_report';
  videoId: string;
  trickId: number;
  trickName: string;
  trickStance: string;
  effectiveLevel: number;
  videoType: 'proof' | 'consistency';
  videoUrl: string;
  reportCount?: number;
  ownerUsername?: string | null;
  reporterUsername?: string | null;
  reasonLabel?: string | null;
  details?: string | null;
  turnNumber?: number | null;
  gameId?: string | null;
  batchItems?: BatchVideoItem[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  let parsedVideoId: string | null = null;
  let serviceClient: ReturnType<typeof createClient> | null = null;

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
    const fromEmail = Deno.env.get('REPORT_FROM_EMAIL') || 'Skuffle <onboarding@resend.dev>';
    const toEmail = Deno.env.get('REPORT_TO_EMAIL')?.trim() || DEFAULT_OWNER_EMAIL;

    if (supabaseUrl && serviceRoleKey) {
      serviceClient = createClient(supabaseUrl, serviceRoleKey);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      console.error('notify-new-video: missing Authorization header');
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      console.error('notify-new-video: auth failed', authError?.message);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const payload = (await req.json()) as Partial<NewVideoPayload>;
    parsedVideoId = typeof payload?.videoId === 'string' ? payload.videoId : null;
    const batchItems = Array.isArray(payload?.batchItems) ? payload.batchItems : null;

    if (!batchItems && (!payload || !payload.trickName || !payload.videoUrl)) {
      const errMsg = 'Invalid payload: missing trickName or videoUrl';
      console.error('notify-new-video:', errMsg, { videoId: parsedVideoId });
      if (parsedVideoId && serviceClient) {
        await serviceClient
          .from('trick_videos')
          .update({ email_status: 'failed', email_error: errMsg })
          .eq('id', parsedVideoId);
      }
      return new Response(JSON.stringify({ ok: false, error: errMsg }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = serviceClient ?? userClient;
    const { data: profile } = await adminClient
      .from('profiles')
      .select('username')
      .eq('id', user.id)
      .maybeSingle();

    const username = profile?.username ? `@${profile.username}` : user.email || user.id;
    const typeLabel =
      payload.videoType === 'consistency'
        ? 'Desafio de consistência (10 tentativas)'
        : 'Comprovação simples';

    if (!resendApiKey) {
      console.error('notify-new-video: RESEND_API_KEY secret not configured');
      if (parsedVideoId && serviceClient) {
        await serviceClient
          .from('trick_videos')
          .update({
            email_status: 'skipped',
            email_error: 'RESEND_API_KEY secret not configured',
          })
          .eq('id', parsedVideoId);
      }
      return new Response(
        JSON.stringify({ ok: true, emailSent: false, reason: 'RESEND_API_KEY_MISSING' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isMatchReportAlert = payload?.eventType === 'deck_match_report';
    const isSuspendedAlert = payload?.eventType === 'video_suspended';
    const subject = isMatchReportAlert
      ? `[Skuffle] Denúncia de partida: ${payload.trickName} (${payload.ownerUsername ? `@${payload.ownerUsername}` : '-'})`
      : isSuspendedAlert
      ? `[Skuffle] Vídeo suspenso por denúncias: ${payload.trickName} (${payload.trickStance ?? ''})`
      : batchItems
        ? `[Skuffle] Importação em massa: ${batchItems.length} vídeos de ${username}`
        : `[Skuffle] Novo vídeo para validar: ${payload.trickName} (${payload.trickStance ?? ''})`;

    const textBody = isMatchReportAlert
      ? [
          `Nova denúncia de vídeo na Batalha de Deck`,
          ``,
          `Denunciante: ${payload.reporterUsername ? `@${payload.reporterUsername}` : username}`,
          `Dono do vídeo: ${payload.ownerUsername ? `@${payload.ownerUsername}` : '-'}`,
          `Partida: ${payload.gameId ?? '-'} (Turno #${payload.turnNumber ?? '-'})`,
          `Manobra: ${payload.trickName} (${payload.trickStance ?? '-'})`,
          `Motivo: ${payload.reasonLabel ?? '-'}`,
          payload.details ? `Detalhes: ${payload.details}` : '',
          `Link do vídeo: ${payload.videoUrl}`,
          ``,
          `Acesse a fila admin ("Denúncias de partida") no app para anular a partida ou descartar a denúncia.`,
        ]
          .filter(Boolean)
          .join('\n')
      : isSuspendedAlert
      ? [
          `Um vídeo atingiu ${payload.reportCount ?? 3}+ denúncias e foi suspenso automaticamente no Skuffle`,
          ``,
          `Dono do vídeo: ${payload.ownerUsername ? `@${payload.ownerUsername}` : username}`,
          `Manobra: ${payload.trickName}`,
          `Base: ${payload.trickStance ?? '-'}`,
          `Link do vídeo: ${payload.videoUrl}`,
          ``,
          `Acesse a fila de moderação (Denúncias) no app para manter ou remover o vídeo.`,
        ].join('\n')
      : batchItems
      ? [
          `Importação em massa de vídeos no Skuffle`,
          ``,
          `Skatista: ${username}`,
          `Quantidade: ${batchItems.length} vídeos`,
          ``,
          ...batchItems.map((it, idx) => {
            const ts =
              typeof it.startSeconds === 'number' || typeof it.endSeconds === 'number'
                ? ` [${it.startSeconds ?? 0}s - ${it.endSeconds ?? 'fim'}s]`
                : '';
            return `${idx + 1}. ${it.trickName} (${it.trickStance} · Nível ${it.effectiveLevel})${ts}\n   ${it.videoUrl}`;
          }),
          ``,
          `Acesse a fila de validação no app para aprovar ou rejeitar.`,
        ].join('\n')
      : [
          `Novo vídeo enviado para validação no Skuffle`,
          ``,
          `Skatista: ${username}`,
          `Manobra: ${payload.trickName}`,
          `Base: ${payload.trickStance ?? '-'}`,
          `Nível vigente: ${payload.effectiveLevel ?? '-'}`,
          `Tipo: ${typeLabel}`,
          `Link do vídeo: ${payload.videoUrl}`,
          ``,
          `Acesse a fila de validação no app para aprovar ou rejeitar.`,
        ].join('\n');

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        text: textBody,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      console.error('notify-new-video: Resend API error', resendRes.status, errText);
      if (parsedVideoId && serviceClient) {
        await serviceClient
          .from('trick_videos')
          .update({ email_status: 'failed', email_error: errText.slice(0, 500) })
          .eq('id', parsedVideoId);
      }
      return new Response(
        JSON.stringify({ ok: true, emailSent: false, error: errText }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (parsedVideoId && serviceClient) {
      await serviceClient
        .from('trick_videos')
        .update({ email_status: 'sent', email_error: null })
        .eq('id', parsedVideoId);
    }

    return new Response(JSON.stringify({ ok: true, emailSent: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('notify-new-video: unhandled error', errMsg);
    if (parsedVideoId && serviceClient) {
      try {
        await serviceClient
          .from('trick_videos')
          .update({ email_status: 'failed', email_error: errMsg.slice(0, 500) })
          .eq('id', parsedVideoId);
      } catch (updateErr) {
        console.error('notify-new-video: failed to update email_status', updateErr);
      }
    }
    return new Response(
      JSON.stringify({ ok: false, error: errMsg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
