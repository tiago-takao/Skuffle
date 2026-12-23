import { supabase } from '../supabase';
import type { TrickItem, TrickLevel } from './tricks';
import type { Language } from '../i18n';

export interface SubmitDescriptionReportParams {
  trick: TrickItem;
  effectiveLevel: TrickLevel;
  language: Language;
  displayedDescription: string;
  suggestion: string;
}

export async function submitDescriptionReport({
  trick,
  effectiveLevel,
  language,
  displayedDescription,
  suggestion,
}: SubmitDescriptionReportParams): Promise<{ reportId: string; emailSent: boolean }> {
  const trimmed = suggestion.trim();
  if (!trimmed) {
    throw new Error('EMPTY_SUGGESTION');
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }

  const { data: inserted, error: insertError } = await supabase
    .from('description_reports')
    .insert({
      user_id: user.id,
      trick_id: trick.id,
      language,
      displayed_description: displayedDescription || '',
      suggestion: trimmed,
      email_status: 'pending',
    })
    .select('id')
    .single();

  if (insertError) {
    const msg = insertError.message || '';
    if (msg.includes('DAILY_REPORT_LIMIT_REACHED')) {
      throw new Error('DAILY_REPORT_LIMIT_REACHED');
    }
    throw insertError;
  }

  const reportId = (inserted as { id: string }).id;
  let emailSent = false;

  try {
    const { data: fnData, error: fnError } = await supabase.functions.invoke('report-description', {
      body: {
        reportId,
        trickId: trick.id,
        trickName: trick.name,
        trickStance: trick.stance,
        effectiveLevel,
        language,
        displayedDescription: displayedDescription || '',
        suggestion: trimmed,
      },
    });
    if (!fnError && fnData && (fnData as { emailSent?: boolean }).emailSent) {
      emailSent = true;
    }
  } catch {
    // Report is already safely persisted in description_reports even if email fails.
  }

  return { reportId, emailSent };
}
