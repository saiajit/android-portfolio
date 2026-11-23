SD.addModule({
  id: 'data',
  order: 3,
  title: 'Data and storage',
  blurb: 'Choosing databases, making them fast, copying them and splitting them.',
  lessons: [
    {
      id: 'sql-nosql',
      title: 'SQL vs NoSQL',
      minutes: 8,
      summary: 'Relational tables, key-value stores, documents, wide-column and graph databases, and how to choose.',
      body: `
<h3>Relational (SQL) databases</h3>
<p>PostgreSQL and MySQL store data in <strong>tables</strong> with a fixed schema, and let you join tables in queries. They offer <strong>ACID transactions</strong>:</p>
<ul>
  <li><strong>Atomic</strong>: all steps of a transaction happen, or none do.</li>
  <li><strong>Consistent</strong>: rules such as "balance can't go negative" are never broken.</li>
  <li><strong>Isolated</strong>: concurrent transactions don't see each other's half-finished work.</li>
  <li><strong>Durable</strong>: once committed, data survives a crash.</li>
</ul>
<p>Use SQL when data is relational (users, orders and products that reference each other), when you need transactions (money!), or when you don't know all your query patterns yet. It's the right default for most new projects.</p>

<h3>NoSQL families</h3>
<table>
  <tr><th>Type and model</th><th>Examples</th><th>Great for</th></tr>
  <tr><td>Key-value<br><small>key → value</small></td><td>Redis, DynamoDB</td><td>Caching, sessions, lookups by ID</td></tr>
  <tr><td>Document<br><small>key → JSON document</small></td><td>MongoDB, Firestore</td><td>Records read as a whole: profiles, catalogs</td></tr>
  <tr><td>Wide-column<br><small>rows split by key, many columns</small></td><td>Cassandra, Bigtable</td><td>Huge write volumes, time series, event logs</td></tr>
  <tr><td>Graph<br><small>nodes and edges</small></td><td>Neo4j</td><td>Relationship queries: friends of friends, fraud rings</td></tr>
</table>
<p>Many NoSQL databases were built to <strong>scale horizontally</strong> from day one, spreading data across many machines automatically. The usual price: weaker transactions, limited joins, and a data model designed around the exact queries you'll run.</p>

<h3>How to choose</h3>
<ul>
  <li>Need multi-row transactions and joins? <strong>SQL</strong>.</li>
  <li>Simple get and put by key at huge scale, or caching? <strong>Key-value</strong>.</li>
  <li>Massive write volume with known access patterns? <strong>Wide-column</strong>.</li>
  <li>Not sure? <strong>SQL</strong>. Modern Postgres handles far more load than most products ever reach.</li>
</ul>

<div class="callout mistake"><strong>Common mistake</strong>"NoSQL, because it scales." SQL databases scale too, with replicas, partitioning and distributed SQL systems like CockroachDB or Spanner. Choose by the shape of your data and how you query it.</div>
`,
      takeaways: [
        'SQL gives schemas, joins and ACID transactions; it\'s the sensible default.',
        'NoSQL trades some of that for horizontal scale and flexible schemas.',
        'Key-value for lookups and caching, document for self-contained records, wide-column for huge write volumes, graph for relationships.',
        'Design NoSQL data models around your queries.'
      ],
      quiz: [
        {
          q: 'A banking app moves money between accounts and must never lose or double-count a transfer. Best fit?',
          options: ['A key-value cache', 'A relational database with ACID transactions', 'A graph database', 'Plain files on a CDN'],
          answer: 1,
          why: 'An atomic transaction debits one account and credits the other together, or not at all.'
        },
        {
          q: 'What does the A (atomicity) in ACID guarantee?',
          options: ['Data is always available', 'All steps of a transaction happen, or none do', 'Data is stored on many machines', 'Queries are fast'],
          answer: 1,
          why: 'Atomicity means no half-finished transactions: it all commits or it all rolls back.'
        },
        {
          q: 'You store billions of sensor readings per day and read them back by sensor and time range. Which family fits best?',
          options: ['Graph', 'Wide-column', 'In-memory key-value only', 'A document store with deep joins'],
          answer: 1,
          why: 'Wide-column stores handle enormous write volumes and store rows sorted within a partition, which suits "sensor X between time A and B".'
        }
      ]
    },

    {
      id: 'indexes',
      title: 'Database indexes',
      minutes: 6,
      summary: 'How databases find one row among millions without reading them all.',
      body: `
<p>Without an index, finding <code>WHERE email = 'ana@example.com'</code> means checking every row: a <strong>full table scan</strong>. At 100 million rows that's slow, however fast the disk is.</p>
<p>An <strong>index</strong> is a separate, sorted structure that maps column values to row locations, like the index at the back of a book. Most databases use a <strong>B-tree</strong>: a wide, shallow tree where a lookup touches only a few pages. With a few hundred keys per page, four levels can reach billions of rows.</p>

<h3>The trade-off</h3>
<ul class="pros-cons">
  <li class="pro">Queries that filter or sort on the indexed column go from reading every row to reading a handful of pages.</li>
  <li class="con">Every insert, update and delete must also update each index, so writes get slower.</li>
  <li class="con">Indexes take disk space and memory.</li>
</ul>
<p>So index the columns you filter, join and sort on often. Don't index every column "just in case".</p>

<h3>Composite indexes and the leftmost rule</h3>
<p>An index on <code>(country, city)</code> is sorted by country first, then by city. It helps queries on <code>country</code> alone, or on <code>country</code> and <code>city</code> together. It does not help a query on <code>city</code> alone, the same way a phone book sorted by last name doesn't help you find everyone named Maria.</p>

<h3>Other index types you'll hear about</h3>
<ul>
  <li><strong>Hash index</strong>: very fast exact-match lookups, no range queries.</li>
  <li><strong>Full-text (inverted) index</strong>: maps words to documents, for search engines like Elasticsearch.</li>
  <li><strong>Geospatial index</strong>: answers "restaurants within 2 km of me".</li>
</ul>

<div class="callout insight"><strong>In practice</strong>When a query is slow, ask the database how it runs it (<code>EXPLAIN</code> in SQL). A missing index is the most common cause of a slow database.</div>
`,
      takeaways: [
        'An index is a sorted lookup structure; B-trees keep lookups to a few steps.',
        'Indexes speed up reads and slow down writes.',
        'Composite indexes work from the leftmost column.',
        'Use EXPLAIN to see whether a query uses an index.'
      ],
      quiz: [
        {
          q: 'What is the main cost of adding many indexes to a table?',
          options: ['Reads become slower', 'Writes become slower and storage grows', 'The table can no longer be backed up', 'Queries return wrong results'],
          answer: 1,
          why: 'Each write must update every index on the table, and each index takes space.'
        },
        {
          q: 'You have an index on (last_name, first_name). Which query can NOT use it efficiently?',
          options: ["WHERE last_name = 'Lee'", "WHERE last_name = 'Lee' AND first_name = 'Min'", "WHERE first_name = 'Min'", 'ORDER BY last_name'],
          answer: 2,
          why: 'The index is sorted by last name first. Searching by first name alone skips the leftmost column.'
        },
        {
          q: 'Why does a B-tree lookup stay fast even with billions of rows?',
          options: ['It keeps everything in CPU cache', 'It is wide and shallow, so a lookup touches only a few levels', 'It skips half the data at random', 'It uses many threads'],
          answer: 1,
          why: 'Hundreds of keys per page means each level multiplies reach by hundreds; a few levels cover billions.'
        }
      ]
    },

    {
      id: 'replication',
      title: 'Replication',
      minutes: 8,
      summary: 'Keeping copies of data on several machines for reads, safety and uptime.',
      body: `
<p><strong>Replication</strong> means keeping the same data on several machines, called replicas. You do it for:</p>
<ul>
  <li><strong>Availability</strong>: if one machine dies, another has the data.</li>
  <li><strong>Read scaling</strong>: spread reads across the copies.</li>
  <li><strong>Latency</strong>: put a copy near users in another region.</li>
</ul>

<h3>Leader and followers</h3>
${SD.diagram({
  rows: [['service:App servers'], ['data:Leader'], ['data:Follower', 'data:Follower']],
  edges: [['0.0', '1.0', 'all writes'], ['1.0', '2.0', 'copy', 'dash'], ['1.0', '2.1', 'copy', 'dash']],
  caption: 'Writes go to the leader. Reads can be spread across the followers.'
})}
<p>All writes go to one <strong>leader</strong> (also called primary). It streams its changes to <strong>followers</strong> (replicas), which serve reads. Most apps read far more than they write, so a few followers can multiply read capacity.</p>

<h3>Synchronous vs asynchronous</h3>
<ul>
  <li><strong>Synchronous</strong>: the leader waits for followers to confirm before saying "done". No data loss if the leader dies, but writes are slower, and one slow follower stalls everything.</li>
  <li><strong>Asynchronous</strong>: the leader confirms right away and followers catch up. Fast, but a leader crash can lose the latest writes, and followers can lag behind.</li>
</ul>
<p>A common middle ground waits for one follower and lets the rest catch up later (semi-synchronous).</p>

<h3>Replication lag bites</h3>
<p>With asynchronous replication, a user updates their profile (the write goes to the leader), reloads (the read goes to a follower that hasn't caught up) and sees the old value. Fixes:</p>
<ul>
  <li><strong>Read-your-writes</strong>: read from the leader for a short while after a user writes, or for data the user owns.</li>
  <li><strong>Monotonic reads</strong>: keep each user on the same follower so data never appears to go back in time.</li>
</ul>

<h3>Failover</h3>
<p>If the leader dies, a follower is promoted. Two dangers: losing writes that hadn't been copied yet, and <strong>split brain</strong>, where two nodes both believe they're the leader and accept conflicting writes. Systems use consensus algorithms such as Raft, or fencing, to make sure only one leader exists.</p>

<h3>Multi-leader and leaderless</h3>
<p><strong>Multi-leader</strong> setups accept writes in several places, for example one leader per region. Writes are faster for distant users, but two regions can change the same record at once, so conflicts must be resolved.</p>
<p><strong>Leaderless</strong> systems (Dynamo-style, like Cassandra) write to several replicas and read from several. With <em>N</em> replicas, if each write reaches <em>W</em> of them and each read asks <em>R</em>, then <em>W + R &gt; N</em> means every read overlaps at least one replica that has the latest write.</p>
`,
      takeaways: [
        'Replication buys availability, read capacity and lower latency.',
        'Leader and followers: one writer, many readers.',
        'Asynchronous replication is fast but allows lag and possible loss on failover.',
        'Handle lag with read-your-writes; prevent split brain during failover.',
        'Quorums (W + R > N) make reads and writes overlap in leaderless systems.'
      ],
      quiz: [
        {
          q: 'A user edits their bio, refreshes, and sees the old bio. What is the most likely cause?',
          options: ['A missing index', 'Their read went to an asynchronous follower that hasn\'t caught up yet', 'The CDN is down', 'The leader rejected the write'],
          answer: 1,
          why: 'That\'s replication lag. Read-your-writes (send this user\'s reads to the leader briefly) fixes it.'
        },
        {
          q: 'What is the trade-off of synchronous replication?',
          options: ['Possible data loss on a crash', 'Slower writes, but confirmed writes exist on more than one machine', 'Reads become impossible', 'It uses less disk'],
          answer: 1,
          why: 'Waiting for followers costs time on every write and buys safety against losing confirmed data.'
        },
        {
          q: 'With N = 3 replicas, which setting makes every read overlap a replica holding the latest write?',
          options: ['W = 1, R = 1', 'W = 2, R = 2', 'W = 1, R = 2', 'W = 2, R = 1'],
          answer: 1,
          why: 'W + R must be greater than N. Only 2 + 2 = 4 is greater than 3.'
        }
      ]
    },

    {
      id: 'sharding',
      title: 'Sharding (partitioning)',
      minutes: 8,
      lab: 'consistent-hashing',
      summary: 'Splitting one huge dataset across many machines, and the problems that come with it.',
      body: `
<p>Replication copies the <em>same</em> data to more machines. That helps reads, but every replica still holds everything and every write still goes everywhere. When the data or the write volume is too big for one machine, you split it: each <strong>shard</strong> (or partition) holds a subset of the rows.</p>

${SD.diagram({
  rows: [['service:App servers'], ['edge:Shard router'], ['data:Shard 1\nusers A–H', 'data:Shard 2\nusers I–P', 'data:Shard 3\nusers Q–Z']],
  caption: 'Each shard owns part of the data. The router (or the app) knows which shard holds which key.'
})}

<h3>How to split</h3>
<ul>
  <li><strong>Range-based</strong>: users A–H on shard 1, I–P on shard 2. Range queries are easy, but ranges can be uneven, and time-based keys send every new write to the last shard (a hot spot).</li>
  <li><strong>Hash-based</strong>: <code>shard = hash(user_id) mod N</code>. Spreads data evenly, but range queries must ask every shard, and changing N remaps almost every key.</li>
  <li><strong>Directory-based</strong>: a lookup service maps each key to a shard. Fully flexible, but it's one more component to run and keep fast.</li>
</ul>

<h3>Resharding and consistent hashing</h3>
<p>With <code>hash mod N</code>, going from 4 shards to 5 moves about 80% of all keys: a huge data migration. <strong>Consistent hashing</strong> fixes this. Picture a ring of hash values. Each server owns points on the ring, and each key belongs to the first server clockwise from the key's hash. Adding a server only takes keys from its neighbors, about 1/N of the data. Servers usually get many <strong>virtual nodes</strong> (many points on the ring) so the load stays even.</p>
<p>The lab lets you add a server and compare how many keys move under modulo hashing and on the ring.</p>

<h3>What gets harder</h3>
<ul>
  <li><strong>Cross-shard queries</strong>: "top 10 posts across all users" must ask every shard and merge the answers.</li>
  <li><strong>Cross-shard transactions</strong> need two-phase commit, or a design that avoids them.</li>
  <li><strong>Hot keys</strong>: a celebrity's account can overload its shard however even the hash is.</li>
  <li><strong>The shard key is nearly permanent.</strong> Pick the key your most common queries filter by, often <code>user_id</code> or <code>tenant_id</code>.</li>
</ul>

<div class="callout mistake"><strong>Common mistake</strong>Sharding too early. Try a bigger machine, read replicas, caching and archiving old data first. Sharding is powerful and makes everything else harder.</div>
`,
      takeaways: [
        'Sharding splits data so each machine holds a part; replication copies it.',
        'Range sharding helps range queries but risks hot spots; hash sharding spreads evenly.',
        'Consistent hashing moves only about 1/N of keys when servers change.',
        'Choose the shard key from your most common query.'
      ],
      quiz: [
        {
          q: 'What is the key difference between replication and sharding?',
          options: ['They are the same thing', 'Replication copies all data to each node; sharding splits the data so each node holds a part', 'Sharding is only for caches', 'Replication splits data across nodes'],
          answer: 1,
          why: 'Replicas are copies; shards are pieces. Large systems usually do both: each shard is replicated.'
        },
        {
          q: 'You shard orders by created_at timestamp ranges. What problem will you hit?',
          options: ['Perfectly even load', 'All new writes go to the newest shard, creating a hot spot', 'Range queries become impossible', 'Too many indexes'],
          answer: 1,
          why: 'New orders always have the latest timestamps, so one shard takes every write while the others idle.'
        },
        {
          q: 'Why use consistent hashing instead of hash mod N?',
          options: ['It is more secure', 'Adding or removing a server moves only a small fraction of keys', 'It sorts keys alphabetically', 'It removes the need for replicas'],
          answer: 1,
          why: 'Changing N in mod-N hashing remaps most keys; on a ring, only the keys next to the new server move.'
        }
      ]
    },

    {
      id: 'cap',
      title: 'CAP theorem and consistency',
      minutes: 8,
      summary: 'When the network breaks, you choose between a correct answer and any answer.',
      body: `
<p>Once data lives on more than one machine, the network between them can fail. The <strong>CAP theorem</strong> says that during a network <strong>partition</strong> (some nodes can't reach others), a distributed system must choose between:</p>
<ul>
  <li><strong>Consistency (C)</strong>: every read sees the most recent write, or gets an error.</li>
  <li><strong>Availability (A)</strong>: every request gets a non-error response, even if it might be stale.</li>
</ul>
<p>Partition tolerance (P) isn't optional. Networks do partition, so the real question is what should happen when they do.</p>

<h3>CP vs AP in plain terms</h3>
<ul>
  <li><strong>CP</strong>: "I'd rather refuse than be wrong." A bank ledger, stock for the last item on sale, a coordination service like etcd or ZooKeeper.</li>
  <li><strong>AP</strong>: "I'd rather answer with slightly old data than fail." A social feed, like counts, a shopping cart that merges later, DNS.</li>
</ul>

<div class="callout analogy"><strong>Analogy</strong>Two bank branches lose their phone line. Each branch can stop withdrawals until the line returns (consistent, not available), or keep serving customers and reconcile later, risking an overdraft (available, not consistent).</div>

<h3>PACELC: the part people forget</h3>
<p>Partitions are rare. Most of the time the trade-off is between <strong>latency and consistency</strong>: a strongly consistent answer needs replicas to coordinate, and that takes round trips. PACELC puts it in one line: if there's a Partition, choose Availability or Consistency; Else, choose Latency or Consistency.</p>

<h3>A spectrum of consistency</h3>
<table>
  <tr><th>Model</th><th>What you get</th></tr>
  <tr><td>Strong (linearizable)</td><td>Behaves like a single copy. Every read sees the latest write.</td></tr>
  <tr><td>Read-your-writes</td><td>You always see your own changes; others may see them later.</td></tr>
  <tr><td>Monotonic reads</td><td>You never see data go back in time.</td></tr>
  <tr><td>Eventual</td><td>If writes stop, all replicas end up the same, eventually.</td></tr>
</table>
<p>Good designs mix these: strong consistency for payments and stock levels, eventual consistency for likes and view counts. For each feature, ask: <em>what's the worst thing that happens if a user sees stale data?</em></p>
`,
      takeaways: [
        'During a partition, choose consistency (errors) or availability (possibly stale answers).',
        'Partitions will happen; P isn\'t a choice.',
        'PACELC: without a partition, the trade-off is latency versus consistency.',
        'Choose consistency per feature, based on what stale data would cost.'
      ],
      quiz: [
        {
          q: 'During a network partition, a CP system will:',
          options: ['Return stale data', 'Return errors or wait rather than risk inconsistent data', 'Lose all its data', 'Switch to plain HTTP'],
          answer: 1,
          why: 'CP keeps answers correct by refusing requests it can\'t answer correctly while the partition lasts.'
        },
        {
          q: 'Which feature most clearly needs strong consistency?',
          options: ['The like counter on a post', 'Seats left on a flight being booked', '"People you may know" suggestions', 'Trending hashtags'],
          answer: 1,
          why: 'Two people booking the last seat is a real-world conflict. A like count that\'s off by one for a second harms nobody.'
        },
        {
          q: 'What does PACELC add to CAP?',
          options: ['Partition tolerance is optional', 'Even without partitions, there is a trade-off between latency and consistency', 'Caches are always consistent', 'Availability means 100% uptime'],
          answer: 1,
          why: 'Coordinating replicas for a consistent answer costs time on every request, not just during failures.'
        }
      ]
    }
  ]
});
