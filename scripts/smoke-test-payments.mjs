import { createClient } from "@supabase/supabase-js"

// Guard: this script runs SQL with elevated privileges and must never be
// executed against a production environment without explicit confirmation.
const smokeEnv = process.env.SMOKE_ENV
if (smokeEnv !== "staging" && smokeEnv !== "local") {
  console.error(
    "Refusing to run: set SMOKE_ENV=staging or SMOKE_ENV=local to use this script."
  )
  process.exit(1)
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
// Require the service role explicitly. Falling back to the publishable key
// would silently turn this script into a RLS-only check, which is not its
// purpose.
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Set both in env."
  )
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
})

async function main() {
  console.log(`== Tables (env=${smokeEnv}) ==`)
  const { data: tables, error: tablesErr } = await supabase
    .from("payment_plans")
    .select("id")
    .limit(1)
  if (tablesErr) {
    console.log("payment_plans select error:", tablesErr.message)
  } else {
    console.log("payment_plans exists ✓ (rows:", tables?.length ?? 0, ")")
  }

  const { data: installments, error: installmentsErr } = await supabase
    .from("payment_installments")
    .select("id")
    .limit(1)
  if (installmentsErr) {
    console.log("payment_installments select error:", installmentsErr.message)
  } else {
    console.log(
      "payment_installments exists ✓ (rows:",
      installments?.length ?? 0,
      ")"
    )
  }

  const { data: view, error: viewErr } = await supabase
    .from("payment_installments_with_status")
    .select("id")
    .limit(1)
  if (viewErr) {
    console.log("view error:", viewErr.message)
  } else {
    console.log("payment_installments_with_status view exists ✓")
  }

  console.log("\n== RPC ==")
  const { error: rpcErr } = await supabase.rpc(
    "transition_to_won_with_payment_plan",
    {
      p_submission_id: "00000000-0000-0000-0000-000000000000",
      p_metadata: {},
      p_user_id: "00000000-0000-0000-0000-000000000000",
      p_plan: {},
      p_installments: [],
    }
  )
  console.log(
    "RPC call result:",
    rpcErr?.message ?? "(no error — would need real data)"
  )

  console.log("\n== RLS ==")
  const { data: rls, error: rlsErr } = await supabase.rpc("get_my_agency_ids")
  if (rlsErr) {
    console.log("get_my_agency_ids error:", rlsErr.message)
  } else {
    console.log("get_my_agency_ids returned", rls?.length ?? 0, "agencies")
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
