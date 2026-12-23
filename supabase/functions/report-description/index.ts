import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const DEFAULT_OWNER_EMAIL = 'tiago@uberlandia.com';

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

  let parsedReportId: string | null = null;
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
      console.error('report-description: missing Authorization header');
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
      console.error('report-description: auth failed', authError?.message);
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const payload = (await req.json()) as Partial<ReportPayload>;
    parsedReportId = typeof payload?.reportId === 'string' ? payload.reportId : null;

    if (!payload || !payload.trickName || !payload.suggestion) {
      const errMsg = 'Invalid payload: missing trickName or suggestion';
      console.error('report-description:', errMsg, { reportId: parsedReportId });
      if (parsedReportId && serviceClient) {
        await serviceClient
          .from('description_reports')
          .update({ email_status: 'failed', email_error: errMsg })
          .eq('id', parsedReportId);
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

    if (!resendApiKey) {
      console.error('report-description: RESEND_API_KEY secret not configured');
      if (parsedReportId && serviceClient) {
        await serviceClient
          .from('description_reports')
          .update({
            email_status: 'failed',
            email_error: 'RESEND_API_KEY secret not configured',
          })
          .eq('id', parsedReportId);
      }

      return new Response(
        JSON.stringify({ ok: true, emailSent: false, reason: 'RESEND_API_KEY_MISSING' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const langLabel = typeof payload.language === 'string' ? payload.language.toUpperCase() : 'PT';
    const subject = `[Skuffle] Relato de descrição: ${payload.trickName} (${payload.trickStance ?? ''})`;
    const textBody = [
      `Novo relato de descrição no Skuffle`,
      ``,
      `Manobra: ${payload.trickName}`,
      `Base: ${payload.trickStance ?? '-'}`,
      `Nível vigente: ${payload.effectiveLevel ?? '-'}`,
      `ID da manobra: ${payload.trickId ?? '-'}`,
      `Idioma da interface: ${langLabel}`,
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
        to: [toEmail],
        subject,
        text: textBody,
      }),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text();
      console.error('report-description: Resend API error', resendRes.status, errText);
      if (parsedReportId && serviceClient) {
        await serviceClient
          .from('description_reports')
          .update({ email_status: 'failed', email_error: errText.slice(0, 500) })
          .eq('id', parsedReportId);
      }
      return new Response(
        JSON.stringify({ ok: true, emailSent: false, error: errText }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (parsedReportId && serviceClient) {
      await serviceClient
        .from('description_reports')
        .update({ email_status: 'sent', email_error: null })
        .eq('id', parsedReportId);
    }

    return new Response(JSON.stringify({ ok: true, emailSent: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('report-description: unhandled error', errMsg);
    if (parsedReportId && serviceClient) {
      try {
        await serviceClient
          .from('description_reports')
          .update({ email_status: 'failed', email_error: errMsg.slice(0, 500) })
          .eq('id', parsedReportId);
      } catch (updateErr) {
        console.error('report-description: failed to update email_status', updateErr);
      }
    }
    return new Response(
      JSON.stringify({ ok: false, error: errMsg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
