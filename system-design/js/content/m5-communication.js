SD.addModule({
  id: 'communication',
  order: 5,
  title: 'Communication',
  blurb: 'How services talk: APIs, queues and real-time connections.',
  lessons: [
    {
      id: 'apis',
      title: 'API design: REST, GraphQL, gRPC',
      minutes: 8,
      summary: 'The contract between clients and servers, plus pagination, idempotency and versioning.',
      body: `
<p>An <strong>API</strong> is the contract between two pieces of software. Getting it right matters because APIs are hard to change once clients depend on them.</p>

<h3>Three popular styles</h3>
<p><strong>REST</strong> models data as resources with URLs and uses HTTP methods: <code>GET /users/42</code>, <code>POST /orders</code>. It's simple, cacheable and understood by every tool. Weak spots: over-fetching (getting more fields than you need) and many round trips to build one screen.</p>
<p><strong>GraphQL</strong> exposes one endpoint where the client asks for exactly the fields it wants, across related objects, in one request. Great when web and mobile apps need different data. Costs: HTTP caching gets harder, and a careless query can be very expensive for the server.</p>
<p><strong>gRPC</strong> sends compact binary messages (Protocol Buffers) over HTTP/2, with generated client code. Fast, strongly typed, supports streaming. Ideal between internal services; awkward to call directly from a browser.</p>

<table>
  <tr><th>Style</th><th>Best for</th></tr>
  <tr><td>REST</td><td>Public APIs, simple create/read/update/delete, cacheable reads</td></tr>
  <tr><td>GraphQL</td><td>Client-driven screens with varied data needs</td></tr>
  <tr><td>gRPC</td><td>Fast calls between internal services</td></tr>
</table>

<h3>Pagination</h3>
<p>Never return "all orders". Two approaches:</p>
<ul>
  <li><strong>Offset</strong>: <code>?limit=20&amp;offset=40</code>. Easy, and lets you jump to page 3. But deep pages are slow (the database still walks past the skipped rows), and new inserts shift the results so items repeat or go missing.</li>
  <li><strong>Cursor</strong>: <code>?limit=20&amp;after=ord_8812</code>. The server returns an opaque cursor that marks where you stopped. Stable and fast at any depth, but you can't jump to an arbitrary page. Best for feeds and infinite scroll.</li>
</ul>

<h3>Idempotency</h3>
<p>Mobile networks drop. If an app retries <code>POST /payments</code> after a timeout, did the first attempt go through? The client sends an <strong>idempotency key</strong>, a unique ID for that one operation, and the server remembers it. A repeat request with the same key gets the original result instead of a second charge.</p>

<h3>Versioning and errors</h3>
<p>Add fields freely, but never remove or rename them without a new version (<code>/v2/</code> or a version header). Use status codes properly: 400 bad input, 401 not logged in, 403 not allowed, 404 not found, 429 too many requests, 5xx server failure.</p>
`,
      takeaways: [
        'REST for simple, cacheable public APIs; GraphQL for flexible client queries; gRPC for fast internal calls.',
        'Paginate everything; cursors beat offsets for large, changing lists.',
        'Idempotency keys make retries safe.',
        'Evolve APIs without breaking existing clients.'
      ],
      quiz: [
        {
          q: 'A mobile app retries a payment request after a timeout. How do you prevent a double charge?',
          options: ['Use GET instead of POST', 'Send an idempotency key that the server deduplicates on', 'Raise the timeout to 10 minutes', 'Switch to GraphQL'],
          answer: 1,
          why: 'The server sees the same key twice and returns the first result instead of charging again.'
        },
        {
          q: 'Why are cursors preferred for an infinite-scroll feed?',
          options: ['They let users jump to page 500', 'They stay fast at any depth and don\'t skip or repeat items when new ones arrive', 'They return all items at once', 'HTTP requires them'],
          answer: 1,
          why: 'A cursor marks a position in the data, not a count of rows, so inserts at the top don\'t shift the next page.'
        },
        {
          q: 'Which style fits best for low-latency calls between internal microservices?',
          options: ['REST with XML', 'gRPC', 'Email', 'FTP'],
          answer: 1,
          why: 'Binary messages over HTTP/2 with generated, typed clients: fast and hard to misuse.'
        }
      ]
    },

    {
      id: 'queues',
      title: 'Message queues and async processing',
      minutes: 8,
      summary: 'Do slow work later, absorb spikes, and decouple services.',
      body: `
<p>Some work doesn't need to finish before you answer the user: sending a welcome email, resizing an uploaded photo, updating a search index. A <strong>message queue</strong> lets a <strong>producer</strong> drop off a message ("resize photo 123") and return immediately, while <strong>consumers</strong> (workers) pick up messages and do the work in the background.</p>

${SD.diagram({
  rows: [['service:Web server\n(producer)'], ['async:Queue'], ['service:Worker', 'service:Worker', 'service:Worker']],
  caption: 'The web server only waits for the message to be stored. Workers drain the queue at their own pace.'
})}

<h3>Why queues help</h3>
<ul>
  <li><strong>Faster responses</strong>: the user waits only for the message to be stored, not for the work.</li>
  <li><strong>Absorbing spikes</strong>: a burst of 10,000 uploads waits in the queue, and workers process them at a steady rate instead of falling over.</li>
  <li><strong>Decoupling</strong>: the producer doesn't need to know who consumes the message, or whether they're running right now.</li>
  <li><strong>Independent scaling</strong>: queue growing? Add workers.</li>
</ul>

<h3>Work queue vs publish/subscribe</h3>
<ul>
  <li><strong>Work queue</strong> (SQS, RabbitMQ): each message is handled by <em>one</em> consumer. Good for sharing out tasks.</li>
  <li><strong>Publish/subscribe or log</strong> (Kafka, SNS, Google Pub/Sub): each message reaches <em>every</em> subscriber group. One "OrderPlaced" event can trigger email, analytics and stock updates independently. Kafka also keeps messages for days, so a new consumer can replay history.</li>
</ul>

<h3>Delivery guarantees</h3>
<ul>
  <li><strong>At-most-once</strong>: never duplicated, may be lost.</li>
  <li><strong>At-least-once</strong>: never lost, may be duplicated. The common default.</li>
  <li><strong>Exactly-once</strong>: hard. In practice it's at-least-once delivery plus processing that ignores duplicates.</li>
</ul>
<p>Because duplicates happen, make consumers <strong>idempotent</strong>: handling the same message twice must have the same effect as handling it once. Record processed message IDs, or use writes that are naturally repeatable, like "set status to shipped".</p>

<h3>When things fail</h3>
<p>A message that keeps failing (a "poison message") mustn't block everything behind it. After a few retries with backoff, move it to a <strong>dead-letter queue</strong> for a person to inspect. And watch the <strong>queue depth</strong>: a queue that keeps growing means the workers can't keep up.</p>

<div class="callout mistake"><strong>Common mistake</strong>Using a queue when the user needs the result right now, like checking a password. Queues are for work whose result can arrive later.</div>
`,
      takeaways: [
        'Queues move slow work out of the request and absorb traffic spikes.',
        'Work queues give each message to one worker; pub/sub delivers it to every subscriber group.',
        'At-least-once delivery is the norm, so consumers must be idempotent.',
        'Use dead-letter queues and watch queue depth.'
      ],
      quiz: [
        {
          q: 'Users upload videos that take 2 minutes to transcode. What is the best design?',
          options: ['Transcode inside the HTTP request and make the user wait', 'Store the upload, queue a transcode job, and notify the user when it\'s done', 'Ask users to transcode videos themselves', 'Use a bigger load balancer'],
          answer: 1,
          why: 'The request returns in milliseconds; workers handle the slow part and the app reports progress.'
        },
        {
          q: 'Your queue delivers messages at least once. What must consumers be?',
          options: ['Encrypted', 'Idempotent', 'Stateful', 'Synchronous'],
          answer: 1,
          why: 'A message can arrive twice, so processing it twice must be harmless.'
        },
        {
          q: 'One "OrderPlaced" event must separately trigger email, analytics and stock updates. Which pattern fits?',
          options: ['A single work queue with one consumer', 'Publish/subscribe', 'A synchronous chain of HTTP calls', 'A database index'],
          answer: 1,
          why: 'Each subscriber group gets its own copy of the event and processes it independently.'
        }
      ]
    },

    {
      id: 'realtime',
      title: 'Real-time updates',
      minutes: 6,
      summary: 'Polling, long polling, server-sent events and WebSockets.',
      body: `
<p>HTTP is request and response: the server can't speak first. For chat, live scores or notifications, the server needs a way to push updates. Four techniques, from simplest to most capable:</p>

<p><strong>1. Short polling.</strong> The client asks "anything new?" every few seconds. Dead simple, but wasteful (most answers are "no"), and updates arrive up to one interval late.</p>
<p><strong>2. Long polling.</strong> The client asks, and the server holds the request open until there's news or a timeout. Then the client asks again immediately. Close to real time over plain HTTP, but every message costs a new request.</p>
<p><strong>3. Server-Sent Events (SSE).</strong> One long-lived HTTP response that streams events from server to client. Simple, reconnects automatically, works through most proxies. One direction only.</p>
<p><strong>4. WebSockets.</strong> An HTTP connection upgraded into a persistent two-way channel. Lowest latency in both directions. Ideal for chat, multiplayer games and collaborative editing.</p>

<table>
  <tr><th>Technique</th><th>Direction</th><th>Good for</th></tr>
  <tr><td>Short polling</td><td>Client pulls</td><td>Rare updates, simplicity</td></tr>
  <tr><td>Long polling</td><td>Client pulls, server holds</td><td>A fallback when others are blocked</td></tr>
  <tr><td>SSE</td><td>Server → client</td><td>Feeds, notifications, live dashboards</td></tr>
  <tr><td>WebSocket</td><td>Both ways</td><td>Chat, games, collaboration</td></tr>
</table>

<h3>Scaling persistent connections</h3>
<p>A million online users means a million open connections, and each connection is tied to one server, which makes that server stateful. A common pattern: connection servers hold the sockets, and a publish/subscribe layer (such as Redis pub/sub) routes "message for user 42" to whichever server holds user 42's connection. Clients must reconnect smoothly when a server restarts or the phone switches networks.</p>

${SD.diagram({
  rows: [['client:User A', 'client:User B'], ['service:Socket server 1', 'service:Socket server 2'], ['async:Pub/sub']],
  edges: [['0.0', '1.0'], ['0.1', '1.1'], ['1.0', '2.0'], ['1.1', '2.0']],
  caption: 'A message from A to B goes through pub/sub to the server that holds B\'s connection.'
})}

<div class="callout insight"><strong>On mobile</strong>Apps in the background can't keep sockets open. Push notifications (APNs on iOS, FCM on Android) reach the user instead. Real apps combine both: a WebSocket while the app is open, a push notification when it isn't.</div>
`,
      takeaways: [
        'Polling is simple but wasteful; long polling holds requests open.',
        'SSE streams from server to client over HTTP; WebSockets go both ways.',
        'Persistent connections make servers stateful; route messages through pub/sub.',
        'On mobile, combine sockets in the foreground with push notifications in the background.'
      ],
      quiz: [
        {
          q: 'You\'re building a chat app where both sides send messages instantly. Best fit?',
          options: ['Short polling every 30 seconds', 'WebSockets', 'A daily email digest', 'DNS'],
          answer: 1,
          why: 'Chat needs low latency in both directions over one long-lived connection.'
        },
        {
          q: 'A live sports score page only needs updates from server to client. What is a simple fit?',
          options: ['Server-Sent Events', 'Two-phase commit', 'FTP', 'Sharding'],
          answer: 0,
          why: 'SSE is one-way streaming over plain HTTP, with automatic reconnection built in.'
        },
        {
          q: 'With WebSockets spread over many servers, how does a message reach a user connected to a different server?',
          options: ['It can\'t', 'Through a pub/sub layer that routes it to the server holding that user\'s connection', 'Through a DNS lookup', 'By restarting the server'],
          answer: 1,
          why: 'Each socket server subscribes for its own users; pub/sub delivers messages to the right one.'
        }
      ]
    }
  ]
});
