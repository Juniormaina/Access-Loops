-- Run manually only after stopping audit verification jobs and API verification calls.
REVOKE EXECUTE ON FUNCTION public.audit_verify_chain(text, bigint, integer) FROM accessloop_app;
DROP FUNCTION public.audit_verify_chain(text, bigint, integer);
