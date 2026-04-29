import 'dotenv/config';
import bcrypt from 'bcrypt';
import { getDb } from './index';
import { createSchema } from './schema';

async function seed() {
  await createSchema();
  const db = getDb();

  // Clear existing data
  await db.batch([
    { sql: 'DELETE FROM ledger', args: [] },
    { sql: 'DELETE FROM ratings', args: [] },
    { sql: 'DELETE FROM messages', args: [] },
    { sql: 'DELETE FROM nda_signatures', args: [] },
    { sql: 'DELETE FROM favor_offers', args: [] },
    { sql: 'DELETE FROM favors', args: [] },
    { sql: 'DELETE FROM connections', args: [] },
    { sql: 'DELETE FROM user_skills', args: [] },
    { sql: 'DELETE FROM users', args: [] },
  ]);

  const hash = await bcrypt.hash('password123', 12);

  const users = [
    { id: 'u_alex',  name: 'Alex Lee',    initials: 'AL', handle: 'alexlee',    email: 'alex@example.com',  type: 'student',      school: 'MIT',          tagline: 'CS Junior | Looking to exchange tech help for anything useful 🤝', bio: 'Junior at MIT studying Computer Science.', skills: ['Web Development', 'Math', 'Data Science / ML', 'Resume Review'],   ratings: [4, 5, 5, 4, 5], given: 12, received: 8 },
    { id: 'u_sofia', name: 'Sofia Reyes', initials: 'SR', handle: 'sofiareyes', email: 'sofia@example.com', type: 'student',      school: 'BU',           tagline: 'Pre-med at BU | Dog mom | Coffee addict ☕',                       bio: 'Pre-med student at Boston University.',   skills: ['Biology', 'Pet Sitting', 'Dog Walking', 'Med School Prep'],        ratings: [5, 5, 4],       given: 7,  received: 9 },
    { id: 'u_james', name: 'James Park',  initials: 'JP', handle: 'jamespark',  email: 'james@example.com', type: 'professional', company: 'Stripe',      role: 'Product Manager', tagline: 'PM @Stripe | Ex-startup founder | Happy to mentor 🚀', bio: 'Product manager at Stripe.',             skills: ['Pitch Deck Review', 'Interview Prep', 'Mentorship'],              ratings: [5, 4, 5, 5],   given: 18, received: 14 },
    { id: 'u_priya', name: 'Priya Nair',  initials: 'PN', handle: 'priyanair',  email: 'priya@example.com', type: 'professional', company: 'Deloitte',    role: 'Data Analyst',    tagline: 'Data @Deloitte | Excel wizard | Will tutor for coffee ☕',  bio: 'Data analyst who loves making numbers make sense.', skills: ['Statistics', 'Data Science / ML', 'Finance / Investing', 'Math'], ratings: [4, 5, 5, 5, 4], given: 21, received: 15 },
    { id: 'u_marco', name: 'Marco Vitale', initials: 'MV', handle: 'marcovitale', email: 'marco@example.com', type: 'student',   school: 'Northeastern', tagline: 'Marketing @ NEU | Graphic design enthusiast 🎨',                  bio: 'Marketing student with a passion for visual design.', skills: ['Graphic Design', 'Social Media Content', 'Copywriting'],          ratings: [3, 4],          given: 5,  received: 8 },
    { id: 'u_dana',  name: 'Dana Cho',    initials: 'DC', handle: 'danacho',    email: 'dana@example.com',  type: 'professional', company: 'Freelance',   role: 'UX Designer',     tagline: 'Freelance UX Designer | Boston local 🦆',                   bio: 'Freelance UX designer with 6 years of experience.', skills: ['UI/UX Design', 'Graphic Design', 'Illustration', 'Photography'],  ratings: [5, 5, 5, 4, 5], given: 25, received: 20 },
  ];

  for (const u of users) {
    await db.execute({
      sql: `INSERT INTO users (id, name, initials, handle, email, password_hash, type, school, company, role, tagline, bio, favors_given, favors_received)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [u.id, u.name, u.initials, u.handle, u.email, hash, u.type, u.school ?? null, u.company ?? null, u.role ?? null, u.tagline, u.bio, u.given, u.received],
    });
    for (const skill of u.skills) {
      await db.execute({ sql: 'INSERT INTO user_skills (user_id, skill_name) VALUES (?, ?)', args: [u.id, skill] });
    }
  }

  // Insert ratings after all users exist so FK constraints are satisfied
  for (const u of users) {
    const raterId = users.find((x) => x.id !== u.id)!.id;
    for (const r of u.ratings) {
      await db.execute({
        sql: 'INSERT INTO ratings (id, rater_id, rated_id, rating) VALUES (?, ?, ?, ?)',
        args: [`rat_${Math.random().toString(36).slice(2)}`, raterId, u.id, r],
      });
    }
  }

  // Connections
  const conns: [string, string][] = [
    ['u_alex', 'u_priya'], ['u_alex', 'u_marco'], ['u_alex', 'u_dana'],
    ['u_sofia', 'u_alex'], ['u_sofia', 'u_james'],
    ['u_james', 'u_alex'],
    ['u_priya', 'u_marco'],
    ['u_marco', 'u_dana'],
  ];
  for (const [a, b] of conns) {
    const id = `con_${Math.random().toString(36).slice(2)}`;
    await db.execute({
      sql: "INSERT OR IGNORE INTO connections (id, requester_id, addressee_id, status) VALUES (?, ?, ?, 'accepted')",
      args: [id, a, b],
    });
  }

  // Favors (matching the frontend demo data)
  const favors = [
    { id: 'f_1',  title: "Can someone pick up a prescription from CVS?",           desc: 'Stuck at home with a cold. Happy to Venmo for time + gas.', cat: 'errands',   sub: 'Prescription Pickup', owner: 'u_sofia', urgency: 'urgent',  nda: 0 },
    { id: 'f_2',  title: 'Walk my dog Tuesday morning (20–30 min)',                desc: 'Biscuit is a golden retriever mix — very friendly! Jamaica Plain area.', cat: 'pets', sub: 'Dog Walking', owner: 'u_sofia', urgency: 'soon', nda: 0 },
    { id: 'f_3',  title: 'Help setting up a new mesh router',                      desc: 'I have the Eero setup, just need someone who knows networking.', cat: 'tech', sub: 'IT Support', owner: 'u_priya', urgency: 'relaxed', nda: 1 },
    { id: 'f_4',  title: 'Ride to Logan Airport — Friday 6am',                    desc: 'From Jamaica Plain to BOS. Will cover gas + a thank-you coffee ☕', cat: 'transport', sub: 'Airport Rides', owner: 'u_marco', urgency: 'soon', nda: 0 },
    { id: 'f_5',  title: 'Help reviewing my startup pitch deck',                   desc: '15-slide deck for a seed round. Looking for honest feedback.', cat: 'career', sub: 'Pitch Deck Review', owner: 'u_alex', urgency: 'soon', nda: 0, vis: 'network' },
    { id: 'f_6',  title: 'Statistics homework help (STAT 101)',                    desc: 'Struggling with hypothesis testing and confidence intervals. Can do Zoom.', cat: 'academics', sub: 'Statistics', owner: 'u_marco', urgency: 'urgent', nda: 0 },
    { id: 'f_7',  title: 'Resume review — applying to Google internship',          desc: 'Rising junior, CS major. Would love feedback from someone in tech.', cat: 'career', sub: 'Resume Review', owner: 'u_sofia', urgency: 'soon', nda: 0 },
    { id: 'f_8',  title: 'Help moving a dresser & 3 boxes this Saturday',         desc: 'Third floor, no elevator. Friend will help too — just need one more person!', cat: 'transport', sub: 'Moving Help', owner: 'u_dana', urgency: 'urgent', nda: 0 },
    { id: 'f_9',  title: 'Looking for a workout partner (weightlifting)',          desc: 'Gym near South Station. Early mornings or evenings. Beginner-friendly.', cat: 'wellness', sub: 'Workout Partner', owner: 'u_james', urgency: 'relaxed', nda: 0 },
    { id: 'f_10', title: 'Python debugging help — Flask app',                      desc: 'Getting a weird 500 error when posting to my API. 30-min call would fix it.', cat: 'tech', sub: 'Web Development', owner: 'u_priya', urgency: 'urgent', nda: 0 },
  ];

  for (const f of favors) {
    await db.execute({
      sql: `INSERT INTO favors (id, title, description, category, subcategory, person_id, urgency, visibility, nda, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
      args: [f.id, f.title, f.desc, f.cat, f.sub, f.owner, f.urgency, (f as { vis?: string }).vis ?? 'public', f.nda],
    });
  }

  // Sample messages
  const msgs = [
    { id: 'msg_1', sender: 'u_sofia', receiver: 'u_alex', text: "Hi! I saw you're good with code — could you help with a quick SQL question?" },
    { id: 'msg_2', sender: 'u_alex',  receiver: 'u_sofia', text: "Of course! What's the question?" },
    { id: 'msg_3', sender: 'u_sofia', receiver: 'u_alex', text: 'Trying to do a GROUP BY with a HAVING clause and it keeps throwing an error.' },
    { id: 'msg_4', sender: 'u_james', receiver: 'u_alex', text: "Hey Alex! I reviewed your pitch deck — it's got real potential." },
    { id: 'msg_5', sender: 'u_alex',  receiver: 'u_james', text: 'Thank you so much!! What\'s the biggest thing to fix?' },
    { id: 'msg_6', sender: 'u_james', receiver: 'u_alex', text: 'Slide 4 — the market size slide. You need a better breakdown of TAM/SAM/SOM.' },
  ];

  for (const m of msgs) {
    await db.execute({
      sql: 'INSERT INTO messages (id, sender_id, receiver_id, text) VALUES (?, ?, ?, ?)',
      args: [m.id, m.sender, m.receiver, m.text],
    });
  }

  console.log('✅ Database seeded with demo data');
  console.log('   All accounts use password: password123');
  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });