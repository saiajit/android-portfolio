SD.addModule({
  id: 'practice',
  order: 7,
  title: 'Putting it together',
  blurb: 'A repeatable method, then two complete designs worked step by step.',
  lessons: [
    {
      id: 'framework',
      title: 'A method for any design problem',
      minutes: 7,
      summary: 'Six steps that turn a vague prompt into a design you can defend.',
      body: `
<p>Whether it's an interview or a real project, a design question is usually vague on purpose: "Design Instagram." The skill is adding structure. Use these six steps, in order. The timings assume a 45-minute interview; in real projects the proportions still hold.</p>

<ol class="steps">
  <li><span><strong>Clarify requirements (about 5 min).</strong> Which features are in scope? Who are the users, and how many? Read-heavy or write-heavy? What latency and availability targets? Agree on two to four core features and leave the rest out explicitly.</span></li>
  <li><span><strong>Estimate (about 3 min).</strong> Average and peak QPS, storage growth, bandwidth. You'll use these numbers to justify choices later.</span></li>
  <li><span><strong>Define the API and data model (about 5 min).</strong> List the main endpoints (<code>POST /posts</code>, <code>GET /feed?cursor=…</code>) and the core entities with their key fields and relationships.</span></li>
  <li><span><strong>Draw the high-level design (about 10 min).</strong> Client, load balancer, services, storage. Walk one read path and one write path from end to end. Keep it simple first.</span></li>
  <li><span><strong>Deep dive (about 15 min).</strong> Pick the hardest one or two parts (the hot path, the biggest table, the trickiest consistency need) and design them properly: caching, sharding, queues.</span></li>
  <li><span><strong>Bottlenecks and trade-offs (about 5 min).</strong> Single points of failure, hot keys, what happens when each part dies, how you'd monitor it, and what changes at 10× the scale.</span></li>
</ol>

<h3>Habits that make designs better</h3>
<ul>
  <li><strong>Say trade-offs out loud.</strong> "I'll use asynchronous replication here. Writes are faster, but a failover could lose a second of data. For likes, that's fine."</li>
  <li><strong>Tie each choice to a requirement or a number.</strong> "We estimated 250 reads per write, so a cache in front of the database comes first."</li>
  <li><strong>Start simple, then evolve.</strong> Show the single-server version, then scale whichever part breaks first.</li>
  <li><strong>Name components by role before naming products.</strong> "A durable log" first, "Kafka" second.</li>
</ul>

<div class="callout mistake"><strong>Common mistakes</strong>Designing before asking questions. Drawing 20 boxes with no data flow. Skipping the data model. Never mentioning failure. Naming technologies without saying why.</div>

<h3>How to practice</h3>
<p>For each case study that follows, stop at the "Try first" box and do steps 1 to 4 on paper. Then read on and compare. The learning happens in the gap between your design and the reference one.</p>
`,
      takeaways: [
        'Requirements, estimates, API and data, high-level design, deep dive, bottlenecks.',
        'Agree on scope early and write it down.',
        'Justify every component with a requirement or a number.',
        'Start simple; scale the part that breaks first.'
      ],
      quiz: [
        {
          q: 'You are asked to "design a ride-sharing app". What should you do first?',
          options: ['Draw the microservices', 'Pick a database', 'Clarify requirements and scope', 'Discuss Kubernetes'],
          answer: 2,
          why: 'Until you know the features, scale and targets, any architecture is a guess.'
        },
        {
          q: 'Why estimate QPS and storage before designing?',
          options: ['It\'s a formality', 'The numbers justify, or rule out, components like caches, sharding or queues', 'To pick a programming language', 'To choose a UI framework'],
          answer: 1,
          why: '40 writes per second and 400,000 writes per second lead to completely different designs.'
        },
        {
          q: 'Which statement best shows trade-off thinking?',
          options: ['"We\'ll use Cassandra because it\'s popular."', '"Async replication gives faster writes but can lose recent data on failover; that\'s acceptable for likes."', '"We\'ll add more servers."', '"Microservices are always better."'],
          answer: 1,
          why: 'It names the benefit, the cost, and why the cost is acceptable for this feature.'
        }
      ]
    },

    {
      id: 'case-url-shortener',
      title: 'Case study: URL shortener',
      minutes: 10,
      summary: 'Design a link shortener: short codes, redirects at scale, caching.',
      body: `
<div class="callout try"><strong>Try first</strong>Before reading on, spend 10 minutes: list the requirements, estimate the traffic, and sketch the API and the main components.</div>

<h3>1. Requirements</h3>
<ul>
  <li><strong>Functional</strong>: given a long URL, return a short one; visiting the short URL redirects to the long one; optional custom alias and expiry date.</li>
  <li><strong>Non-functional</strong>: redirects must be fast (under 50 ms on the server) and highly available. Short links must never break or point somewhere else. Codes shouldn't be guessable in sequence.</li>
</ul>

<h3>2. Estimates</h3>
<ul>
  <li>100 million new links per month ≈ <strong>40 writes/s</strong>.</li>
  <li>At 100 reads per write, ≈ <strong>4,000 redirects/s</strong> on average, 10,000 or more at peak.</li>
  <li>Kept for 5 years: 100M × 60 months = 6 billion links. At about 500 bytes each, that's <strong>3 TB</strong>. It fits on a few machines; this isn't a big-data problem.</li>
</ul>

<h3>3. API and data</h3>
<pre><code>POST /links    {"url": "https://example.com/very/long", "alias": "optional"}
            →  {"short": "https://sho.rt/aZ3kQ9x"}
GET  /{code}   →  301 or 302 redirect to the long URL</code></pre>
<p>One table: <code>code</code> (primary key), <code>long_url</code>, <code>created_at</code>, <code>expires_at</code>, <code>owner_id</code>. Every read is a lookup by <code>code</code>, so a key-value store or a SQL table with a primary key both work.</p>

<h3>4. How long should codes be?</h3>
<p>Use base62 (a–z, A–Z, 0–9). Seven characters give 62<sup>7</sup> ≈ 3.5 trillion codes, far more than 6 billion.</p>

<h3>5. Generating unique codes</h3>
<ul>
  <li><strong>Hash the URL</strong> and keep 7 characters: the same URL gets the same code, but shortened hashes collide, so you must check and retry.</li>
  <li><strong>A counter encoded in base62</strong>: no collisions. But one global counter is a bottleneck and a single point of failure, and sequential codes are guessable.</li>
  <li><strong>Pre-allocated ranges</strong> (recommended): a coordinator hands each app server a block of, say, a million IDs. Servers assign IDs from their block in memory, with no coordination per request. To make codes unguessable, scramble each ID with a reversible mixing function before encoding it.</li>
</ul>

<h3>6. High-level design</h3>
${SD.diagram({
  rows: [['client:Users'], ['edge:Load balancer'], ['service:App server', 'service:App server'], ['data:Cache', 'data:Database']],
  caption: 'Redirects check the cache first. Misses read the database and fill the cache.'
})}
<ul>
  <li><strong>Redirect path</strong>: look up the code in the cache; on a miss, read the database and cache the result. Traffic is skewed (a few links go viral), so the hit rate will be very high.</li>
  <li><strong>Write path</strong>: validate the URL, take the next ID from the server's block, encode it, insert the row, return the short link.</li>
  <li><strong>Database</strong>: 40 writes per second is tiny, and the cache absorbs most reads. Add replicas for safety. If you ever need to shard, hash sharding on <code>code</code> fits, because every lookup is by exact key.</li>
</ul>

<h3>7. 301 or 302?</h3>
<p><strong>301 (permanent)</strong>: browsers remember the redirect, so repeat clicks never reach you. Less load, but you lose click analytics. <strong>302 (temporary)</strong>: every click hits your servers, so you can count it. If analytics is part of the product, choose 302 and record clicks asynchronously through a queue so the redirect stays fast.</p>

<h3>8. Bottlenecks and extras</h3>
<ul>
  <li>A viral link: the cache handles it; caching redirects at a CDN edge helps even more.</li>
  <li>Abuse: rate-limit link creation per user, and check URLs against malware lists.</li>
  <li>Expired links: remove them lazily when read, plus a background clean-up job.</li>
</ul>
`,
      takeaways: [
        'A read-heavy (100:1) key-value workload: cache first.',
        '7 base62 characters give about 3.5 trillion codes.',
        'Pre-allocated ID ranges avoid collisions and a per-request bottleneck.',
        '301 saves load; 302 keeps analytics possible.'
      ],
      quiz: [
        {
          q: 'Why is a cache so effective for a URL shortener?',
          options: ['Writes are very frequent', 'Reads dominate, and a few popular links get most of the clicks', 'URLs are large', 'It removes the need for a database'],
          answer: 1,
          why: 'Skewed, read-heavy traffic is exactly where caches shine.'
        },
        {
          q: 'What is the main drawback of one global counter for generating codes?',
          options: ['Codes collide often', 'It\'s a bottleneck and a single point of failure, and the codes are guessable', 'Codes are too long', 'It requires MD5'],
          answer: 1,
          why: 'Every write must go through one place, and sequential codes let anyone walk through all your links.'
        },
        {
          q: 'The product team wants to count every click. Which redirect status should you use?',
          options: ['301 Moved Permanently', '302 Found (temporary)', '404 Not Found', '500 Internal Server Error'],
          answer: 1,
          why: 'Browsers cache 301s and skip your server on later clicks. A 302 sends every click through you.'
        }
      ]
    },

    {
      id: 'case-news-feed',
      title: 'Case study: news feed',
      minutes: 10,
      summary: 'Fan-out on write vs fan-out on read, the celebrity problem, and a hybrid that works.',
      body: `
<div class="callout try"><strong>Try first</strong>How would you build the home feed for a social app where users follow each other and see recent posts from the people they follow, newest first?</div>

<h3>1. Requirements</h3>
<ul>
  <li>Users publish posts and follow other users. The home feed shows recent posts from followed accounts, newest first, in pages.</li>
  <li>The feed loads fast (under 200 ms). A new post may take a few seconds to appear in followers' feeds, so eventual consistency is fine.</li>
</ul>

<h3>2. Estimates</h3>
<ul>
  <li>200 million daily users opening the feed 10 times a day = 2 billion feed reads per day ≈ <strong>23,000 reads/s</strong>.</li>
  <li>Each user posts 0.5 times a day = 100 million posts per day ≈ <strong>1,150 writes/s</strong>.</li>
  <li>The average user has 200 followers. A few have 50 million.</li>
</ul>

<h3>3. Approach A: fan-out on read (pull)</h3>
<p>When a user opens the feed, look up everyone they follow, fetch each account's recent posts, then merge and sort.</p>
<ul class="pros-cons">
  <li class="pro">Posting is cheap: one insert.</li>
  <li class="con">Reading is expensive: following 500 accounts means gathering 500 lists, 23,000 times a second.</li>
</ul>

<h3>4. Approach B: fan-out on write (push)</h3>
<p>When someone posts, push the post ID into a precomputed feed list for each follower, kept in a cache such as Redis. Opening the feed is then one read of your own list.</p>
<ul class="pros-cons">
  <li class="pro">Reads are very fast: one lookup.</li>
  <li class="con">Writes multiply: 1,150 posts/s × 200 followers ≈ 230,000 feed inserts per second.</li>
  <li class="con">An account with 50 million followers turns one post into 50 million writes.</li>
  <li class="con">Work is wasted on followers who never open the app.</li>
</ul>

<h3>5. The hybrid</h3>
<p>Push for ordinary accounts, pull for celebrities. When a regular user posts, fan the post out to followers' feeds through a queue and workers. When an account with millions of followers posts, skip the fan-out. At read time, merge the precomputed feed with the latest posts from the few celebrities that user follows.</p>

${SD.diagram({
  rows: [['client:Author'], ['service:Post service'], ['data:Post store', 'async:Fan-out queue'], ['data:Feed cache\n(one list per user)']],
  edges: [['0.0', '1.0', 'new post'], ['1.0', '2.0', 'save'], ['1.0', '2.1', 'if not celebrity'], ['2.1', '3.0', 'workers push IDs']],
  caption: 'Writes fan out in the background. Reads merge the cached feed with celebrity posts.'
})}

<h3>6. Details that matter</h3>
<ul>
  <li>Store only <strong>post IDs</strong> in feed lists, and fetch post content from a cache of posts.</li>
  <li>Cap each precomputed feed at a few hundred entries; older pages fall back to pulling.</li>
  <li>Use <strong>cursor pagination</strong> so new posts don't shift the pages.</li>
  <li>Only precompute feeds for recently active users.</li>
  <li>Ranking (instead of newest-first) adds a scoring step at read time, but the data flow stays the same.</li>
</ul>
`,
      takeaways: [
        'Fan-out on read makes writes cheap and reads expensive; fan-out on write is the reverse.',
        'Celebrity accounts break pure fan-out on write.',
        'Hybrid: push for most accounts, pull for huge ones, merge at read time.',
        'Store IDs in feeds, fetch content from a post cache, paginate with cursors.'
      ],
      quiz: [
        {
          q: 'In fan-out on write, what happens when a user posts?',
          options: ['Nothing until followers open the app', 'The post ID is pushed into each follower\'s precomputed feed', 'The post is emailed to followers', 'The database is resharded'],
          answer: 1,
          why: 'The work happens at write time so that each read is a single lookup.'
        },
        {
          q: 'Why does pure fan-out on write struggle with celebrities?',
          options: ['Celebrities rarely post', 'One post must be written into millions of feeds', 'Their posts are larger', 'Their posts can\'t be cached'],
          answer: 1,
          why: '50 million followers means 50 million writes for a single post.'
        },
        {
          q: 'What does the hybrid approach do for accounts with millions of followers?',
          options: ['Bans them', 'Skips the fan-out and merges their recent posts in at read time', 'Duplicates their posts', 'Stores their posts only on a CDN'],
          answer: 1,
          why: 'Few users follow many celebrities, so pulling a handful of celebrity timelines at read time is cheap.'
        }
      ]
    }
  ]
});
