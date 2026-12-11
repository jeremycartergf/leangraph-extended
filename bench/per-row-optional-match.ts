#!/usr/bin/env npx tsx
/**
 * Benchmark: OPTIONAL MATCH chains executed per row
 *
 * Anchors are selected with `IN $ids`, then each OPTIONAL MATCH runs once per
 * row; some filter on `IN $list` parameters of plain string ids.
 *
 * Usage:
 *   npx tsx bench/per-row-optional-match.ts
 *   npx tsx bench/per-row-optional-match.ts --rows 100,400,800 --runs 5
 */

import { GraphDatabase } from "../src/db.js";
import { Executor } from "../src/executor.js";

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

const rowCounts = arg("rows", "100,200,400").split(",").map(Number);
const runs = Number(arg("runs", "3"));
const PROJECTS = 4;
const GROUPS = 8;
const USERS = 20;

function generateGraph(db: GraphDatabase, rows: number): void {
  for (let i = 1; i <= PROJECTS; i++) db.insertNode(`p${i}`, "Project", { id: `project-${i}` });
  for (let i = 1; i <= GROUPS; i++) {
    db.insertNode(`g${i}`, "Group", { id: `group-${i}` });
    db.insertEdge(`gp${i}`, "IS_CHILD_OF", `g${i}`, `p${(i % PROJECTS) + 1}`);
  }
  for (let i = 1; i <= USERS; i++) {
    db.insertNode(`u${i}`, "User", { id: `user-${i}`, firstName: "User", lastName: `${i}` });
    db.insertEdge(`ug${i}`, "IS_MEMBER_OF", `u${i}`, `g${(i % GROUPS) + 1}`);
  }
  for (let i = 1; i <= rows; i++) {
    const user = `u${(i % USERS) + 1}`;
    db.insertNode(`d${i}`, "Delivery", {
      id: `delivery-${i}`,
      status: "delivered",
      reference: `ref-${i}`,
      isDeleted: false,
      createdTime: "2026-01-01T00:00:00Z",
    });
    db.insertEdge(`dp${i}`, "IS_CREATED_ON", `d${i}`, `p${(i % PROJECTS) + 1}`);
    db.insertEdge(`dt${i}`, "IS_DELIVERED_TO", `d${i}`, user);
    db.insertEdge(`da${i}`, "IS_DELIVERED_BY_AGENT", `d${i}`, user);
    db.insertEdge(`db${i}`, "IS_DELIVERED_BY", `d${i}`, user);
  }
}

const QUERY = `
  MATCH (d:Delivery) WHERE d.id IN $deliveryIDs
  MATCH (d)-[:IS_CREATED_ON]->(project:Project)
  WITH d, project
  OPTIONAL MATCH (d)-[:IS_DELIVERED_BY]->(deliveredBy)
  OPTIONAL MATCH (d)-[:IS_DELIVERED_TO]->(deliveredTo)-[:IS_MEMBER_OF]->(deliveredToGroup:Group)
    WHERE deliveredToGroup.id IN $groupIDs OR project.id IN $projectIDs
  OPTIONAL MATCH (d)-[:IS_DELIVERED_BY_AGENT]->(agent)-[:IS_MEMBER_OF]->(:Group)-[:IS_CHILD_OF*0..]->(agentProject:Project)
    WHERE agentProject.id IN $projectIDs
  OPTIONAL MATCH (d)-[:IS_DELIVERED_BY_AGENT]->(account)-[:IS_MEMBER_OF]->(accountGroup:Group)
    WHERE accountGroup.id IN $groupIDs
  RETURN d, project, deliveredBy, deliveredTo, agentProject, accountGroup`;

function run(executor: Executor, cypher: string, params: Record<string, unknown>) {
  const result = executor.execute(cypher, params);
  if (!result.success) throw new Error(result.error.message);
  return result;
}

console.log(`OPTIONAL MATCH chain, per-row execution (best of ${runs})`);
for (const rows of rowCounts) {
  const db = new GraphDatabase(":memory:");
  db.initialize();
  const executor = new Executor(db);
  generateGraph(db, rows);

  const params = {
    deliveryIDs: Array.from({ length: rows }, (_, i) => `delivery-${i + 1}`),
    projectIDs: Array.from({ length: PROJECTS }, (_, i) => `project-${i + 1}`),
    groupIDs: Array.from({ length: GROUPS }, (_, i) => `group-${i + 1}`),
  };
  let best = Infinity;
  let returned = 0;
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    returned = run(executor, QUERY, params).data.length;
    best = Math.min(best, performance.now() - start);
  }
  console.log(
    `${String(rows).padStart(5)} rows: ${best.toFixed(0).padStart(6)} ms  ${(best / rows).toFixed(2)} ms/row  (${returned} returned)`,
  );
  db.close();
}
