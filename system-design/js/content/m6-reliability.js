SD.addModule({
  id: 'reliability',
  order: 6,
  title: 'Reliability',
  blurb: 'Staying up when parts fail, protecting yourself from overload, and knowing when things break.',
  lessons: [
    {
      id: 'availability',
      title: 'Availability, SLOs and redundancy',
      minutes: 7,
      lab: 'availability',
      summary: 'What "four nines" really means, and how to remove single points of failure.',
      body: `
<p><strong>Availability</strong> is the share of time a system works. It's quoted in "nines":</p>
<table>
  <tr><th>Availability</th><th>Down per year</th><th>Down per 30 days</th></tr>
  <tr><td>99% (two nines)</td><td>3.65 days</td><td>7.2 hours</td></tr>
  <tr><td>99.9% (three nines)</td><td>8.76 hours</td><td>43.2 minutes</td></tr>
  <tr><td>99.99% (four nines)</td><td>52.6 minutes</td><td>4.3 minutes</td></tr>
  <tr><td>99.999% (five nines)</td><td>5.3 minutes</td><td>26 seconds</td></tr>
</table>
<p>Each extra nine means 10× less downtime, and usually far more than 10× the effort.</p>

<h3>SLI, SLO, SLA</h3>
<ul>
  <li><strong>SLI</strong> (indicator) is what you measure: "the share of requests that succeed in under 300 ms".</li>
  <li><strong>SLO</strong> (objective) is your internal target: "99.9% over 30 days".</li>
  <li><strong>SLA</strong> (agreement) is a contract with customers, with penalties. Set it looser than your SLO.</li>
</ul>
<p>The gap between 100% and the SLO is your <strong>error budget</strong>. Plenty left? Ship faster. Used it up? Slow down and fix reliability.</p>

<h3>The math of combining parts</h3>
<p><strong>In series</strong> (a request needs every part), multiply the availabilities. A load balancer at 99.99%, an app at 99.9% and a database at 99.9% give 0.9999 × 0.999 × 0.999 ≈ <strong>99.79%</strong>. Every dependency lowers the total.</p>
<p><strong>In parallel</strong> (any one copy is enough), multiply the chances of failure. Two independent servers at 99% each: 1 − (0.01 × 0.01) = <strong>99.99%</strong>. Redundancy is how unreliable parts make a reliable system.</p>
<p>The catch is the word <em>independent</em>. Two servers in the same rack, on the same power supply, running the same buggy release, fail together. Spread copies across machines, racks, availability zones and, for the highest targets, regions.</p>

<h3>Find the single points of failure</h3>
<p>Walk through your diagram and ask of every box: "If this dies, what happens?" Typical single points of failure: one database primary with no failover, one load balancer, one region, one DNS provider, and the one person who knows the password.</p>
`,
      takeaways: [
        'Each nine cuts allowed downtime by 10×.',
        'SLIs measure, SLOs set targets, SLAs are contracts; error budgets balance speed and stability.',
        'Parts in series multiply availability down; redundant parts multiply failure down.',
        'Redundancy only helps if failures are independent.'
      ],
      quiz: [
        {
          q: 'Roughly how much downtime per year does 99.9% availability allow?',
          options: ['5 minutes', '52 minutes', '8.8 hours', '3.7 days'],
          answer: 2,
          why: '0.1% of 8,760 hours is about 8.76 hours.'
        },
        {
          q: 'A request passes through three components in series, each 99.9% available. Overall availability is about:',
          options: ['99.9%', '99.7%', '99.99%', '97%'],
          answer: 1,
          why: '0.999 × 0.999 × 0.999 ≈ 0.997. Every part in the chain adds its own downtime.'
        },
        {
          q: 'Two redundant servers are 99% available each, but share one power supply. Why might the real availability be well below 99.99%?',
          options: ['Redundancy never helps', 'Their failures aren\'t independent: one power cut takes out both', '99% servers can\'t be paired', 'Load balancers add downtime'],
          answer: 1,
          why: 'The parallel formula assumes independent failures. A shared power supply is a single point of failure for both.'
        }
      ]
    },

    {
      id: 'failures',
      title: 'Designing for failure',
      minutes: 8,
      summary: 'Timeouts, retries with backoff, circuit breakers, bulkheads and graceful degradation.',
      body: `
<p>In a large system something is always broken: a disk, a network link, a dependency having a bad day. Reliable systems expect failure and contain it.</p>

<h3>1. Always set timeouts</h3>
<p>A call without a timeout can hang forever, holding a thread, a connection and memory. Enough hung calls and your service stops too, even though its own code is fine. Set a timeout on every network call, based on the dependency's normal p99.</p>

<h3>2. Retry carefully</h3>
<p>Many failures are brief, so retrying helps. Naive retries hurt, though: if a struggling service gets every request three times, its load triples exactly when it can least cope. That's a <strong>retry storm</strong>.</p>
<ul>
  <li><strong>Exponential backoff</strong>: wait 100 ms, then 200, 400, 800…</li>
  <li><strong>Jitter</strong>: randomize each wait so thousands of clients don't retry in sync.</li>
  <li><strong>Cap attempts</strong> (say, 3), and only retry operations that are idempotent or protected by an idempotency key.</li>
</ul>

<h3>3. Circuit breakers</h3>
<p>If a dependency keeps failing, stop calling it for a while. A circuit breaker tracks failures and has three states:</p>
<ul>
  <li><strong>Closed</strong>: calls flow normally.</li>
  <li><strong>Open</strong>: after too many failures, calls fail immediately without waiting on the broken service.</li>
  <li><strong>Half-open</strong>: after a cool-down, a few test calls go through. Success closes the circuit; failure opens it again.</li>
</ul>
<p>This protects both sides: your service stays responsive, and the dependency gets room to recover.</p>

<h3>4. Bulkheads</h3>
<p>Like the watertight compartments in a ship: give each dependency its own limited pool of threads or connections, so one slow dependency can't use up the resources everything else needs.</p>

<h3>5. Degrade gracefully</h3>
<p>When the recommendations service is down, show a generic "popular items" list instead of an error page. Decide in advance which features are essential (checkout) and which can be switched off (reviews, recommendations).</p>

<div class="callout insight"><strong>Cascading failures</strong>Big outages are rarely one failure. They're one failure spreading. A slow database makes app threads pile up, so the load balancer marks those servers unhealthy and pushes all traffic onto the rest, which then fall over too. Timeouts, backoff, circuit breakers and bulkheads each cut a link in that chain.</div>
`,
      takeaways: [
        'Every network call needs a timeout.',
        'Retry with exponential backoff, jitter and a cap, and only retry idempotent operations.',
        'Circuit breakers fail fast while a dependency recovers.',
        'Bulkheads isolate resources; graceful degradation keeps the core working.'
      ],
      quiz: [
        {
          q: 'Why add jitter to retry backoff?',
          options: ['To make retries faster', 'So many clients don\'t retry at the same moment and overload the service again', 'To encrypt retries', 'To shorten timeouts'],
          answer: 1,
          why: 'Without jitter, every client that failed together retries together, recreating the spike.'
        },
        {
          q: 'A circuit breaker is open. What happens to new calls?',
          options: ['They are sent normally', 'They fail fast without calling the broken dependency', 'They are queued forever', 'They go to the CDN'],
          answer: 1,
          why: 'Failing immediately keeps your service responsive and gives the dependency time to recover.'
        },
        {
          q: 'The reviews service is down. What does graceful degradation look like on a product page?',
          options: ['Show a 500 error page', 'Show the product and let people buy it, hiding the reviews section', 'Retry until the reviews load', 'Redirect to the home page'],
          answer: 1,
          why: 'Keep the essential path (buying) working and drop the non-essential feature for now.'
        }
      ]
    },

    {
      id: 'rate-limiting',
      title: 'Rate limiting',
      minutes: 8,
      lab: 'token-bucket',
      summary: 'Protect services from overload and abuse with token buckets and sliding windows.',
      body: `
<p>A <strong>rate limiter</strong> caps how many requests a client can make in a time window, such as "100 requests per minute per API key". It protects against abuse (scraping, password guessing), stops one noisy customer from hurting everyone else, and controls costs.</p>
<p>Requests over the limit get <code>429 Too Many Requests</code>, ideally with a <code>Retry-After</code> header saying when to try again.</p>

<h3>Algorithms</h3>
<p><strong>Token bucket</strong>, the most common: each client has a bucket holding up to <em>B</em> tokens, refilled at <em>R</em> tokens per second. Each request spends one token; no token, no entry. It allows short bursts (up to B) while enforcing an average rate (R). Try it in the lab.</p>
<p><strong>Leaky bucket</strong>: requests join a queue that drains at a fixed rate. The output is perfectly smooth, but bursts wait or get dropped.</p>
<p><strong>Fixed window counter</strong>: count requests per calendar minute. Simple, but a client can send the full limit at 12:00:59 and again at 12:01:00, which is twice the rate across the boundary.</p>
<p><strong>Sliding window log</strong>: store each request's timestamp and count the ones in the last 60 seconds. Accurate, but uses a lot of memory.</p>
<p><strong>Sliding window counter</strong>: blend the current and previous window counts, weighted by how far you are into the current window. Nearly as accurate as the log and nearly as cheap as fixed windows.</p>

<h3>Where to enforce it</h3>
<p>Usually at the edge, in an API gateway or load balancer, before requests reach expensive resources. With many gateway servers the counters must be shared, typically in Redis using atomic operations (an increment with an expiry, or a small script). The alternative is giving each node a slice of the limit and accepting some inaccuracy.</p>

${SD.diagram({
  rows: [['client:Clients'], ['edge:API gateway\n+ rate limiter'], ['data:Redis\n(counters)', 'service:Services']],
  edges: [['0.0', '1.0'], ['1.0', '2.0', 'count'], ['1.0', '2.1', 'if allowed']],
  caption: 'Every gateway node checks the same shared counters before letting a request through.'
})}

<h3>Questions to ask</h3>
<ul>
  <li>Limit by what? User ID, API key or IP address? Careful: many users can share one IP.</li>
  <li>If the limiter's store is down, do you <strong>fail open</strong> (allow traffic, risk overload) or <strong>fail closed</strong> (block traffic, cause an outage)? Most general APIs fail open.</li>
  <li>Different limits per endpoint? Login attempts deserve much stricter limits than reads.</li>
</ul>
`,
      takeaways: [
        'Rate limiting protects availability, fairness and cost.',
        'A token bucket allows bursts up to B while enforcing an average of R per second.',
        'Fixed windows allow double bursts at the boundary; sliding windows fix that.',
        'Enforce at the gateway with shared counters, and decide whether to fail open or closed.'
      ],
      quiz: [
        {
          q: 'A token bucket holds up to 10 tokens and refills 1 per second. It is full. A client sends 15 requests at once. How many are allowed?',
          options: ['1', '10', '15', '0'],
          answer: 1,
          why: 'The burst can spend the 10 stored tokens. The other 5 get 429 until tokens refill.'
        },
        {
          q: 'What is the weakness of a fixed-window counter?',
          options: ['It uses too much memory', 'A client can burst up to twice the limit around a window boundary', 'It cannot count requests', 'It requires a queue'],
          answer: 1,
          why: 'A full limit at the end of one window plus a full limit at the start of the next arrive within seconds.'
        },
        {
          q: 'Which HTTP status code signals a rate-limited request?',
          options: ['200', '301', '429', '404'],
          answer: 2,
          why: '429 Too Many Requests, ideally with a Retry-After header.'
        }
      ]
    },

    {
      id: 'observability',
      title: 'Monitoring and observability',
      minutes: 6,
      summary: 'Metrics, logs and traces: how you find out what\'s broken before users tell you.',
      body: `
<p>You can't fix what you can't see. Observability rests on three kinds of data:</p>
<ul>
  <li><strong>Metrics</strong>: numbers over time. Requests per second, error rate, p99 latency, CPU, queue depth. Cheap to store; great for dashboards and alerts.</li>
  <li><strong>Logs</strong>: timestamped records of events, like "Payment 881 failed: card declined". Rich detail for investigating. Write structured logs (JSON with named fields) so you can search them.</li>
  <li><strong>Traces</strong>: follow one request through every service it touches, with timing for each step. Essential with many services, to answer "<em>where</em> did these 2 seconds go?"</li>
</ul>

<h3>What to measure</h3>
<p>Two well-known checklists:</p>
<ul>
  <li><strong>RED</strong>, for services: <strong>R</strong>ate (requests per second), <strong>E</strong>rrors (failed requests per second), <strong>D</strong>uration (the latency distribution).</li>
  <li><strong>USE</strong>, for resources like CPU, disks and connection pools: <strong>U</strong>tilization, <strong>S</strong>aturation (work waiting in line), <strong>E</strong>rrors.</li>
</ul>

<h3>Alerting that works</h3>
<ul>
  <li><strong>Alert on symptoms users feel</strong> ("checkout errors above 1% for 5 minutes", "the SLO is burning fast"), not on every possible cause ("CPU at 80%"). High CPU with happy users isn't an emergency.</li>
  <li>Every alert should need a human to act. Alerts that fire and get ignored teach people to ignore alerts.</li>
  <li>Link each alert to a runbook: what to check, and how to mitigate.</li>
</ul>

<div class="callout insight"><strong>In practice</strong>Give every incoming request an ID, pass it along on every downstream call, and include it in every log line. Then one ID connects the user's complaint, the logs and the trace.</div>
`,
      takeaways: [
        'Metrics show that something is wrong; logs and traces show what and where.',
        'Use RED for services and USE for resources.',
        'Alert on what users feel and on SLOs, and make every alert actionable.',
        'Pass a request ID through every step.'
      ],
      quiz: [
        {
          q: 'A request is slow and touches 8 services. Which tool best shows which step is slow?',
          options: ['A CPU dashboard', 'Distributed tracing', 'An uptime ping', 'DNS logs'],
          answer: 1,
          why: 'A trace shows each step of one request with its timing, so the slow hop stands out.'
        },
        {
          q: 'In the RED method, what does D stand for?',
          options: ['Disk', 'Duration (latency)', 'Deployments', 'Dependencies'],
          answer: 1,
          why: 'Rate, Errors, Duration: the three numbers that describe how a service treats its callers.'
        },
        {
          q: 'Which alert is best?',
          options: ['CPU above 70% on any server', 'Checkout error rate above 2% for 5 minutes', 'Any log line containing "warning"', 'Disk usage changed'],
          answer: 1,
          why: 'It measures a symptom users feel, on a path that matters, and filters out short blips.'
        }
      ]
    }
  ]
});
