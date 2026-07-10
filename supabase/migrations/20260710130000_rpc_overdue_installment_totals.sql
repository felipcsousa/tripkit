-- Aggregate overdue installment totals for /receivables hero KPIs without
-- shipping every overdue row to the app server (CI CR MAJOR).
-- SECURITY INVOKER: RLS on the view + plans still applies.
CREATE OR REPLACE FUNCTION public.overdue_installment_totals(p_agency_id uuid)
RETURNS TABLE (count bigint, amount_cents bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    count(*)::bigint AS count,
    coalesce(sum(i.amount_cents), 0)::bigint AS amount_cents
  FROM public.payment_installments_with_status i
  INNER JOIN public.payment_plans pp ON pp.id = i.payment_plan_id
  WHERE pp.agency_id = p_agency_id
    AND pp.archived_at IS NULL
    AND i.effective_status = 'overdue';
$$;

REVOKE ALL ON FUNCTION public.overdue_installment_totals(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.overdue_installment_totals(uuid) TO authenticated;
