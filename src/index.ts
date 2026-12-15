// LeanGraph - Unified Package
// A lightweight graph database with Cypher query support, powered by SQLite.

import { createLocalClient } from './local';
import type { LeanGraphOptions, LeanGraphClient } from './types';
import pkg = require('../package.json');

// ============================================================================
// Re-export Types
// ============================================================================

export type {
  LeanGraphOptions,
  LeanGraphClient,
  QueryResponse,
  HealthResponse,
  NodeResult,
} from './types';

export { LeanGraphError } from './types';

// ============================================================================
// Re-export Server Components (for advanced usage)
// ============================================================================

// Parser
export { parse } from './parser';
export type {
  Query,
  Clause,
  CreateClause,
  MatchClause,
  MergeClause,
  SetClause,
  DeleteClause,
  ReturnClause,
  NodePattern,
  RelationshipPattern,
  EdgePattern,
  WhereCondition,
  Expression,
  PropertyValue,
  ParameterRef,
  ParseResult,
  ParseError,
} from './parser';

// Translator
export { translate, Translator } from './translator';
export type { SqlStatement, TranslationResult } from './translator';

// Database
export { GraphDatabase, DatabaseManager } from './db';
export type { Node, Edge, NodeRow, EdgeRow, QueryResult } from './db';

// Executor
export { Executor, executeQuery } from './executor';
export type {
  ExecutionResult,
  ExecutionError,
  QueryResponse as ServerQueryResponse,
} from './executor';

// Backup
export { BackupManager } from './backup';
export type { BackupResult, BackupStatus, BackupAllOptions } from './backup';

// Hybrid Engine (experimental)
export { MemoryGraph, SubgraphLoader, HybridExecutor } from './engine/index';
export type {
  Direction,
  Path,
  MemoryNode,
  MemoryEdge,
  SubgraphBounds,
  PropertyFilter,
  VarLengthPatternParams,
  PatternResult,
} from './engine/index';

// ============================================================================
// Version
// ============================================================================

export const VERSION: string = pkg.version;

// ============================================================================
// Main Factory Function
// ============================================================================

/**
 * Create a LeanGraph client.
 *
 * @example
 * ```typescript
 * import { LeanGraph } from 'leangraph';
 *
 * const db = await LeanGraph({ project: 'myapp' });
 *
 * await db.execute('CREATE (n:User {name: "Alice"})');
 * const users = await db.query('MATCH (n:User) RETURN n');
 *
 * db.close();
 * ```
 */
export async function LeanGraph(
  options: LeanGraphOptions = {},
): Promise<LeanGraphClient> {
  const mode =
    options.mode ??
    (process.env.LEANGRAPH_MODE as 'local' | 'test' | undefined) ??
    'local';
  return createLocalClient({ ...options, mode });
}

// Default export
export default LeanGraph;
