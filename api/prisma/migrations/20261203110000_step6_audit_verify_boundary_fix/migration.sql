-- Corrects the end-of-chain boundary in audit verification. Once the verifier has
-- checked the final existing sequence for a chain, the next sequence is reported
-- with first_broken_seq = NULL instead of being mistaken for a gap. Genuine gaps
-- (a missing sequence at or below the maximum) and hash tampering still report the
-- first broken sequence. Uses the same canonical fields and formatting as
-- audit_logs_chain().
CREATE OR REPLACE FUNCTION public.audit_verify_chain(p_chain_key text, p_from_seq bigint, p_limit integer)
RETURNS TABLE(checked integer, first_broken_seq bigint, next_seq bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS
$$
DECLARE
  v_row public.audit_logs%ROWTYPE;
  v_expected_hash text;
  v_expected_prev text;
  v_count integer := 0;
  v_seq bigint;
  v_max_seq bigint;
BEGIN
  IF p_chain_key IS NULL OR p_from_seq < 1 OR p_limit < 1 OR p_limit > 1000 THEN
    RAISE EXCEPTION 'invalid audit verification bounds' USING ERRCODE = '22023';
  END IF;
  v_seq := p_from_seq;
  SELECT max(a.chain_seq) INTO v_max_seq FROM public.audit_logs a WHERE a.chain_key = p_chain_key;
  IF v_max_seq IS NULL OR p_from_seq > v_max_seq THEN
    RETURN QUERY SELECT 0, NULL::bigint, p_from_seq;
    RETURN;
  END IF;
  SELECT a.row_hash INTO v_expected_prev
  FROM public.audit_logs a
  WHERE a.chain_key = p_chain_key AND a.chain_seq = p_from_seq - 1;
  IF p_from_seq > 1 AND v_expected_prev IS NULL THEN
    RETURN QUERY SELECT 0, p_from_seq, p_from_seq;
    RETURN;
  END IF;
  LOOP
    -- End of the existing chain: the final sequence has been checked, so there is
    -- no break and the next sequence to read is reported.
    IF v_seq > v_max_seq THEN
      RETURN QUERY SELECT v_count, NULL::bigint, v_seq;
      RETURN;
    END IF;
    SELECT * INTO v_row FROM public.audit_logs a
    WHERE a.chain_key = p_chain_key AND a.chain_seq = v_seq;
    IF NOT FOUND THEN
      RETURN QUERY SELECT v_count, v_seq, v_seq;
      RETURN;
    END IF;
    IF v_row.prev_hash IS DISTINCT FROM v_expected_prev THEN
      RETURN QUERY SELECT v_count, v_seq, v_seq;
      RETURN;
    END IF;
    v_expected_hash := encode(sha256(convert_to(concat_ws('|',
      COALESCE(v_row.prev_hash, ''), v_row.chain_key, v_row.chain_seq::text,
      COALESCE(v_row.organisation_id::text, ''), COALESCE(v_row.actor_user_id::text, ''),
      v_row.action, v_row.entity_type, COALESCE(v_row.entity_id, ''),
      COALESCE(v_row.request_id, ''), COALESCE(v_row.metadata::text, ''),
      to_char(v_row.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS')
    ), 'UTF8')), 'hex');
    IF v_row.row_hash IS DISTINCT FROM v_expected_hash THEN
      RETURN QUERY SELECT v_count, v_seq, v_seq;
      RETURN;
    END IF;
    v_expected_prev := v_row.row_hash;
    v_count := v_count + 1;
    v_seq := v_seq + 1;
    EXIT WHEN v_count >= p_limit;
  END LOOP;
  RETURN QUERY SELECT v_count, NULL::bigint, v_seq;
END
$$;
REVOKE ALL ON FUNCTION public.audit_verify_chain(text, bigint, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.audit_verify_chain(text, bigint, integer) TO accessloop_app;