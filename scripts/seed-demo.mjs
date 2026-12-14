// Demo data for local testing (see docs/QA.md).
//   node scripts/seed-demo.mjs
// Env vars:
//   API_URL   backend base URL (default http://localhost:5055)
//   IMG_BASE  optional URL of a folder serving sunset.jpg, coffee.jpg, mountains.jpg,
//             city.jpg, plants.jpg and beach.jpg. Without it, those posts are text only.
// Run it once on an empty database: it registers fixed demo accounts.
const B = (process.env.API_URL ?? "http://localhost:5055") + "/api";
const IMG = process.env.IMG_BASE;
// Common passwords like "Password123" are rejected, so the demo uses this one.
const PASSWORD = "Demo-Pass-2026";
const req = async (method, path, token, body) => {
  const r = await fetch(B + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${text}`);
  try { return JSON.parse(text); } catch { return text; }
};
const people = {
  alex: "Designer & weekend hiker. Coffee first. #design",
  maya: "Photographer 📷 chasing golden hour",
  leo: "Coffee nerd ☕ and amateur pizza critic",
  sam: "Runner, hiker, snack enthusiast",
  nina: "Building things on the internet 🚀",
  omar: "Night photography & city walks",
  jules: "Beach person. Sunscreen evangelist.",
};
const u = {};
for (const [name, bio] of Object.entries(people)) {
  await req("POST", "/auth/register", null, { username: name, email: `${name}@demo.dev`, password: PASSWORD });
  const { accessToken } = await req("POST", "/auth/login", null, { email: `${name}@demo.dev`, password: PASSWORD });
  const id = Number(JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url")).userId);
  u[name] = { token: accessToken, id };
  await req("PATCH", "/user", accessToken, { bio });
}
// alex is a private account (follows need approval); everyone else is public.
await req("PATCH", "/user", u.alex.token, { isPrivate: true });
const follow = async (from, to, accept = true) => {
  const r = await req("POST", `/follow/${u[to].id}`, u[from].token);
  if (r.status === "requested" && accept) await req("PATCH", `/follow/${u[from].id}/accept`, u[to].token);
};
for (const to of ["maya", "leo", "sam", "jules"]) await follow("alex", to);
for (const from of ["maya", "leo", "omar", "sam", "jules"]) await follow(from, "alex");
await follow("nina", "alex", false);          // pending request for alex
await follow("maya", "leo"); await follow("leo", "maya"); await follow("sam", "maya"); await follow("jules", "sam");

const post = async (who, content, img) =>
  (await req("POST", "/post", u[who].token, { content, imageUrl: img && IMG ? `${IMG}/${img}.jpg` : null })).id;
const p = {};
p.hello  = await post("alex", "Hello SocialMedia 👋 Excited to be here. #hello");
p.run    = await post("sam", "Finished my first 10K this morning! Legs are jelly but worth it 🏃 #running #weekend");
p.pizza  = await post("leo", "Hot take: pineapple belongs on pizza 🍍 Fight me. #foodie");
p.ship   = await post("nina", "Shipping a little side project today 🚀 https://example.com/launch — feedback welcome! #buildinpublic");
p.city   = await post("omar", "City lights never get old #photography #nightlife", "city");
p.plants = await post("alex", "My balcony jungle is finally thriving 🪴 Any tips for keeping a monstera happy? #plants", "plants");
p.beach  = await post("jules", "Beach day! Sunscreen: applied. Book: open. Phone: away 🏖️ #weekend #summer", "beach");
p.hike   = await post("sam", "Weekend plan: hike, snacks, zero notifications. Who's in? @alex @maya #weekend #hiking", "mountains");
p.coffee = await post("leo", "Tried the new place on 5th street — best flat white in town. @maya you'd love it ☕ #coffee", "coffee");
p.sunset = await post("maya", "Golden hour from the rooftop tonight 🌅 #sunset #photography", "sunset");

const like = (who, id) => req("POST", `/like/${id}`, u[who].token);
const comment = (who, id, content) => req("POST", `/comment/${id}`, u[who].token, { content });
for (const w of ["alex", "leo", "sam", "omar", "jules"]) await like(w, p.sunset);
for (const w of ["maya", "alex", "sam"]) await like(w, p.coffee);
for (const w of ["maya", "leo", "jules"]) await like(w, p.plants);
for (const w of ["alex", "maya"]) await like(w, p.hike);
await like("leo", p.hello); await like("maya", p.hello); await like("alex", p.city); await like("alex", p.run);
await comment("leo", p.sunset, "Stunning colors 😍");
await comment("alex", p.sunset, "Where is this? Need to go!");
await comment("maya", p.sunset, "@alex it's the Old Town rooftop — go around 7pm #sunset");
await comment("sam", p.plants, "Bright indirect light + don't overwater. Looks great!");
await comment("maya", p.plants, "So green 💚");
await comment("alex", p.hike, "I'm in! Bringing the trail mix 🥜");
await comment("leo", p.hello, "Welcome aboard! 🎉");
console.log(`Seeded demo data. Log in as alex@demo.dev / ${PASSWORD}`);
console.log(JSON.stringify({ users: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v.id])), posts: p }));
