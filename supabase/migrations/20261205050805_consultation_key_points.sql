begin;
set local lock_timeout = '5s';

insert into private.ai_feature_config(feature, enabled, provider, model, prompt_version,
  max_input_tokens, max_output_tokens, reasoning_level, temperature, timeout_ms,
  max_provider_attempts, credit_multiplier, credits_per_usd, input_usd_per_million,
  cached_usd_per_million, output_usd_per_million, pricing_version, execution_mode)
select 'consultation_summary', enabled, provider, model, 'consultation_summary@1',
  max_input_tokens, 1400, reasoning_level, temperature, timeout_ms, 1,
  credit_multiplier, credits_per_usd, input_usd_per_million, cached_usd_per_million,
  output_usd_per_million, pricing_version, execution_mode
from private.ai_feature_config where feature = 'consultation_support'
on conflict (feature) do update set
  enabled = excluded.enabled, provider = excluded.provider, model = excluded.model,
  prompt_version = excluded.prompt_version, max_input_tokens = excluded.max_input_tokens,
  max_output_tokens = excluded.max_output_tokens, reasoning_level = excluded.reasoning_level,
  temperature = excluded.temperature, timeout_ms = excluded.timeout_ms, max_provider_attempts = excluded.max_provider_attempts,
  credit_multiplier = excluded.credit_multiplier, credits_per_usd = excluded.credits_per_usd,
  input_usd_per_million = excluded.input_usd_per_million, cached_usd_per_million = excluded.cached_usd_per_million,
  output_usd_per_million = excluded.output_usd_per_million, pricing_version = excluded.pricing_version,
  execution_mode = excluded.execution_mode, updated_at = now();

do $$
declare signature text; definition text; amended text;
begin
  foreach signature in array array['public.ai_server(text,uuid,jsonb)', 'private.ai_feature_allowed(uuid,text)'] loop
    definition := pg_get_functiondef(signature::regprocedure);
    if position('when ''consultation_summary'' then ''ai.consultation_support''' in definition) > 0 then continue; end if;
    amended := replace(definition, 'when ''consultation_support'' then ''ai.consultation_support''',
      'when ''consultation_support'' then ''ai.consultation_support'' when ''consultation_summary'' then ''ai.consultation_support''');
    if amended = definition then raise exception 'Could not attach consultation summary authorization to %', signature; end if;
    execute amended;
  end loop;
end $$;
commit;
