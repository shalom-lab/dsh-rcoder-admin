import assert from 'node:assert/strict';
import test from 'node:test';
import {createTaskQueue} from '../src/task-queue.js';
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
test('tasks run serially without blocking enqueue; duplicates rejected; failure does not stop later work',async()=>{
 let snapshot, release;const calls=[];
 const queue=createTaskQueue(tasks=>{snapshot=tasks;});
 assert.equal(queue.enqueue(1,'first',()=>{calls.push(1);return new Promise(resolve=>{release=resolve;});}),true);
 assert.equal(queue.enqueue(1,'duplicate',()=>{throw Error('should not run');}),false);
 queue.enqueue(2,'second',async()=>{calls.push(2);throw Error('network result uncertain');});
 queue.enqueue(3,'third',async()=>{calls.push(3);});
 await tick();assert.deepEqual(calls,[1]);assert.deepEqual(snapshot.map(t=>t.status),['running','queued','queued']);
 release();await tick();await tick();assert.deepEqual(calls,[1,2,3]);assert.deepEqual(snapshot.map(t=>t.status),['succeeded','failed','succeeded']);
 assert.equal(snapshot[1].error,'network result uncertain');
 assert.ok(snapshot.every(t=>!('run' in t)&&!('controller' in t)));
 queue.clearCompleted();assert.deepEqual(snapshot,[]);
});
test('cancelled jobs do not dispatch queued writes',async()=>{
 let snapshot;const calls=[];const queue=createTaskQueue(tasks=>{snapshot=tasks;});
 queue.enqueue(1,'one',signal=>new Promise((resolve,reject)=>{calls.push(1);signal.addEventListener('abort',()=>reject(Error('aborted')));}));
 queue.enqueue(2,'two',async()=>{calls.push(2);});await tick();queue.cancelAll();await tick();
 assert.deepEqual(calls,[1]);assert.ok(snapshot.every(t=>t.status==='failed'));assert.equal(queue.hasActive(),false);
});
