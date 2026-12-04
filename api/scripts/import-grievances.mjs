/** Explicit, additive import; never invoke the general directory/demo seed in production. */
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import { Prisma, ComplaintStatus, TimelineEventType } from '@prisma/client';
import { COMPLAINT_ROLE, COMPONENT_MEMBER_ROLE, SYSTEM_ROLE, complaintSubmissionSchema, trackingIdSchema } from '@cmp3/shared';
import { prisma } from '../dist/db/client.js';
import { createInAppNotifications } from '../dist/services/notifications.js';

const manifest = JSON.parse(await readFile(new URL('../prisma/data/grievances-20261203.json', import.meta.url), 'utf8'));
const importEmail = 'grievance-import-20261203@imports.invalid';
const importName = 'Anonymized spreadsheet import (not a student)';
const modes = ['--dry-run', '--apply', '--verify'];
const mode = process.argv[2] ?? '--dry-run';
assert(modes.includes(mode), `Use ${modes.join(', ')}`);
const target = new URL(process.env.DATABASE_URL);
// Pin this production batch to the target inspected and approved in this session.
assert.equal(target.hostname, 'ep-winter-resonance-aoupaex1-pooler.c-2.ap-southeast-1.aws.neon.tech', 'Unexpected database host');
assert.equal(target.pathname, '/neondb', 'Unexpected database name');
assert.equal(manifest.batch, 'grievance-xlsx-20261203');
assert.equal(manifest.items.length, 41);
assert.equal(new Set(manifest.items.map(x => x.trackingId)).size, manifest.items.length);
assert.equal(new Set(manifest.items.map(x => x.description)).size, manifest.items.length);
const sourceRows = [...new Set(manifest.items.flatMap(x => x.sourceRows))].sort((a,b) => a-b);
assert.deepEqual(sourceRows, Array.from({length: 51}, (_,i) => i+2).filter(r => ![5,15].includes(r)));
for (const item of manifest.items) {
  trackingIdSchema.parse(item.trackingId);
  assert(item.description.trim().split(/\s+/u).length <= 200, `${item.trackingId}: over 200 words`);
  assert(item.description.replace(/\s/gu, '').length >= 150, `${item.trackingId}: insufficient description`);
  assert(item.sourceRows.every(r => Number.isInteger(r) && r >= 2 && r <= 52));
}

async function plan(client) {
  const components = await client.component.findMany({
    select: { id: true, name: true, layer: { select: { name: true } }, members: {
      where: { memberRole: COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER, user: { isActive: true } },
      select: { userId: true },
    } },
  });
  const rows = manifest.items.map(item => {
    const matches = components.filter(c => c.name === item.component && c.layer.name === item.category);
    assert.equal(matches.length, 1, `${item.trackingId}: missing or ambiguous component`);
    const component = matches[0];
    assert.equal(component.members.length, 1, `${item.trackingId}: component needs one active owner`);
    const ownerUserId = component.members[0].userId;
    complaintSubmissionSchema.parse({ category: item.category, componentId: component.id,
      description: item.description, priorityHint: null, isAnonymous: true,
      identityResolverId: ownerUserId, anonymityAcknowledged: true, publicOptIn: false,
      flaggedAlreadyRaised: false, attachmentIds: [],
    });
    return { ...item, componentId: component.id, ownerUserId };
  });
  const existing = await client.complaint.findMany({
    where: { trackingId: { in: rows.map(x => x.trackingId) } },
    select: { trackingId: true, timelineEvents: { where: { note: { contains: manifest.sourceSha256 } }, select: { id: true } } },
  });
  for (const row of existing) assert.equal(row.timelineEvents.length, 1, `Tracking ID collision: ${row.trackingId}`);
  const ids = new Set(existing.map(x => x.trackingId));
  return { rows, pending: rows.filter(x => !ids.has(x.trackingId)), skipped: existing.length };
}

function provenance(item) {
  return `Imported anonymized historical survey; batch ${manifest.batch}; source SHA256 ${manifest.sourceSha256}; worksheet rows ${item.sourceRows.join(', ')}. Category/component are approximate (${item.confidence} confidence). ${item.routingNote || ''} Respondent accounts and co-signers were not reconstructed. Owner access to the synthetic import account was approved by the importing user; this is not an original respondent's identity choice. Source dates are in the import manifest; case creation time is the import time.`;
}

