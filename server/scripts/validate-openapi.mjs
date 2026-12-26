#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
const openapiTsPath = path.join(serverRoot, 'src', 'openapi.ts');

const source = fs.readFileSync(openapiTsPath, 'utf8');
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});

const moduleUrl = `data:text/javascript;base64,${Buffer.from(transpiled.outputText, 'utf8').toString('base64')}`;
const mod = await import(moduleUrl);

if (typeof mod.generateOpenApiSpec !== 'function') {
  throw new Error('generateOpenApiSpec export not found in server/src/openapi.ts');
}

const spec = mod.generateOpenApiSpec('https://timebox.example.workers.dev');
const errors = [];

function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

assert(spec.openapi === '3.1.0', `Expected openapi === "3.1.0", got ${JSON.stringify(spec.openapi)}`);
assert(typeof spec.info?.title === 'string' && spec.info.title.length > 0, 'Missing info.title');
assert(typeof spec.info?.version === 'string' && spec.info.version.length > 0, 'Missing info.version');
assert(Array.isArray(spec.servers) && spec.servers.length > 0, 'Missing servers array');

const expectedOperations = [
  { path: '/api/time', method: 'get', operationId: 'getTime' },
  { path: '/api/timebox/start', method: 'post', operationId: 'startTimebox' },
  { path: '/api/timebox/{session_id}', method: 'get', operationId: 'checkTimebox' },
  { path: '/api/timebox/{session_id}/update', method: 'post', operationId: 'updateTimebox' },
  { path: '/api/timebox/{session_id}/finish', method: 'post', operationId: 'finishTimebox' },
  { path: '/api/resume', method: 'post', operationId: 'createResumeSnapshot' },
  { path: '/api/resume/{resume_token}', method: 'get', operationId: 'getResumeContext' },
  { path: '/api/timebox/resume', method: 'post', operationId: 'resumeTimebox' },
  { path: '/api/checkins', method: 'post', operationId: 'scheduleCheckin' },
  { path: '/api/checkins/{checkin_id}', method: 'delete', operationId: 'cancelCheckin' },
  { path: '/api/alarms', method: 'post', operationId: 'scheduleAlarm' },
  { path: '/api/providers', method: 'post', operationId: 'registerAiProvider' },
  { path: '/api/dispatch', method: 'post', operationId: 'dispatchAiMessage' },
  { path: '/api/dispatch/{dispatch_id}', method: 'get', operationId: 'getDispatchStatus' },
  { path: '/api/dispatch/{dispatch_id}', method: 'delete', operationId: 'cancelDispatch' },
];

const paths = spec.paths || {};
const expectedPathCount = new Set(expectedOperations.map((op) => op.path)).size;
assert(
  Object.keys(paths).length === expectedPathCount,
  `Expected ${expectedPathCount} OpenAPI paths, found ${Object.keys(paths).length}`,
);

const schemas = spec.components?.schemas || {};
assert(Object.keys(schemas).length > 0, 'Missing components.schemas');

function validateRefs(node, pointer = '#') {
  if (!node || typeof node !== 'object') return;
  if (typeof node.$ref === 'string') {
    const match = node.$ref.match(/^#\/components\/schemas\/(.+)$/);
    if (!match) {
      errors.push(`Unsupported $ref format at ${pointer}: ${node.$ref}`);
    } else if (!Object.prototype.hasOwnProperty.call(schemas, match[1])) {
      errors.push(`Unresolved schema $ref at ${pointer}: ${node.$ref}`);
    }
  }
  for (const [key, val] of Object.entries(node)) {
    validateRefs(val, `${pointer}/${key}`);
  }
}

for (const op of expectedOperations) {
  const pathItem = paths[op.path];
  assert(Boolean(pathItem), `Missing path ${op.path}`);
  const operation = pathItem?.[op.method];
  assert(Boolean(operation), `Missing method ${op.method.toUpperCase()} on ${op.path}`);
  assert(
    operation?.operationId === op.operationId,
    `Expected operationId "${op.operationId}" on ${op.method.toUpperCase()} ${op.path}, got ${JSON.stringify(operation?.operationId)}`,
  );
  assert(
    operation?.responses && Object.keys(operation.responses).includes('200'),
    `Missing 200 response on ${op.method.toUpperCase()} ${op.path}`,
  );
}

for (const [name, schema] of Object.entries(schemas)) {
  assert(schema && typeof schema === 'object', `Invalid schema object for ${name}`);
  assert(schema.type === 'object', `Expected schema ${name}.type === "object"`);
  assert(schema.properties && typeof schema.properties === 'object', `Missing properties on schema ${name}`);
  if (Array.isArray(schema.required)) {
    for (const reqField of schema.required) {
      assert(
        Object.prototype.hasOwnProperty.call(schema.properties, reqField),
        `Schema ${name} lists required field "${reqField}" not present in properties`,
      );
    }
  }
}

validateRefs(spec);

if (errors.length > 0) {
  console.error(`OpenAPI 3.1 validation failed with ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `OpenAPI 3.1 validation passed: openapi=${spec.openapi}, ${expectedOperations.length} operations, ${Object.keys(schemas).length} schemas verified.`,
);
