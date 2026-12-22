export interface ChallengeItem {
  id: string
  title: string
  domain: string
  domainCategory: 'distributed' | 'infrastructure' | 'fullstack' | 'data'
  domainLabel: string
  difficulty: 'Junior' | 'Mid' | 'Senior' | 'Staff'
  language: 'Python' | 'Java' | 'SQL'
  summary: string
  problemStatement: string
  keyTopics: string[]
  expectedConcepts: string[]
  starterCode: string
}

export const DETAILED_CHALLENGES: ChallengeItem[] = [
  {
    id: 'ch-1',
    title: 'Distributed Rate Limiter with Sliding Window & Lua',
    domain: 'Backend Engineer (Distributed Systems)',
    domainCategory: 'distributed',
    domainLabel: 'Distributed Systems',
    difficulty: 'Senior',
    language: 'Python',
    summary:
      'Design a thread-safe sliding window rate limiter capable of handling 50k QPS across microservices using Redis Lua scripts, atomic increments, and clock drift mitigation.',
    problemStatement: `You are designing a distributed rate limiter protecting tier-1 API endpoints handling up to 50,000 QPS.
Requirements:
1. Implement a sliding window log or sliding window counter algorithm that strictly enforces rate limits without boundary burst vulnerabilities.
2. Formulate atomic operations using Redis Lua scripts so that concurrent cluster requests cannot induce race conditions or over-admit traffic.
3. Account for multi-datacenter clock skew (NTP drift) and network partition fail-open vs. fail-closed semantics.`,
    keyTopics: ['Token Bucket', 'Sliding Window Counter', 'Redis Lua', 'Clock Skew', 'Fail-Open Semantics'],
    expectedConcepts: [
      'Sliding window boundary calculation',
      'Atomic EVALSHA script invocation',
      'Memory cleanup of expired bucket timestamps',
      'Degraded fallback when Redis cluster degrades',
    ],
    starterCode: `import time
from typing import Optional

class DistributedRateLimiter:
    """
    Distributed sliding window rate limiter backed by Redis.
    Guarantees atomic execution and sub-millisecond check latency.
    """
    def __init__(self, redis_client, window_seconds: int = 60, max_requests: int = 100):
        self.redis = redis_client
        self.window = window_seconds
        self.max_requests = max_requests

    def is_allowed(self, client_id: str, cost: int = 1) -> tuple[bool, int]:
        """
        Evaluate if client request can proceed.
        Returns: (is_allowed: bool, remaining_tokens: int)
        """
        # TODO: Implement atomic Lua script execution
        now = time.time()
        pass
`,
  },
  {
    id: 'ch-2',
    title: 'Cache Stampede & Thundering Herd Mitigation',
    domain: 'Systems Infrastructure & Reliability',
    domainCategory: 'infrastructure',
    domainLabel: 'Infrastructure & SRE',
    difficulty: 'Staff',
    language: 'Python',
    summary:
      'Implement probabilistic early expiration (XFetch algorithm) and distributed mutex locking to prevent database overload during high-traffic cache invalidations.',
    problemStatement: `High-frequency cached items (e.g. system configurations, homepage feeds) frequently cause severe database thundering herds when the TTL expires simultaneously across all application workers.
Requirements:
1. Implement the XFetch algorithm (probabilistic early recomputation) where background requests probabilistically refresh the cache as the TTL approaches expiration.
2. Implement a distributed mutex with a fencing token fallback to ensure only a single worker executes the heavy database query if the cache completely misses.
3. Ensure zero deadlocks and graceful degradation if the distributed lock backend times out.`,
    keyTopics: ['XFetch Algorithm', 'Probabilistic Expiration', 'Thundering Herd', 'Distributed Mutex'],
    expectedConcepts: [
      'Beta parameter tuning for XFetch formula',
      'Non-blocking background refresh trigger',
      'Fencing token verification on database write',
      'Stale-while-revalidate serving pattern',
    ],
    starterCode: `import math
import random
import time
from typing import Callable, Any, Optional

class ResilientCache:
    def __init__(self, storage_client, beta: float = 1.0):
        self.storage = storage_client
        self.beta = beta  # XFetch aggressiveness multiplier

    def get_or_compute(self, key: str, ttl: int, compute_fn: Callable[[], Any]) -> Any:
        """
        Fetches item or triggers probabilistic early compute.
        Formula: -beta * delta * ln(random()) > (ttl_expiry - now)
        """
        # TODO: Implement XFetch evaluation and distributed lock fallback
        pass
`,
  },
  {
    id: 'ch-3',
    title: 'Distributed Mutex with Fencing Tokens & TTL Leases',
    domain: 'Backend Engineer (Distributed Systems)',
    domainCategory: 'distributed',
    domainLabel: 'Distributed Systems',
    difficulty: 'Staff',
    language: 'Java',
    summary:
      'Architect a consensus-backed distributed lock manager that generates monotonically increasing fencing tokens to prevent split-brain state mutations during GC pauses.',
    problemStatement: `Martin Kleppmann famously proved that standard TTL locks (like basic Redlock) are unsafe under stop-the-world garbage collection pauses or process descheduling.
Requirements:
1. Architect a distributed lock client that issues strictly monotonic fencing tokens (e.g. LockToken with sequence number).
2. The storage resource must validate that incoming write requests carry a token strictly greater than the highest token previously committed.
3. Implement heartbeat-driven lease renewal in a daemon thread, with automated self-cancellation if renewal heartbeats fail.`,
    keyTopics: ['Fencing Tokens', 'Lease Renewal', 'Stop-the-World GC', 'Split-Brain Mutation'],
    expectedConcepts: [
      'Monotonically increasing sequence allocation',
      'Resource-side fence verification invariant',
      'Asynchronous heartbeat daemon with lease time bound',
      'Safe release semantics with CAS comparison',
    ],
    starterCode: `package com.interview.distributed;

import java.time.Duration;
import java.util.Optional;

public class DistributedLockManager {
    public static class LockHandle {
        public final String resourceId;
        public final long fencingToken;
        public final long leaseExpiryEpochMs;

        public LockHandle(String resourceId, long fencingToken, long leaseExpiryEpochMs) {
            this.resourceId = resourceId;
            this.fencingToken = fencingToken;
            this.leaseExpiryEpochMs = leaseExpiryEpochMs;
        }
    }

    public Optional<LockHandle> acquireLock(String resourceId, Duration leaseDuration) {
        // TODO: Allocate monotonic fencing token and register lease
        return Optional.empty();
    }

    public boolean releaseLock(LockHandle handle) {
        // TODO: Verify ownership via compare-and-swap before releasing
        return false;
    }
}
`,
  },
  {
    id: 'ch-4',
    title: 'Multi-Region Read Replica Lag & Failover Resolution',
    domain: 'Data & Analytics Pipeline Engineer',
    domainCategory: 'data',
    domainLabel: 'Data Pipelines',
    difficulty: 'Senior',
    language: 'SQL',
    summary:
      'Implement read-your-writes causal consistency across geo-distributed PostgreSQL read replicas with semi-synchronous replication and automatic split-brain prevention.',
    problemStatement: `A global e-commerce service experiences checkout discrepancies when users write their cart to a primary region database and immediately read from a lagging read replica in their local geography.
Requirements:
1. Write PostgreSQL queries and DDL to establish a replication lag tracking table with write-ahead log (WAL) LSN offsets.
2. Formulate a routing heuristic where transactions requiring causal consistency ('read-your-writes') are dynamically routed to the primary when replica lag exceeds a threshold LSN.
3. Construct an idempotent failover query that resolves split-brain situations when promoting a standby replica.`,
    keyTopics: ['Replication Lag', 'WAL LSN Offsets', 'Causal Consistency', 'Read-Your-Writes'],
    expectedConcepts: [
      'pg_last_wal_replay_lsn vs pg_current_wal_lsn',
      'Session-level consistency token tracking',
      'Idempotent transaction outbox table',
      'Connection pooling failover logic',
    ],
    starterCode: `-- Schema & Lag Telemetry Query for Causal Consistency Routing
CREATE TABLE IF NOT EXISTS replica_heartbeats (
    replica_id VARCHAR(64) PRIMARY KEY,
    region VARCHAR(32) NOT NULL,
    last_replay_lsn PG_LSN NOT NULL,
    last_heartbeat_at TIMESTAMPTZ DEFAULT clock_timestamp()
);

-- TODO: Formulate the query to identify if replica has caught up with required write LSN
-- PARAMETER: :required_write_lsn, :target_replica_id
`,
  },
  {
    id: 'ch-5',
    title: 'Real-Time WebSocket Pub/Sub with Ring Buffer Backpressure',
    domain: 'Full-Stack Web Architect',
    domainCategory: 'fullstack',
    domainLabel: 'Full-Stack Systems',
    difficulty: 'Senior',
    language: 'Python',
    summary:
      'Construct an asynchronous WebSocket fanout broker with bounded ring buffers, backpressure load shedding, and client heartbeat re-synchronization under packet loss.',
    problemStatement: `A real-time financial trading dashboard broadcasts market quote ticks to 100,000 connected browser WebSocket clients. Slow clients on mobile connections buffer unbounded messages, causing OOM server crashes.
Requirements:
1. Construct an asynchronous fanout broker that decouples market ingestion from per-client WebSocket transmission using bounded ring buffers.
2. Implement load shedding policies: if a client's buffer reaches high-water mark (90%), conflate intermediate quote ticks and only retain latest best bid/ask.
3. Manage heartbeat pings and detect dead TCP sockets without stalling the broadcast loop.`,
    keyTopics: ['Ring Buffer', 'Backpressure Load Shedding', 'Message Conflation', 'Heartbeat Keep-Alive'],
    expectedConcepts: [
      'Bounded asyncio.Queue per subscriber',
      'Tick conflation on buffer saturation',
      'Non-blocking event loop execution',
      'Connection cleanup on disconnection',
    ],
    starterCode: `import asyncio
from typing import Dict, Set

class MarketDataFanoutBroker:
    def __init__(self, max_queue_depth: int = 100):
        self.max_queue_depth = max_queue_depth
        self.subscribers: Dict[str, asyncio.Queue] = {}

    async def broadcast_tick(self, symbol: str, price: float, timestamp: float):
        """
        Broadcast tick to all connected clients.
        If a client queue is full, apply conflation or drop oldest.
        """
        # TODO: Implement non-blocking broadcast with backpressure
        pass

    async def register_client(self, client_id: str) -> asyncio.Queue:
        # TODO: Setup bounded queue with backpressure hooks
        pass
`,
  },
  {
    id: 'ch-6',
    title: 'Saga Pattern Coordinator with Compensating Transactions',
    domain: 'Backend Engineer (Distributed Systems)',
    domainCategory: 'distributed',
    domainLabel: 'Distributed Systems',
    difficulty: 'Senior',
    language: 'Java',
    summary:
      'Build a distributed checkout workflow using the Saga choreography pattern with transactional outbox messaging and idempotent compensating rollback actions.',
    problemStatement: `An e-commerce order workflow spans three independent microservices: Order Service, Payment Gateway, and Inventory Service. Two-phase commit (2PC) is rejected due to latency and coordinator blocking.
Requirements:
1. Design an orchestrated Saga coordinator that executes the forward steps: Reserve Inventory -> Process Payment -> Confirm Order.
2. If payment processing fails or times out, the coordinator must trigger compensating rollback transactions (e.g. Release Inventory) in strict reverse sequence.
3. Ensure every step and compensating transaction carries an idempotency key to prevent double execution during network retries.`,
    keyTopics: ['Saga Pattern', 'Compensating Transactions', 'Idempotency Keys', 'Transactional Outbox'],
    expectedConcepts: [
      'Strict reverse sequence compensation execution',
      'Idempotency key enforcement on all service calls',
      'Persistent saga execution log for crash recovery',
      'Timeout detection with dead-letter queue escalation',
    ],
    starterCode: `package com.interview.saga;

import java.util.UUID;

public class OrderSagaCoordinator {
    public enum SagaStatus { PENDING, INVENTORY_RESERVED, COMPLETED, COMPENSATING, FAILED }

    public static class SagaContext {
        public final UUID orderId;
        public final UUID idempotencyKey;
        public SagaStatus status;

        public SagaContext(UUID orderId) {
            this.orderId = orderId;
            this.idempotencyKey = UUID.randomUUID();
            this.status = SagaStatus.PENDING;
        }
    }

    public boolean executeCheckoutSaga(SagaContext ctx) {
        // TODO: Execute Step 1: Reserve Inventory
        // TODO: Execute Step 2: Charge Payment
        // TODO: On failure, trigger backward compensating transactions
        return false;
    }
}
`,
  },
  {
    id: 'ch-7',
    title: 'LSM-Tree MemTable Flush & Write-Ahead Log Compaction',
    domain: 'Systems Infrastructure & Reliability',
    domainCategory: 'infrastructure',
    domainLabel: 'Infrastructure & SRE',
    difficulty: 'Staff',
    language: 'Java',
    summary:
      'Implement a thread-safe concurrent MemTable that coordinates write-ahead logging (WAL), atomic threshold flush transitions, and background SSTable disk compaction.',
    problemStatement: `Design the core storage engine ingestion path inspired by RocksDB/Cassandra.
Requirements:
1. Maintain an in-memory concurrent skip list (MemTable) that accepts key-value mutations while appending each write to a sequential append-only WAL.
2. When the MemTable reaches size threshold (e.g. 64MB), atomically transition it to an immutable MemTable and allocate a fresh active MemTable with zero write stall.
3. Coordinate a background flush worker that writes immutable MemTables to sorted-string tables (SSTables) on disk and truncates the obsolete WAL segment.`,
    keyTopics: ['LSM-Tree', 'MemTable & SSTable', 'Write-Ahead Log (WAL)', 'Zero Write Stall'],
    expectedConcepts: [
      'Atomic swap of active and immutable MemTables',
      'Sequential disk I/O guarantees for WAL',
      'Concurrency control during background flush',
      'Bloom filter generation during SSTable serialization',
    ],
    starterCode: `package com.interview.storage;

import java.util.concurrent.ConcurrentSkipListMap;
import java.util.concurrent.atomic.AtomicReference;

public class LSMStorageEngine {
    private final AtomicReference<ConcurrentSkipListMap<byte[], byte[]>> activeMemTable;
    private final AtomicReference<ConcurrentSkipListMap<byte[], byte[]>> immutableMemTable;
    private final long maxMemTableSizeBytes;

    public LSMStorageEngine(long maxMemTableSizeBytes) {
        this.maxMemTableSizeBytes = maxMemTableSizeBytes;
        this.activeMemTable = new AtomicReference<>(new ConcurrentSkipListMap<>());
        this.immutableMemTable = new AtomicReference<>(null);
    }

    public void put(byte[] key, byte[] value) {
        // TODO: Append to WAL, put into activeMemTable, and trigger flush if over limit
    }
}
`,
  },
  {
    id: 'ch-8',
    title: 'Deadlock Detection & Cycle Resolution in Transaction Graphs',
    domain: 'Systems Infrastructure & Reliability',
    domainCategory: 'infrastructure',
    domainLabel: 'Infrastructure & SRE',
    difficulty: 'Mid',
    language: 'Python',
    summary:
      'Build a wait-for graph (WFG) deadlock detection engine that continuously analyzes lock dependency edges, discovers cycles using Tarjan/DFS, and aborts the minimum-cost transaction.',
    problemStatement: `A relational database engine manages concurrent row locks across multi-statement transactions. When circular wait conditions occur (T1 waits for T2, T2 waits for T1), the system locks up permanently.
Requirements:
1. Construct a dynamic directed Wait-For Graph (WFG) where nodes represent transactions and edges represent lock acquisition dependencies.
2. Implement cycle detection (e.g., using Tarjan's strongly connected components or cycle-finding DFS).
3. When a cycle is detected, select a victim transaction using a cost heuristic (e.g., fewest mutations made or youngest timestamp) and abort it to release all held locks.`,
    keyTopics: ['Wait-For Graph (WFG)', 'Cycle Detection', 'Deadlock Victim Selection', 'Tarjan Algorithm'],
    expectedConcepts: [
      'Directed graph edge insertion and deletion',
      'Depth-first search cycle identification',
      'Minimum-rollback victim selection heuristic',
      'Thread safety of lock table data structures',
    ],
    starterCode: `from typing import Dict, Set, List, Optional

class WaitForGraph:
    def __init__(self):
        # Maps transaction_id -> set of transaction_ids it is waiting for
        self.graph: Dict[str, Set[str]] = {}
        self.tx_start_times: Dict[str, float] = {}

    def add_dependency(self, waiting_tx: str, holding_tx: str):
        # TODO: Add edge and evaluate for cycles
        pass

    def detect_and_resolve_deadlock(self) -> Optional[str]:
        """
        Detects if a cycle exists in the dependency graph.
        Returns the victim transaction ID that was selected for abort, or None.
        """
        # TODO: Detect cycle and pick victim with youngest start time
        return None
`,
  },
  {
    id: 'ch-9',
    title: 'Event-Driven Idempotent Payment Consumer with Outbox Table',
    domain: 'Data & Analytics Pipeline Engineer',
    domainCategory: 'data',
    domainLabel: 'Data Pipelines',
    difficulty: 'Senior',
    language: 'SQL',
    summary:
      'Construct an idempotent Kafka event consumer storage layer in PostgreSQL using SELECT FOR UPDATE SKIP LOCKED, transactional outbox records, and deduplication keys.',
    problemStatement: `A distributed payment consumer receives webhook and queue events from stripe/adyen. Due to network retries, duplicate events are delivered frequently.
Requirements:
1. Formulate PostgreSQL DDL and transactions that atomically verify idempotency keys before processing ledger mutations.
2. Use SELECT ... FOR UPDATE SKIP LOCKED to allow multiple parallel worker processes to safely dequeue and process events without contention or lock serialization bottlenecks.
3. Ensure every successfully processed event commits both the balance update and the outbound audit notification in a single atomic database transaction (Transactional Outbox).`,
    keyTopics: ['Transactional Outbox', 'SKIP LOCKED', 'Idempotency Key', 'Atomic Balance Mutation'],
    expectedConcepts: [
      'SELECT ... FOR UPDATE SKIP LOCKED worker semantics',
      'Unique constraint on idempotency_key',
      'Atomic balance debit/credit with state check',
      'Outbox event insertion within same transaction boundary',
    ],
    starterCode: `-- Idempotent Payment Ingestion & Outbox Processing
CREATE TABLE IF NOT EXISTS processed_payments (
    idempotency_key VARCHAR(128) PRIMARY KEY,
    account_id UUID NOT NULL,
    amount_cents BIGINT NOT NULL,
    status VARCHAR(32) NOT NULL,
    processed_at TIMESTAMPTZ DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS transaction_outbox (
    event_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_type VARCHAR(64) NOT NULL,
    payload JSONB NOT NULL,
    dispatched BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT clock_timestamp()
);

-- TODO: Formulate the atomic worker transaction that evaluates idempotency,
-- updates account balance, and writes to transaction_outbox.
`,
  },
]
