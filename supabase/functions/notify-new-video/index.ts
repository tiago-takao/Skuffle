import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEFAULT_OWNER_EMAIL = 'tiago@uberlandia.com';

interface NewVideoPayload {
  videoId: string;
  trickId: number;
  trickName: string;
  trickStance: string;
  effectiveLevel: number;
  videoType: 'proof' | 'consistency';
  videoUrl: string;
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

    if (!payload || !payload.trickName || !payload.videoUrl) {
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

    const subject = `[Skuffle] Novo vídeo para validar: ${payload.trickName} (${payload.trickStance ?? ''})`;
    const textBody = [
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
