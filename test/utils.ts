// Test utilities for running tests against an in-memory GraphDB

import { GraphDatabase } from "../src/db.js";
import { Executor, QueryResponse, ExecutionResult } from "../src/executor.js";

/**
 * Test client interface over a local Executor.
 * Returns the same QueryResponse structure as Executor.execute().
 */
export interface TestClient {
  /**
   * Execute a Cypher query and return the full response.
   * Returns: { success: true, data: [...], meta: { count, time_ms } }
   *      or: { success: false, error: { message, position?, line?, column? } }
   */
  execute(cypher: string, params?: Record<string, unknown>): Promise<QueryResponse>;

  /**
   * Close the client and clean up resources.
   */
  close(): void;

  /**
   * Get the underlying GraphDatabase.
   * Useful for tests that need direct DB access for setup.
   */
  getDatabase(): GraphDatabase | null;
}

/**
 * Create a test client: an in-memory GraphDatabase + Executor.
 */
export async function createTestClient(): Promise<TestClient> {
  return createLocalTestClient();
}

/**
 * Create a local test client using in-memory SQLite
 */
function createLocalTestClient(): TestClient {
  const db = new GraphDatabase(":memory:");
  db.initialize();
  const executor = new Executor(db);

  return {
    async execute(
      cypher: string,
      params: Record<string, unknown> = {}
    ): Promise<QueryResponse> {
      // Executor.execute() is synchronous but we return Promise for interface consistency
      return executor.execute(cypher, params);
    },

    close(): void {
      db.close();
    },

    getDatabase(): GraphDatabase {
      return db;
    },
  };
}

/**
 * Helper function to assert query success and return the result.
 * Throws if the query failed.
 */
export function expectSuccess(result: QueryResponse): ExecutionResult {
  if (!result.success) {
    throw new Error(`Query failed: ${result.error.message}`);
  }
  return result;
}

/**
 * Get the underlying database from a test client.
 * Use this for tests that need direct database access for setup.
 */
export function requireDatabase(client: TestClient): GraphDatabase {
  const db = client.getDatabase();
  if (!db) {
    throw new Error(
      "Direct database access not available for this client."
    );
  }
  return db;
}