async function verify() {
  const records = await prisma.complaint.findMany({
    where: { trackingId: { in: manifest.items.map(x => x.trackingId) } },
    select: { trackingId: true, category: true, description: true, isAnonymous: true, publicOptIn: true,
      status: true, priority: true, dueDate: true, ownerUserId: true, ownerComponentId: true, componentId: true,
      originalComponentId: true, ownedByCcm: true,
      participants: { select: { kind: true, isAnonymous: true, user: { select: { email: true, name: true, isActive: true } },
        revealGrants: { select: { status: true, resolverUserId: true } } } },
      timelineEvents: { select: { note: true } }, notifications: { select: { userId: true, type: true } },
    },
  });
  assert.equal(records.length, manifest.items.length);
  for (const row of records) {
    const expected = manifest.items.find(x => x.trackingId === row.trackingId);
    assert.equal(row.description, expected.description);
    assert.equal(row.category, expected.category);
    assert.equal(row.status, ComplaintStatus.Submitted);
    assert.equal(row.priority, null); assert.equal(row.dueDate, null);
    assert.equal(row.isAnonymous, true); assert.equal(row.publicOptIn, false);
    assert.equal(row.ownedByCcm, false);
    assert.equal(row.componentId, row.originalComponentId); assert.equal(row.ownerComponentId, row.componentId);
    assert.equal(row.participants.length, 1);
    const p = row.participants[0];
    assert.equal(p.kind, 'complainer'); assert.equal(p.isAnonymous, true);
    assert.equal(p.user.email, importEmail); assert.equal(p.user.name, importName); assert.equal(p.user.isActive, false);
    assert.equal(p.revealGrants.length, 1);
    assert.equal(p.revealGrants[0].status, 'granted'); assert.equal(p.revealGrants[0].resolverUserId, row.ownerUserId);
    assert.equal(row.timelineEvents.filter(e => e.note?.includes(manifest.sourceSha256)).length, 1);
    assert(row.notifications.some(n => n.userId === row.ownerUserId && n.type === 'complaint_submitted'));
  }
  return { verified: records.length, anonymous: records.length, publicOptIn: 0, priorityUnset: records.length };
}

try {
  if (mode === '--verify') {
    console.log(JSON.stringify(await verify()));
  } else {
    const preview = await plan(prisma);
    console.log(JSON.stringify({ mode, target: `${target.hostname}${target.pathname}`, batch: manifest.batch,
      sourceResponses: 51, emptyResponsesExcluded: 2, complaints: preview.rows.length,
      toCreate: preview.pending.length, skipped: preview.skipped,
      academic: preview.rows.filter(x => x.category === 'Academic').length,
      administration: preview.rows.filter(x => x.category === 'Administration').length,
    }));
    if (mode === '--apply' && preview.pending.length) {
      const passwordHash = await argon2.hash(randomBytes(48).toString('base64url'), { type: argon2.argon2id });
      const result = await prisma.$transaction(async tx => {
        const current = await plan(tx);
        if (!current.pending.length) return { created: 0, skipped: current.skipped };
        let user = await tx.user.findUnique({ where: { email: importEmail }, select: { id: true, name: true, isActive: true, systemRole: true } });
        if (user) {
          assert.equal(user.name, importName); assert.equal(user.isActive, false); assert.equal(user.systemRole, SYSTEM_ROLE.USER);
        } else {
          user = await tx.user.create({ data: { email: importEmail, name: importName, passwordHash,
            systemRole: SYSTEM_ROLE.USER, isActive: false }, select: { id: true } });
        }
        const complaints = current.pending.map(item => ({ id: randomUUID(), trackingId: item.trackingId,
          category: item.category, originalComponentId: item.componentId, componentId: item.componentId,
          description: item.description, status: ComplaintStatus.Submitted, ownerUserId: item.ownerUserId,
          ownerComponentId: item.componentId, ownedByCcm: false, isAnonymous: true, publicOptIn: false,
          flaggedAlreadyRaised: false,
        }));
        await tx.complaint.createMany({ data: complaints });
        const participants = complaints.map(c => ({ id: randomUUID(), complaintId: c.id, userId: user.id, kind: 'complainer', isAnonymous: true }));
        await tx.complaintParticipant.createMany({ data: participants });
        await tx.identityRevealGrant.createMany({ data: participants.map((p,i) => ({ participantId: p.id, resolverUserId: complaints[i].ownerUserId, status: 'granted' })) });
        await tx.complaintTimelineEvent.createMany({ data: complaints.map((c,i) => ({ complaintId: c.id,
          type: TimelineEventType.status_changed, actorId: user.id, actorRole: COMPLAINT_ROLE.COMPLAINER,
          toValue: ComplaintStatus.Submitted, note: provenance(current.pending[i]),
        })) });
        await createInAppNotifications(tx, complaints.map(c => ({ userId: c.ownerUserId, complaintId: c.id, type: 'complaint_submitted' })));
        // Imported historical surveys have their own event; do not claim live student submission analytics.
        await tx.analyticsEvent.create({ data: { name: 'historical_complaints_imported', properties: {
          batch: manifest.batch, complaint_count: complaints.length, source_response_count: 51,
        } } });
        return { created: complaints.length, skipped: current.skipped };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 30_000, maxWait: 5_000 });
      console.log(JSON.stringify(result));
      console.log(JSON.stringify(await verify()));
    }
  }
} catch (error) {
  // Avoid dumping database URLs, credentials, or complaint contents on failure.
  console.error(error instanceof assert.AssertionError ? error.message : `Import failed (${error.code ?? error.name})`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
