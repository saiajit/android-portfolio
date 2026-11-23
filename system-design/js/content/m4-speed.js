SD.addModule({
  id: 'speed',
  order: 4,
  title: 'Speed: caching and CDNs',
  blurb: 'Serve answers from memory, and from servers near your users.',
  lessons: [
    {
      id: 'caching',
      title: 'Caching',
      minutes: 9,
      lab: 'lru-cache',
      summary: 'Keep hot data in fast storage: strategies, eviction, invalidation and stampedes.',
      body: `
<p>A <strong>cache</strong> stores the result of expensive work (a database query, a rendered page, a call to another service) in fast storage, usually memory, so the next request can skip the work. Reading from Redis inside a data center takes around a millisecond, most of it network. A complex database query can take 50 ms or more.</p>

<h3>Caches are everywhere</h3>
<ul>
  <li><strong>Browser or app cache</strong>: no network at all.</li>
  <li><strong>CDN</strong>: files stored near the user (next lesson).</li>
  <li><strong>Application cache</strong>: Redis or Memcached in front of the database.</li>
  <li><strong>Database cache</strong>: the database keeps hot pages in RAM.</li>
</ul>

<h3>Cache-aside, the most common strategy</h3>
${SD.diagram({
  rows: [['service:App server'], ['data:Cache', 'data:Database']],
  edges: [['0.0', '1.0', '1. check'], ['0.0', '1.1', '2. on a miss']],
  caption: 'On a miss, the app reads the database, then writes the result into the cache with a TTL.'
})}
<ol class="steps">
  <li><span>The app checks the cache.</span></li>
  <li><span>On a hit, return the value. On a miss, read from the database.</span></li>
  <li><span>Store the result in the cache with a TTL (time to live), then return it.</span></li>
</ol>
<p>Only data someone asked for gets cached, and if the cache fails, reads just get slower. The costs: the first read is always a miss, and data can be stale until the TTL runs out.</p>

<h3>Other strategies</h3>
<ul>
  <li><strong>Write-through</strong>: write to the cache and the database together. The cache is always fresh; writes are slower.</li>
  <li><strong>Write-behind (write-back)</strong>: write to the cache and flush to the database later. Very fast writes, but data is lost if the cache dies before flushing.</li>
  <li><strong>Read-through</strong>: like cache-aside, except the cache library loads from the database itself.</li>
</ul>

<h3>Eviction: what to drop when the cache is full</h3>
<ul>
  <li><strong>LRU</strong> (least recently used): drop whatever hasn't been touched for the longest. The usual default.</li>
  <li><strong>LFU</strong> (least frequently used): drop whatever is used least often.</li>
  <li><strong>FIFO</strong>: drop the oldest entry, however popular it is.</li>
</ul>
<p>Caches work because real traffic is skewed: a small share of items gets most of the requests. A cache that holds only the hottest items can serve most reads. In the lab you can watch the hit rate change with skew and cache size.</p>

<h3>The hard part: invalidation</h3>
<p>When data changes, cached copies go stale. You can let the TTL expire (simple, briefly stale), delete the cache key on every write (fresh, but easy to miss a code path), or put a version in the key (<code>user:42:v7</code>).</p>
<p>A <strong>cache stampede</strong> happens when a popular key expires and thousands of requests miss at once, all hitting the database. Fixes: let one request recompute while the others wait, refresh hot keys before they expire, and add random jitter to TTLs so keys don't all expire together.</p>

<div class="callout insight"><strong>Rule of thumb</strong>Cache data that is read often, changes rarely, and can be a little stale. Don't cache values that must be exact, like the balance used to approve a payment.</div>
`,
      takeaways: [
        'Caches trade freshness for speed; they work because access is skewed.',
        'Cache-aside is the default; write-through favors freshness; write-behind favors write speed.',
        'LRU evicts the least recently used item.',
        'Plan for invalidation and stampedes from the start.'
      ],
      quiz: [
        {
          q: 'In cache-aside, what happens on a cache miss?',
          options: ['The request fails', 'The app reads from the database, then stores the result in the cache', 'The cache reads from the CDN', 'The database pushes all its data into the cache'],
          answer: 1,
          why: 'The app loads the data itself and fills the cache so the next read is a hit.'
        },
        {
          q: 'Which strategy risks losing data if the cache crashes?',
          options: ['Cache-aside', 'Write-through', 'Write-behind', 'Read-through'],
          answer: 2,
          why: 'Write-behind confirms writes before they reach the database. If the cache dies first, those writes are gone.'
        },
        {
          q: 'A hot key expires and the database is flooded with identical queries. What is this called?',
          options: ['A cache stampede', 'Replication lag', 'Split brain', 'A hot partition'],
          answer: 0,
          why: 'Many requests miss together and stampede the database. Request coalescing and TTL jitter prevent it.'
        }
      ]
    },

    {
      id: 'cdn',
      title: 'Content delivery networks',
      minutes: 6,
      summary: 'Copies of your files in hundreds of cities, so bytes travel a short distance.',
      body: `
<p>A <strong>CDN</strong> is a network of servers, called edge locations, spread around the world. Each user is routed to the nearest edge. If the edge has the file, it serves it in a few milliseconds. If not, it fetches the file from your <strong>origin</strong> server once, keeps a copy, and serves everyone nearby from then on.</p>

${SD.diagram({
  rows: [['client:User in Tokyo', 'client:User in Paris'], ['edge:Tokyo edge', 'edge:Paris edge'], ['service:Origin server']],
  edges: [['0.0', '1.0'], ['0.1', '1.1'], ['1.0', '2.0', 'on a miss', 'dash'], ['1.1', '2.0', 'on a miss', 'dash']],
  caption: 'Users hit a nearby edge. Only misses travel to the origin.'
})}

<h3>Why it matters</h3>
<ul>
  <li><strong>Latency</strong>: light in fiber travels about 200 km per millisecond. A request to a server 10,000 km away and back takes at least 100 ms. An edge 50 km away answers in a few.</li>
  <li><strong>Offload</strong>: the origin serves each file once per edge instead of once per user.</li>
  <li><strong>Resilience</strong>: CDNs absorb traffic spikes and many denial-of-service attacks.</li>
</ul>

<h3>Pull vs push</h3>
<ul>
  <li><strong>Pull CDN</strong>: the edge fetches from the origin on the first request. Easy to set up; the first user in each region pays for the miss.</li>
  <li><strong>Push CDN</strong>: you upload content ahead of time. Good for big files you know will be popular, like a game patch or a video premiere.</li>
</ul>

<h3>Controlling the cache</h3>
<p>HTTP headers tell the CDN and browsers what to do. <code>Cache-Control: public, max-age=31536000, immutable</code> means "keep this for a year; it will never change". The standard trick is to put a content hash in the file name (<code>app.3f9a2c.js</code>). When the file changes, its name changes, so you never have to purge old copies.</p>

<h3>What goes on a CDN</h3>
<p>Images, video, JavaScript, CSS and fonts, certainly. Modern CDNs can also cache API responses that are the same for everyone (a public product page) and run small pieces of code at the edge. Personal data, like your inbox, usually still comes from the origin.</p>
`,
      takeaways: [
        'CDNs serve content from edges near users, cutting latency and origin load.',
        'Pull CDNs fetch on first request; push CDNs are loaded ahead of time.',
        'Cache-Control headers and hashed file names control freshness.',
        'Static and shared content goes on the CDN; personal data usually doesn\'t.'
      ],
      quiz: [
        {
          q: 'What is the main reason a CDN lowers latency?',
          options: ['It compresses databases', 'It serves content from a location physically closer to the user', 'It uses a faster programming language', 'It removes TLS'],
          answer: 1,
          why: 'Distance costs time. A nearby edge cuts the round trip from tens or hundreds of milliseconds to a few.'
        },
        {
          q: 'You deploy a new app.js but users still get the old one. What is the best long-term fix?',
          options: ['Ask users to clear their cache', 'Put a content hash in the file name so each version gets a new URL', 'Turn off the CDN', 'Set max-age to one year on the same file name'],
          answer: 1,
          why: 'A new name is a new URL, so caches can never serve an old version by mistake.'
        },
        {
          q: 'Which response is the worst candidate for CDN caching?',
          options: ['The company logo', 'A product photo', 'A user\'s private account balance', 'A public JavaScript bundle'],
          answer: 2,
          why: 'It is personal, changes often, and must never be served to someone else.'
        }
      ]
    }
  ]
});
