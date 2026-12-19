const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Sign in is required.' }, 401);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const hfToken = Deno.env.get('HUGGING_FACE_ACCESS_TOKEN');
  const provider = Deno.env.get('HF_INFERENCE_PROVIDER') || 'featherless-ai';
  const allowBillable = Deno.env.get('HF_CROP_AI_ALLOW_BILLABLE') === 'true';
  if (!supabaseUrl || !anonKey) return json({ error: 'Supabase function configuration is incomplete.' }, 500);
  if (!hfToken) return json({ error: 'HUGGING_FACE_ACCESS_TOKEN secret is missing.' }, 503);

  // Validate the caller's actual Supabase user; never trust user-supplied identity fields.
  const authCheck = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: authHeader } });
  if (!authCheck.ok) return json({ error: 'Your session is invalid or expired. Sign in again.' }, 401);
  const authenticatedUser = await authCheck.json();
  if (!authenticatedUser?.id) return json({ error: 'Your session is invalid or expired. Sign in again.' }, 401);
  if (!allowBillable) return json({ error: 'Hugging Face hosted inference is disabled to prevent unexpected charges. Free Hugging Face accounts have no included Inference Provider credits. Enable HF_CROP_AI_ALLOW_BILLABLE only if you have reviewed the provider price and want to pay.' }, 402);

  try {
    const body = await req.json();
    const allowedModels = ['Qwen/Qwen3-VL-4B-Instruct', 'Qwen/Qwen2.5-VL-3B-Instruct'];
    const requestedModel = String(body.model || 'Qwen/Qwen3-VL-4B-Instruct');
    const model = allowedModels.includes(requestedModel) ? requestedModel : 'Qwen/Qwen3-VL-4B-Instruct';
    const image = String(body.image_base64 || '');
    const mime = String(body.mime_type || '');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return json({ error: 'Only JPG, PNG and WebP images are accepted.' }, 400);
    if (!image || image.length > 2_200_000) return json({ error: 'Compressed image is missing or exceeds the 1.5 MB limit.' }, 413);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return json({ error: 'Image encoding is invalid.' }, 400);
    const crop = String(body.crop || '').slice(0, 100);
    if (!crop.trim()) return json({ error: 'Crop name is required.' }, 400);
    const farmHistory = JSON.stringify(Array.isArray(body.farm_history) ? body.farm_history.slice(-25) : []).slice(0, 5000);
    const localReference = JSON.stringify(body.local_agronomy_reference || {}).slice(0, 2500);
    const prompt = `You are an agricultural crop-health assistant supporting farmers in Punjab, Pakistan. Inspect only visible evidence in the photograph and distinguish observation from inference. Crop: ${crop}. Land: ${String(body.land_name || 'not provided').slice(0,100)}. Stage: ${String(body.stage || 'not provided').slice(0,100)}. Sowing date: ${String(body.sowing_date || 'not provided').slice(0,30)}. Farmer observations: ${String(body.observations || 'none').slice(0,1500)}. Recent farm activity history (may be incomplete): ${farmHistory}. General crop reference supplied by the app (not a diagnosis): ${localReference}. Return concise valid JSON with keys: summary, estimated_stage, likely_issue, possible_disease, pest_symptoms, possible_nutrient_deficiency, water_stress, weather_risk (only if context supports it; otherwise unknown), confidence (low/medium/high, not a numeric guarantee), severity (low/medium/high/uncertain), visible_evidence (array), alternative_causes (array), recommended_checks (array), recommendations (array of cautious low-risk steps), when_to_seek_expert. State uncertainty. Do not claim confirmed diagnosis from a photo. Do not prescribe pesticide brands or exact chemical doses. Do not infer soil pH/NPK/texture from an ordinary photo. Nutrient/water diagnoses require field checks or soil/sensor data. Treat farm history as farmer-provided context, not verified fact.`;

    // Explicit provider selection: no automatic provider routing/fallback.
    // HF may still bill according to the user's provider account; no free quota is promised.
    const hfResponse = await fetch('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${hfToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `${model}:${provider}`,
        temperature: 0.2,
        max_tokens: 900,
        messages: [{ role: 'user', content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${mime};base64,${image}` } },
        ] }],
      }),
    });
    const raw = await hfResponse.text();
    if (!hfResponse.ok) {
      const status = hfResponse.status;
      const detail = raw.slice(0, 700);
      if (status === 402 || status === 429) return json({ error: 'Hugging Face inference is unavailable on the current free/usage allowance. No alternate paid provider was attempted.', provider_status: status }, 503);
      return json({ error: `Hugging Face provider error (${status}). Check model/provider availability and token permissions.`, detail }, 502);
    }
    let result: any;
    try { result = JSON.parse(raw); } catch { return json({ error: 'Hugging Face returned invalid JSON.' }, 502); }
    const content = result?.choices?.[0]?.message?.content;
    if (!content) return json({ error: 'The selected model returned no analysis.' }, 502);
    let analysis: unknown = content;
    if (typeof content === 'string') {
      const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      try { analysis = JSON.parse(cleaned); } catch { analysis = { summary: cleaned, confidence: 'uncertain' }; }
    }
    return json({ analysis, model, provider, created_at: new Date().toISOString(), image_stored: false });
  } catch (error) {
    console.error('Crop analysis failed:', error);
    return json({ error: error instanceof Error ? error.message : 'Crop analysis failed.' }, 500);
  }
});
