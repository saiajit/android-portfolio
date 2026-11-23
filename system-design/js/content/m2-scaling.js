SD.addModule({
  id: 'scaling',
  order: 2,
  title: 'Scaling the basics',
  blurb: 'From one server to many: bigger machines, more machines, and spreading the load.',
  lessons: [
    {
      id: 'vertical-horizontal',
      title: 'Scaling up vs scaling out',
      minutes: 6,
      summary: 'Why every system starts on one box, and what to do when that box is full.',
      body: `
<h3>Stage 1: everything on one server</h3>
<p>Most products start with the web app and the database on a single machine. That's the right call: it's cheap, simple and easy to debug. It stops working when the machine runs out of CPU, memory or disk, or when it crashes and takes the whole product down with it.</p>

<h3>Option A: scale up (vertical)</h3>
<p>Buy a bigger machine: more CPU cores, more RAM, faster disks.</p>
<ul class="pros-cons">
  <li class="pro">No code changes. Often the fastest fix.</li>
  <li class="pro">Consistency is easy, because there's one copy of everything.</li>
  <li class="con">There's a ceiling: the biggest machine you can buy.</li>
  <li class="con">Price grows faster than capacity at the high end.</li>
  <li class="con">It's still a single point of failure.</li>
</ul>

<h3>Option B: scale out (horizontal)</h3>
<p>Add more machines and split the work between them.</p>
<ul class="pros-cons">
  <li class="pro">Near-unlimited growth by adding ordinary machines.</li>
  <li class="pro">One machine failing doesn't take everything down.</li>
  <li class="con">You need a way to spread traffic: a load balancer.</li>
  <li class="con">Servers must not keep important data locally (next lessons).</li>
  <li class="con">Data spread across machines is much harder to keep consistent.</li>
</ul>

<h3>The usual evolution</h3>
<ol class="steps">
  <li><span>One server runs the app and the database.</span></li>
  <li><span>Move the database to its own server so the two stop fighting over resources. Now each can grow separately.</span></li>
  <li><span>Put several app servers behind a load balancer. App servers are easy to clone if they hold no state.</span></li>
  <li><span>Scale the database: read replicas, caching, and eventually sharding. Data is the hard part.</span></li>
</ol>

${SD.diagram({
  rows: [['client:Users'], ['edge:Load balancer'], ['service:App 1', 'service:App 2', 'service:App 3'], ['data:Database']],
  caption: 'Stage 3: identical app servers behind a load balancer, one shared database.'
})}

<div class="callout insight"><strong>Key insight</strong>Stateless compute is easy to scale out. Data is hard. Most of system design is really about where the data lives and how its copies stay correct.</div>
`,
      takeaways: [
        'Start simple: one box is fine until it isn\'t.',
        'Vertical scaling is easy but has a ceiling and keeps a single point of failure.',
        'Horizontal scaling removes the ceiling but needs load balancing and stateless servers.',
        'Scaling compute is easy; scaling data is the real challenge.'
      ],
      quiz: [
        {
          q: 'Which is a downside of vertical scaling?',
          options: ['It requires a load balancer', 'There is a hard ceiling on machine size, and it is still a single point of failure', 'You must rewrite the app to be stateless', 'It makes consistency harder'],
          answer: 1,
          why: 'One bigger machine is still one machine: it has a maximum size, and when it fails everything fails.'
        },
        {
          q: 'Why move the database onto its own server early?',
          options: ['Databases cannot run next to an app', 'So the app and database stop competing for CPU and RAM and can grow independently', 'It makes queries return different results', 'It removes the need for backups'],
          answer: 1,
          why: 'Separating them removes resource contention and lets you size each machine for its own job.'
        },
        {
          q: 'In a horizontally scaled system, which part is usually hardest to scale?',
          options: ['Stateless web servers', 'The load balancer configuration', 'The data layer', 'Static images'],
          answer: 2,
          why: 'Copies of data must stay correct and in sync. Stateless servers can simply be cloned.'
        }
      ]
    },

    {
      id: 'load-balancing',
      title: 'Load balancers',
      minutes: 8,
      lab: 'load-balancer',
      summary: 'The traffic director in front of your servers: algorithms, health checks, layer 4 vs layer 7.',
      body: `
<p>A <strong>load balancer</strong> sits between clients and a pool of servers. Clients talk to one address; the load balancer forwards each request to a healthy server. It gives you scale (more servers share the work) and resilience (dead servers stop getting traffic).</p>

${SD.diagram({
  rows: [['client:Clients'], ['edge:Load balancer'], ['service:Server A', 'service:Server B', 'service:Server C']],
  caption: 'One public address in front, a pool of interchangeable servers behind.'
})}

<h3>Choosing a server: algorithms</h3>
<table>
  <tr><th>Algorithm</th><th>How it picks</th><th>Good when</th></tr>
  <tr><td>Round robin</td><td>Next server in order: A, B, C, A, B…</td><td>Requests cost about the same</td></tr>
  <tr><td>Weighted round robin</td><td>Round robin, but bigger servers get more turns</td><td>Servers have different sizes</td></tr>
  <tr><td>Least connections</td><td>The server with the fewest requests in progress</td><td>Request durations vary a lot</td></tr>
  <tr><td>Power of two choices</td><td>Pick two at random, use the less busy one</td><td>Large pools; simple and very effective</td></tr>
  <tr><td>Hash (user ID, IP)</td><td>The same key always goes to the same server</td><td>You need affinity, like per-user caches</td></tr>
</table>
<p>Round robin is fair in count but not in work. If one server gets several slow requests in a row, it falls behind while others sit idle. Least connections adapts to that. The lab lets you watch both.</p>

<h3>Health checks</h3>
<p>The load balancer regularly calls something like <code>GET /health</code> on each server. If a server fails a few checks in a row, it's taken out of rotation, and it's added back once it passes again. That's how a crashed server stops causing errors within seconds instead of hours.</p>

<h3>Layer 4 vs layer 7</h3>
<ul>
  <li><strong>Layer 4 (transport)</strong> balances TCP or UDP connections by IP address and port without reading the content. Very fast, but blind to URLs.</li>
  <li><strong>Layer 7 (application)</strong> understands HTTP. It can send <code>/api/*</code> to one pool and <code>/images/*</code> to another, handle TLS, add headers and retry failed requests. A little more overhead, much more flexible.</li>
</ul>

<div class="callout mistake"><strong>Common mistake</strong>Forgetting that the load balancer can fail too. In production they run as a redundant pair, or as a managed cloud service that is redundant inside.</div>
`,
      takeaways: [
        'A load balancer spreads requests over a pool and hides failures behind one address.',
        'Round robin is simple; least connections handles uneven request costs better.',
        'Health checks remove dead servers automatically.',
        'Layer 7 can route by URL and header; layer 4 is faster but content-blind.',
        'The load balancer must be redundant too.'
      ],
      quiz: [
        {
          q: 'Some requests take 10 ms and others take 2 s, randomly mixed. Which algorithm keeps servers most evenly loaded?',
          options: ['Round robin', 'Least connections', 'Alphabetical by server name', 'Always the first server'],
          answer: 1,
          why: 'Least connections looks at work in progress, so a server stuck with slow requests gets fewer new ones.'
        },
        {
          q: 'What does a health check do?',
          options: ['Encrypts traffic', 'Detects unhealthy servers so the load balancer stops sending them traffic', 'Measures DNS speed', 'Compresses responses'],
          answer: 1,
          why: 'Failed health checks take a server out of rotation until it recovers.'
        },
        {
          q: 'You need to send /video/* requests to a different server pool. Which kind of load balancer can do that?',
          options: ['Layer 4', 'Layer 7', 'Either; they are identical', 'Neither'],
          answer: 1,
          why: 'Only a layer 7 load balancer reads the HTTP request (path, headers) to decide where it goes.'
        }
      ]
    },

    {
      id: 'stateless',
      title: 'Stateless servers and sessions',
      minutes: 6,
      summary: 'Why servers that remember nothing are the key to scaling out.',
      body: `
<p>Picture this: a user logs in and the server keeps their session in its own memory. The next request goes, through the load balancer, to a different server that has never heard of them. They're logged out. This is the <strong>state problem</strong>.</p>

<h3>Three ways to handle sessions</h3>
<p><strong>1. Sticky sessions.</strong> The load balancer pins each user to one server, using a cookie or a hash of their IP.</p>
<ul class="pros-cons">
  <li class="pro">Works with no code changes.</li>
  <li class="con">If that server dies, its users lose their sessions.</li>
  <li class="con">Load gets uneven, and you can't freely add or remove servers.</li>
</ul>
<p><strong>2. Shared session store.</strong> Servers keep sessions in an external store such as Redis. Any server can handle any request.</p>
<ul class="pros-cons">
  <li class="pro">Servers become interchangeable and disposable.</li>
  <li class="con">One extra network hop per request, and the store itself must stay up.</li>
</ul>
<p><strong>3. Self-contained tokens.</strong> The client holds a signed token (for example a JWT) that any server can verify with a key, with no lookup.</p>
<ul class="pros-cons">
  <li class="pro">No session storage at all.</li>
  <li class="con">Hard to revoke before it expires, so keep lifetimes short.</li>
  <li class="con">Tokens get large if you put lots of data in them.</li>
</ul>

${SD.diagram({
  rows: [['client:Users'], ['edge:Load balancer'], ['service:App 1', 'service:App 2', 'service:App 3'], ['data:Session store']],
  caption: 'Any app server can serve any user, because sessions live in a shared store.'
})}

<h3>What stateless really means</h3>
<p>A stateless server still <em>uses</em> state. It just doesn't <em>keep</em> it between requests. Lasting state lives in databases, caches and object storage. The same goes for files: an upload saved to one server's local disk is invisible to the others, so uploads go to shared object storage such as S3.</p>
<p>The payoff: you can add servers for a traffic spike, remove unhealthy ones, and deploy new versions one server at a time, and no user notices.</p>

<div class="callout insight"><strong>Rule of thumb</strong>If deleting a random server would hurt users, that server is holding state it shouldn't.</div>
`,
      takeaways: [
        'Session data in one server\'s memory breaks when the load balancer sends the user elsewhere.',
        'Sticky sessions are a quick fix with real downsides.',
        'Move state out: shared session stores, signed tokens, object storage for files.',
        'Stateless servers can be added, removed and redeployed freely.'
      ],
      quiz: [
        {
          q: 'Users get randomly logged out after you add a second server. What is the most likely cause?',
          options: ['DNS is broken', 'Sessions are stored in each server\'s local memory', 'The database is too slow', 'The TLS certificate expired'],
          answer: 1,
          why: 'Requests that land on the other server can\'t find the session, so the user looks logged out.'
        },
        {
          q: 'What is the main drawback of sticky sessions?',
          options: ['They need a database', 'If the pinned server fails, its users lose their sessions, and load can become uneven', 'They make requests stateless', 'They require JWTs'],
          answer: 1,
          why: 'Pinning ties users to one machine, so that machine\'s failure and load become their problem.'
        },
        {
          q: 'Why is it hard to log a user out early when using signed tokens like JWTs?',
          options: ['They are encrypted with TLS', 'Servers verify them without a lookup, so there is no central record to delete', 'They are stored in DNS', 'They never expire'],
          answer: 1,
          why: 'The token is valid until it expires. Revoking it early needs extra machinery, such as a deny list.'
        }
      ]
    }
  ]
});
