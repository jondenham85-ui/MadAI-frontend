-- Atomic MADSI tool lifecycle writes: registry row + immutable snapshot + audit event.
-- The Edge Function performs the owner/session check before calling these service-role-only RPCs.

create or replace function public.madsi_create_tool_proposal(p_tool jsonb, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tool public.madsi_tools%rowtype;
  v_version public.madsi_tool_versions%rowtype;
begin
  if coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_actor is null or not exists (select 1 from auth.users where id = p_actor) then
    raise exception 'valid actor required' using errcode = '22023';
  end if;
  if jsonb_typeof(p_tool) is distinct from 'object'
     or coalesce(p_tool->>'artifact_sha256', '') !~ '^[a-f0-9]{64}$' then
    raise exception 'valid tool payload and artifact digest required' using errcode = '22023';
  end if;

  insert into public.madsi_tools (
    slug, name, description, version, status, input_schema, output_schema,
    artifact, artifact_sha256, test_report, created_by, updated_by
  ) values (
    p_tool->>'slug', p_tool->>'name', p_tool->>'description',
    (p_tool->>'version')::integer, 'draft',
    coalesce(p_tool->'input_schema', '{}'::jsonb),
    coalesce(p_tool->'output_schema', '{}'::jsonb),
    p_tool->>'artifact', p_tool->>'artifact_sha256',
    coalesce(p_tool->'test_report', '{"status":"not_run"}'::jsonb),
    p_actor, p_actor
  ) returning * into v_tool;

  insert into public.madsi_tool_versions (
    tool_id, version, artifact, artifact_sha256, input_schema,
    output_schema, review_report, created_by
  ) values (
    v_tool.id, v_tool.version, v_tool.artifact, v_tool.artifact_sha256,
    v_tool.input_schema, v_tool.output_schema, v_tool.test_report, p_actor
  ) returning * into v_version;

  insert into public.madsi_tool_events (tool_id, version_id, actor_id, event_type, metadata)
  values (v_tool.id, v_version.id, p_actor, 'proposal_created',
    jsonb_build_object('slug', v_tool.slug, 'version', v_tool.version, 'artifact_sha256', v_tool.artifact_sha256));

  return jsonb_build_object('tool', to_jsonb(v_tool), 'version_id', v_version.id);
end;
$$;

create or replace function public.madsi_transition_tool(
  p_tool_id uuid,
  p_action text,
  p_actor uuid,
  p_review_report jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tool public.madsi_tools%rowtype;
  v_version_id uuid;
  v_event text;
begin
  if coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    nullif(current_setting('request.jwt.claim.role', true), '')
  ) is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  if p_actor is null or not exists (select 1 from auth.users where id = p_actor) then
    raise exception 'valid actor required' using errcode = '22023';
  end if;
  if p_action is null or p_action not in ('analyze', 'approve', 'disable') then
    raise exception 'unsupported tool action' using errcode = '22023';
  end if;
  if pg_column_size(coalesce(p_review_report, '{}'::jsonb)) > 8192 then
    raise exception 'review metadata too large' using errcode = '22023';
  end if;

  select * into v_tool
  from public.madsi_tools
  where id = p_tool_id
  for update;
  if not found then
    raise exception 'tool proposal not found' using errcode = 'P0002';
  end if;
  if v_tool.status = 'disabled' then
    raise exception 'disabled tool proposals cannot be changed' using errcode = '55000';
  end if;
  select id into v_version_id from public.madsi_tool_versions
  where tool_id = p_tool_id and version = v_tool.version;

  if p_action = 'analyze' then
    if coalesce(p_review_report->>'artifact_sha256', '') <> v_tool.artifact_sha256 then
      raise exception 'valid review digest required' using errcode = '22023';
    end if;
    update public.madsi_tools
    set artifact_sha256 = p_review_report->>'artifact_sha256',
        test_report = jsonb_build_object('status', 'static_review', 'analysis', p_review_report),
        updated_by = p_actor, updated_at = now()
    where id = p_tool_id
    returning * into v_tool;
    v_event := 'static_review_completed';
  elsif p_action = 'approve' then
    if v_tool.artifact_sha256 is null or coalesce(v_tool.test_report->>'status', '') <> 'static_review' then
      raise exception 'static review is required before approval' using errcode = '55000';
    end if;
    if coalesce(v_tool.test_report->'analysis'->>'result', '') = 'manual_review_required'
       or exists (
         select 1
         from jsonb_array_elements(coalesce(v_tool.test_report->'analysis'->'findings', '[]'::jsonb)) as finding
         where finding->>'severity' = 'high'
       ) then
      raise exception 'high-severity static findings require manual security review before approval' using errcode = '55000';
    end if;
    update public.madsi_tools
    set status = 'approved', approved_by = p_actor, approved_at = now(),
        updated_by = p_actor, updated_at = now()
    where id = p_tool_id
    returning * into v_tool;
    v_event := 'review_approved';
  else
    update public.madsi_tools
    set status = 'disabled', updated_by = p_actor, updated_at = now()
    where id = p_tool_id
    returning * into v_tool;
    v_event := 'disabled';
  end if;

  insert into public.madsi_tool_events (tool_id, version_id, actor_id, event_type, metadata)
  values (v_tool.id, v_version_id, p_actor, v_event,
    case when p_action = 'analyze'
      then jsonb_build_object('artifact_sha256', v_tool.artifact_sha256, 'analysis', p_review_report)
      else jsonb_build_object('status', v_tool.status, 'version', v_tool.version)
    end);

  return jsonb_build_object('tool', to_jsonb(v_tool), 'event', v_event);
end;
$$;

revoke all on function public.madsi_create_tool_proposal(jsonb, uuid) from public, anon, authenticated;
revoke all on function public.madsi_transition_tool(uuid, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.madsi_create_tool_proposal(jsonb, uuid) to service_role;
grant execute on function public.madsi_transition_tool(uuid, text, uuid, jsonb) to service_role;
