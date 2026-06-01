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

// Use a dedicated test account UUID so we don't interfere with real users
const TEST_USER_ID = '00000000-0000-0000-0000-000000000001';

async function runTests() {
  console.log('================ RUNTIME ONBOARDING & ISOLATION VERIFICATION ================');

  // Fetch valid skillset IDs from the database
  const { data: dbSkills, error: skillsFetchErr } = await supabase
    .from('skillsets')
    .select('id, name')
    .limit(4);

  if (skillsFetchErr || !dbSkills || dbSkills.length < 2) {
    console.error('❌ Failed to fetch valid skillsets from DB for testing:', skillsFetchErr);
    process.exit(1);
  }

  const pSkill1 = dbSkills[0];
  const pSkill2 = dbSkills[1];
  const lSkill1 = dbSkills[2] || dbSkills[0];
  const lSkill2 = dbSkills[3] || dbSkills[1];

  console.log(`Using real database skillsets for testing:`);
  console.log(`  - Pioneer skills: ${pSkill1.name} (${pSkill1.id}), ${pSkill2.name} (${pSkill2.id})`);
  console.log(`  - Learner skills: ${lSkill1.name} (${lSkill1.id}), ${lSkill2.name} (${lSkill2.id})`);

  // Step 0: Clean up any old test data
  console.log('Cleaning up previous test data if any...');
  await supabase.from('user_skillsets').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('roles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('learner_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('pioneer_profiles').delete().eq('user_id', TEST_USER_ID);
  await supabase.from('users').delete().eq('id', TEST_USER_ID);

  // Step 1: Insert mock base auth user record if needed
  console.log('Creating clean base user in users...');
  const { error: userInitErr } = await supabase.from('users').insert({
    id: TEST_USER_ID,
    name: 'Jane Doe Onboarding Test',
    role: 'learner',
    college: 'Test University',
    college_tier: 'tier1',
    city: 'San Francisco',
    recruiter_visible: true
  });

  if (userInitErr) {
    console.error('❌ Failed to initialize base user:', userInitErr);
    process.exit(1);
  }
  console.log('✅ Base user initialized in users table.');

  // Step 2: Pioneer Onboarding Simulation
  console.log('\n--- Simulating Pioneer Onboarding ---');
  
  // A. Upsert to users
  const { error: pioneerUserErr } = await supabase.from('users').upsert({
    id: TEST_USER_ID,
    name: 'Jane Doe Pioneer', // update name
    role: 'pioneer',
    target_role: 'Senior ML Engineer'
  });
  if (pioneerUserErr) console.error('❌ Pioneer users upsert error:', pioneerUserErr);
  else console.log('✅ Updated users table for Pioneer.');

  // B. Upsert to pioneer_profiles
  const { error: pioneerProfileErr } = await supabase.from('pioneer_profiles').upsert({
    user_id: TEST_USER_ID,
    domain: 'AI, Distributed Systems',
    updated_at: new Date().toISOString()
  });
  if (pioneerProfileErr) console.error('❌ pioneer_profiles upsert error:', pioneerProfileErr);
  else console.log('✅ Saved Pioneer-specific data strictly to pioneer_profiles.');

  // C. Insert Pioneer role
  const { error: pioneerRoleErr } = await supabase.from('roles').insert({
    user_id: TEST_USER_ID,
    title: 'Senior ML Engineer',
    company: 'Google',
    status: 'current',
    start_date: '2022-01-01'
  });
  if (pioneerRoleErr) console.error('❌ Pioneer roles insert error:', pioneerRoleErr);
  else console.log('✅ Inserted Pioneer role (Google).');

  // D. Insert Pioneer skills
  const { error: pioneerSkillsErr } = await supabase.from('user_skillsets').insert([
    { user_id: TEST_USER_ID, skillset_id: pSkill1.id, proficiency: 'expert', source: 'self_declared', persona: 'pioneer' },
    { user_id: TEST_USER_ID, skillset_id: pSkill2.id, proficiency: 'expert', source: 'self_declared', persona: 'pioneer' }
  ]);
  if (pioneerSkillsErr) console.error('❌ Pioneer skills insert error:', pioneerSkillsErr);
  else console.log('✅ Saved Pioneer skills strictly scoped by persona="pioneer".');

  // Step 3: Learner Onboarding Simulation
  console.log('\n--- Simulating Learner Onboarding ---');

  // A. Upsert to users
  const { error: learnerUserErr } = await supabase.from('users').upsert({
    id: TEST_USER_ID,
    name: 'Jane Doe Learner',
    role: 'learner'
  });
  if (learnerUserErr) console.error('❌ Learner users upsert error:', learnerUserErr);
  else console.log('✅ Updated users table for Learner.');

  // B. Upsert to learner_profiles
  const { error: learnerProfileErr } = await supabase.from('learner_profiles').upsert({
    user_id: TEST_USER_ID,
    domain: 'Web Development',
    target_role: 'Fullstack Developer',
    updated_at: new Date().toISOString()
  });
  if (learnerProfileErr) console.error('❌ learner_profiles upsert error:', learnerProfileErr);
  else console.log('✅ Saved Learner-specific data strictly to learner_profiles.');

  // C. Insert Learner role (Aspiring)
  const { error: learnerRoleErr } = await supabase.from('roles').insert({
    user_id: TEST_USER_ID,
    title: 'Fullstack Engineer',
    company: '(Aspiring)',
    status: 'current',
    start_date: '2026-05-23'
  });
  if (learnerRoleErr) console.error('❌ Learner roles insert error:', learnerRoleErr);
  else console.log('✅ Inserted Learner role ((Aspiring)).');

  // D. Insert Learner skills
  const { error: learnerSkillsErr } = await supabase.from('user_skillsets').insert([
    { user_id: TEST_USER_ID, skillset_id: lSkill1.id, proficiency: 'intermediate', source: 'self_declared', persona: 'learner' },
    { user_id: TEST_USER_ID, skillset_id: lSkill2.id, proficiency: 'intermediate', source: 'self_declared', persona: 'learner' }
  ]);
  if (learnerSkillsErr) console.error('❌ Learner skills insert error:', learnerSkillsErr);
  else console.log('✅ Saved Learner skills strictly scoped by persona="learner".');

  // Step 4: Verification of Coexistence & Isolation
  console.log('\n--- VERIFICATION OF DATA ISOLATION AND COEXISTENCE ---');

  // A. Check pioneer_profiles & learner_profiles are populated and distinct
  const { data: pProfile } = await supabase.from('pioneer_profiles').select('*').eq('user_id', TEST_USER_ID).single();
  const { data: lProfile } = await supabase.from('learner_profiles').select('*').eq('user_id', TEST_USER_ID).single();

  console.log(`Pioneer profile domain: "${pProfile?.domain}" (Expected: "AI, Distributed Systems")`);
  console.log(`Learner profile domain: "${lProfile?.domain}" (Expected: "Web Development")`);
  console.log(`Learner profile target_role: "${lProfile?.target_role}" (Expected: "Fullstack Developer")`);

  if (pProfile && pProfile.domain === 'AI, Distributed Systems' && lProfile && lProfile.domain === 'Web Development') {
    console.log('✅ [PASS] Pioneer and Learner profiles exist concurrently with isolated data!');
  } else {
    console.log('❌ [FAIL] Profile data collided or was overwritten!');
  }

  // B. Check roles coexistence
  const { data: roles } = await supabase.from('roles').select('*').eq('user_id', TEST_USER_ID).order('company');
  console.log(`Found ${roles?.length} roles for user:`);
  roles?.forEach(r => {
    console.log(`  - Title: "${r.title}" at "${r.company}" (status: ${r.status})`);
  });

  const hasPioneerRole = roles?.some(r => r.company === 'Google' && r.title === 'Senior ML Engineer');
  const hasLearnerRole = roles?.some(r => r.company === '(Aspiring)' && r.title === 'Fullstack Engineer');

  if (hasPioneerRole && hasLearnerRole) {
    console.log('✅ [PASS] Pioneer and Learner current roles coexist without unique constraint collision!');
  } else {
    console.log('❌ [FAIL] Missing either Pioneer or Learner roles in roles table!');
  }

  // C. Check skills coexistence
  const { data: skills } = await supabase.from('user_skillsets').select('*, skillsets(name)').eq('user_id', TEST_USER_ID).order('persona');
  console.log(`Found ${skills?.length} skillsets for user:`);
  skills?.forEach(s => {
    console.log(`  - Skill: "${s.skillsets?.name || s.skillset_id}" (${s.proficiency}) for persona: "${s.persona}"`);
  });

  const pioneerSkills = skills?.filter(s => s.persona === 'pioneer').map(s => s.skillset_id);
  const learnerSkills = skills?.filter(s => s.persona === 'learner').map(s => s.skillset_id);

  if (
    pioneerSkills?.includes(pSkill1.id) && pioneerSkills?.includes(pSkill2.id) &&
    learnerSkills?.includes(lSkill1.id) && learnerSkills?.includes(lSkill2.id)
  ) {
    console.log('✅ [PASS] Pioneer and Learner skills coexist concurrently in user_skillsets!');
  } else {
    console.log('❌ [FAIL] Skills were overwritten or missing from one of the personas!');
  }

  // Step 5: Clean up test data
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
  console.error('Unexpected error running integration tests:', err);
  process.exit(1);
});
