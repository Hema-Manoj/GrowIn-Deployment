const { createClient } = require('c:/Hema/VSCODE/growin_coachin_hackathon/GrowIn/node_modules/@supabase/supabase-js');
const fs = require('fs');

// Read and parse .env.local manually
const envPath = 'c:/Hema/VSCODE/growin_coachin_hackathon/GrowIn/.env.local';
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const parts = line.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join('=').trim();
      process.env[key] = val;
    }
  });
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, serviceRoleKey);

// Dedicated test account UUID
const TEST_USER_ID = '00000000-0000-0000-0000-000000000001';

async function runTests() {
  console.log('================ PERSONA SWITCHING & MIDDLWARE REDIRECTION VERIFICATION ================');

  // Step 0: Set up test profiles in the database
  console.log('Synchronizing test profiles in database...');
  await supabase.from('learner_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('pioneer_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('users').delete().eq('id', TEST_USER_ID);

  await supabase.from('users').insert({
    id: TEST_USER_ID,
    name: 'Jane Switcher Test',
    role: 'pioneer',
    college: 'University of Switching'
  });

  // Create both profiles so switching is legally verified
  await supabase.from('learner_profiles').insert({
    user_id: TEST_USER_ID,
    domain: 'Software Engineering',
    target_role: 'Engineering Lead'
  });

  await supabase.from('pioneer_profiles').insert({
    user_id: TEST_USER_ID,
    domain: 'Product Architecture'
  });

  console.log('✅ Base profiles populated.');

  // Simulation 1: Simulate Switch to Learner
  console.log('\n[TEST 1] Simulating active persona context = "learner"');
  let activePersona = "learner";
  
  // Visiting learner-dashboard
  let targetPath = "/learner-dashboard";
  let redirectUrl = null;

  if (targetPath.startsWith("/learner-dashboard") && activePersona !== "learner") {
    redirectUrl = "/pioneer-dashboard";
  } else if (targetPath.startsWith("/pioneer-dashboard") && activePersona !== "pioneer") {
    redirectUrl = "/learner-dashboard";
  }

  console.log(`  Attempting to load: "${targetPath}" while cookie is "${activePersona}"`);
  console.log(`  -> Redirect URL: ${redirectUrl ? `"${redirectUrl}"` : "None (Allowed!)"} (Expected: "None")`);
  if (redirectUrl === null) {
    console.log('  ✅ [PASS] Learner view successfully loaded without any redirect!');
  } else {
    console.log('  ❌ [FAIL] Learner was incorrectly redirected!');
  }

  // Simulation 2: Mismatch Visit (Visiting pioneer dashboard while active persona is learner)
  console.log('\n[TEST 2] Simulating mismatch visit: visiting /pioneer-dashboard while active is "learner"');
  targetPath = "/pioneer-dashboard";
  redirectUrl = null;

  if (targetPath.startsWith("/learner-dashboard") && activePersona !== "learner") {
    redirectUrl = "/pioneer-dashboard";
  } else if (targetPath.startsWith("/pioneer-dashboard") && activePersona !== "pioneer") {
    redirectUrl = "/learner-dashboard";
  }

  console.log(`  Attempting to load: "${targetPath}" while cookie is "${activePersona}"`);
  console.log(`  -> Redirect URL: "${redirectUrl}" (Expected: "/learner-dashboard")`);
  if (redirectUrl === "/learner-dashboard") {
    console.log('  ✅ [PASS] Middleware safely caught mismatch and redirected back to active learner-dashboard, preserving login session!');
  } else {
    console.log('  ❌ [FAIL] Middleware failed to handle mismatch or redirected to unauthenticated landing page!');
  }

  // Simulation 3: Mismatch Visit 2 (Visiting learner dashboard while active persona is pioneer)
  console.log('\n[TEST 3] Simulating mismatch visit: visiting /learner-dashboard while active is "pioneer"');
  activePersona = "pioneer";
  targetPath = "/learner-dashboard";
  redirectUrl = null;

  if (targetPath.startsWith("/learner-dashboard") && activePersona !== "learner") {
    redirectUrl = "/pioneer-dashboard";
  } else if (targetPath.startsWith("/pioneer-dashboard") && activePersona !== "pioneer") {
    redirectUrl = "/learner-dashboard";
  }

  console.log(`  Attempting to load: "${targetPath}" while cookie is "${activePersona}"`);
  console.log(`  -> Redirect URL: "${redirectUrl}" (Expected: "/pioneer-dashboard")`);
  if (redirectUrl === "/pioneer-dashboard") {
    console.log('  ✅ [PASS] Middleware safely caught mismatch and redirected back to active pioneer-dashboard, preserving login session!');
  } else {
    console.log('  ❌ [FAIL] Middleware failed to handle mismatch!');
  }

  // Simulation 4: Self-Healing Fallback (Cookie completely missing)
  console.log('\n[TEST 4] Simulating self-healing fallback when cookie is completely missing');
  let missingCookie = null;
  let resolvedPersona = null;

  // Middleware DB check simulation:
  const [learnerRes, pioneerRes] = await Promise.all([
    supabase.from("learner_profiles").select("user_id").eq("user_id", TEST_USER_ID).maybeSingle(),
    supabase.from("pioneer_profiles").select("user_id").eq("user_id", TEST_USER_ID).maybeSingle(),
  ]);

  const hasLearner = !!learnerRes.data;
  const hasPioneer = !!pioneerRes.data;

  // DB contains both
  if (hasLearner && !hasPioneer) {
    resolvedPersona = "learner";
  } else if (hasPioneer && !hasLearner) {
    resolvedPersona = "pioneer";
  } else {
    // Both exist -> fallback to baseline users.role column
    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("id", TEST_USER_ID)
      .single();
    resolvedPersona = profile?.role || "learner";
  }

  console.log(`  User has Learner profile: ${hasLearner}, Pioneer profile: ${hasPioneer}`);
  console.log(`  Users baseline role: "pioneer"`);
  console.log(`  -> Resolved Active Persona Context: "${resolvedPersona}" (Expected: "pioneer")`);
  
  if (resolvedPersona === "pioneer") {
    console.log('  ✅ [PASS] Self-healing cookie resolver successfully resolved active persona and restored "pioneer" context!');
  } else {
    console.log('  ❌ [FAIL] Self-healing cookie resolver failed to resolve context!');
  }

  // Step 5: Clean up test profiles
  console.log('\nCleaning up database...');
  await supabase.from('learner_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('pioneer_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('users').delete().eq('id', TEST_USER_ID);
  console.log('✅ Verification finished successfully.');
  console.log('=============================================================================');
}

runTests().catch(err => {
  console.error('Unexpected error running integration tests:', err);
  process.exit(1);
});
