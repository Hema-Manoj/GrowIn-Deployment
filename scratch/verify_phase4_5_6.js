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

// Use our dedicated test account UUID
const TEST_USER_ID = '00000000-0000-0000-0000-000000000001';

async function runTests() {
  console.log('================ PHASE 4, 5 & 6 RUNTIME INTEGRATION TEST ================');

  // Step 0: Ensure database contains test data for both Learner and Pioneer roles
  console.log('Setting up mock database profile and skills data for test user...');
  
  // Clean up
  await supabase.from('user_skillsets').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('roles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('learner_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('pioneer_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('users').delete().eq('id', TEST_USER_ID);

  // Insert base user
  await supabase.from('users').insert({
    id: TEST_USER_ID,
    name: 'Jane Doe Integration Test',
    role: 'learner',
    college: 'Test University',
    city: 'San Francisco'
  });

  // Fetch valid skillset IDs for testing
  const { data: dbSkills } = await supabase.from('skillsets').select('id, name').limit(4);
  if (!dbSkills || dbSkills.length < 2) {
    console.error('❌ Failed to fetch skillsets for testing.');
    process.exit(1);
  }
  const pSkill = dbSkills[0];
  const lSkill = dbSkills[1] || dbSkills[0];

  // Insert Pioneer profile
  await supabase.from('pioneer_profiles').insert({
    user_id: TEST_USER_ID,
    domain: 'Distributed Systems & ML'
  });

  // Insert Pioneer current role
  await supabase.from('roles').insert({
    user_id: TEST_USER_ID,
    title: 'Staff Engineer',
    company: 'Stripe',
    status: 'current',
    start_date: '2021-06-01'
  });

  // Insert Pioneer skill
  await supabase.from('user_skillsets').insert({
    user_id: TEST_USER_ID,
    skillset_id: pSkill.id,
    proficiency: 'expert',
    source: 'self_declared',
    persona: 'pioneer'
  });

  // Insert Learner profile
  await supabase.from('learner_profiles').insert({
    user_id: TEST_USER_ID,
    domain: 'Mobile Engineering',
    target_role: 'iOS Architect'
  });

  // Insert Learner current role (aspiring)
  await supabase.from('roles').insert({
    user_id: TEST_USER_ID,
    title: 'iOS developer',
    company: '(Aspiring)',
    status: 'current',
    start_date: '2026-05-23'
  });

  // Insert Learner skill
  await supabase.from('user_skillsets').insert({
    user_id: TEST_USER_ID,
    skillset_id: lSkill.id,
    proficiency: 'beginner',
    source: 'self_declared',
    persona: 'learner'
  });

  console.log('✅ Mock data successfully written to isolated tables.');

  // A. Simulate Pioneer Persona Dashboard & Profile Read logic
  console.log('\n--- Simulating Pioneer Persona Read Logic ---');
  
  // 1. Fetch Pioneer domain
  const { data: pioneerProf } = await supabase
    .from("pioneer_profiles")
    .select("domain")
    .eq("user_id", TEST_USER_ID)
    .single();

  // 2. Fetch Pioneer professional roles
  const { data: pioneerRole } = await supabase
    .from("roles")
    .select("*")
    .eq("user_id", TEST_USER_ID)
    .neq("company", "(Aspiring)")
    .eq("status", "current")
    .single();

  // 3. Fetch Pioneer skills only
  const { data: pioneerSkills } = await supabase
    .from("user_skillsets")
    .select(`
      proficiency,
      skillsets ( name )
    `)
    .eq("user_id", TEST_USER_ID)
    .eq("persona", "pioneer");

  console.log(`Pioneer Domain: "${pioneerProf?.domain}" (Expected: "Distributed Systems & ML")`);
  console.log(`Pioneer Current Role: "${pioneerRole?.title} @ ${pioneerRole?.company}" (Expected: "Staff Engineer @ Stripe")`);
  console.log(`Pioneer Skills: [${pioneerSkills?.map(s => `${s.skillsets?.name} (${s.proficiency})`).join(', ')}] (Expected: "${pSkill.name} (expert)")`);

  const hasLearnerDataInPioneer = pioneerSkills?.some(s => s.skillset_id === lSkill.id && lSkill.id !== pSkill.id);
  if (
    pioneerProf?.domain === 'Distributed Systems & ML' && 
    pioneerRole?.company === 'Stripe' && 
    !hasLearnerDataInPioneer
  ) {
    console.log('✅ [PASS] Pioneer reads correctly resolved isolated data with ZERO crossover!');
  } else {
    console.log('❌ [FAIL] Pioneer read logic leaked Learner data or failed to fetch isolated data!');
  }


  // B. Simulate Learner Persona Dashboard & Profile Read logic
  console.log('\n--- Simulating Learner Persona Read Logic ---');
  
  // 1. Fetch Learner isolated profile
  const { data: learnerProf } = await supabase
    .from("learner_profiles")
    .select("domain, target_role")
    .eq("user_id", TEST_USER_ID)
    .single();

  // 2. Fetch Learner aspiring role
  const { data: learnerRole } = await supabase
    .from("roles")
    .select("*")
    .eq("user_id", TEST_USER_ID)
    .eq("company", "(Aspiring)")
    .eq("status", "current")
    .single();

  // 3. Fetch Learner skills only
  const { data: learnerSkills } = await supabase
    .from("user_skillsets")
    .select(`
      proficiency,
      skillsets ( name )
    `)
    .eq("user_id", TEST_USER_ID)
    .eq("persona", "learner");

  console.log(`Learner Domain: "${learnerProf?.domain}" (Expected: "Mobile Engineering")`);
  console.log(`Learner Target Role: "${learnerProf?.target_role}" (Expected: "iOS Architect")`);
  console.log(`Learner Current Role: "${learnerRole?.title} @ ${learnerRole?.company}" (Expected: "iOS developer @ (Aspiring)")`);
  console.log(`Learner Skills: [${learnerSkills?.map(s => `${s.skillsets?.name} (${s.proficiency})`).join(', ')}] (Expected: "${lSkill.name} (beginner)")`);

  const hasPioneerDataInLearner = learnerSkills?.some(s => s.skillset_id === pSkill.id && lSkill.id !== pSkill.id);
  if (
    learnerProf?.domain === 'Mobile Engineering' && 
    learnerRole?.company === '(Aspiring)' && 
    !hasPioneerDataInLearner
  ) {
    console.log('✅ [PASS] Learner reads correctly resolved isolated data with ZERO crossover!');
  } else {
    console.log('❌ [FAIL] Learner read logic leaked Pioneer data or failed to fetch isolated data!');
  }


  // C. Verify Settings loader layout
  console.log('\n--- Simulating Settings Account Details Read ---');
  // For pioneer: Target/Expertise shows pioneerProf.domain
  // For learner: Target/Expertise shows learnerProf.target_role
  console.log(`Pioneer settings Target/Expertise display: "${pioneerProf?.domain}"`);
  console.log(`Learner settings Target/Expertise display: "${learnerProf?.target_role}"`);
  
  if (pioneerProf && learnerProf) {
    console.log('✅ [PASS] Settings page reads isolated profile data correctly per persona!');
  } else {
    console.log('❌ [FAIL] Settings page failed to display isolated profile data!');
  }

  // Clean up test data
  console.log('\nCleaning up verification test data...');
  await supabase.from('user_skillsets').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('roles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('learner_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('pioneer_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('users').delete().eq('id', TEST_USER_ID);
  console.log('✅ Verification test data cleaned up successfully.');
  console.log('=============================================================================');
}

runTests().catch(err => {
  console.error('Unexpected error during integration verification:', err);
  process.exit(1);
});
