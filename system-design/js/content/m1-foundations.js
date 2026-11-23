SD.addModule({
  id: 'foundations',
  order: 1,
  title: 'Foundations',
  blurb: 'What system design is, how a request travels, and how to reason with numbers.',
  lessons: [
    {
      id: 'what-is-system-design',
      title: 'What system design actually is',
      minutes: 6,
      summary: 'Turning a fuzzy product idea into components, data flows and trade-offs.',
      body: `
<p>System design is deciding <strong>which pieces a software system needs, how they talk to each other, and where the data lives</strong>, so that it keeps working as usage grows. Code answers "how does this function work?" System design answers "what happens when 10 million people use this at once?"</p>

<h3>Start with requirements, not boxes</h3>
<p>Every design begins with two lists:</p>
<ul>
  <li><strong>Functional requirements</strong> say what the system does. "Users can post a photo." "Users see a feed of people they follow."</li>
  <li><strong>Non-functional requirements</strong> say how well it does it: latency (how fast), availability (how often it is up), durability (data is never lost), consistency (everyone sees the same data), scale (how many users) and cost.</li>
</ul>
<p>Non-functional requirements drive almost every architectural decision. A photo app for 100 friends and a photo app for 1 billion people have the same features and completely different designs.</p>

<div class="callout analogy"><strong>Analogy</strong>A food truck and a restaurant chain both sell burgers. The chain needs central kitchens, supply logistics and standard recipes. The menu is the same; the scale is what changes everything.</div>

<h3>The building blocks</h3>
<p>Most systems are assembled from a small vocabulary of parts. You will meet each of these in this guide:</p>
<table>
  <tr><th>Block</th><th>Its job</th></tr>
  <tr><td>Client</td><td>The app or browser the user touches</td></tr>
  <tr><td>DNS</td><td>Turns a name like example.com into an IP address</td></tr>
  <tr><td>Load balancer</td><td>Spreads requests across many servers</td></tr>
  <tr><td>App server</td><td>Runs your business logic</td></tr>
  <tr><td>Database</td><td>Stores data durably</td></tr>
  <tr><td>Cache</td><td>Keeps hot data in memory for fast reads</td></tr>
  <tr><td>Queue</td><td>Holds work to be done later</td></tr>
  <tr><td>CDN</td><td>Serves files from locations near users</td></tr>
</table>

${SD.diagram({
  rows: [['client:Users'], ['edge:Load balancer'], ['service:App server', 'service:App server'], ['data:Cache', 'data:Database']],
  caption: 'A typical small web system. Every box is a decision with a trade-off.'
})}

<h3>There is no best design, only trade-offs</h3>
<p>Adding a cache makes reads faster and adds the risk of stale data. Copying data to three regions improves availability and makes keeping the copies in sync harder. A good designer names the trade-off out loud and picks deliberately, based on the requirements.</p>

<div class="callout mistake"><strong>Common mistake</strong>Jumping straight to "use Kafka and microservices" before asking how many users there are. Complexity you don't need is a cost, not a feature.</div>
`,
      takeaways: [
        'Functional requirements say what the system does; non-functional requirements say how well.',
        'Scale, latency, availability and consistency targets shape the architecture.',
        'Every component solves one problem and introduces another. Name the trade-off.'
      ],
      quiz: [
        {
          q: 'Which of these is a non-functional requirement?',
          options: ['Users can upload a profile picture', 'Search results return in under 200 ms', 'Users can follow other users', 'Admins can delete posts'],
          answer: 1,
          why: 'It describes how well the system performs (latency), not a feature the user can use.'
        },
        {
          q: 'Two apps have identical features. One has 1,000 users, the other 100 million. What mainly makes their designs differ?',
          options: ['The programming language', 'Non-functional requirements like scale and availability', 'The UI framework', 'The number of features'],
          answer: 1,
          why: 'Same features, different scale. Scale, availability and latency targets are what force different architectures.'
        },
        {
          q: 'A teammate proposes adding a cache. What is the most useful first question?',
          options: ['Which cache product is fastest?', 'Can we run it in the cloud?', 'What problem does it solve, and what new problem (like stale data) does it create?', 'Can we add two caches?'],
          answer: 2,
          why: 'Every component is a trade-off. Knowing the problem and the cost comes before picking a product.'
        }
      ]
    },

    {
      id: 'client-server',
      title: 'How a web request travels',
      minutes: 7,
      summary: 'DNS, TCP, TLS and HTTP: the journey from tapping a link to seeing a page.',
      body: `
<p>Almost everything on the internet follows the <strong>client–server model</strong>. A client (your phone's app or browser) sends a request. A server, a computer that is always on and listening, does some work and sends back a response.</p>

${SD.diagram({
  rows: [['client:Your phone'], ['edge:DNS resolver', 'service:Web server'], ['data:Database']],
  edges: [['0.0', '1.0', '1. look up name'], ['0.0', '1.1', '2. HTTPS request'], ['1.1', '2.0', '3. read data']],
  caption: 'First find the server, then talk to it.'
})}

<h3>What happens when you open https://example.com</h3>
<ol class="steps">
  <li><span><strong>DNS lookup.</strong> Your device asks a DNS resolver for the IP address of example.com. The answer is cached for a while (the record's <em>TTL</em>), so the next lookup is instant.</span></li>
  <li><span><strong>TCP connection.</strong> The client opens a connection to that IP on port 443 with a three-way handshake (SYN, SYN-ACK, ACK). That costs one network round trip before any data moves.</span></li>
  <li><span><strong>TLS handshake.</strong> Client and server agree on encryption keys so nobody in between can read or change the traffic. TLS 1.3 needs one more round trip.</span></li>
  <li><span><strong>HTTP request.</strong> The client sends something like <code>GET /products/42</code> plus headers (cookies, accepted formats).</span></li>
  <li><span><strong>Server work.</strong> The server runs code, maybe queries a database, and builds a response.</span></li>
  <li><span><strong>HTTP response.</strong> A status code (<code>200 OK</code>, <code>404 Not Found</code>, <code>500 Internal Server Error</code>) and a body, often HTML or JSON.</span></li>
</ol>

<div class="callout insight"><strong>Why this matters for design</strong>Steps 1 to 3 are pure waiting. A brand-new HTTPS connection needs about three round trips (TCP, TLS, then the request itself) before the first byte of the response arrives. If the server is 100 ms away, that is roughly 300 ms of waiting. This is why connections are reused (keep-alive), why CDNs put servers near users, and why fewer round trips often beat faster servers.</div>

<h3>HTTP in one minute</h3>
<table>
  <tr><th>Method</th><th>Meaning</th><th>Safe to repeat?</th></tr>
  <tr><td>GET</td><td>Read a resource</td><td>Yes</td></tr>
  <tr><td>POST</td><td>Create something or trigger an action</td><td>Not by default</td></tr>
  <tr><td>PUT</td><td>Replace a resource</td><td>Yes (idempotent)</td></tr>
  <tr><td>PATCH</td><td>Change part of a resource</td><td>Depends</td></tr>
  <tr><td>DELETE</td><td>Remove a resource</td><td>Yes (idempotent)</td></tr>
</table>
<p>HTTP is <strong>stateless</strong>: each request carries everything the server needs, such as a session cookie or token. The server doesn't remember you between requests unless the request tells it who you are. Hold on to this idea. Statelessness is what lets us add more servers later.</p>
`,
      takeaways: [
        'DNS maps names to IP addresses; answers are cached for their TTL.',
        'A new HTTPS connection costs several round trips before useful data flows.',
        'HTTP is stateless: each request must identify the user itself.',
        'Round trips, not CPU speed, often dominate what users feel as latency.'
      ],
      quiz: [
        {
          q: 'What is the job of DNS?',
          options: ['Translate a domain name into an IP address', 'Encrypt traffic between client and server', 'Balance load between servers', 'Store session cookies'],
          answer: 0,
          why: 'DNS is the internet\'s phone book: example.com in, IP address out.'
        },
        {
          q: 'A user is 100 ms (round trip) from your server. Ignoring DNS and server time, how long until the first byte of a response arrives over a brand-new HTTPS connection with TLS 1.3?',
          options: ['About 100 ms', 'About 200 ms', 'About 300 ms', 'About 1 second'],
          answer: 2,
          why: 'TCP handshake (1 round trip) + TLS 1.3 handshake (1) + the request and response (1) = 3 × 100 ms.'
        },
        {
          q: 'Which HTTP method is NOT idempotent by default?',
          options: ['GET', 'PUT', 'DELETE', 'POST'],
          answer: 3,
          why: 'Sending the same POST twice can create two orders. PUT and DELETE leave the same end state no matter how many times you repeat them.'
        }
      ]
    },

    {
      id: 'latency-throughput',
      title: 'Latency, throughput and the numbers to know',
      minutes: 7,
      summary: 'How fast versus how much, why averages lie, and the latency ladder from memory to other continents.',
      body: `
<h3>Two different kinds of fast</h3>
<ul>
  <li><strong>Latency</strong> is how long one request takes, measured in milliseconds.</li>
  <li><strong>Throughput</strong> is how many requests the system completes per second (RPS or QPS).</li>
</ul>
<div class="callout analogy"><strong>Analogy</strong>A highway's latency is how long one car takes to drive it. Its throughput is how many cars pass per hour. Adding lanes raises throughput but doesn't make any single car faster.</div>
<p>The two are related. Batching work raises throughput while making each item wait longer. When a system nears its capacity, requests queue up: throughput flattens and latency shoots up.</p>

<h3>Why averages lie: percentiles</h3>
<p>If 99 requests take 50 ms and one takes 5 seconds, the average is about 100 ms, which describes nobody. Engineers use percentiles instead:</p>
<ul>
  <li><strong>p50</strong> (the median): half of requests are faster than this.</li>
  <li><strong>p99</strong>: 99% of requests are faster; the slowest 1% are slower. This is the "tail".</li>
</ul>
<p>Tails matter more than they look. If loading one page calls 50 backend services, the chance that at least one of them hits its p99 is 1 − 0.99<sup>50</sup>, about 40%. A rare slow request becomes a common slow page.</p>

<h3>The latency ladder</h3>
<p>You don't need exact numbers, only orders of magnitude. Rough values on modern hardware, and the same values stretched so that 1 ns lasts a second:</p>
<table>
  <tr><th>Operation</th><th>Time</th><th>If 1 ns = 1 s</th></tr>
  <tr><td>Read from CPU L1 cache</td><td>~1 ns</td><td>1 second</td></tr>
  <tr><td>Read from main memory (RAM)</td><td>~100 ns</td><td>~2 minutes</td></tr>
  <tr><td>Random read from an SSD</td><td>~100 µs</td><td>~1 day</td></tr>
  <tr><td>Round trip inside one data center</td><td>~0.5 ms</td><td>~6 days</td></tr>
  <tr><td>Spinning-disk seek</td><td>~10 ms</td><td>~4 months</td></tr>
  <tr><td>Round trip California ↔ Netherlands</td><td>~150 ms</td><td>~5 years</td></tr>
</table>
<p>What the ladder teaches: memory is about 1,000× faster than an SSD, and a round trip to another continent is over a million times slower than reading RAM. So <strong>keep hot data in memory</strong> (caching), <strong>avoid cross-region calls while a user waits</strong>, and <strong>put data close to users</strong>.</p>
`,
      takeaways: [
        'Latency is time per request; throughput is requests per second.',
        'Measure the tail (p95, p99), not the average.',
        'Memory ≪ SSD ≪ network in one data center ≪ network across continents.',
        'Near capacity, queues form and latency climbs sharply.'
      ],
      quiz: [
        {
          q: 'A service has p50 = 40 ms and p99 = 900 ms. What does the p99 tell you?',
          options: ['The average request takes 900 ms', '1% of requests take longer than 900 ms', '99 requests took 900 ms', 'The fastest request took 900 ms'],
          answer: 1,
          why: '99% of requests finish within 900 ms, so the slowest 1% take longer. That tail is what unlucky users feel.'
        },
        {
          q: 'Roughly how much faster is reading from RAM than a random read from an SSD?',
          options: ['2×', '10×', 'About 1,000×', 'About 1,000,000×'],
          answer: 2,
          why: 'About 100 ns versus about 100 µs: three orders of magnitude.'
        },
        {
          q: 'Adding more servers behind a load balancer mainly improves which of these?',
          options: ['The latency of a single request when the system is idle', 'Throughput', 'DNS lookup time', 'TLS handshake time'],
          answer: 1,
          why: 'More servers means more work in parallel, like adding lanes. One request still takes about as long, unless it was waiting in a queue before.'
        }
      ]
    },

    {
      id: 'estimation',
      title: 'Back-of-the-envelope estimation',
      minutes: 8,
      lab: 'estimator',
      summary: 'Turn "a lot of users" into requests per second, storage and bandwidth in two minutes.',
      body: `
<p>Before choosing components, estimate the load. You're not after precision. You want the right <strong>order of magnitude</strong>: is it 10 requests per second or 100,000? Those need very different systems.</p>

<h3>Handy constants</h3>
<table>
  <tr><th>Fact</th><th>Value</th></tr>
  <tr><td>Seconds in a day</td><td>86,400 ≈ 10<sup>5</sup></td></tr>
  <tr><td>Seconds in a month</td><td>~2.6 million</td></tr>
  <tr><td>1 million requests per day</td><td>≈ 12 requests per second</td></tr>
  <tr><td>KB, MB, GB, TB, PB</td><td>Each step is ~1,000× the previous</td></tr>
</table>

<h3>The recipe</h3>
<ol class="steps">
  <li><span><strong>Daily active users</strong> × <strong>actions per user per day</strong> = requests per day.</span></li>
  <li><span>Requests per day ÷ 86,400 = <strong>average QPS</strong>.</span></li>
  <li><span>Average × 2 to 3 = <strong>peak QPS</strong>. Traffic isn't flat; evenings and events spike.</span></li>
  <li><span>New items per day × size per item = <strong>storage per day</strong>. Multiply by days kept and by the number of copies.</span></li>
  <li><span>QPS × response size = <strong>bandwidth</strong>.</span></li>
</ol>

<h3>Worked example: a photo-sharing app</h3>
<p>Assume 10 million daily users. Each views 50 photos and uploads 0.2 photos a day. An average photo is 500 KB.</p>
<ul>
  <li>Uploads: 10M × 0.2 = 2M per day ÷ 86,400 ≈ <strong>23 writes/s</strong> (peak about 70).</li>
  <li>Views: 10M × 50 = 500M per day ÷ 86,400 ≈ <strong>5,800 reads/s</strong> (peak about 17,000).</li>
  <li>Read:write ratio ≈ 250:1. This system is <strong>read-heavy</strong>, so caching and a CDN will matter a lot.</li>
  <li>Storage: 2M × 500 KB = 1 TB per day, about 365 TB per year, or roughly 1 PB per year with 3 copies.</li>
  <li>Outgoing bandwidth: 5,800 × 500 KB ≈ 2.9 GB/s on average. That number alone says "use a CDN".</li>
</ul>

<div class="callout mistake"><strong>Common mistake</strong>Spending ten minutes on exact arithmetic. Round hard (86,400 becomes 100,000) and state your assumptions. The conclusion is what matters: "read-heavy, about 6K QPS, petabyte-scale storage".</div>
`,
      takeaways: [
        'Aim for the order of magnitude and say your assumptions out loud.',
        'QPS ≈ requests per day ÷ 100,000; peak is 2 to 3× the average.',
        'Storage = items per day × size × days kept × copies.',
        'The read:write ratio tells you whether to optimize reads (cache) or writes.'
      ],
      quiz: [
        {
          q: 'A service gets 50 million requests per day. What is the approximate average QPS?',
          options: ['50', '580', '5,800', '58,000'],
          answer: 1,
          why: '50,000,000 ÷ 86,400 ≈ 580 requests per second.'
        },
        {
          q: 'Your estimate shows a 100:1 read:write ratio. Which component is most likely to pay off first?',
          options: ['A cache in front of the database', 'A bigger write-ahead log', 'More message queues', 'A second DNS provider'],
          answer: 0,
          why: 'When reads dominate, serving repeat reads from memory removes most of the database load.'
        },
        {
          q: '1 million new records per day at 1 KB each, kept for 5 years with 3 copies. Roughly how much storage?',
          options: ['About 5 GB', 'About 500 GB', 'About 5 TB', 'About 500 TB'],
          answer: 2,
          why: '1M × 1 KB = 1 GB per day. × 365 × 5 ≈ 1.8 TB. × 3 copies ≈ 5.5 TB.'
        }
      ]
    }
  ]
});
