import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const OWNER_EMAIL = 'tiago@uberlandia.com';

interface ReportPayload {
  reportId: string;
  trickId: number;
  trickName: string;
  trickStance: string;
  effectiveLevel: number;
  language: 'pt' | 'en';
  displayedDescription: string;
  suggestion: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
    const fromEmail = Deno.env.get('REPORT_FROM_EMAIL') || 'Skuffle <onboarding@resend.dev>';

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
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
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const payload = (await req.json()) as ReportPayload;
    const adminClient = serviceRoleKey
      ? createClient(supabaseUrl, serviceRoleKey)
      : userClient;

    const { data: profile } = await adminClient
      .from('profiles')
      .select('username')
      .eq('id', user.id)
      .maybeSingle();

    const username = profile?.username ? `@${profile.username}` : user.email || user.id;

    if (!resendApiKey) {
      if (payload.reportId && serviceRoleKey) {
        await adminClient
          .from('description_reports')
          .update({
            email_status: 'skipped',
            email_error: 'RESEND_API_KEY secret not configured',
          })
          .eq('id', payload.reportId);
      }

      return new Response(
        JSON.stringify({ ok: true, emailSent: false, reason: 'RESEND_API_KEY_MISSING' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const subject = `[Skuffle] Relato de descrição: ${payload.trickName} (${payload.trickStance})`;
    const textBody = [
      `Novo relato de descrição no Skuffle`,
      ``,
      `Manobra: ${payload.trickName}`,
      `Base: ${payload.trickStance}`,
      `Nível vigente: ${payload.effectiveLevel}`,
      `ID da manobra: ${payload.trickId}`,
      `Idioma da interface: ${payload.language.toUpperCase()}`,
      `Enviado por: ${username}`,
      ``,
      `Descrição exibida no momento:`,
      payload.displayedDescription || '(sem descrição)',
      ``,
      `Sugestão do usuário:`,
      payload.suggestion,
    ].join('\n');

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [OWNER_EMAIL],
        subject,
        text: textBody,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      if (payload.reportId && serviceRoleKey) {
        await adminClient
          .from('description_reports')
          .update({ email_status: 'failed', email_error: errText.slice(0, 500) })
          .eq('id', payload.reportId);
      }
      return new Response(
        JSON.stringify({ ok: true, emailSent: false, error: errText }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (payload.reportId && serviceRoleKey) {
      await adminClient
        .from('description_reports')
        .update({ email_status: 'sent', email_error: null })
        .eq('id', payload.reportId);
    }

    return new Response(JSON.stringify({ ok: true, emailSent: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
